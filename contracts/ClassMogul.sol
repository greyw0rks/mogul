// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {DistrictMogul} from "./DistrictMogul.sol";

contract ClassMogul is DistrictMogul {
    enum PropertyClass { None, Residential, Commercial, Industrial }

    function propertyClass(uint8 tile) public pure returns (PropertyClass) {
        if (tilePrice(tile) == 0) return PropertyClass.None;
        unchecked { return PropertyClass((tile - 1) % 3 + 1); }
    }

    function _basePrice(uint256 id, uint8 tile) internal view override returns (uint32) {
        uint32 cityPrice = super._basePrice(id, tile);
        PropertyClass kind = propertyClass(tile);
        // City prices come from bounded board tables.
        unchecked {
            if (kind == PropertyClass.Residential) return cityPrice * 90 / 100;
            if (kind == PropertyClass.Industrial) return cityPrice * 115 / 100;
            return cityPrice;
        }
    }

    function _baseRent(uint256 id, uint8 tile) internal view override returns (uint32) {
        PropertyClass kind = propertyClass(tile);
        uint32 rate = kind == PropertyClass.Residential ? 16 : kind == PropertyClass.Industrial ? 24 : 20;
        unchecked { return _basePrice(id, tile) * rate / 100; }
    }
}
