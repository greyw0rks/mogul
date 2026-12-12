// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

contract MatchRelay is EIP712 {
    bytes32 private constant ACTION = keccak256("MatchAction(address player,address target,bytes32 inputHash,uint256 nonce,uint64 deadline)");
    bytes32 private constant SESSION = keccak256("MatchSession(address player,address delegate,uint256 room,uint64 expires)");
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

    error Unauthorized();

    constructor() EIP712("MOGUL Sepolia", "1") {}

    function configure(address matchContract, address bundles, address infrastructure) external {
        if (msg.sender != installer || game != address(0)
            || matchContract.code.length == 0 || bundles.code.length == 0 || infrastructure.code.length == 0) revert Unauthorized();
        game = matchContract;
        bundleLedger = bundles;
        propertyLedger = infrastructure;
        destinations[matchContract] = true;
        destinations[bundles] = true;
        destinations[infrastructure] = true;
    }

    function execute(address player, address target, bytes calldata input, uint256 nonce, uint64 deadline, bytes calldata signature) external {
        _execute(player, player, Action(target, input, nonce, deadline), signature);
    }

    function executeSession(Session calldata session, bytes calldata approval, Action calldata action, bytes calldata signature) external {
        if (session.delegate == address(0) || session.expires < block.timestamp || session.expires > block.timestamp + SESSION_LENGTH
            || action.deadline > session.expires || session.room == 0) revert Unauthorized();
        bytes32 grant = _hashTypedDataV4(keccak256(abi.encode(SESSION, session.player, session.delegate, session.room, session.expires)));
        if (ECDSA.recover(grant, approval) != session.player || _actionRoom(action.target, action.input) != session.room) revert Unauthorized();
        _execute(session.player, session.delegate, action, signature);
    }

    function _execute(address player, address signer, Action memory action, bytes calldata signature) private {
        if (!destinations[action.target] || action.input.length < 4 || action.deadline < block.timestamp || action.nonce != nonces[player]) revert Unauthorized();
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(ACTION, player, action.target, keccak256(action.input), action.nonce, action.deadline)));
        if (ECDSA.recover(digest, signature) != signer) revert Unauthorized();
        nonces[player] = action.nonce + 1;
        (bool ok, bytes memory result) = action.target.call(abi.encodePacked(action.input, player));
        if (!ok) assembly ("memory-safe") { revert(add(result, 32), mload(result)) }
    }

    function _actionRoom(address target, bytes calldata input) private view returns (uint256) {
        if (input.length < 36) revert Unauthorized();
        bytes4 operation = bytes4(input[:4]);
        uint256 id = abi.decode(input[4:36], (uint256));
        if (target == game) {
            if (operation == bytes4(keccak256("acceptBundle(uint256)"))) return _offerRoom(id);
            if (operation == bytes4(keccak256("startQuickTurn(uint256,uint8)"))
                || operation == bytes4(keccak256("roll(uint256)"))
                || operation == bytes4(keccak256("buy(uint256)"))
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
