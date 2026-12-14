// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Impl} from "@fhevm/solidity/lib/Impl.sol";
import {Mogul} from "./Mogul.sol";

interface ICompetitiveRelay {
    function registerSeatedKey(uint256 room, address player, address delegate) external;
}

abstract contract CompetitiveMogul is Mogul {
    address public immutable matchRelay;
    mapping(uint256 => mapping(address => address)) public entryDelegate;

    constructor(address relay) {
        matchRelay = relay;
    }

    function _fixedTurnClock() internal view override returns (bool) {
        return matchRelay != address(0);
    }

    function _turnTime() internal view override returns (uint64) {
        return matchRelay == address(0) ? super._turnTime() : 120;
    }

    function _actor() internal view override returns (address sender) {
        sender = msg.sender;
        if (sender == matchRelay) {
            assembly ("memory-safe") { sender := shr(96, calldataload(sub(calldatasize(), 20))) }
        }
    }

    function _recordEntry(uint256 scope, address player, address delegate) internal {
        if (matchRelay != address(0) && (delegate == address(0) || player == matchRelay)) revert InvalidAction();
        entryDelegate[scope][player] = delegate;
    }

    function _registerSeat(uint256 scope, uint256 room, address player) internal {
        if (matchRelay != address(0)) {
            ICompetitiveRelay(matchRelay).registerSeatedKey(room, player, entryDelegate[scope][player]);
        }
    }

    function revealPrivate(uint256, uint8, uint256, bytes32 handle, address delegate) external {
        if (msg.sender != matchRelay) revert Forbidden();
        Impl.allow(handle, delegate);
    }
}
