// SPDX-License-Identifier: MIT
pragma solidity ^0.8.4;

import { IMultiplier } from "../interfaces/IMultiplier.sol";
import { IPenaltyFee } from "../interfaces/IPenaltyFee.sol";

interface IStakingPool {
    function balanceOf(address _user) external view returns (uint256);

    function rewardsMultiplier() external view returns (IMultiplier);

    function penaltyFeeCalculator() external view returns (IPenaltyFee);
}
