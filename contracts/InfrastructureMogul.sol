// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE} from "@fhevm/solidity/lib/FHE.sol";
import {CityMogul} from "./CityMogul.sol";
import {InfrastructureLedger} from "./InfrastructureLedger.sol";

contract InfrastructureMogul is CityMogul {
    InfrastructureLedger public immutable protectionLedger = new InfrastructureLedger();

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
        protectionLedger.recordPayment(id, work.tile, work.recipient, game.turns / 4 + 1);
    }

    function _award(uint256 id, Match storage game, uint8 tile, uint8 seat) internal override {
        protectionLedger.clearPolicy(id, tile);
        super._award(id, game, tile, seat);
    }

    function _market(uint256 id) internal view override returns (Market memory) {
        return protectionLedger.currentMarket(id, games[id].turns / 4 + 1);
    }

    function _marketForTile(uint256 id, uint8 tile) internal view override returns (Market memory) {
        (uint16 values, uint16 rent) = protectionLedger.tileRates(id, tile, games[id].turns / 4 + 1);
        return Market(1, tile / 6, 0, values, rent);
    }

    function _onVerifiedRoll(uint256 id, Match storage game, uint32 sample) internal override {
        protectionLedger.announce(id, game.turns / 4 + 1, sample);
    }
}
