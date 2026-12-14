// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {RelayContext} from "./RelayContext.sol";

import {IProtectionGame, ProtectionLedger} from "./ProtectionLedger.sol";
import {MarketMogul} from "./MarketMogul.sol";

contract InfrastructureLedger is ProtectionLedger {
    struct Project {
        uint8 sponsor;
        uint32 opensRound;
    }

    uint16 private constant BASE = 10_000;
    uint32 public constant DISTRICT_COST = 300;
    uint8 private constant INFRASTRUCTURE_ACTION = 3;
    mapping(uint256 => Project[4]) private projects;
    mapping(uint256 => MarketMogul.Market) private warnings;
    event DistrictFunded(uint256 indexed gameId, uint8 indexed district, uint8 indexed sponsor, uint32 opensRound);
    event DistrictForecast(uint256 indexed gameId, uint8 indexed warningRound, uint8 indexed district, uint8 eventType, uint16 valueBps, uint16 rentBps);

    function fundDistrict(uint256 id, uint8 district) external {
        IProtectionGame matchGame = IProtectionGame(game);
        IProtectionGame.Board memory board = matchGame.viewMatch(id);
        uint8 seat = board.turn;
        if (board.players[seat - 1] != msg.sender && board.players[seat - 1] != RelayContext.sender(address(game))) revert Forbidden();
        (uint8 pending,) = matchGame.pendingJob(id);
        if (district >= 4 || pending != 0 || board.phase < 1 || board.phase > 3 ||
            board.bankrupt[seat - 1] || block.timestamp > board.deadline ||
            projects[id][district].opensRound != 0) revert InvalidAction();

        uint8 first = district * 6;
        for (uint8 tile = first; tile < first + 6; ++tile) {
            if (board.owners[tile] == seat) {
                matchGame.applyProtection(id, district, INFRASTRUCTURE_ACTION, DISTRICT_COST);
                return;
            }
        }
        revert Forbidden();
    }

    function recordPayment(uint256 id, uint8 tile, uint8 action, uint32 round) public override onlyGame {
        if (action != INFRASTRUCTURE_ACTION) {
            super.recordPayment(id, tile, action, round);
            return;
        }
        uint8 seat = IProtectionGame(game).viewMatch(id).turn;
        projects[id][tile] = Project(seat, round + 1);
        emit DistrictFunded(id, tile, seat, round + 1);
    }

    function announce(uint256 id, uint32 round, uint32 sample) external onlyGame {
        if (round < 2 || round > 5 || warnings[id].round != 0) return;
        uint32 hazard = hazardSample(id, round, sample);
        if (hazard == 0) return;
        uint8 district = uint8(hazard);
        uint8 kind = uint8(hazard >> 16);
        uint16 values = kind == 1 ? 8500 : 8000;
        uint16 rent = kind == 1 ? 8000 : 7500;
        warnings[id] = MarketMogul.Market(uint8(round), district, kind, values, rent);
        emit DistrictForecast(id, uint8(round), district, kind, values, rent);
    }

    function currentMarket(uint256 id, uint32 round) public view returns (MarketMogul.Market memory active) {
        MarketMogul.Market storage forecast = warnings[id];
        if (forecast.round == 0 || round <= forecast.round || round >= forecast.round + 4) return active;
        uint16 denominator = uint16(1 << (round - forecast.round - 1));
        uint16 baseline = BASE * (denominator - 1);
        return MarketMogul.Market(uint8(round), forecast.district, forecast.eventType,
            (forecast.valueBps + baseline) / denominator, (forecast.rentBps + baseline) / denominator);
    }

    function districtState(uint256 id) external view returns (MarketMogul.Market memory warning, Project[4] memory upgrades) {
        return (warnings[id], projects[id]);
    }

    function tileRates(uint256 id, uint8 tile, uint32 round) external view returns (uint16 values, uint16 rent) {
        uint8 district = tile / 6;
        MarketMogul.Market memory hazard = currentMarket(id, round);
        values = BASE;
        rent = BASE;
        if (hazard.round != 0 && hazard.district == district && !repaired(id, tile, round)) {
            values = hazard.valueBps;
            rent = hazard.rentBps;
        }
        uint32 opens = projects[id][district].opensRound;
        if (opens != 0 && round >= opens) {
            values = uint16(uint32(values) * 11 / 10);
            rent = uint16(uint32(rent) * 115 / 100);
        }
    }
}
