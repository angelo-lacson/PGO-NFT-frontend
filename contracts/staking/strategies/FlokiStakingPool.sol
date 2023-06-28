// SPDX-License-Identifier: MIT
pragma solidity ^0.8.4;

import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { IERC20Metadata } from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import { IERC721Enumerable } from "@openzeppelin/contracts/token/ERC721/extensions/IERC721Enumerable.sol";
import { ReentrancyGuard } from "@openzeppelin/contracts/security/ReentrancyGuard.sol";

import { IVaultKey } from "../../common/interfaces/IVaultKey.sol";
import { IMultiplier } from "../interfaces/IMultiplier.sol";
import { IPenaltyFee } from "../interfaces/IPenaltyFee.sol";
import { IStakingPool } from "../interfaces/IStakingPool.sol";
import { StakingVault } from "../StakingVault.sol";

import "hardhat/console.sol";

contract FlokiStakingPool is ReentrancyGuard, IStakingPool {
    using SafeERC20 for IERC20Metadata;

    IERC20Metadata public immutable stakingToken;
    IERC20Metadata public immutable rewardsToken;
    IMultiplier public override rewardsMultiplier;
    IPenaltyFee public override penaltyFeeCalculator;
    IVaultKey public vaultKeyContract;

    address public owner;

    // Duration of the staking (in seconds)
    uint256 public duration;
    // Timestamp of when the staking starts
    uint256 public startsAt;
    // Timestamp of when the staking ends
    uint256 public endsAt;
    // Minimum of last updated time and reward finish time
    uint256 public updatedAt;
    // Reward per second (total rewards / duration)
    uint256 public rewardRatePerSec;
    // Sum of (reward rate * duration / total weighted stake)
    uint256 public previousRewardAccumulated;
    // How much each user has earned since the last time they staked/unstaked
    mapping(address => uint256) public userRewardsPaid;
    // User address => rewards to be claimed
    mapping(address => uint256) public rewards;

    bool public isInProgress;

    // Total staked
    uint256 public totalRewards;
    // Raw amount staked by all users
    uint256 public totalStaked;
    // Total staked with each user multiplier applied
    uint256 public totalWeightedStake;
    // User address => staked amount
    mapping(address => uint256) public override balanceOf;

    // Helper storage for view functions
    address[] public vaults;
    mapping(address => address[]) public userVaultsWithoutKeyId;
    mapping(uint256 => address) public vaultByKeyId;

    enum StakeTimeOptions {
        Duration,
        EndTime
    }

    constructor(
        address _stakingToken,
        address _rewardToken,
        address _multiplier,
        address _penaltyFeeCalculator,
        address _vaultKeyContractAddress
    ) {
        owner = msg.sender;
        stakingToken = IERC20Metadata(_stakingToken);
        rewardsToken = IERC20Metadata(_rewardToken);
        rewardsMultiplier = IMultiplier(_multiplier);
        penaltyFeeCalculator = IPenaltyFee(_penaltyFeeCalculator);
        vaultKeyContract = IVaultKey(_vaultKeyContractAddress);
    }

    /* ========== VIEWS ========== */

    function getVaults() external view returns (address[] memory) {
        return vaults;
    }

    function getVaultsByUser(address _user) external view returns (address[] memory) {
        address[] memory vaultsWithoutKeyId = userVaultsWithoutKeyId[_user];
        uint256 keys = vaultKeyContract.balanceOf(_user);
        address[] memory userVaults = new address[](vaultsWithoutKeyId.length + keys);
        for (uint256 i = 0; i < vaultsWithoutKeyId.length; i++) {
            userVaults[i] = vaultsWithoutKeyId[i];
        }
        for (uint256 i = 0; i < keys; i++) {
            uint256 keyId = IERC721Enumerable(address(vaultKeyContract)).tokenOfOwnerByIndex(_user, i);
            address vault = vaultByKeyId[keyId];
            userVaults[i + vaultsWithoutKeyId.length] = vault;
        }
        return userVaults;
    }

    /**
     * Calculates how much rewards a user has earned up to current block, every time the user stakes/unstakes/withdraw.
     * We update "rewards[_vault]" with how much they are entitled to, up to current block.
     * Next time we calculate how much they earned since last update and accumulate on rewards[_vault].
     */
    function getUserRewards(address _vault) public view returns (uint256) {
        IMultiplier multiplier = IMultiplier(StakingVault(_vault).rewardsMultiplier());
        console.log("balanceOf[_valut]", balanceOf[_vault]);
        uint256 stakedAmount = multiplier.applyMultiplier(balanceOf[_vault], _vault);
        console.log("stakedAmount", stakedAmount);
        if (stakedAmount == 0) {
            return rewards[_vault];
        }
        uint256 lastTime = lastTimeRewardApplicableForUser(_vault);
        console.log("lastTime", lastTime);
        uint256 reward = rewardPerToken(lastTime);
        console.log("reward", reward);
        console.log("userRewardsPaid[_vault]", userRewardsPaid[_vault]);
        uint256 rewardsSinceLastUpdate = ((stakedAmount * (reward - userRewardsPaid[_vault])) / 1e18);
        console.log("rewardsSinceLastUpdate", rewardsSinceLastUpdate);
        return rewardsSinceLastUpdate + rewards[_vault];
    }

    function lastTimeRewardApplicable() public view returns (uint256) {
        return block.timestamp < endsAt ? block.timestamp : endsAt;
    }

    function lastTimeRewardApplicableForUser(address _vault) public view returns (uint256) {
        uint256 unstakeTimestamp = StakingVault(_vault).unstakeTimestamp();
        if (block.timestamp > unstakeTimestamp) {
            return unstakeTimestamp;
        }
        return block.timestamp < endsAt ? block.timestamp : endsAt;
    }

    function rewardPerToken(uint256 _atTimestamp) public view returns (uint256) {
        if (totalStaked == 0) {
            return previousRewardAccumulated;
        }

        uint256 howLongSinceLastTime = _atTimestamp < updatedAt ? 0 : _atTimestamp - updatedAt;
        console.log("howLongSinceLastTime", howLongSinceLastTime);
        console.log("rewardRatePerSec", rewardRatePerSec);
        console.log("totalWeightedStake", totalWeightedStake);
        console.log("previousRewardAccumulated", previousRewardAccumulated);
        return previousRewardAccumulated + ((rewardRatePerSec * howLongSinceLastTime * 1e18) / totalWeightedStake);
    }

    /* ========== MUTATIVE FUNCTIONS ========== */

    function mintKey(address _vault) external nonReentrant onlyBeneficiary(_vault) {
        vaultKeyContract.mintKey(msg.sender);
        uint256 vaultKeyId = vaultKeyContract.lastMintedKeyId(msg.sender);
        StakingVault(_vault).mintKey(vaultKeyId);
        // update the storage helpers
        vaultByKeyId[vaultKeyId] = _vault;
        uint256 length = userVaultsWithoutKeyId[msg.sender].length;
        uint256 index = 0;
        for (uint256 i = 0; i < userVaultsWithoutKeyId[msg.sender].length; i++) {
            if (userVaultsWithoutKeyId[msg.sender][i] == _vault) {
                index = i;
                break;
            }
        }
        userVaultsWithoutKeyId[msg.sender][index] = userVaultsWithoutKeyId[msg.sender][length - 1];
        userVaultsWithoutKeyId[msg.sender].pop();
    }

    function stake(
        uint256 _amount,
        StakeTimeOptions _stakeTimeOption,
        uint256 _unstakeTime,
        bool _mintKey
    ) external {
        uint256 _unstakeTimestamp = _stakeTimeOption == StakeTimeOptions.Duration
            ? block.timestamp + _unstakeTime
            : _unstakeTime;
        require(_amount > 0, "FlokiStakingPool::stake: amount = 0");
        require(_unstakeTimestamp <= endsAt, "FlokiStakingPool::stake: upToTimestamp > endsAt");
        StakingVault vault = new StakingVault(
            address(stakingToken),
            address(vaultKeyContract),
            address(rewardsMultiplier),
            address(penaltyFeeCalculator),
            msg.sender,
            _unstakeTimestamp
        );
        if (_mintKey) {
            vaultKeyContract.mintKey(msg.sender);
            uint256 vaultKeyId = vaultKeyContract.lastMintedKeyId(msg.sender);
            vault.mintKey(vaultKeyId);
            vaultByKeyId[vaultKeyId] = address(vault);
        } else {
            userVaultsWithoutKeyId[msg.sender].push(address(vault));
        }
        vaults.push(address(vault));
        stakingToken.safeTransferFrom(msg.sender, address(vault), _amount);
        updateVault(address(vault));
        emit Staked(address(vault), _amount);
    }

    function stakeInVault(address _vault, uint256 _amount) external {
        stakingToken.safeTransferFrom(msg.sender, _vault, _amount);
        updateVault(_vault);
        emit Staked(_vault, _amount);
    }

    function updateVault(address _vault) public nonReentrant inProgress updateReward(_vault) {
        uint256 stakedAmount = stakingToken.balanceOf(_vault) - balanceOf[_vault];
        if (stakedAmount == 0) return;
        IMultiplier multiplier = IMultiplier(StakingVault(_vault).rewardsMultiplier());
        uint256 currentStake = multiplier.applyMultiplier(balanceOf[_vault], _vault);
        balanceOf[_vault] += stakedAmount;
        uint256 newStake = multiplier.applyMultiplier(balanceOf[_vault], _vault);
        totalWeightedStake -= currentStake;
        totalWeightedStake += newStake;
        totalStaked += stakedAmount;
    }

    function unstake(address _vault, uint256 _amount)
        external
        nonReentrant
        onlyBeneficiary(_vault)
        updateReward(_vault)
    {
        require(_amount > 0, "FlokiStakingPool::unstake: amount = 0");
        StakingVault(_vault).unstake(_amount);
        uint256 unstakedAmount = balanceOf[_vault] - stakingToken.balanceOf(_vault);
        IMultiplier multiplier = IMultiplier(StakingVault(_vault).rewardsMultiplier());
        uint256 currentStake = multiplier.applyMultiplier(balanceOf[_vault], _vault);
        balanceOf[_vault] -= unstakedAmount;
        uint256 newStake = multiplier.applyMultiplier(balanceOf[_vault], _vault);
        totalWeightedStake -= currentStake;
        totalWeightedStake += newStake;
        totalStaked -= unstakedAmount;
        emit Unstaked(_vault, unstakedAmount);
    }

    function claimRewards(address _vault) external nonReentrant onlyBeneficiary(_vault) updateReward(_vault) {
        uint256 reward = rewards[_vault];
        if (reward > 0) {
            rewards[_vault] = 0;
            rewardsToken.safeTransfer(msg.sender, reward);
            emit RewardPaid(msg.sender, _vault, reward);
        }
    }

    function updateDuration(
        address _vault,
        StakeTimeOptions _stakeTimeOption,
        uint256 _newUnstakeTime
    ) external onlyBeneficiary(_vault) updateReward(_vault) {
        uint256 oldUnstakeTimestamp = StakingVault(_vault).unstakeTimestamp();
        uint256 _newUnstakeTimestamp = _stakeTimeOption == StakeTimeOptions.Duration
            ? oldUnstakeTimestamp + _newUnstakeTime
            : _newUnstakeTime;

        require(
            _newUnstakeTimestamp <= oldUnstakeTimestamp,
            "FlokiStakingPool::stake: upToTimestamp > oldUnstakeTimestamp"
        );
        require(_newUnstakeTimestamp <= endsAt, "FlokiStakingPool::stake: upToTimestamp > endsAt");
        StakingVault(_vault).updateDuration(_newUnstakeTimestamp);
        emit VaultDurationUpdated(_vault, oldUnstakeTimestamp, _newUnstakeTimestamp);
    }

    function upgradeRewardsMultiplier(address _vault) external onlyBeneficiary(_vault) updateReward(_vault) {
        address oldRewardsMultiplier = StakingVault(_vault).rewardsMultiplier();
        address newRewardsMultiplier = address(rewardsMultiplier);
        require(
            oldRewardsMultiplier != newRewardsMultiplier,
            "FlokiStakingPool::upgradeRewardsMultiplier: already upgraded"
        );
        StakingVault(_vault).upgradeRewardsMultiplier(newRewardsMultiplier);
        emit VaultRewardsMultiplierUpgraded(_vault, oldRewardsMultiplier, newRewardsMultiplier);
    }

    function upgradePenaltyFeeCalculator(address _vault) external onlyBeneficiary(_vault) updateReward(_vault) {
        address oldPenaltyFeeCalculator = StakingVault(_vault).penaltyFeeCalculator();
        address newPenaltyFeeCalculator = address(penaltyFeeCalculator);
        require(
            oldPenaltyFeeCalculator != newPenaltyFeeCalculator,
            "FlokiStakingPool::upgradePenaltyFeeCalculator: already upgraded"
        );
        StakingVault(_vault).upgradePenaltyFeeCalculator(newPenaltyFeeCalculator);
        emit VaultPenaltyFeeCalculatorUpgraded(_vault, oldPenaltyFeeCalculator, newPenaltyFeeCalculator);
    }

    /* ========== RESTRICTED FUNCTIONS ========== */

    function initialize(
        uint256 _amount,
        uint256 _duration,
        uint256 _startsAt
    ) external nonReentrant onlyOwner updateReward(address(0)) {
        require(_duration > 0, "FlokiStakingPool::initialize: _duration = 0");
        require(_startsAt > block.timestamp, "FlokiStakingPool::initialize: _startsAt must be in the future");
        duration = _duration;
        uint256 initialAmount = rewardsToken.balanceOf(address(this));
        rewardsToken.safeTransferFrom(msg.sender, address(this), _amount);
        uint256 actualAmount = rewardsToken.balanceOf(address(this)) - initialAmount;
        totalRewards = actualAmount;
        rewardRatePerSec = actualAmount / duration;
        require(rewardRatePerSec > 0, "FlokiStakingPool::updateRewardAmount: reward rate = 0");

        endsAt = _startsAt + duration;
        startsAt = _startsAt;
        updatedAt = _startsAt;
    }

    function startStaking() external onlyOwner {
        require(rewardRatePerSec > 0, "FlokiStakingPool::startStaking: reward rate = 0");
        require(!isInProgress, "FlokiStakingPool::startStaking: staking already started");
        isInProgress = true;
    }

    function pauseStaking() external onlyOwner {
        require(isInProgress, "FlokiStakingPool::pauseStaking: staking already paused");
        isInProgress = false;
    }

    // Added to support recovering LP Rewards from other systems such as BAL to be distributed to holders
    function recoverERC20(address tokenAddress, uint256 tokenAmount) external onlyOwner {
        require(tokenAddress != address(stakingToken), "Cannot withdraw the staking token");
        IERC20Metadata(tokenAddress).safeTransfer(owner, tokenAmount);
        emit Recovered(tokenAddress, tokenAmount);
    }

    function setStakingDuration(uint256 _duration) external onlyOwner {
        require(
            block.timestamp > endsAt,
            "Previous staking period must be complete before changing the duration for the new period"
        );
        endsAt = _duration;
        emit StakingDurationUpdated(endsAt);
    }

    function updateMultiplier(address _multiplier) external onlyOwner {
        rewardsMultiplier = IMultiplier(_multiplier);
    }

    function updatePenaltyFeeCalculator(address _penaltyFeeCalculator) external onlyOwner {
        penaltyFeeCalculator = IPenaltyFee(_penaltyFeeCalculator);
    }

    /* ========== MODIFIERS ========== */

    modifier inProgress() {
        require(isInProgress, "FlokiStakingPool::initialized: staking is paused");
        require(startsAt <= block.timestamp, "FlokiStakingPool::initialized: staking has not started yet");
        require(endsAt > block.timestamp, "FlokiStakingPool::notFinished: staking has finished");
        _;
    }

    modifier onlyBeneficiary(address _vault) {
        require(StakingVault(_vault).getBeneficiary() == msg.sender, "FlokiStakingPool::onlyBeneficiary:UNAUTHORIZED");
        _;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "FlokiStakingPool::onlyOwner: not authorized");
        _;
    }

    modifier updateReward(address _vault) {
        uint256 lastTime = lastTimeRewardApplicable();
        previousRewardAccumulated = rewardPerToken(lastTime);
        // console.log("lastTime", lastTime);

        updatedAt = lastTime;

        if (_vault != address(0)) {
            // uint256 rewardsWithMultiplier = rewardsMultiplier.applyMultiplier(previousRewardAccumulated, _vault);
            rewards[_vault] = getUserRewards(_vault);
            userRewardsPaid[_vault] = previousRewardAccumulated;
            // userRewardsPaid[_vault] += rewards[_vault];
            // console.log("rewardsWithMultiplier", rewardsWithMultiplier);
            // console.log("rewards[_vault]", rewards[_vault]);
        }

        _;
    }

    /* ========== EVENTS ========== */

    event RewardAdded(uint256 reward);
    event Staked(address indexed user, uint256 amount);
    event Unstaked(address indexed user, uint256 amount);
    event VaultDurationUpdated(address indexed user, uint256 oldUnstakeTimestamp, uint256 newUnstakeTimestamp);
    event VaultRewardsMultiplierUpgraded(
        address indexed user,
        address indexed oldRewardsMultiplier,
        address indexed newRewardsMultiplier
    );
    event VaultPenaltyFeeCalculatorUpgraded(
        address indexed user,
        address indexed oldPenaltyFeeCalculator,
        address indexed newPenaltyFeeCalculator
    );
    event RewardPaid(address indexed user, address indexed _vault, uint256 reward);
    event StakingDurationUpdated(uint256 newDuration);
    event Recovered(address token, uint256 amount);
}
