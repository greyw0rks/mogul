// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {DistrictMogul} from "../DistrictMogul.sol";

contract DistrictRentFixture is DistrictMogul {
    function setProperty(uint256 id, uint8 tile, uint8 owner, uint8 level) external {
        games[id].owners[tile] = owner;
        games[id].levels[tile] = level;
    }

    function setRollPosition(uint256 id, uint8 position) external {
        Match storage game = games[id];
        game.positions[game.turn] = position;
    }
}
