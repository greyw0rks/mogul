// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

contract Mogul is ZamaEthereumConfig {
    enum Phase { Lobby, Roll, Buy, Manage, Auction, Scoring, Complete }
    enum Job { None, Dice, Purchase, Rent, Upgrade, Auction, Trade, Victory, LoanOpen, LoanRepay, PropertyService }

    uint8 internal constant ROUNDS = 8;
    uint32 public constant START_CASH = 3500;
    uint64 public constant TURN_TIME = 180;
    uint64 public constant QUICK_TURN_TIME = 120;
    uint64 public constant BID_TIME = 300;
    uint64 public constant OFFER_TIME = 360;
    mapping(uint256 => Match) internal games;
    uint256 public matchCount;
    uint256 public dealCount;

    struct Match {
        address[4] players;
        address[3] quickBots;
        uint8[4] positions;
        bool[4] bankrupt;
        euint32[4] balances;
        uint8[24] owners;
        uint8[24] levels;
        uint8 seats;
        uint8 turn;
        uint32 turns;
        uint8 winner;
        uint8 lastDice;
        bool triedPurchase;
        uint64 deadline;
        Phase phase;
        Pending pending;
        Auction auction;
        uint8 scoringCursor;
        euint32 bestScore;
    }

    struct Pending {
        Job kind;
        bytes32 handle;
        uint8 tile;
        uint8 recipient;
        uint32 amount;
        uint256 offerId;
    }

    struct Auction {
        uint8 tile;
        uint8 submittedMask;
        uint8 refundCursor;
        uint8 winner;
        bool resolved;
        euint32 highest;
        euint32[4] reserves;
    }

    enum DealState { None, Open, Settling, Settled, Closed }
    struct Deal {
        uint256 gameId;
        uint8 seller;
        uint8 buyer;
        uint8 tile;
        uint64 expires;
        DealState state;
        euint32 price;
    }
    mapping(uint256 => Deal) private offers;
    mapping(uint256 => uint256[]) private gameDeals;
    mapping(bytes32 => bool) private usedInputs;

    error InvalidAction();
    error Forbidden();

    event MatchCreated(uint256 indexed gameId, address indexed creator);
    event PlayerJoined(uint256 indexed gameId, address indexed player, uint8 seat);
    event QuickTurnActivated(uint256 indexed gameId, uint32 indexed turns, uint64 deadline);
    event TurnStarted(uint256 indexed gameId, uint8 indexed seat, uint32 turns);
    event Rolled(uint256 indexed gameId, uint8 indexed seat, uint8 total, uint8 tile);
    event ProofRequested(uint256 indexed gameId, Job kind, bytes32 handle);
    event AffordabilityResolved(uint256 indexed gameId, Job kind, bool approved);
    event Acquired(uint256 indexed gameId, uint8 indexed tile, uint8 indexed seat);
    event Developed(uint256 indexed gameId, uint8 indexed tile, uint8 level);
    event Bankrupt(uint256 indexed gameId, uint8 indexed seat);
    event AuctionOpened(uint256 indexed gameId, uint8 indexed tile, uint64 deadline);
    event BidSubmitted(uint256 indexed gameId, uint8 indexed seat);
    event AuctionClosed(uint256 indexed gameId, uint8 indexed tile, uint8 winner);
    event DealOpened(uint256 indexed gameId, uint256 indexed dealId, uint8 seller, uint8 buyer, uint8 tile);
    event DealClosed(uint256 indexed gameId, uint256 indexed dealId, bool settled);
    event MatchCompleted(uint256 indexed gameId, uint8 winner);

    function createMatch() external returns (uint256) {
        return _createMatch();
    }

    function _createMatch() internal returns (uint256 id) {
        id = ++matchCount;
        _open(id, games[id], _actor());
    }

    function createQuickMatch(address[3] calldata bots) external returns (uint256) {
        return _createQuickMatch(bots);
    }

    function _createQuickMatch(address[3] calldata bots) internal returns (uint256 id) {
        address player = _actor();
        for (uint8 i = 0; i < 3; i++) {
            if (bots[i] == address(0) || bots[i] == player) revert InvalidAction();
            for (uint8 j = 0; j < i; j++) {
                if (bots[i] == bots[j]) revert InvalidAction();
            }
        }
        id = ++matchCount;
        Match storage game = games[id];
        game.quickBots = bots;
        _open(id, game, player);
    }

    function quickMatchBots(uint256 id) external view returns (address[3] memory) {
        return _game(id).quickBots;
    }

    function joinMatch(uint256 id) external {
        Match storage game = _game(id);
        address player = _actor();
        if (game.phase != Phase.Lobby || _seat(game, player) != 0) revert InvalidAction();
        address[3] storage bots = game.quickBots;
        if (bots[0] != address(0) && player != bots[0] && player != bots[1] && player != bots[2]) {
            revert Forbidden();
        }
        _seatPlayer(id, game, player);
    }

    function _open(uint256 id, Match storage game, address player) private {
        emit MatchCreated(id, player);
        _seatPlayer(id, game, player);
    }

    function _seatPlayer(uint256 id, Match storage game, address player) internal {
        uint8 seat = ++game.seats;
        game.players[seat - 1] = player;
        _balance(game, seat, FHE.add(FHE.mul(FHE.randEuint32(), 0), START_CASH));
        emit PlayerJoined(id, player, seat);
        if (seat == 4) _startTurn(id, game);
    }

    function viewMatch(uint256 id) external view returns (
        address[4] memory players, uint8[4] memory positions, bool[4] memory bankrupt,
        uint8[24] memory owners, uint8[24] memory levels, uint8 seats, uint8 turn,
        uint32 turns, uint8 winner, uint8 lastDice, uint64 deadline, Phase phase
    ) {
        Match storage game = _game(id);
        return (game.players, game.positions, game.bankrupt, game.owners, game.levels, game.seats,
            game.turn + 1, game.turns, game.winner, game.lastDice, game.deadline, game.phase);
    }

    function purchaseAttempted(uint256 id) external view returns (bool) {
        return _game(id).triedPurchase;
    }

    function pendingJob(uint256 id) external view returns (Job kind, bytes32 handle) {
        Pending storage pending = _game(id).pending;
        return (pending.kind, pending.handle);
    }

    function viewBalance(uint256 id, uint8 seat) external view returns (bytes32) {
        Match storage game = _game(id);
        if (seat == 0 || seat > game.seats) revert InvalidAction();
        return FHE.toBytes32(game.balances[seat - 1]);
    }

    function viewAuction(uint256 id) external view returns (
        uint8 tile, uint8 submittedMask, bool resolved, uint8 winner, uint8 refundCursor
    ) {
        Auction storage auction = _game(id).auction;
        return (auction.tile, auction.submittedMask, auction.resolved, auction.winner, auction.refundCursor);
    }

    function viewDeal(uint256 offerId) external view virtual returns (Deal memory) {
        return offers[offerId];
    }

    function recentDeals(uint256 id, uint256 offset) external view virtual returns (uint256[] memory ids) {
        uint256 size = gameDeals[id].length;
        uint256 count = offset >= size ? 0 : size - offset;
        if (count > 12) count = 12;
        ids = new uint256[](count);
        for (uint256 i = 0; i < count; i++) ids[i] = gameDeals[id][size - offset - i - 1];
    }

    function scoringProgress(uint256 id) external view returns (uint8) {
        return _game(id).scoringCursor;
    }

    function startQuickTurn(uint256 id, uint32 expectedTurn) external {
        Match storage game = _game(id);
        if (_actor() != game.players[0]) revert Forbidden();
        if (!_quickHuman(game) || game.phase != Phase.Roll || game.pending.kind != Job.None ||
            game.turns != expectedTurn || game.deadline != type(uint64).max) revert InvalidAction();
        game.deadline = uint64(block.timestamp) + QUICK_TURN_TIME;
        emit QuickTurnActivated(id, expectedTurn, game.deadline);
    }

    function roll(uint256 id) external {
        Match storage game = _active(id, Phase.Roll);
        // Six equiprobable outcomes are derived from each of two independent 16-bit
        // draws by rejection sampling in resolve. Only a randomness sample is opened.
        _recordRoll(id, game.turn);
        euint32 random = FHE.randEuint32();
        FHE.makePubliclyDecryptable(random);
        _request(id, game, Job.Dice, FHE.toBytes32(random), 0, 0, 0, 0);
    }

    function _recordRoll(uint256, uint8) internal virtual {}

    function buy(uint256 id) external {
        Match storage game = _active(id, Phase.Buy);
        uint8 tile = game.positions[game.turn];
        if (game.triedPurchase) revert InvalidAction();
        game.triedPurchase = true;
        _check(id, game, Job.Purchase, tile, 0, _purchasePrice(id, tile), 0);
    }

    function upgrade(uint256 id, uint8 tile) external virtual {
        Match storage game = _active(id, Phase.Manage);
        if (tile >= 24 || game.owners[tile] != game.turn + 1 || game.levels[tile] == 4) revert InvalidAction();
        uint32 cost = (_basePrice(id, tile) / 2) * (game.levels[tile] + 1);
        _check(id, game, Job.Upgrade, tile, 0, cost, 0);
    }

    function endTurn(uint256 id) external {
        Match storage game = _game(id);
        if (game.pending.kind != Job.None || game.phase == Phase.Lobby || game.phase > Phase.Manage) revert InvalidAction();
        if (block.timestamp <= game.deadline) {
            if (game.phase == Phase.Roll || game.players[game.turn] != _actor()) revert Forbidden();
        }
        _recordTurnEnd(id, game);
        _next(id, game);
    }

    function _recordTurnEnd(uint256, Match storage) internal virtual {}

    function openAuction(uint256 id) external {
        Match storage game = _active(id, Phase.Buy);
        delete game.auction;
        game.auction.tile = game.positions[game.turn];
        game.auction.highest = FHE.asEuint32(0);
        FHE.allowThis(game.auction.highest);
        game.phase = Phase.Auction;
        uint64 bidDeadline = uint64(block.timestamp) + BID_TIME;
        if ((!_quickHuman(game) && !_fixedTurnClock()) || bidDeadline < game.deadline) game.deadline = bidDeadline;
        emit AuctionOpened(id, game.auction.tile, game.deadline);
    }

    function bid(uint256 id, externalEuint32 input, bytes calldata proof) external {
        Match storage game = _game(id);
        Auction storage auction = game.auction;
        uint8 seat = _seat(game, _actor());
        if (seat == 0 || game.bankrupt[seat - 1]) revert Forbidden();
        uint8 bit = uint8(1 << (seat - 1));
        if (game.phase != Phase.Auction || game.pending.kind != Job.None ||
            block.timestamp > game.deadline || (auction.submittedMask & bit) != 0) revert InvalidAction();
        euint32 amount = _readInput(input, proof);
        euint32 balance = game.balances[seat - 1];
        ebool valid = FHE.and(FHE.ge(amount, _purchasePrice(id, auction.tile) / 2), FHE.le(amount, balance));
        euint32 reserve = FHE.select(valid, amount, FHE.asEuint32(0));
        FHE.allowThis(reserve);
        auction.reserves[seat - 1] = reserve;
        _balance(game, seat, FHE.sub(balance, reserve));
        // The private ranking key breaks ties by lower seat number.
        // Reserve is bounded by the match's finite currency supply.
        euint32 rank = FHE.select(valid, FHE.add(FHE.shl(reserve, 3), uint32(5 - seat)), FHE.asEuint32(0));
        auction.highest = FHE.max(auction.highest, rank);
        FHE.allowThis(auction.highest);
        auction.submittedMask |= bit;
        emit BidSubmitted(id, seat);
    }

    function requestAuction(uint256 id) external {
        Match storage game = _game(id);
        Auction storage auction = game.auction;
        if (game.phase != Phase.Auction || auction.resolved || game.pending.kind != Job.None) revert InvalidAction();
        if (block.timestamp <= game.deadline) {
            for (uint8 i = 0; i < 4; i++) {
                if (!game.bankrupt[i] && (auction.submittedMask & (1 << i)) == 0) revert InvalidAction();
            }
        }
        _revealSeat(id, game, Job.Auction, auction.highest, auction.tile);
    }

    function releaseBid(uint256 id) external {
        Match storage game = _game(id);
        Auction storage auction = game.auction;
        if (game.phase != Phase.Auction || !auction.resolved || auction.refundCursor >= 4) revert InvalidAction();
        // One non-winning escrow per call keeps work bounded and independently retryable.
        while (auction.refundCursor < 4) {
            uint8 cursor = auction.refundCursor++;
            if (cursor + 1 == auction.winner || (auction.submittedMask & (1 << cursor)) == 0) continue;
            _balance(game, cursor + 1, FHE.add(game.balances[cursor], auction.reserves[cursor]));
            auction.reserves[cursor] = euint32.wrap(bytes32(0));
            break;
        }
        if (auction.refundCursor == 4) {
            game.phase = Phase.Manage;
            _renew(game);
        }
    }

    function propose(uint256 id, uint8 tile, uint8 buyer, externalEuint32 input, bytes calldata proof)
        external virtual returns (uint256 offerId)
    {
        Match storage game = _game(id);
        address actor = _actor();
        uint8 seller = _seat(game, actor);
        if (seller == 0 || buyer == 0 || buyer > 4 || buyer == seller || tile >= 24 || game.owners[tile] != seller ||
            game.bankrupt[buyer - 1] || game.phase < Phase.Roll || game.phase >= Phase.Scoring) revert InvalidAction();
        if (!_canTrade(id, tile, seller)) revert InvalidAction();
        euint32 price = _readInput(input, proof);
        FHE.allowThis(price);
        FHE.allow(price, actor);
        FHE.allow(price, game.players[buyer - 1]);
        offerId = ++dealCount;
        gameDeals[id].push(offerId);
        offers[offerId] = Deal(id, seller, buyer, tile, uint64(block.timestamp) + OFFER_TIME, DealState.Open, price);
        emit DealOpened(id, offerId, seller, buyer, tile);
    }

    function closeDeal(uint256 offerId) external virtual {
        Deal storage deal = offers[offerId];
        if (deal.state != DealState.Open) revert InvalidAction();
        Match storage game = _game(deal.gameId);
        uint8 seat = _seat(game, _actor());
        if (seat != deal.seller && seat != deal.buyer && block.timestamp <= deal.expires) revert Forbidden();
        deal.state = DealState.Closed;
        emit DealClosed(deal.gameId, offerId, false);
    }

    function accept(uint256 offerId) external virtual {
        Deal storage deal = offers[offerId];
        if (deal.state != DealState.Open || block.timestamp > deal.expires) revert InvalidAction();
        Match storage game = _game(deal.gameId);
        if (game.players[deal.buyer - 1] != _actor()) revert Forbidden();
        if (game.phase != Phase.Manage || game.pending.kind != Job.None || game.bankrupt[deal.buyer - 1] ||
            game.owners[deal.tile] != deal.seller || block.timestamp > game.deadline ||
            !_canTrade(deal.gameId, deal.tile, deal.seller)) revert InvalidAction();
        deal.state = DealState.Settling;
        ebool affordable = FHE.and(FHE.gt(deal.price, 0), FHE.ge(game.balances[deal.buyer - 1], deal.price));
        FHE.makePubliclyDecryptable(affordable);
        _request(deal.gameId, game, Job.Trade, FHE.toBytes32(affordable), deal.tile, deal.seller, 0, offerId);
    }

    function scoreNext(uint256 id) external virtual {
        Match storage game = _game(id);
        if (game.phase != Phase.Scoring || game.pending.kind != Job.None) revert InvalidAction();
        if (game.scoringCursor == 4) {
            _revealSeat(id, game, Job.Victory, game.bestScore, 0);
            return;
        }
        uint8 cursor = game.scoringCursor++;
        if (game.bankrupt[cursor]) return;
        uint8 seat = cursor + 1;
        uint32 assetValue;
        for (uint8 i = 0; i < 24; i++) {
            if (game.owners[i] != seat) continue;
            assetValue += _propertyValue(id, i, game.levels[i]);
        }
        euint32 score = _netWorth(id, game, seat, assetValue);
        euint32 ranked = FHE.add(FHE.shl(score, 3), uint32(5 - seat));
        game.bestScore = FHE.max(game.bestScore, ranked);
        FHE.allowThis(game.bestScore);
    }

    function resolve(uint256 id, bytes calldata clear, bytes calldata proof) external {
        Match storage game = _game(id);
        Pending memory work = game.pending;
        if (work.kind == Job.None) revert InvalidAction();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = work.handle;
        FHE.checkSignatures(handles, clear, proof);
        delete game.pending;

        if (work.kind == Job.LoanOpen || work.kind == Job.LoanRepay) {
            _settleLoan(id, game, work, abi.decode(clear, (uint32)));
        } else if (work.kind == Job.Dice) {
            uint32 random = abi.decode(clear, (uint32));
            uint16 one = uint16(random);
            uint16 two = uint16(random >> 16);
            if (one >= 65532 || two >= 65532) {
                _renew(game);
                return;
            }
            _onVerifiedRoll(id, game, random);
            _move(id, game, uint8(one % 6 + two % 6 + 2));
        } else if (work.kind == Job.Auction || work.kind == Job.Victory) {
            uint32 code = abi.decode(clear, (uint32));
            uint8 winner = code == 0 ? 0 : uint8(5 - code);
            if (work.kind == Job.Auction) {
                game.auction.resolved = true;
                game.auction.winner = winner;
                if (winner != 0) _award(id, game, work.tile, winner);
                emit AuctionClosed(id, work.tile, winner);
            } else {
                _finish(id, game, winner);
            }
        } else {
            bool approved = abi.decode(clear, (bool));
            emit AffordabilityResolved(id, work.kind, approved);
            _settle(id, game, work, approved);
        }
    }

    function _settle(uint256 id, Match storage game, Pending memory work, bool approved) private {
        uint8 actor = game.turn + 1;
        if (work.kind == Job.Rent) {
            euint32 payment = approved ? FHE.asEuint32(work.amount) : game.balances[game.turn];
            _transfer(game, actor, work.recipient, payment);
            if (!approved) {
                _retire(game, actor);
                _onBankruptcy(id, actor);
                emit Bankrupt(id, actor);
                if (_lastStanding()) {
                    _next(id, game);
                    return;
                }
            }
        } else if (work.kind == Job.Trade) {
            _settleTrade(id, game, work, approved);
            return; // Deal resolution cannot extend someone else's turn.
        } else if (approved) {
            _balance(game, actor, FHE.sub(game.balances[game.turn], work.amount));
            if (work.kind == Job.PropertyService) {
                _finishPropertyService(id, game, work);
            } else if (work.kind == Job.Purchase) {
                _award(id, game, work.tile, actor);
                game.phase = Phase.Manage;
            } else {
                _recordDevelopment(id, game, work);
            }
        }
        if (work.kind == Job.Rent) _renew(game);
    }

    function _recordDevelopment(uint256 id, Match storage game, Pending memory work) internal virtual {
        emit Developed(id, work.tile, ++game.levels[work.tile]);
    }

    function _settleTrade(uint256 id, Match storage game, Pending memory work, bool approved) internal virtual {
        Deal storage deal = offers[work.offerId];
        deal.state = approved ? DealState.Settled : DealState.Closed;
        if (approved) {
            _transfer(game, deal.buyer, deal.seller, deal.price);
            _award(id, game, deal.tile, deal.buyer);
        }
        emit DealClosed(id, work.offerId, approved);
    }

    function _move(uint256 id, Match storage game, uint8 total) private {
        uint8 seat = game.turn + 1;
        uint8 next = game.positions[game.turn] + total;
        if (next >= 24) _balance(game, seat, FHE.add(game.balances[game.turn], 350));
        uint8 tile = next % 24;
        game.positions[game.turn] = tile;
        game.lastDice = total;
        game.phase = Phase.Manage;
        _renew(game);
        emit Rolled(id, seat, total, tile);
        uint8 owner = game.owners[tile];
        if (_basePrice(id, tile) != 0 && owner == 0) {
            game.phase = Phase.Buy;
        } else if (owner != 0 && owner != seat) {
            _check(id, game, Job.Rent, tile, owner, _rent(id, tile, game.levels[tile]), 0);
        } else if (tile == 9 || tile == 21) {
            _check(id, game, Job.Rent, tile, 0, tile == 9 ? 180 : 150, 0);
        } else if (tile == 5 || tile == 17) {
            _balance(game, seat, FHE.add(game.balances[game.turn], tile == 5 ? uint32(250) : uint32(180)));
        }
    }

    function _retire(Match storage game, uint8 seat) internal {
        game.bankrupt[seat - 1] = true;
        for (uint8 i = 0; i < 24; i++) {
            if (game.owners[i] != seat) continue;
            game.owners[i] = 0;
            game.levels[i] = 0;
        }
    }

    function _next(uint256 id, Match storage game) internal {
        uint8 surviving;
        uint8 last;
        for (uint8 i = 0; i < 4; i++) {
            if (game.bankrupt[i]) continue;
            surviving++;
            last = i + 1;
        }
        if (surviving <= 1) {
            _finish(id, game, last);
            return;
        }
        do {
            game.turns++;
            game.turn = (game.turn + 1) % 4;
        } while (game.bankrupt[game.turn]);
        if (!_lastStanding() && game.turns >= 4 * ROUNDS) {
            game.phase = Phase.Scoring;
            game.bestScore = FHE.asEuint32(0);
            FHE.allowThis(game.bestScore);
        } else {
            _startTurn(id, game);
        }
    }

    function _finish(uint256 id, Match storage game, uint8 winner) internal virtual {
        game.phase = Phase.Complete;
        game.winner = winner;
        emit MatchCompleted(id, winner);
    }

    function _onVerifiedRoll(uint256, Match storage, uint32) internal virtual {}

    function _basePrice(uint256, uint8 tile) internal view virtual returns (uint32) {
        return tilePrice(tile);
    }

    function _purchasePrice(uint256 id, uint8 tile) internal view virtual returns (uint32) {
        return _basePrice(id, tile);
    }

    function _propertyValue(uint256 id, uint8 tile, uint8 level) internal view virtual returns (uint32) {
        uint32 price = _basePrice(id, tile);
        return _developedValue(price, level);
    }

    function _rent(uint256 id, uint8 tile, uint8 level) internal view virtual returns (uint32) {
        return _developedRent(_baseRent(id, tile), level);
    }

    function _developedValue(uint32 price, uint8 level) internal pure virtual returns (uint32) {
        return price + (price / 2) * level;
    }

    function _developedRent(uint32 rent, uint8 level) internal pure virtual returns (uint32) {
        return rent * (level + 1);
    }

    function _baseRent(uint256 id, uint8 tile) internal view virtual returns (uint32) {
        return _basePrice(id, tile) / 5;
    }

    function _canTrade(uint256, uint8, uint8) internal view virtual returns (bool) {
        return true;
    }

    function _onBankruptcy(uint256, uint8) internal virtual {}

    function _settleLoan(uint256, Match storage, Pending memory, uint32) internal virtual {
        revert InvalidAction();
    }

    function _finishPropertyService(uint256, Match storage, Pending memory) internal virtual {}

    function _netWorth(uint256, Match storage game, uint8 seat, uint32 assets) internal virtual returns (euint32) {
        return FHE.add(game.balances[seat - 1], assets);
    }

    function _check(uint256 id, Match storage game, Job kind, uint8 tile, uint8 recipient, uint32 amount, uint256 offerId) internal {
        ebool enough = FHE.ge(game.balances[game.turn], amount);
        FHE.makePubliclyDecryptable(enough);
        _request(id, game, kind, FHE.toBytes32(enough), tile, recipient, amount, offerId);
    }

    function _revealSeat(uint256 id, Match storage game, Job kind, euint32 rank, uint8 tile) private {
        euint32 seatCode = FHE.and(rank, 7);
        FHE.makePubliclyDecryptable(seatCode);
        _request(id, game, kind, FHE.toBytes32(seatCode), tile, 0, 0, 0);
    }

    function _readInput(externalEuint32 input, bytes calldata proof) internal returns (euint32) {
        bytes32 handle = externalEuint32.unwrap(input);
        if (usedInputs[handle]) revert InvalidAction();
        euint32 value = FHE.fromExternal(input, proof);
        usedInputs[handle] = true;
        return value;
    }

    function _request(uint256 id, Match storage game, Job kind, bytes32 handle, uint8 tile,
        uint8 recipient, uint32 amount, uint256 offerId) internal
    {
        game.pending = Pending(kind, handle, tile, recipient, amount, offerId);
        emit ProofRequested(id, kind, handle);
    }

    function _balance(Match storage game, uint8 seat, euint32 value) internal {
        game.balances[seat - 1] = value;
        FHE.allowThis(value);
        FHE.allow(value, game.players[seat - 1]);
    }

    function _transfer(Match storage game, uint8 from, uint8 to, euint32 amount) internal {
        _balance(game, from, FHE.sub(game.balances[from - 1], amount));
        if (to != 0) _balance(game, to, FHE.add(game.balances[to - 1], amount));
    }

    function _award(uint256 id, Match storage game, uint8 tile, uint8 seat) internal virtual {
        game.owners[tile] = seat;
        emit Acquired(id, tile, seat);
    }

    function _startTurn(uint256 id, Match storage game) internal {
        game.phase = Phase.Roll;
        game.lastDice = 0;
        game.triedPurchase = false;
        if (_quickHuman(game)) game.deadline = type(uint64).max;
        else game.deadline = uint64(block.timestamp) + _turnTime();
        emit TurnStarted(id, game.turn + 1, game.turns);
    }

    function _renew(Match storage game) private {
        if (!_quickHuman(game) && !_fixedTurnClock()) game.deadline = uint64(block.timestamp) + _turnTime();
    }

    function _lastStanding() internal view virtual returns (bool) {
        return false;
    }

    function _fixedTurnClock() internal view virtual returns (bool) {
        return false;
    }

    function _turnTime() internal view virtual returns (uint64) {
        return TURN_TIME;
    }

    function _quickHuman(Match storage game) private view returns (bool) {
        return game.quickBots[0] != address(0) && game.turn == 0;
    }

    function tilePrice(uint8 tile) public pure returns (uint32) {
        if (tile >= 24 || tile == 0 || tile == 5 || tile == 9 || tile == 13 || tile == 17 || tile == 21) return 0;
        return 300 + 55 * uint32(tile);
    }

    function _game(uint256 id) internal view returns (Match storage game) {
        game = games[id];
        if (game.seats == 0) revert InvalidAction();
    }

    function _seat(Match storage game, address player) private view returns (uint8) {
        for (uint8 i = 0; i < game.seats; i++) if (game.players[i] == player) return i + 1;
        return 0;
    }

    function _actor() internal view virtual returns (address) {
        return msg.sender;
    }

    function _active(uint256 id, Phase phase) internal view returns (Match storage game) {
        game = _game(id);
        if (game.players[game.turn] != _actor()) revert Forbidden();
        if (game.phase != phase || game.pending.kind != Job.None || game.bankrupt[game.turn] ||
            block.timestamp > game.deadline || game.deadline == type(uint64).max) revert InvalidAction();
    }
}
