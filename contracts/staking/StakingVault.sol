// SPDX-License-Identifier: MIT
pragma solidity 0.8.4;

import { IPenaltyFee } from "./interfaces/IPenaltyFee.sol";
import { IStakingPool } from "./interfaces/IStakingPool.sol";
import { IStakingVault } from "./interfaces/IStakingVault.sol";
import { IVaultKey } from "../common/interfaces/IVaultKey.sol";
import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

contract StakingVault is IStakingVault {
    using SafeERC20 for IERC20;

    address public immutable override stakingPool;
    IVaultKey public immutable vaultKeyContract;
    address public immutable stakingToken;
    address public override rewardsMultiplier;
    address public override penaltyFeeCalculator;

    uint256 public override vaultKeyId;
    bool public hasMintedKey;

    uint256 public immutable createdAt;
    address public immutable createdBy;
    uint256 public unstakeTimestamp;

    address public immutable BURN_ADDRESS = 0x000000000000000000000000000000000000dEaD;

    event UpgradedRewardsMultiplier(address indexed oldMultiplier, address indexed newMultiplier);
    event UpgradedPenaltyFeeCalculator(address indexed oldPenaltyFee, address indexed newPenaltyFee);

    constructor(
        address _stakingToken,
        address _vaultKeyContract,
        address _rewardsMultiplier,
        address _penaltyFeeCalculator,
        address _createdBy,
        uint256 _unstakeTimestamp
    ) {
        stakingPool = msg.sender;
        vaultKeyContract = IVaultKey(_vaultKeyContract);
        rewardsMultiplier = _rewardsMultiplier;
        penaltyFeeCalculator = _penaltyFeeCalculator;
        stakingToken = _stakingToken;
        createdAt = block.timestamp;
        createdBy = _createdBy;
        unstakeTimestamp = _unstakeTimestamp;
    }

    function getDuration() external view override returns (uint256) {
        return unstakeTimestamp - createdAt;
    }

    function getBeneficiary() public view returns (address) {
        if (hasMintedKey) return vaultKeyContract.ownerOf(vaultKeyId);
        return createdBy;
    }

    function mintKey(uint256 _vaultKeyId) external onlyFromPool {
        require(!hasMintedKey, "StakingVault:mintKey:KEY_ALREADY_MINTED");
        hasMintedKey = true;
        vaultKeyId = _vaultKeyId;
    }

    function unstake(uint256 _amount) external onlyFromPool {
        address beneficiary = getBeneficiary();
        if (block.timestamp < unstakeTimestamp) {
            uint256 penaltyFee = IPenaltyFee(penaltyFeeCalculator).calculate(address(this), _amount);
            IERC20(stakingToken).safeTransfer(BURN_ADDRESS, penaltyFee);
            _amount -= penaltyFee;
        }
        IERC20(stakingToken).safeTransfer(beneficiary, _amount);
    }

    function updateDuration(uint256 _unstakeTimestamp) external onlyFromPool {
        require(unstakeTimestamp < _unstakeTimestamp, "StakingVault:updateDuration:INVALID_TIMESTAMP");
        unstakeTimestamp = _unstakeTimestamp;
    }

    function upgradeRewardsMultiplier(address _newMultiplier) external onlyFromPool {
        emit UpgradedRewardsMultiplier(rewardsMultiplier, _newMultiplier);
        rewardsMultiplier = _newMultiplier;
    }

    function upgradePenaltyFeeCalculator(address _newPenaltyFee) external onlyFromPool {
        emit UpgradedPenaltyFeeCalculator(penaltyFeeCalculator, _newPenaltyFee);
        penaltyFeeCalculator = _newPenaltyFee;
    }

    modifier onlyFromPool() {
        require(stakingPool == msg.sender, "StakingVault:onlyFromPool:UNAUTHORIZED");
        _;
    }
}
