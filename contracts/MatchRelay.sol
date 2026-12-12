// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

contract MatchRelay is EIP712 {
    bytes32 private constant ACTION = keccak256("MatchAction(address player,address target,bytes32 inputHash,uint256 nonce,uint64 deadline)");
    address private immutable installer = msg.sender;
    address public game;
    mapping(address => bool) public destinations;
    mapping(address => uint256) public nonces;

    error Unauthorized();

    constructor() EIP712("MOGUL Sepolia", "1") {}

    function configure(address matchContract, address bundles, address infrastructure) external {
        if (msg.sender != installer || game != address(0)
            || matchContract.code.length == 0 || bundles.code.length == 0 || infrastructure.code.length == 0) revert Unauthorized();
        game = matchContract;
        destinations[matchContract] = true;
        destinations[bundles] = true;
        destinations[infrastructure] = true;
    }

    function execute(address player, address target, bytes calldata input, uint256 nonce, uint64 deadline, bytes calldata signature) external {
        if (!destinations[target] || input.length < 4 || deadline < block.timestamp || nonce != nonces[player]) revert Unauthorized();
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(ACTION, player, target, keccak256(input), nonce, deadline)));
        if (ECDSA.recover(digest, signature) != player) revert Unauthorized();
        nonces[player] = nonce + 1;
        (bool ok, bytes memory result) = target.call(abi.encodePacked(input, player));
        if (!ok) assembly ("memory-safe") { revert(add(result, 32), mload(result)) }
    }
}
