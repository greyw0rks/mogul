// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE} from "@fhevm/solidity/lib/FHE.sol";
import {WorldMogul} from "./WorldMogul.sol";
import {ProtectionLedger} from "./ProtectionLedger.sol";

contract ProtectedMogul is WorldMogul {
    ProtectionLedger public immutable protectionLedger = new ProtectionLedger();

    function applyProtection(uint256 id, uint8 tile, uint8 action, uint32 amount) external {
        if (msg.sender != address(protectionLedger)) revert Forbidden();
        Match storage game = games[id];
        if (action == 1) {
            _balance(game, game.turn + 1, FHE.add(game.balances[game.turn], amount));
        } else {
            _check(id, game, Job.PropertyService, tile, action, amount, 0);
        }
    }

    function _finishPropertyService(uint256 id, Match storage game, Pending memory work) internal override {
        protectionLedger.recordPayment(id, work.tile, work.recipient, uint8(game.turns / 4 + 1));
    }

    function _award(uint256 id, Match storage game, uint8 tile, uint8 seat) internal override {
        // Insurance belongs to the owner. Any work paid for stays with the property.
        protectionLedger.clearPolicy(id, tile);
        super._award(id, game, tile, seat);
    }

    function _marketForTile(uint256 id, uint8 tile) internal view override returns (Market memory market) {
        market = _market(id);
        if (market.round != 0 &&
            protectionLedger.repaired(id, tile, market.round)) delete market;
    }

    function _onVerifiedRoll(uint256 id, Match storage game, uint32 sample) internal override {
        uint8 round = uint8(game.turns / 4 + 1);
        if (round == 1 || round > ROUNDS - 3 || forecasts[id].length != 0) return;
        uint32 hazard = protectionLedger.hazardSample(id, round, sample);
        if (hazard == 0) return;
        uint8 district = uint8(hazard);
        uint8 kind = uint8(hazard >> 16);
        uint16 values = kind == 1 ? 8500 : 8000;
        uint16 rent = kind == 1 ? 8000 : 7500;
        forecasts[id].push(Market(round, district, kind, values, rent));
        emit DistrictForecast(id, round, district, kind, values, rent);
    }
}
