// SPDX-License-Identifier: MIT
pragma solidity 0.8.4;

import { AccessControlEnumerable } from "@openzeppelin/contracts/access/AccessControlEnumerable.sol";
import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract FlokiRewardToken is ERC20, AccessControlEnumerable {
    constructor() ERC20("Floki Staking", "xFLOKI") {
        _setupRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _mint(msg.sender, 1000000000000 * 1e18);
    }

    function mint(uint256 amount) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _mint(msg.sender, amount);
    }
}
