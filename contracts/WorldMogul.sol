// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {CityMogul} from "./CityMogul.sol";

contract WorldMogul is CityMogul {
    // Each record keeps the warning round and the full-impact rates.
    mapping(uint256 => Market[]) internal forecasts;
    event DistrictForecast(uint256 indexed gameId, uint8 indexed warningRound, uint8 indexed district, uint8 eventType, uint16 valueBps, uint16 rentBps);

    function viewWorld(uint256 id) external view returns (Market[] memory) {
        _game(id);
        return forecasts[id];
    }

    function _onVerifiedRoll(uint256 id, Match storage game, uint32 sample) internal virtual override {
        uint8 round = uint8(game.turns / 4 + 1);
        // Leave time for the impact and both recovery rounds before scoring.
        if (round > ROUNDS - 3) return;
        Market[] storage history = forecasts[id];
        uint8 district = uint8(sample & 3);
        uint8 eventType = uint8((sample >> 16) & 3);
        if (history.length != 0) {
            Market storage previous = history[history.length - 1];
            if (round < previous.round + 4) return;
            if (district == previous.district && eventType == previous.eventType) eventType = (eventType + 1) % 4;
        }
        (uint16 valueBps, uint16 rentBps) = _rates(eventType);
        history.push(Market(round, district, eventType, valueBps, rentBps));
        emit DistrictForecast(id, round, district, eventType, valueBps, rentBps);
    }

    function _market(uint256 id) internal view override returns (Market memory active) {
        Market[] storage history = forecasts[id];
        if (history.length == 0) return active;
        Market storage forecast = history[history.length - 1];
        uint8 round = uint8(_game(id).turns / 4 + 1);
        uint8 elapsed = round - forecast.round;
        if (elapsed == 0 || elapsed >= 4) return active;
        uint16 denominator = uint16(1 << (elapsed - 1));
        uint16 baseline = BASE * (denominator - 1);
        return Market(round, forecast.district, forecast.eventType,
            (forecast.valueBps + baseline) / denominator, (forecast.rentBps + baseline) / denominator);
    }
}
