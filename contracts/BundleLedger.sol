// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {RelayContext} from "./RelayContext.sol";

import {IProtectionGame} from "./ProtectionLedger.sol";

contract BundleLedger {
    enum Status { None, Open, Settling, Settled, Closed, Superseded }

    struct Offer {
        uint256 room;
        uint24 bundle;
        uint8 seller;
        uint8 buyer;
        uint8 author;
        uint64 expires;
        Status status;
        uint256 previous;
        uint256 replacement;
        bytes32 price;
    }

    IProtectionGame public immutable game;
    uint256 private constant PAGE_SIZE = 12;
    uint256 private constant OFFER_TIME = 360;
    uint256 private offerCount;
    mapping(uint256 => Offer) private offers;
    mapping(uint256 => uint256[]) private roomOffers;

    error InvalidAction();
    error Forbidden();

    event BundleOffered(uint256 indexed room, uint256 indexed offer, uint256 indexed previous, uint24 bundle, uint8 seller, uint8 buyer, uint8 author);
    event BundleClosed(uint256 indexed room, uint256 indexed offer, bool settled);

    constructor(address matchContract) {
        if (matchContract.code.length == 0) revert InvalidAction();
        game = IProtectionGame(matchContract);
    }

    modifier onlyGame() {
        if (msg.sender != address(game)) revert Forbidden();
        _;
    }

    function viewOffer(uint256 offer) external view returns (Offer memory) {
        return offers[offer];
    }

    function recentOffers(uint256 room, uint256 offset) external view returns (uint256[] memory ids) {
        uint256[] storage known = roomOffers[room];
        if (offset >= known.length) return new uint256[](0);
        uint256 count = known.length - offset;
        if (count > PAGE_SIZE) count = PAGE_SIZE;
        ids = new uint256[](count);
        for (uint256 i; i < count; ++i) ids[i] = known[known.length - offset - i - 1];
    }

    function record(uint256 room, uint24 bundle, uint8 buyer, uint256 previous, address actor, bytes32 price)
        external onlyGame returns (uint8 seller, uint8 taker, uint24 assets)
    {
        IProtectionGame.Board memory board = game.viewMatch(room);
        uint8 author = _seat(board, actor);
        if (author == 0 || board.bankrupt[author - 1] || board.phase == 0 || board.phase >= 5) revert Forbidden();

        Offer storage prior = offers[previous];
        if (previous == 0) {
            if (buyer == 0 || buyer > board.seats || buyer == author) revert InvalidAction();
            (seller, taker, assets) = (author, buyer, bundle);
        } else {
            if (prior.room != room || prior.status != Status.Open || block.timestamp > prior.expires || bundle != 0 || buyer != 0) revert InvalidAction();
            if (author != _recipient(prior)) revert Forbidden();
            (seller, taker, assets) = (prior.seller, prior.buyer, prior.bundle);
        }

        _checkAssets(board, seller, taker, assets);
        uint256 id = ++offerCount;
        if (previous != 0) {
            prior.status = Status.Superseded;
            prior.replacement = id;
        }
        roomOffers[room].push(id);
        offers[id] = Offer(room, assets, seller, taker, author, uint64(block.timestamp + OFFER_TIME), Status.Open, previous, 0, price);
        emit BundleOffered(room, id, previous, assets, seller, taker, author);
    }

    function beginSettlement(uint256 id, address actor) external onlyGame returns (Offer memory offer) {
        Offer storage stored = offers[id];
        if (stored.status != Status.Open || block.timestamp > stored.expires) revert InvalidAction();
        IProtectionGame.Board memory board = game.viewMatch(stored.room);
        (uint8 job,) = game.pendingJob(stored.room);
        if (board.phase != 3 || job != 0 || block.timestamp > board.deadline || board.turn != _recipient(stored)) revert InvalidAction();
        if (board.players[board.turn - 1] != actor) revert Forbidden();
        _checkAssets(board, stored.seller, stored.buyer, stored.bundle);
        stored.status = Status.Settling;
        return stored;
    }

    function closeOffer(uint256 id) external {
        Offer storage offer = offers[id];
        if (offer.status != Status.Open) revert InvalidAction();
        IProtectionGame.Board memory board = game.viewMatch(offer.room);
        address actor = RelayContext.sender(address(game));
        if (actor != board.players[offer.seller - 1] && actor != board.players[offer.buyer - 1]) revert Forbidden();
        offer.status = Status.Closed;
        emit BundleClosed(offer.room, id, false);
    }

    function finish(uint256 id, bool approved) external onlyGame returns (Offer memory offer) {
        Offer storage stored = offers[id];
        if (stored.status != Status.Settling) revert InvalidAction();
        stored.status = approved ? Status.Settled : Status.Closed;
        emit BundleClosed(stored.room, id, approved);
        return stored;
    }

    function _recipient(Offer storage offer) private view returns (uint8) {
        return offer.author == offer.seller ? offer.buyer : offer.seller;
    }

    function _seat(IProtectionGame.Board memory board, address actor) private pure returns (uint8) {
        for (uint8 i; i < board.seats; ++i) if (board.players[i] == actor) return i + 1;
        return 0;
    }

    function _checkAssets(IProtectionGame.Board memory board, uint8 seller, uint8 buyer, uint24 bundle) private pure {
        if (bundle == 0 || board.bankrupt[seller - 1] || board.bankrupt[buyer - 1]) revert InvalidAction();
        uint8 count;
        for (uint8 tile; tile < 24; ++tile) {
            if ((bundle & (uint24(1) << tile)) == 0) continue;
            if (board.owners[tile] != seller || ++count > 4) revert InvalidAction();
        }
    }
}
