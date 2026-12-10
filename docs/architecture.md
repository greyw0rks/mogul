# Architecture

## Game state and authority

Practice uses the reducer in `lib/practice.ts`. The browser stores its current match and completed-match counters. The 24-tile board layout and economic parameters live in `lib/board.ts`.

For multiplayer, `contracts/Mogul.sol` owns the state machine, turn permissions, ownership and deadlines. Browsers read the same block-tagged Sepolia state and submit transactions with their wallets. The contract has no owner privilege to modify a match. Invite links contain a public room number; each wallet may join once per room.

Turns flow through Roll, Buy when applicable, and Manage. The active player can open a city auction from Buy. After eight rounds, the match enters incremental scoring. Any wallet can advance an abandoned turn or finish the pending proof work.

## Ranked matchmaking and standings

The ranked deployment extends the Classic game with a separate onchain queue. Each wallet signs its own entry transaction. Expired entries are pruned before seating, and the fourth active entrant creates and seats all four players in the same transaction. A wallet with an unfinished ranked match cannot enter the queue again. A participant can concede during their turn once pending proof and auction work has cleared.

Only ranked rooms invoke the standings update. The match finalizer increments each wallet's appearance count and the verified winner's win count in the same transaction as match completion. The browser reads paged counters at a common block, sorts by points and win rate, and highlights the connected wallet. Ranking uses wallet addresses and first-come matchmaking.

## Tournament bracket

A dedicated contract records eight wallet sign-ups, accepts withdrawals before the bracket fills, and opens two four-seat semifinals in sign-up order. Only their onchain match finalizers update the bracket. The second semifinal result seats both verified winners in a two-wallet final in the same transaction. The final uses ordinary Classic turn and settlement rules with two inactive board positions. The next cup opens when a champion is recorded. The site polls the public bracket and keeps a spectator on their selected cup while its results change.

## Timed Quick Play

The human seat starts each turn without a deadline. Only the human wallet can activate its current turn. Once activated, the deadline is the timestamp of the activation block plus 60 seconds and stays fixed through dice resolution and financial actions. Auctions initiated on that turn close by the same deadline. Settlement finishes before a pass so submitted bids and escrow are handled by the ordinary auction rules.

The UI queues the timeout before requesting the activation transaction. The worker checks the original turn number and onchain deadline before submitting an expired pass. While the human clock is running, it also resolves a pending public proof if the normal handoff was missed. After expiry, it completes any remaining settlement before it advances the bot turns. The next human turn has a fresh activation requirement. Timed Quick Play uses the `quick=2` room link. Classic and earlier Quick Play links retain their original contracts.

## Cash and access

Each seat has a separate euint32 cash ciphertext initialized from a unique random operand and the starting balance. Every update grants persistent ACL access to the contract and that seat's wallet. Public getters return opaque handles. The relayer opens balances for their owners after EIP-712 authorization. Online plaintext stays in browser memory, scoped to the wallet and displayed handle.

Bankruptcy clears property claims, resets property development levels and transfers available cash toward the mandatory payment. A verified affordability flag gates each purchase, upgrade and payment.

## Randomness and results

An encrypted 32-bit random value carries two independent 16-bit draws. The contract rejects out-of-range samples and verifies the KMS proof before moving the player. The pending ciphertext binds the proof to the room's current action. Financial operations expose only the outcome needed by the game rules.

## Auctions

The browser encrypts the bid and generates an input proof. The contract checks reserve and affordability, reserves eligible cash and ranks competing bids. The seat code is the only ranking value the contract makes publicly decryptable. The first-price winner pays their escrow and receives the property. Losing escrow is refunded at most one seat per transaction.

## Deals

The seller offers one property for a confidential cash price. The contract shares access to the asking price with the buyer and seller. Acceptance verifies the recipient, ownership and expiry. The match prevents concurrent balance and asset mutations during proof resolution, then executes the cash transfer and ownership change atomically. If payment is unaffordable, the offer closes. Counterparties, property, timing and outcomes are public chain metadata.

## Property-backed loans

