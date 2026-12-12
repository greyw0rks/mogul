// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Impl} from "@fhevm/solidity/lib/Impl.sol";
import {ClassMogul} from "./ClassMogul.sol";

contract DevelopmentMogul is ClassMogul {
    address public immutable matchRelay;

    constructor(address relay) {
        matchRelay = relay;
    }

    function _actor() internal view override returns (address sender) {
        sender = msg.sender;
        if (sender == matchRelay) {
            assembly ("memory-safe") { sender := shr(96, calldataload(sub(calldatasize(), 20))) }
        }
    }

    function revealPrivate(uint256, uint8, uint256, bytes32 handle, address delegate) external {
        // The match relay checks the signed room, handle owner, and recipient.
        if (msg.sender != matchRelay) revert Forbidden();
        Impl.allow(handle, delegate);
    }

    // The low nibble stores total upgrades. The high nibble counts rent upgrades.
    function upgrade(uint256 id, uint8 tile) external override {
        _develop(id, tile, false);
    }

    function develop(uint256 id, uint8 tile, bool rentFocused) external {
        _develop(id, tile, rentFocused);
    }

    function _develop(uint256 id, uint8 tile, bool rentFocused) private {
        Match storage game = _active(id, Phase.Manage);
        unchecked {
            if (tile >= 24 || game.owners[tile] != game.turn + 1) revert InvalidAction();
            uint8 level = game.levels[tile] & 15;
            if (level >= 4) revert InvalidAction();
            uint32 cost = (_basePrice(id, tile) / 2) * (level + 1);
            _check(id, game, Job.Upgrade, tile, rentFocused ? 17 : 1, cost, 0);
        }
    }

    function _recordDevelopment(uint256 id, Match storage game, Pending memory work) internal override {
        uint8 developed;
        unchecked { developed = game.levels[work.tile] + work.recipient; }
        game.levels[work.tile] = developed;
        emit Developed(id, work.tile, developed & 15);
    }

    // Board rates are bounded by the city tables. Each tile has at most four
    // upgrades, and the number of rent upgrades can never exceed the total.
    function _developedValue(uint32 price, uint8 developed) internal pure override returns (uint32) {
        unchecked {
            uint32 level = developed & 15;
            uint32 rentalUpgrades = developed >> 4;
            return price + price * (level * 3 - rentalUpgrades * 2) / 4;
        }
    }

    function _developedRent(uint32 rent, uint8 developed) internal pure override returns (uint32) {
        unchecked {
            uint32 level = developed & 15;
            uint32 rentalUpgrades = developed >> 4;
            return rent + rent * (level + rentalUpgrades) / 2;
        }
    }
}
