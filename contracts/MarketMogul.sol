// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {LendingMogul} from "./LendingMogul.sol";

contract MarketMogul is LendingMogul {
    uint16 internal constant BASE = 10_000;

    struct Market {
        uint8 round;
        uint8 district;
        uint8 eventType;
        uint16 valueBps;
        uint16 rentBps;
    }

    mapping(uint256 => Market) private markets;

    event MarketChanged(uint256 indexed gameId, uint8 indexed round, uint8 indexed district, uint8 eventType, uint16 valueBps, uint16 rentBps);

    function viewMarket(uint256 id) external view returns (Market memory) {
        _game(id);
        return _market(id);
    }

    function quoteProperty(uint256 id, uint8 tile) external view returns (uint32 price, uint32 value, uint32 rent) {
        Match storage game = _game(id);
        if (tile >= 24) revert InvalidAction();
        uint8 level = game.levels[tile];
        return (_purchasePrice(id, tile), _propertyValue(id, tile, level), _rent(id, tile, level));
    }

    function _onVerifiedRoll(uint256 id, Match storage game, uint32 sample) internal virtual override {
        uint8 round = uint8(game.turns / 4 + 1);
        Market memory previous = markets[id];
        if (previous.round == round) return;

        uint8 district = uint8(sample & 3);
        uint8 eventType = uint8((sample >> 16) & 3);
        if (previous.round != 0 && previous.district == district && previous.eventType == eventType) {
            eventType = (eventType + 1) % 4;
        }

        (uint16 valueBps, uint16 rentBps) = _rates(eventType);
        markets[id] = Market(round, district, eventType, valueBps, rentBps);
        emit MarketChanged(id, round, district, eventType, valueBps, rentBps);
    }

    function _rates(uint8 eventType) internal pure returns (uint16 valueBps, uint16 rentBps) {
        if (eventType == 0) return (12_000, 12_500);
        if (eventType == 1) return (8_500, 8_000);
        if (eventType == 2) return (11_500, 12_000);
        return (8_000, 7_500);
    }

    function _market(uint256 id) internal view virtual returns (Market memory) {
        return markets[id];
    }

    function _marketForTile(uint256 id, uint8) internal view virtual returns (Market memory) {
        return _market(id);
    }

    function _purchasePrice(uint256 id, uint8 tile) internal view override returns (uint32) {
        return _adjustValue(id, tile, _basePrice(id, tile));
    }

    function _propertyValue(uint256 id, uint8 tile, uint8 level) internal view override returns (uint32) {
        return _adjustValue(id, tile, super._propertyValue(id, tile, level));
    }

    function _rent(uint256 id, uint8 tile, uint8 level) internal view virtual override returns (uint32) {
        Market memory market = _marketForTile(id, tile);
        uint32 baseRent = super._rent(id, tile, level);
        return market.round != 0 && tile / 6 == market.district ? baseRent * market.rentBps / BASE : baseRent;
    }

    function _adjustValue(uint256 id, uint8 tile, uint32 baseValue) private view returns (uint32) {
        Market memory market = _marketForTile(id, tile);
        return market.round != 0 && tile / 6 == market.district ? baseValue * market.valueBps / BASE : baseValue;
    }
}
