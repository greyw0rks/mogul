// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

library RelayContext {
    function sender(address game) internal view returns (address actor) {
        actor = msg.sender;
        (bool ok, bytes memory response) = game.staticcall(abi.encodeWithSignature("matchRelay()"));
        if (ok && response.length == 32 && abi.decode(response,(address)) == actor) {
            assembly ("memory-safe") { actor := shr(96, calldataload(sub(calldatasize(), 20))) }
        }
    }
}
