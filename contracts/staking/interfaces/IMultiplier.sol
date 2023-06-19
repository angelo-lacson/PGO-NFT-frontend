// SPDX-License-Identifier: MIT
pragma solidity ^0.8.4;

interface IMultiplier {
    /**
     * Applies a multiplier on the _amount, based on the _pool and _vault.
     * The multiplier is not necessarily a constant number, it can be a more complex factor.
     */
    function applyMultiplier(uint256 _amount, address _vault) external view returns (uint256);

    function getMultiplier(address _vault) external view returns (uint256);
}
