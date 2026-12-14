// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {DevelopmentMogul} from "./DevelopmentMogul.sol";

contract SurvivalMogul is DevelopmentMogul {
    constructor(address relay) DevelopmentMogul(relay) {}

    function _lastStanding() internal pure override returns (bool) {
        return true;
    }

    function scoreNext(uint256) external pure override {
        revert InvalidAction();
    }
}