The lending deployment accepts Zama-encrypted principal and payment inputs. The contract keeps each debt in an encrypted uint32 authorized for the borrower. A verified request credits cash and pledges the property in the same transaction. A verified repayment reduces cash and debt together and releases the property on payoff. A repayment exceeding debt or available cash leaves both values unchanged.

Collateral stays in the borrower's estate and is excluded from private sales until payoff. Bankruptcy releases the property with the rest of the estate and closes its loan. Scoring subtracts the remaining encrypted debt before ranking net worth. The collateral property, transaction activity, approval and payoff are public signals. Loan amounts and outstanding balances require borrower authorization.

## Dynamic markets

The market deployment selects a district and event from the first valid Zama dice proof in each round. The event applies before landing effects are evaluated. The stored market updates one district at a time. A later event replaces it, and an identical event in the same district cannot repeat immediately. Rates are integer basis points and each price, value, and rent rounds down to whole Mogul Cash.

The same market state drives purchase prices, sealed auction reserves, encrypted rent payments, and end-of-match asset values. City Economy and My Empire calculate quotes against that state at the same block as ownership and development levels. The managed bot worker asks the contract for current quotes. Construction costs, taxes, and lending limits use their original base rules.

## Limits and verification

The Hardhat suite covers private balance and trade ACLs, replay protection, deterministic ties, timeout progression, sealed reserves and winning-seat publication. It asserts the documented devnet budgets of 20 million aggregate and 5 million sequential HCU per tested transaction. Live budgets and latency require Sepolia measurement. [Zama HCU guide](https://docs.zama.org/protocol/solidity-guides/development-guide/hcu)

Players can observe ownership, positions, bid participation, bankruptcy, and the affordability of specific attempted actions. Combined with known game prices and taxes, these facts may reveal clues about a rival's cash. Successful trades and auctions publish no secret payment amount. Older ciphertexts remain decryptable by the wallets originally authorized for those values. Each transaction requires testnet gas.

## Match cities

`CityMogul` extends `MarketMogul` and stores an immutable city ID for each newly created room. Existing creation methods default to Emerald City. The city-specific methods emit `CitySelected`, and the UI reads `cityOf` alongside the room snapshot at the same block.

All cities use the same 24-tile turn and event rules. The onchain base-price lookup drives purchases, asset valuation, rent, development, auction reserves, and collateral. City market multipliers apply to purchase prices, asset values, and rent. The frontend board catalog supplies names, district palettes, and building art. Contract tests compare every configured base price with the catalog.

The Quick Play worker routes requests using the deployed contract address and reads city-specific quotes and development costs. A wallet can resume one active Quick Play room per city from the picker, and each room has its own bot authorization.

## Wallet progression

The profile reads wallet-indexed `PlayerJoined` events and corresponding `MatchCompleted` events from the configured Sepolia deployments. It uses one block-height cutoff with two confirmations. A result is paired with its indexed seat and deduplicated by contract address and room ID. Match history links to the completion receipt. There is no profile data in browser storage and no XP claim transaction.

The XP calculation uses only public membership and outcomes. Zama balances, loan balances, sealed bids and offer prices stay under the match contract’s existing access rules.

Achievements reuse the profile’s confirmed block cutoff and membership indexed by deployment and room. First Investment pairs a successful purchase approval with the corresponding property award in the same receipt. Auction Winner and Match Winner use the winner seat from the contract’s settlement or completion event. Each badge links to the earliest qualifying transaction across configured deployments.

## Friends and match invitations

`MogulSocial` records mutual wallet friendships and recipient-indexed invitations on Sepolia. A request becomes a friendship when the receiving wallet accepts. The sender can cancel a pending request, the receiver can decline it, and either wallet can remove an accepted friend. Paginated reads supply the Community page and the friend picker.

Only the host of an open registered lobby can invite an accepted friend. The contract checks that the recipient has yet to join and that the lobby has a free seat. The contract rejects a duplicate recipient and room pair. Each invitation retains both the game contract address and room ID. The recipient’s Community inbox derives its status from the match contract. Opening the lobby and signing its existing join transaction claims the seat.
