// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

import {BundleLedger} from "./BundleLedger.sol";
import {Mogul} from "./Mogul.sol";
import {euint32} from "@fhevm/solidity/lib/FHE.sol";
import {IProtectionGame} from "./ProtectionLedger.sol";

interface ICompetitiveEntry {
    function entryDelegate(uint256 scope, address player) external view returns (address);
}

interface IPrivateMatch {
    function viewMatch(uint256 room) external view returns (address[4] memory players);
    function viewBalance(uint256 room, uint8 seat) external view returns (bytes32);
    function viewLoan(uint256 room, uint8 seat) external view returns (uint8, bytes32, uint8);
}

contract MatchRelay is EIP712 {
    bytes4 private constant START_AND_ROLL = bytes4(keccak256("startAndRoll(uint256,uint32)"));
    bytes4 private constant REVEAL = bytes4(keccak256("revealPrivate(uint256,uint8,uint256,bytes32,address)"));
    bytes32 private constant ACTION = keccak256("MatchAction(address player,address target,bytes32 inputHash,uint256 nonce,uint64 deadline)");
    bytes32 private constant SESSION = keccak256("MatchSession(address player,address delegate,uint256 room,uint64 expires)");
    bytes32 private constant PRIVATE_SESSION = keccak256("PrivateMatchSession(address player,address delegate,uint256 room,uint64 expires)");
    bytes32 private constant MATCH_LIFETIME = keccak256("ApproveUntilMatchEnds(address player,address delegate,uint256 room)");
    uint8 private constant COMPLETED_PHASE = 6;
    uint64 private constant SESSION_LENGTH = 8 hours;

    struct Session {
        address player;
        address delegate;
        uint256 room;
        uint64 expires;
    }

    struct Action {
        address target;
        bytes input;
        uint256 nonce;
        uint64 deadline;
    }

    address private immutable installer = msg.sender;
    address public game;
    address private bundleLedger;
    address private propertyLedger;
    mapping(address => bool) public destinations;
    mapping(address => uint256) public nonces;
    mapping(uint256 => mapping(address => address)) public registeredDelegate;

    event MatchKeyRegistered(uint256 indexed room, address indexed player, address indexed delegate);

    error Unauthorized();

    constructor() EIP712("MOGUL Sepolia", "1") {}

    function configure(address matchContract, address bundles, address infrastructure) external {
        if (msg.sender != installer || game != address(0) || matchContract.code.length == 0) revert Unauthorized();
        if ((bundles == address(0)) != (infrastructure == address(0))) revert Unauthorized();
        if (bundles != address(0) && (bundles.code.length == 0 || infrastructure.code.length == 0)) revert Unauthorized();
        game = matchContract;
        bundleLedger = bundles;
        propertyLedger = infrastructure;
        destinations[matchContract] = true;
        if (bundles != address(0)) {
            destinations[bundles] = true;
            destinations[infrastructure] = true;
        }
    }

    function enterCity(uint8 city, address[3] calldata bots, address delegate) external returns (uint256 room) {
        if (bundleLedger == address(0)) revert Unauthorized();
        bytes memory input = bots[0] == address(0)
            ? abi.encodeWithSignature("createCityMatch(uint8)", city)
            : abi.encodeWithSignature("createCityQuickMatch(uint8,address[3])", city, bots);
        room = abi.decode(_call(game, input, msg.sender), (uint256));
        _register(room, msg.sender, delegate);
    }

    function joinRoom(uint256 room, address delegate) external {
        if (bundleLedger == address(0)) revert Unauthorized();
        _call(game, abi.encodeWithSignature("joinMatch(uint256)", room), msg.sender);
        _register(room, msg.sender, delegate);
    }

    function registerSeatedKey(uint256 room, address player, address delegate) external {
        if (msg.sender != game || bundleLedger != address(0)) revert Unauthorized();
        _register(room, player, delegate);
    }

    function _register(uint256 room, address player, address delegate) private {
        if (game == address(0) || delegate == address(0) || registeredDelegate[room][player] != address(0)) revert Unauthorized();
        registeredDelegate[room][player] = delegate;
        emit MatchKeyRegistered(room, player, delegate);
    }

    function cancelEntry(address player, Action calldata action, bytes calldata signature) external {
        if (bundleLedger != address(0) || action.target != game || action.deadline > block.timestamp + 360) revert Unauthorized();
        bytes4 selector = bytes4(action.input);
        uint256 scope;
        if (selector == bytes4(keccak256("withdrawTournament(uint256)")) && action.input.length == 36) {
            scope = abi.decode(action.input[4:], (uint256));
            if (scope == 0) revert Unauthorized();
        } else if (selector != bytes4(keccak256("leaveRankedQueue()")) || action.input.length != 4) {
            revert Unauthorized();
        }
        address delegate = ICompetitiveEntry(game).entryDelegate(scope, player);
        if (delegate == address(0)) revert Unauthorized();
        _execute(player, delegate, action, signature);
    }

    function execute(address player, address target, bytes calldata input, uint256 nonce, uint64 deadline, bytes calldata signature) external {
        if (bundleLedger == address(0) || (target == game && bytes4(input) == REVEAL)) revert Unauthorized();
        _execute(player, player, Action(target, input, nonce, deadline), signature);
    }

    function executeSession(Session calldata session, bytes calldata approval, Action calldata action, bytes calldata signature) external {
        if (session.delegate == address(0) || session.room == 0) revert Unauthorized();
        bool privateRead = action.target == game && bytes4(action.input) == REVEAL;
        if (session.expires == 0) {
            if (action.deadline > block.timestamp + 360) revert Unauthorized();
            if (approval.length == 0) {
                if (registeredDelegate[session.room][session.player] != session.delegate) revert Unauthorized();
            } else {
                bytes32 grant = _hashTypedDataV4(keccak256(abi.encode(MATCH_LIFETIME, session.player, session.delegate, session.room)));
                if (ECDSA.recover(grant, approval) != session.player) revert Unauthorized();
            }
            IProtectionGame.Board memory board = IProtectionGame(game).viewMatch(session.room);
            if (board.phase == 0 || board.phase == COMPLETED_PHASE) revert Unauthorized();
            bool seated;
            for (uint8 i; i < board.seats; ++i) {
                if (board.players[i] == session.player) seated = true;
            }
            if (!seated) revert Unauthorized();
        } else {
            if (session.expires < block.timestamp || session.expires > block.timestamp + SESSION_LENGTH || action.deadline > session.expires) revert Unauthorized();
            bytes32 grant = _hashTypedDataV4(keccak256(abi.encode(PRIVATE_SESSION, session.player, session.delegate, session.room, session.expires)));
            if (ECDSA.recover(grant, approval) != session.player) {
                grant = _hashTypedDataV4(keccak256(abi.encode(SESSION, session.player, session.delegate, session.room, session.expires)));
                if (privateRead || ECDSA.recover(grant, approval) != session.player) revert Unauthorized();
            }
        }
        uint256 room = privateRead
            ? _privateRoom(session, action.input)
            : _actionRoom(action.target, action.input);
        if (room != session.room) revert Unauthorized();
        _execute(session.player, session.delegate, action, signature);
    }

    function _execute(address player, address signer, Action memory action, bytes calldata signature) private {
        if (!destinations[action.target] || action.input.length < 4 || action.deadline < block.timestamp || action.nonce != nonces[player]) revert Unauthorized();
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(ACTION, player, action.target, keccak256(action.input), action.nonce, action.deadline)));
        if (ECDSA.recover(digest, signature) != signer) revert Unauthorized();
        nonces[player] = action.nonce + 1;
        if (action.target == game && bytes4(action.input) == START_AND_ROLL) {
            if (action.input.length != 68) revert Unauthorized();
            bytes memory input = action.input;
            uint256 room;
            uint256 turn;
            assembly ("memory-safe") {
                room := mload(add(input, 36))
                turn := mload(add(input, 68))
            }
            if (turn > type(uint32).max) revert Unauthorized();
            _call(game, abi.encodeWithSignature("startQuickTurn(uint256,uint32)", room, uint32(turn)), player);
            _call(game, abi.encodeWithSignature("roll(uint256)", room), player);
        } else {
            _call(action.target, action.input, player);
        }
    }

    function _call(address target, bytes memory input, address player) private returns (bytes memory result) {
        bool ok;
        (ok, result) = target.call(abi.encodePacked(input, player));
        if (!ok) assembly ("memory-safe") { revert(add(result, 32), mload(result)) }
    }

    function _privateRoom(Session calldata session, bytes calldata input) private view returns (uint256 room) {
        uint8 seat;
        uint256 offerId;
        bytes32 handle;
        address delegate;
        (room, seat, offerId, handle, delegate) = abi.decode(input[4:], (uint256, uint8, uint256, bytes32, address));
        if (room != session.room || delegate != session.delegate || handle == bytes32(0) || seat == 0 || seat > 4) revert Unauthorized();
        IPrivateMatch matchGame = IPrivateMatch(game);
        if (matchGame.viewMatch(room)[seat - 1] != session.player) revert Unauthorized();
        if (offerId != 0 && bundleLedger == address(0)) {
            Mogul.Deal memory offer = Mogul(game).viewDeal(offerId);
            if (offer.gameId != room || euint32.unwrap(offer.price) != handle || (offer.seller != seat && offer.buyer != seat)) revert Unauthorized();
        } else if (offerId != 0) {
            BundleLedger.Offer memory offer = BundleLedger(bundleLedger).viewOffer(offerId);
            if (offer.room != room || offer.price != handle || (offer.seller != seat && offer.buyer != seat)) revert Unauthorized();
        } else if (matchGame.viewBalance(room, seat) != handle) {
            (bool ok, bytes memory result) = game.staticcall(abi.encodePacked(abi.encodeCall(IPrivateMatch.viewLoan, (room, seat)), session.player));
            if (!ok) revert Unauthorized();
            (, bytes32 loan,) = abi.decode(result, (uint8, bytes32, uint8));
            if (loan != handle) revert Unauthorized();
        }
    }

    function _actionRoom(address target, bytes calldata input) private view returns (uint256) {
        if (input.length < 36) revert Unauthorized();
        bytes4 operation = bytes4(input[:4]);
        uint256 id = abi.decode(input[4:36], (uint256));
        if (target == game) {
            if (operation == bytes4(keccak256("acceptBundle(uint256)"))) return _offerRoom(id);
            if (bundleLedger == address(0) && (operation == bytes4(keccak256("accept(uint256)"))
                || operation == bytes4(keccak256("closeDeal(uint256)")))) return Mogul(game).viewDeal(id).gameId;
            if (operation == START_AND_ROLL || operation == bytes4(keccak256("startQuickTurn(uint256,uint32)"))
                || operation == bytes4(keccak256("roll(uint256)"))
                || operation == bytes4(keccak256("buy(uint256)"))
                || operation == bytes4(keccak256("upgrade(uint256,uint8)"))
                || operation == bytes4(keccak256("propose(uint256,uint8,uint8,bytes32,bytes)"))
                || operation == bytes4(keccak256("concedeRanked(uint256)"))
                || operation == bytes4(keccak256("concedeTournament(uint256)"))
                || operation == bytes4(keccak256("develop(uint256,uint8,bool)"))
                || operation == bytes4(keccak256("endTurn(uint256)"))
                || operation == bytes4(keccak256("openAuction(uint256)"))
                || operation == bytes4(keccak256("bid(uint256,bytes32,bytes)"))
                || operation == bytes4(keccak256("requestAuction(uint256)"))
                || operation == bytes4(keccak256("releaseBid(uint256)"))
                || operation == bytes4(keccak256("submitBundle(uint256,uint24,uint8,uint256,bytes32,bytes)"))
                || operation == bytes4(keccak256("borrow(uint256,uint8,bytes32,bytes)"))
                || operation == bytes4(keccak256("repayLoan(uint256,bytes32,bytes)"))
                || operation == bytes4(keccak256("scoreNext(uint256)"))
                || operation == bytes4(keccak256("resolve(uint256,bytes,bytes)"))) return id;
        }
        if (target == propertyLedger && (operation == bytes4(keccak256("protectProperty(uint256,uint8,uint8)"))
            || operation == bytes4(keccak256("fundDistrict(uint256,uint8)")))) return id;
        if (target == bundleLedger && operation == bytes4(keccak256("closeOffer(uint256)"))) return _offerRoom(id);
        revert Unauthorized();
    }

    function _offerRoom(uint256 id) private view returns (uint256 room) {
        (bool ok, bytes memory result) = bundleLedger.staticcall(abi.encodeWithSignature("viewOffer(uint256)",id));
        if (!ok || result.length < 32) revert Unauthorized();
        room = abi.decode(result,(uint256));
    }
}
