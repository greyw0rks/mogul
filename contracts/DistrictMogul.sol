// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TradeMogul} from "./TradeMogul.sol";

contract DistrictMogul is TradeMogul {
    uint16 private constant COMPLETION_BPS = 2500;

    function districtRentBonuses(uint256 id) external view returns (uint16[4] memory bonuses) {
        Match storage game = _game(id);
        for (uint8 district; district < 4; ++district) {
            if (_districtOwner(game, district) != 0) bonuses[district] = COMPLETION_BPS;
        }
    }

    function _rent(uint256 id, uint8 tile, uint8 level) internal view override returns (uint32) {
        uint32 rent = super._rent(id, tile, level);
        if (rent != 0 && _districtOwner(games[id], tile / 6) != 0) {
            rent += rent * COMPLETION_BPS / 10_000;
        }
        return rent;
    }

    function _districtOwner(Match storage game, uint8 district) private view returns (uint8 owner) {
        uint8 start = district * 6;
        for (uint8 tile = start; tile < start + 6; ++tile) {
            if (tilePrice(tile) == 0) continue;
            uint8 holder = game.owners[tile];
            if (holder == 0 || (owner != 0 && holder != owner)) return 0;
            owner = holder;
        }
        if (owner != 0 && game.bankrupt[owner - 1]) return 0;
    }
}
