// SPDX-License-Identifier: MIT
pragma solidity ^0.8.4;

interface IStakingVault {
    function getDuration() external view returns (uint256);

    function stakingPool() external view returns (address);

    function rewardsMultiplier() external view returns (address);

    function penaltyFeeCalculator() external view returns (address);

    function vaultKeyId() external view returns (uint256);
}
