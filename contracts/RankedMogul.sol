// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {CompetitiveMogul} from "./CompetitiveMogul.sol";

contract RankedMogul is CompetitiveMogul {
    constructor(address relay) CompetitiveMogul(relay) {}

    uint64 public constant QUEUE_TIME = 15 minutes;
    uint256 private constant PAGE_SIZE = 32;

    struct Entry {
        address player;
        uint64 expires;
    }

    struct Standing {
        address player;
        uint64 matches;
        uint64 wins;
    }

    Entry[3] private waiting;
    uint8 private waitingCount;
    mapping(address => uint256) public latestRankedMatch;
    mapping(uint256 => bool) public rankedMatches;
    mapping(address => uint256) private standingIndex;
    Standing[] private standings;

    event RankedMatchCreated(uint256 indexed gameId);
    event RankedResult(uint256 indexed gameId, address indexed winner);
    event RankedQueueJoined(address indexed player, uint64 expires);
    event RankedQueueLeft(address indexed player);
    event RankedConceded(uint256 indexed gameId, uint8 indexed seat);

    function rankedQueue(address player) external view returns (uint256 room, bool active, uint64 expires, uint8 waitingPlayers) {
        room = latestRankedMatch[player];
        active = room != 0 && _game(room).phase != Phase.Complete;
        for (uint8 i = 0; i < waitingCount; i++) {
            if (waiting[i].expires <= block.timestamp) continue;
            waitingPlayers++;
            if (waiting[i].player == player) expires = waiting[i].expires;
        }
    }

    function joinRankedQueue() external {
        _joinRanked(address(0));
    }

    function joinRankedWithKey(address delegate) external {
        _joinRanked(delegate);
    }

    function _joinRanked(address delegate) private {
        uint256 last = latestRankedMatch[msg.sender];
        if (last != 0 && _game(last).phase != Phase.Complete) revert InvalidAction();

        uint8 i;
        while (i < waitingCount) {
            if (waiting[i].expires <= block.timestamp) {
                delete entryDelegate[0][waiting[i].player];
                _removeEntry(i);
                continue;
            }
            if (waiting[i].player == msg.sender) revert InvalidAction();
            i++;
        }

        _recordEntry(0, msg.sender, delegate);
        if (waitingCount < 3) {
            uint64 expires = uint64(block.timestamp) + QUEUE_TIME;
            waiting[waitingCount++] = Entry(msg.sender, expires);
            emit RankedQueueJoined(msg.sender, expires);
            return;
        }

        uint256 id = ++matchCount;
        rankedMatches[id] = true;
        Match storage game = games[id];
        emit MatchCreated(id, waiting[0].player);
        for (i = 0; i < 3; i++) {
            address player = waiting[i].player;
            latestRankedMatch[player] = id;
            _seatPlayer(id, game, player);
            _registerSeat(0, id, player);
            delete entryDelegate[0][player];
        }
        delete waiting;
        waitingCount = 0;
        latestRankedMatch[msg.sender] = id;
        _seatPlayer(id, game, msg.sender);
        _registerSeat(0, id, msg.sender);
        delete entryDelegate[0][msg.sender];
        emit RankedMatchCreated(id);
    }

    function leaveRankedQueue() external {
        address player = _actor();
        for (uint8 i = 0; i < waitingCount; i++) {
            if (waiting[i].player != player) continue;
            _removeEntry(i);
            delete entryDelegate[0][player];
            emit RankedQueueLeft(player);
            return;
        }
        revert InvalidAction();
    }

    function _removeEntry(uint8 index) private {
        uint8 last = --waitingCount;
        while (index < last) {
            waiting[index] = waiting[index + 1];
            index++;
        }
        delete waiting[last];
    }

    function concedeRanked(uint256 id) external {
        Match storage game = _game(id);
        if (!rankedMatches[id] || game.phase < Phase.Roll || game.phase > Phase.Manage ||
            game.pending.kind != Job.None || game.players[game.turn] != _actor()) revert InvalidAction();
        uint8 seat = game.turn + 1;
        _retire(game, seat);
        emit RankedConceded(id, seat);
        _next(id, game);
    }

    function rankedStandings(uint256 offset) external view returns (uint256 total, Standing[] memory entries) {
        total = standings.length;
        uint256 count = offset < total ? total - offset : 0;
        if (count > PAGE_SIZE) count = PAGE_SIZE;
        entries = new Standing[](count);
        for (uint256 i = 0; i < count; i++) entries[i] = standings[offset + i];
    }

    function _finish(uint256 id, Match storage game, uint8 winner) internal override {
        super._finish(id, game, winner);
        if (!rankedMatches[id] || winner == 0) return;

        for (uint8 i = 0; i < 4; i++) {
            address player = game.players[i];
            uint256 position = standingIndex[player];
            bool won = i + 1 == winner;
            if (position == 0) {
                standings.push(Standing(player, 1, won ? 1 : 0));
                standingIndex[player] = standings.length;
            } else {
                Standing storage record = standings[position - 1];
                record.matches++;
                if (won) record.wins++;
            }
        }
        emit RankedResult(id, game.players[winner - 1]);
    }
}
