// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {CompetitiveMogul} from "./CompetitiveMogul.sol";

contract TournamentMogul is CompetitiveMogul {
    constructor(address relay) CompetitiveMogul(relay) {}

    struct Bracket {
        address[8] entrants;
        uint256[3] rooms;
        address[3] winners;
        uint8 signedUp;
    }

    struct BracketRoom {
        uint256 bracket;
        uint8 stage;
    }

    uint256 public currentTournament = 1;
    mapping(uint256 => Bracket) private brackets;
    mapping(uint256 => BracketRoom) public tournamentRooms;

    event TournamentSignedUp(uint256 indexed tournamentId, address indexed player);
    event TournamentWithdrew(uint256 indexed tournamentId, address indexed player);
    event TournamentRoomOpened(uint256 indexed tournamentId, uint256 indexed roomId, uint8 stage);
    event TournamentAdvanced(uint256 indexed tournamentId, uint256 indexed roomId, uint8 stage, address winner);
    event TournamentCompleted(uint256 indexed tournamentId, address indexed champion);

    function viewTournament(uint256 requested) external view returns (uint256 id, uint256 current, Bracket memory bracket) {
        current = currentTournament;
        id = requested == 0 ? current : requested;
        if (id > current) revert InvalidAction();
        bracket = brackets[id];
    }

    function signUpTournament(uint256 id) external {
        _signUp(id, address(0));
    }

    function signUpWithKey(uint256 id, address delegate) external {
        _signUp(id, delegate);
    }

    function _signUp(uint256 id, address delegate) private {
        Bracket storage bracket = brackets[id];
        if (id != currentTournament || bracket.signedUp == 8) revert InvalidAction();
        for (uint8 i = 0; i < bracket.signedUp; i++) {
            if (bracket.entrants[i] == msg.sender) revert InvalidAction();
        }
        _recordEntry(id, msg.sender, delegate);
        bracket.entrants[bracket.signedUp++] = msg.sender;
        emit TournamentSignedUp(id, msg.sender);
        if (bracket.signedUp == 8) {
            for (uint8 stage = 0; stage < 2; stage++) {
                uint256 room = _reserveRoom(id, bracket, stage);
                for (uint8 seat = 0; seat < 4; seat++) {
                    address player = bracket.entrants[stage * 4 + seat];
                    _seatPlayer(room, games[room], player);
                    _registerSeat(id, room, player);
                }
            }
        }
    }

    function withdrawTournament(uint256 id) external {
        address player = _actor();
        Bracket storage bracket = brackets[id];
        if (id != currentTournament || bracket.signedUp == 8) revert InvalidAction();
        for (uint8 i = 0; i < bracket.signedUp; i++) {
            if (bracket.entrants[i] != player) continue;
            uint8 last = --bracket.signedUp;
            for (; i < last; i++) bracket.entrants[i] = bracket.entrants[i + 1];
            delete bracket.entrants[last];
            delete entryDelegate[id][player];
            emit TournamentWithdrew(id, player);
            return;
        }
        revert Forbidden();
    }

    function concedeTournament(uint256 room) external {
        Match storage game = _game(room);
        if (tournamentRooms[room].bracket == 0 || game.phase < Phase.Roll || game.phase > Phase.Manage ||
            game.pending.kind != Job.None || game.players[game.turn] != _actor()) revert InvalidAction();
        _retire(game, game.turn + 1);
        _next(room, game);
    }

    function _reserveRoom(uint256 id, Bracket storage bracket, uint8 stage) private returns (uint256 room) {
        room = ++matchCount;
        bracket.rooms[stage] = room;
        tournamentRooms[room] = BracketRoom(id, stage);
        emit TournamentRoomOpened(id, room, stage);
    }

    function _finish(uint256 room, Match storage game, uint8 winner) internal override {
        super._finish(room, game, winner);
        BracketRoom memory entry = tournamentRooms[room];
        if (entry.bracket == 0 || winner == 0) return;

        Bracket storage bracket = brackets[entry.bracket];
        address player = game.players[winner - 1];
        bracket.winners[entry.stage] = player;
        emit TournamentAdvanced(entry.bracket, room, entry.stage, player);

        if (entry.stage == 2) {
            currentTournament++;
            emit TournamentCompleted(entry.bracket, player);
        } else if (bracket.winners[0] != address(0) && bracket.winners[1] != address(0)) {
            uint256 finalRoom = _reserveRoom(entry.bracket, bracket, 2);
            Match storage finalGame = games[finalRoom];
            finalGame.bankrupt[2] = true;
            finalGame.bankrupt[3] = true;
            _seatPlayer(finalRoom, finalGame, bracket.winners[0]);
            _seatPlayer(finalRoom, finalGame, bracket.winners[1]);
            _registerSeat(entry.bracket, finalRoom, bracket.winners[0]);
            _registerSeat(entry.bracket, finalRoom, bracket.winners[1]);
            _startTurn(finalRoom, finalGame);
        }
    }
}
