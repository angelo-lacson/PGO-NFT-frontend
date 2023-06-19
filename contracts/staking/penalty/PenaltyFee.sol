// SPDX-License-Identifier: MIT
pragma solidity ^0.8.4;

import { IMultiplier } from "../interfaces/IMultiplier.sol";
import { IPenaltyFee } from "../interfaces/IPenaltyFee.sol";
import { IStakingPool } from "../interfaces/IStakingPool.sol";
import { IStakingVault } from "../interfaces/IStakingVault.sol";

contract PenaltyFee is IPenaltyFee {
    uint256 public immutable penaltyBasis; // e.g. 1000 = 10%
    uint256 public constant MULTIPLIER_BASIS = 1e4;
    address public owner;

    constructor(uint256 _penaltyBasis) {
        owner = msg.sender;
        penaltyBasis = _penaltyBasis;
    }

    function calculate(address _vault, uint256 _amount) external view override returns (uint256) {
        address rewardsMultiplier = IStakingVault(_vault).rewardsMultiplier();
        uint256 penaltyWithMultiplier = IMultiplier(rewardsMultiplier).applyMultiplier(penaltyBasis, _vault);
        return (_amount * penaltyWithMultiplier) / MULTIPLIER_BASIS;
    }
}
