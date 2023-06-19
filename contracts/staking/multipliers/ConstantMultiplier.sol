// SPDX-License-Identifier: MIT
pragma solidity ^0.8.4;

import { IMultiplier } from "../interfaces/IMultiplier.sol";
import { IStakingPool } from "../interfaces/IStakingPool.sol";
import { IStakingVault } from "../interfaces/IStakingVault.sol";

contract ConstantMultiplier is IMultiplier {
    struct AmountGroup {
        uint256 threshold;
        uint256 multiplier;
    }

    struct DurationGroup {
        uint256 threshold;
        uint256 multiplier;
    }

    address public owner;

    // Groups of multipliers
    AmountGroup[] public amountGroups;
    DurationGroup[] public durationGroups;

    uint256 public constant MULTIPLIER_BASIS = 1e4;

    constructor() {
        owner = msg.sender;
    }

    //

    function applyMultiplier(uint256 _amount, address _vault) external view override returns (uint256) {
        uint256 multiplier = getMultiplier(_vault);
        return (_amount * multiplier) / MULTIPLIER_BASIS;
    }

    function getDurationMultiplier(uint256 _duration) public view returns (uint256) {
        uint256 multiplier = MULTIPLIER_BASIS;
        for (uint256 i = 0; i < durationGroups.length; i++) {
            DurationGroup memory group = durationGroups[i];
            if (_duration >= group.threshold && group.multiplier > multiplier) {
                multiplier = group.multiplier;
            }
        }
        return multiplier;
    }

    function getAmountGroups() external view returns (AmountGroup[] memory) {
        return amountGroups;
    }

    function getDurationGroups() external view returns (DurationGroup[] memory) {
        return durationGroups;
    }

    function getAmountMultiplier(uint256 amount) public view returns (uint256) {
        uint256 multiplier = MULTIPLIER_BASIS;
        for (uint256 i = 0; i < amountGroups.length; i++) {
            AmountGroup memory group = amountGroups[i];
            if (amount >= group.threshold && group.multiplier > multiplier) {
                multiplier = group.multiplier;
            }
        }
        return multiplier;
    }

    function getMultiplier(address _vault) public view override returns (uint256) {
        address pool = IStakingVault(_vault).stakingPool();
        uint256 stakedAmount = IStakingPool(pool).balanceOf(_vault);
        uint256 stakedDuration = IStakingVault(_vault).getDuration();
        return getMultiplierForAmountAndDuration(stakedAmount, stakedDuration);
    }

    function getMultiplierForAmountAndDuration(uint256 amount, uint256 duration) public view returns (uint256) {
        return (getAmountMultiplier(amount) * getDurationMultiplier(duration)) / MULTIPLIER_BASIS;
    }

    /**
     * Set multipliers for different amount thresholds.
     */
    function setAmountGroups(AmountGroup[] calldata _groups) external onlyOwner {
        require(amountGroups.length == 0, "SimpleRewardsMultiplier::setAmountGroups: already set");
        for (uint256 i = 0; i < _groups.length; i++) {
            AmountGroup memory group = _groups[i];
            require(group.threshold > 0, "SimpleRewardsMultiplier::setAmountGroups: threshold = 0");
            require(group.multiplier > 0, "SimpleRewardsMultiplier::setAmountGroups: multiplier = 0");
            amountGroups.push(group);
        }
    }

    /**
     * Set multipliers for different duration thresholds.
     */
    function setDurationGroups(DurationGroup[] calldata _groups) external onlyOwner {
        require(durationGroups.length == 0, "SimpleRewardsMultiplier::setDurationGroups: already set");
        for (uint256 i = 0; i < _groups.length; i++) {
            DurationGroup memory group = _groups[i];
            require(group.threshold > 0, "SimpleRewardsMultiplier::setDurationGroups: threshold = 0");
            require(group.multiplier > 0, "SimpleRewardsMultiplier::setDurationGroups: multiplier = 0");
            durationGroups.push(group);
        }
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "SimpleRewardsMultiplier::onlyOwner: not authorized");
        _;
    }
}
