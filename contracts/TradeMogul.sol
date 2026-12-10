// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {InfrastructureMogul} from "./InfrastructureMogul.sol";
import {BundleLedger} from "./BundleLedger.sol";

contract TradeMogul is InfrastructureMogul {
    BundleLedger public bundleLedger;
    address private immutable installer = msg.sender;

    function configureBundleLedger(BundleLedger ledger) external {
        if (msg.sender != installer || address(bundleLedger) != address(0)) revert Forbidden();
        if (address(ledger.game()) != address(this)) revert InvalidAction();
        bundleLedger = ledger;
    }

    function submitBundle(uint256 room, uint24 bundle, uint8 buyer, uint256 previous, externalEuint32 input, bytes calldata proof) external {
        euint32 price = _readInput(input, proof);
        (uint8 seller, uint8 taker, uint24 assets) = bundleLedger.record(room, bundle, buyer, previous, msg.sender, FHE.toBytes32(price));
        _checkCollateral(room, seller, assets);
        Match storage game = games[room];
        FHE.allowThis(price);
        FHE.allow(price, game.players[seller - 1]);
        FHE.allow(price, game.players[taker - 1]);
    }

    function acceptBundle(uint256 id) external {
        BundleLedger.Offer memory offer = bundleLedger.beginSettlement(id, msg.sender);
        _checkCollateral(offer.room, offer.seller, offer.bundle);
        Match storage game = games[offer.room];
        euint32 price = euint32.wrap(offer.price);
        ebool approved = FHE.and(FHE.gt(price, 0), FHE.ge(game.balances[offer.buyer - 1], price));
        FHE.makePubliclyDecryptable(approved);
        _request(offer.room, game, Job.Trade, FHE.toBytes32(approved), 0, offer.seller, 0, id);
    }

    function _settleTrade(uint256 room, Match storage game, Pending memory work, bool approved) internal override {
        BundleLedger.Offer memory offer = bundleLedger.finish(work.offerId, approved);
        if (!approved) return;
        _transfer(game, offer.buyer, offer.seller, euint32.wrap(offer.price));
        for (uint8 tile; tile < 24; ++tile) {
            if ((offer.bundle & (uint24(1) << tile)) != 0) _award(room, game, tile, offer.buyer);
        }
    }

    function _checkCollateral(uint256 room, uint8 seller, uint24 bundle) private view {
        for (uint8 tile; tile < 24; ++tile) {
            if ((bundle & (uint24(1) << tile)) != 0 && !_canTrade(room, tile, seller)) revert InvalidAction();
        }
    }

    // Earlier deployments keep their original single-property offer API.
    function propose(uint256, uint8, uint8, externalEuint32, bytes calldata) external pure override returns (uint256) {
        revert InvalidAction();
    }

    function closeDeal(uint256) external pure override {
        revert InvalidAction();
    }

    function accept(uint256) external pure override {
        revert InvalidAction();
    }

    function viewDeal(uint256) external pure override returns (Deal memory) {
        revert InvalidAction();
    }

    function recentDeals(uint256, uint256) external pure override returns (uint256[] memory) {
        revert InvalidAction();
    }
}
