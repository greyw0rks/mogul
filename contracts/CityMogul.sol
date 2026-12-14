// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {MarketMogul} from "./MarketMogul.sol";

contract CityPrices {
    bytes private constant MANHATTAN_PRICES = hex"00000154018601d602170000028502c103070000036603c0040b0000047404b5051e0000055a059b05e60000066306ae";
    bytes private constant TOKYO_PRICES = hex"00000145019501c20208000002b202df03250000039803d404240000048d04fb05370000058c05cd05fa0000066806c7";

    function price(uint8 city, uint8 tile) external pure returns (uint32) {
        bytes memory prices = city == 1 ? MANHATTAN_PRICES : TOKYO_PRICES;
        uint256 offset = uint256(tile) * 2;
        return uint32(uint8(prices[offset])) * 256 + uint8(prices[offset + 1]);
    }
}

contract CityMogul is MarketMogul {
    CityPrices private immutable cityPrices = new CityPrices();

    mapping(uint256 => uint8) private matchCities;
    event CitySelected(uint256 indexed gameId, uint8 indexed city);

    function createCityMatch(uint8 city) external returns (uint256) {
        _selectCity(city);
        return _createMatch();
    }

    function createCityQuickMatch(uint8 city, address[3] calldata bots) external returns (uint256) {
        _selectCity(city);
        return _createQuickMatch(bots);
    }

    function _selectCity(uint8 city) private {
        if (city > 2) revert InvalidAction();
        uint256 id = matchCount + 1;
        matchCities[id] = city;
        emit CitySelected(id, city);
    }

    function cityOf(uint256 id) external view returns (uint8) {
        _game(id);
        return matchCities[id];
    }

    function basePriceForRoom(uint256 id, uint8 tile) external view returns (uint32) {
        _game(id);
        return _basePrice(id, tile);
    }

    function cityTilePrice(uint8 city, uint8 tile) public view returns (uint32) {
        if (city > 2 || tile >= 24) revert InvalidAction();
        if (city == 0) return tilePrice(tile);
        return cityPrices.price(city, tile);
    }

    function _basePrice(uint256 id, uint8 tile) internal view virtual override returns (uint32) {
        return cityTilePrice(matchCities[id], tile);
    }
}
