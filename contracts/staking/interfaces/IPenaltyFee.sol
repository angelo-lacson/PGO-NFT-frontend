// SPDX-License-Identifier: MIT
pragma solidity ^0.8.4;

interface IPenaltyFee {
    /**
     * Calculates the penalty fee for the given _amount for a specific _vault.
     */
    function calculate(address _vault, uint256 _amount) external view returns (uint256);
}
