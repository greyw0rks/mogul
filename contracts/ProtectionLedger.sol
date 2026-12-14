// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {RelayContext} from "./RelayContext.sol";

interface IProtectionGame {
    struct Board {
        address[4] players;
        uint8[4] positions;
        bool[4] bankrupt;
        uint8[24] owners;
        uint8[24] levels;
        uint8 seats;
        uint8 turn;
        uint32 turns;
        uint8 winner;
        uint8 lastDice;
        uint64 deadline;
        uint8 phase;
    }

    function viewMatch(uint256 id) external view returns (Board memory);
    function pendingJob(uint256 id) external view returns (uint8 kind, bytes32 handle);
    function basePriceForRoom(uint256 id, uint8 tile) external view returns (uint32);
    function applyProtection(uint256 id, uint8 tile, uint8 action, uint32 amount) external;
}

contract ProtectionLedger {
    struct Protection {
        uint32 coveredRound;
        uint8 claimedForecast;
        uint8 repairedForecast;
        uint32 readyRound;
    }

    address internal immutable game = msg.sender;
    mapping(uint256 => Protection[24]) private protection;
    mapping(uint256 => uint16) private hazards;
    error InvalidAction();
    error Forbidden();
    event PropertyProtection(uint256 indexed gameId, uint8 indexed tile, uint8 indexed action, uint32 round);

    modifier onlyGame() {
        if (msg.sender != game) revert Forbidden();
        _;
    }

    function viewProtection(uint256 id) external view returns (Protection[24] memory) {
        return protection[id];
    }

    // Actions are coverage (0), claim (1), and repair (2).
    function protectProperty(uint256 id, uint8 tile, uint8 action) external {
        IProtectionGame matchGame = IProtectionGame(game);
        IProtectionGame.Board memory board = matchGame.viewMatch(id);
        uint8 active = board.turn - 1;
        if (board.players[active] != msg.sender && board.players[active] != RelayContext.sender(game)) revert Forbidden();
        (uint8 job,) = matchGame.pendingJob(id);
        if (tile >= 24 || action > 2 || board.owners[tile] != board.turn || board.bankrupt[active] ||
            board.phase < 1 || board.phase > 3 || job != 0 || block.timestamp > board.deadline) revert InvalidAction();

        uint8 rate = _prepare(id, tile, action, board.turns / 4 + 1);
        matchGame.applyProtection(id, tile, action, matchGame.basePriceForRoom(id, tile) * rate / 100);
    }

    function _prepare(uint256 id, uint8 tile, uint8 action, uint32 round) private returns (uint8) {
        Protection storage asset = protection[id][tile];
        uint16 incident = hazards[id];
        uint8 warning = uint8(incident >> 8);
        uint8 district = uint8(incident);
        bool exposed = warning != 0 && tile / 6 == district && round < warning + 4;
        if (action == 0) {
            if (exposed || asset.coveredRound != 0) revert InvalidAction();
            return 4;
        }
        if (!exposed || round <= warning) revert InvalidAction();
        if (action == 1) {
            if (asset.coveredRound == 0 || asset.coveredRound > warning || asset.claimedForecast == warning) revert InvalidAction();
            asset.claimedForecast = warning;
            emit PropertyProtection(id, tile, action, round);
            return 8;
        }
        if (round >= warning + 3 || asset.repairedForecast == warning) revert InvalidAction();
        return 12;
    }

    function recordPayment(uint256 id, uint8 tile, uint8 action, uint32 round) public virtual onlyGame {
        Protection storage asset = protection[id][tile];
        if (action == 0) {
            asset.coveredRound = round;
        } else {
            asset.repairedForecast = uint8(hazards[id] >> 8);
            asset.readyRound = round + 1;
        }
        emit PropertyProtection(id, tile, action, round);
    }

    function clearPolicy(uint256 id, uint8 tile) external onlyGame {
        protection[id][tile].coveredRound = 0;
    }

    function repaired(uint256 id, uint8 tile, uint32 round) public view returns (bool) {
        Protection storage asset = protection[id][tile];
        return asset.readyRound != 0 && asset.readyRound <= round;
    }

    function hazardSample(uint256 id, uint32 round, uint32 sample) public onlyGame returns (uint32) {
        uint8[24] memory owners = IProtectionGame(game).viewMatch(id).owners;
        uint8 occupied;
        for (uint8 tile; tile < 24; ++tile) {
            if (owners[tile] != 0) occupied |= uint8(1 << (tile / 6));
        }
        if (occupied == 0) return 0;
        uint8 district = uint8(sample & 3);
        while ((occupied & uint8(1 << district)) == 0) district = (district + 1) % 4;
        hazards[id] = (uint16(round) << 8) | district;
        // Select flooding or sewer failure from the verified dice sample.
        uint32 kind = (sample & 4) == 0 ? 1 : 3;
        return uint32(district) | (kind << 16);
    }
}
