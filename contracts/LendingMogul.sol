// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {Mogul} from "./Mogul.sol";

contract LendingMogul is Mogul {
    enum LoanStatus { None, BorrowPending, RepayPending, Open, PartiallyPaid, Paid, Declined, Defaulted }

    struct Loan {
        uint8 collateral;
        euint32 outstanding;
    }

    mapping(uint256 => mapping(uint8 => Loan)) private loans;
    mapping(uint256 => euint32) private pendingLoanAmounts;
    mapping(uint256 => mapping(uint8 => LoanStatus)) private loanStatus;

    event LoanOpened(uint256 indexed gameId, uint8 indexed seat, uint8 indexed tile);
    event LoanRepaid(uint256 indexed gameId, uint8 indexed seat, bool closed);
    event LoanDefaulted(uint256 indexed gameId, uint8 indexed seat, uint8 indexed tile);
    event LoanDecision(uint256 indexed gameId, uint8 indexed seat, Job action, bool approved);

    function viewLoan(uint256 id, uint8 seat) external view returns (uint8 collateral, bytes32 outstanding, LoanStatus status) {
        Match storage game = _game(id);
        if (seat == 0 || seat > game.seats) revert InvalidAction();
        if (msg.sender != game.players[seat - 1]) revert Forbidden();
        Loan storage loan = loans[id][seat];
        return (loan.collateral, FHE.toBytes32(loan.outstanding), loanStatus[id][seat]);
    }

    function borrow(uint256 id, uint8 tile, externalEuint32 encryptedAmount, bytes calldata inputProof) external {
        Match storage game = _loanTurn(id);
        uint8 seat = game.turn + 1;
        if (tile >= 24 || game.owners[tile] != seat || loans[id][seat].collateral != 0) revert InvalidAction();
        uint32 limit = _basePrice(id, tile) / 2;
        euint32 amount = _readInput(encryptedAmount, inputProof);
        ebool eligible = FHE.and(FHE.gt(amount, 0), FHE.le(amount, limit));
        euint32 decision = FHE.select(eligible, FHE.asEuint32(1), FHE.asEuint32(0));
        _requestLoan(id, game, Job.LoanOpen, decision, amount, tile, seat);
    }

    function repayLoan(uint256 id, externalEuint32 encryptedAmount, bytes calldata inputProof) external {
        Match storage game = _loanTurn(id);
        uint8 seat = game.turn + 1;
        Loan storage loan = loans[id][seat];
        if (loan.collateral == 0) revert InvalidAction();
        euint32 amount = _readInput(encryptedAmount, inputProof);
        ebool withinDebt = FHE.and(FHE.gt(amount, 0), FHE.le(amount, loan.outstanding));
        ebool eligible = FHE.and(withinDebt, FHE.le(amount, game.balances[seat - 1]));
        euint32 approved = FHE.select(FHE.eq(amount, loan.outstanding), FHE.asEuint32(2), FHE.asEuint32(1));
        euint32 decision = FHE.select(eligible, approved, FHE.asEuint32(0));
        _requestLoan(id, game, Job.LoanRepay, decision, amount, loan.collateral - 1, seat);
    }

    function _loanTurn(uint256 id) private view returns (Match storage game) {
        game = _game(id);
        if (game.players[game.turn] != msg.sender) revert Forbidden();
        if (game.phase < Phase.Roll || game.phase > Phase.Manage || game.pending.kind != Job.None ||
            game.bankrupt[game.turn] || block.timestamp > game.deadline) revert InvalidAction();
    }

    function _requestLoan(uint256 id, Match storage game, Job kind, euint32 decision, euint32 amount, uint8 tile, uint8 seat) private {
        FHE.allowThis(amount);
        pendingLoanAmounts[id] = amount;
        loanStatus[id][seat] = kind == Job.LoanOpen ? LoanStatus.BorrowPending : LoanStatus.RepayPending;
        FHE.makePubliclyDecryptable(decision);
        _request(id, game, kind, FHE.toBytes32(decision), tile, seat, 0, 0);
    }

    function _settleLoan(uint256 id, Match storage game, Pending memory work, uint32 decision) internal override {
        euint32 amount = pendingLoanAmounts[id];
        pendingLoanAmounts[id] = euint32.wrap(bytes32(0));
        uint8 seat = work.recipient;
        emit LoanDecision(id, seat, work.kind, decision != 0);
        if (decision == 0) {
            loanStatus[id][seat] = LoanStatus.Declined;
            return;
        }

        Loan storage loan = loans[id][seat];
        if (work.kind == Job.LoanOpen) {
            loan.collateral = work.tile + 1;
            loanStatus[id][seat] = LoanStatus.Open;
            _loanBalance(game, seat, loan, amount);
            _balance(game, seat, FHE.add(game.balances[seat - 1], amount));
            emit LoanOpened(id, seat, work.tile);
        } else {
            _balance(game, seat, FHE.sub(game.balances[seat - 1], amount));
            bool paid = decision == 2;
            loanStatus[id][seat] = paid ? LoanStatus.Paid : LoanStatus.PartiallyPaid;
            if (paid) delete loans[id][seat];
            else _loanBalance(game, seat, loan, FHE.sub(loan.outstanding, amount));
            emit LoanRepaid(id, seat, paid);
        }
    }

    function _loanBalance(Match storage game, uint8 seat, Loan storage loan, euint32 value) private {
        loan.outstanding = value;
        FHE.allowThis(value);
        FHE.allow(value, game.players[seat - 1]);
    }

    function _canTrade(uint256 id, uint8 tile, uint8 seller) internal view override returns (bool) {
        return loans[id][seller].collateral != tile + 1;
    }

    function _onBankruptcy(uint256 id, uint8 seat) internal override {
        uint8 collateral = loans[id][seat].collateral;
        if (collateral == 0) return;
        delete loans[id][seat];
        loanStatus[id][seat] = LoanStatus.Defaulted;
        emit LoanDefaulted(id, seat, collateral - 1);
    }

    function _netWorth(uint256 id, Match storage game, uint8 seat, uint32 assets) internal override returns (euint32) {
        euint32 total = super._netWorth(id, game, seat, assets);
        Loan storage loan = loans[id][seat];
        // The pledged property remains owned. Even the lowest supported market value covers the original loan.
        return loan.collateral == 0 ? total : FHE.sub(total, loan.outstanding);
    }
}
