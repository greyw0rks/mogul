# MOGUL

MOGUL is a four-player property strategy game built with Zama on Ethereum Sepolia. Buy and develop property, collect rent, compete in sealed auctions, and negotiate private deals for single properties or bundles. Play continues until one player remains solvent. In ranked and tournament matches, missing three consecutive rolls eliminates a player.

[Play MOGUL](https://playmogul.vercel.app/app/play/) · [Watch a live Sepolia board](https://playmogul.vercel.app/app/match/?room=1&protected=1)

## How to play

- **Practice** opens in your browser without a wallet.
- **Quick Play** lets you pick a city and face three server-run opponents. Connect a Sepolia wallet and follow the faucet guide to get test ETH for gas.
- **Multiplayer** lets you share a room with friends. Roll the dice, buy or auction unowned property, and develop your holdings to raise rent. In Living World matches, district events change property values and rents. City News shows forecasts and recovery, and you can insure and repair your properties or fund district infrastructure.

## How Zama fits

MOGUL uses [Zama’s fully homomorphic encryption](https://docs.zama.org/protocol) so the game can enforce its rules on encrypted balances, bids, and deal prices. The board and property ownership are public. Only your wallet can reveal your cash, and only the buyer and seller can reveal a private deal price.

The contracts check whether players can afford purchases, compare sealed bids, and calculate the winner without exposing everyone’s funds. Sepolia verifies the proofs for public outcomes such as the winning bidder or the match result.

[Verified matches and transaction receipts](docs/live-verification.md) · [Setup and deployment](docs/runbook.md)
