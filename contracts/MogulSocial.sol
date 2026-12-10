// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface IMogulLobby {
    function viewMatch(uint256 room) external view returns (
        address[4] memory players, uint8[4] memory positions, bool[4] memory bankrupt,
        uint8[24] memory owners, uint8[24] memory levels, uint8 seats, uint8 turn,
        uint8 turns, uint8 winner, uint8 lastDice, uint64 deadline, uint8 phase
    );

    function quickMatchBots(uint256 room) external view returns (address[3] memory);
}

contract MogulSocial {
    enum Status { None, Sent, Incoming, Friend }

    struct Friendship {
        address requester;
        bool accepted;
    }

    struct Contact {
        address wallet;
        Status status;
    }

    struct Invite {
        address host;
        address game;
        uint256 room;
        bool dismissed;
    }

    uint256 private constant PAGE_SIZE = 24;
    mapping(address => bool) public supportedGames;
    address private immutable classicGame;
    mapping(bytes32 => Friendship) private friendships;
    mapping(address => address[]) private contacts;
    mapping(address => mapping(address => uint256)) private contactIndex;
    mapping(address => Invite[]) private inbox;
    mapping(address => mapping(address => mapping(uint256 => bool))) public invited;

    error InvalidAction();
    error Forbidden();

    event FriendshipChanged(address indexed actor, address indexed other, Status status);
    event MatchInvited(address indexed recipient, address indexed host, address indexed game, uint256 room, uint256 inviteId);
    event InviteDismissed(address indexed recipient, uint256 inviteId);

    constructor(address classic, address[] memory games) {
        if (classic == address(0) && games.length == 0) revert InvalidAction();
        if (classic != address(0) && classic.code.length == 0) revert InvalidAction();
        classicGame = classic;
        if (classic != address(0)) supportedGames[classic] = true;
        for (uint256 i; i < games.length; ++i) {
            if (games[i].code.length == 0) revert InvalidAction();
            supportedGames[games[i]] = true;
        }
    }

    function requestFriend(address other) external {
        if (other == address(0) || other == msg.sender) revert InvalidAction();
        Friendship storage pair = friendships[_key(msg.sender, other)];
        if (pair.requester != address(0)) revert InvalidAction();
        pair.requester = msg.sender;
        _add(msg.sender, other);
        _add(other, msg.sender);
        emit FriendshipChanged(msg.sender, other, Status.Sent);
    }

    function respondFriend(address other, bool accept) external {
        Friendship storage pair = friendships[_key(msg.sender, other)];
        if (pair.requester != other || pair.accepted || other == address(0)) revert Forbidden();
        if (accept) {
            pair.accepted = true;
        } else {
            _clear(other);
        }
        emit FriendshipChanged(msg.sender, other, accept ? Status.Friend : Status.None);
    }

    function removeFriend(address other) external {
        Friendship storage pair = friendships[_key(msg.sender, other)];
        if (!pair.accepted && pair.requester != msg.sender) revert Forbidden();
        _clear(other);
        emit FriendshipChanged(msg.sender, other, Status.None);
    }

    function friendPage(address account, uint256 cursor) external view returns (Contact[] memory entries, uint256 next) {
        address[] storage known = contacts[account];
        uint256 length = _pageLength(known.length, cursor);
        entries = new Contact[](length);
        for (uint256 i; i < length; ++i) {
            address other = known[cursor + i];
            Friendship storage pair = friendships[_key(account, other)];
            Status status = pair.accepted ? Status.Friend : pair.requester == account ? Status.Sent : Status.Incoming;
            entries[i] = Contact(other, status);
        }
        next = cursor + length < known.length ? cursor + length : 0;
    }

    function sendInvite(address recipient, address game, uint256 room) external {
        if (!friendships[_key(msg.sender, recipient)].accepted) revert Forbidden();
        if (!supportedGames[game] || invited[recipient][game][room]) revert InvalidAction();
        (address[4] memory players,,,,, uint8 seats,,,,,, uint8 phase) = IMogulLobby(game).viewMatch(room);
        if (seats == 0 || seats >= 4 || phase != 0 || players[0] != msg.sender) revert Forbidden();
        for (uint256 i; i < seats; ++i) {
            if (players[i] == recipient) revert InvalidAction();
        }
        // The original Classic deployment predates managed seating.
        if (game != classicGame && IMogulLobby(game).quickMatchBots(room)[0] != address(0)) revert InvalidAction();

        invited[recipient][game][room] = true;
        // A recipient cannot receive repeated notifications for the same room.
        uint256 id = inbox[recipient].length;
        inbox[recipient].push(Invite(msg.sender, game, room, false));
        emit MatchInvited(recipient, msg.sender, game, room, id);
    }

    function invitePage(address recipient, uint256 cursor) external view returns (Invite[] memory entries, uint256 next) {
        Invite[] storage received = inbox[recipient];
        uint256 length = _pageLength(received.length, cursor);
        entries = new Invite[](length);
        for (uint256 i; i < length; ++i) entries[i] = received[cursor + i];
        next = cursor + length < received.length ? cursor + length : 0;
    }

    function dismissInvite(uint256 id) external {
        if (id >= inbox[msg.sender].length || inbox[msg.sender][id].dismissed) revert InvalidAction();
        inbox[msg.sender][id].dismissed = true;
        emit InviteDismissed(msg.sender, id);
    }

    function _clear(address other) private {
        delete friendships[_key(msg.sender, other)];
        _remove(msg.sender, other);
        _remove(other, msg.sender);
    }

    function _add(address account, address other) private {
        address[] storage list = contacts[account];
        list.push(other);
        contactIndex[account][other] = list.length;
    }

    function _remove(address account, address other) private {
        address[] storage list = contacts[account];
        uint256 index = contactIndex[account][other] - 1;
        address last = list[list.length - 1];
        list[index] = last;
        contactIndex[account][last] = index + 1;
        list.pop();
        delete contactIndex[account][other];
    }

    function _pageLength(uint256 total, uint256 cursor) private pure returns (uint256) {
        if (cursor >= total) return 0;
        uint256 remaining = total - cursor;
        return remaining < PAGE_SIZE ? remaining : PAGE_SIZE;
    }

    function _key(address a, address b) private pure returns (bytes32) {
        return a < b ? keccak256(abi.encodePacked(a, b)) : keccak256(abi.encodePacked(b, a));
    }
}
