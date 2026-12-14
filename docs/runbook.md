# MOGUL setup and deployment

## Run the game

Requires Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000/app](http://localhost:3000/app) and choose **Play Now**, then **Start Practice**. Practice runs in the browser with three AI rivals and resumes from the same browser profile. Practice data uses local browser storage. Each new match starts with M$ 3,500 in virtual currency.

For a production-style preview, run `npm run build`, then `npm run serve`. The static export is in `out/`. It serves the Zama client bundles and WebAssembly assets from the same origin.

## Practice bot profiles

Practice seats three opponents from a six-character roster. Profiles influence cash reserves, purchases, sealed bids, development and trade acceptance. Classic game rules still determine legal actions and settlement.

To regenerate the strategy weights through Otari, set `OTARI_API_KEY` in the gitignored `.env.local` file, set `OTARI_REGION=eu` for an EU-scoped key, optionally set `OTARI_MODEL`, then run:

```sh
npm run bots:generate
```

The generator makes one authenticated request to Otari for six bounded profiles. Inspect `lib/bot-strategies.json` before using the weights. The browser reads the saved profiles and makes turn decisions locally.

## Start a Sepolia match

The hosted build uses [MOGUL on Ethereum Sepolia](https://sepolia.etherscan.io/address/0xFb4eE5Af42D03A8c419c34C1bBc72f5e6AA53A13), chain ID 11155111. Connect a funded Sepolia wallet and use the online lobby to create or join a room.

### Resume a multiplayer room

Open the same room link and connect the wallet you joined with. The board refreshes when you return to the tab. If Sepolia reads fail, the board keeps the last confirmed state and **Retry Room Update** refreshes it.

For a pending public result, choose **Verify Result**. The room shows when it is waiting for Zama and when it is ready for a wallet transaction. Use **Retry Verification** if the proof is unavailable or you decline the request. Any funded Sepolia wallet can verify the public proof. If a player leaves mid-turn, any funded wallet can choose **Advance Expired Turn** after Sepolia confirms the deadline. Settle a pending proof or auction before advancing.

### Living World districts

The original Living World rooms use the Sepolia [WorldMogul contract](https://sepolia.etherscan.io/address/0xC8F8f66859Bd8351a472710399564335c0b03874). Choose any of the three cities. The first eligible verified dice roll forecasts a district event. Prices and rents stay at baseline for that warning round. The next round applies the full modifier, followed by one round at half strength and one at quarter strength. Rates return to baseline the following round or at final scoring. A new forecast needs enough match time for both recovery rounds.

**City News** shows the district, current stage, upcoming stages, and exact percentage changes. **City Economy** shows the resulting purchase price, property value, and rent. The contract applies those same values to purchases, auctions, rents, and scoring.

To deploy this variant, set `MOGUL_DEPLOY_CONTRACT=WorldMogul` and run `npm run deploy:sepolia`. Set `NEXT_PUBLIC_MOGUL_WORLD_ADDRESS` for the static export and `MOGUL_QUICK_WORLD_CONTRACT` for the worker. Living World lobbies use `world=1` and managed rooms use `quick=6`. Existing City Lobby links and wallet friend invites continue to use the earlier CityMogul deployment.

### One approval per match

New [Living World rooms](https://playmogul.vercel.app/app/lobby/?session=1) and Quick Play matches use a short-lived signing key in the browser profile. After the player pays Sepolia gas to enter, their wallet approves one match for two hours. The app signs gameplay actions with that key and the MOGUL sponsor pays the network fees. The relay limits the approval to that wallet, room, and gameplay actions. The approval can be reused after closing the tab in the same browser profile until it expires.

Zama dice and payment proofs still settle on Sepolia. MOGUL submits routine public proofs in the background. The board shows **Rolling dice…** while it waits and offers a retry if confirmation stalls. Privately revealing cash, a bid, or an offer price uses the wallet’s separate decryption approval.

Deploy a separate `DevelopmentMogul` with the session-enabled match relay and set `NEXT_PUBLIC_MOGUL_SESSION_ADDRESS` and `MOGUL_QUICK_SESSION_CONTRACT`. New room URLs use `session=1` and `quick=13`. Legacy room links continue to select their original contracts.

### Alternate development and sponsored matches

In a new [Living World room](https://playmogul.vercel.app/app/lobby/?development=1) or Quick Play match, select an owned property during **Manage**. Choose a rent-focused or value-focused project. Residential properties offer Furnished Suites and Green Retrofit. Commercial properties offer Flexible Offices and Flagship Storefront. Industrial properties offer Automated Fulfillment and Facility Modernization.

Each property supports four upgrades in any mix. A rent-focused project adds 100% of base rent and 25% of base value. A value-focused project adds 50% of base rent and 75% of base value. Project cost is half the class-adjusted base price multiplied by the next upgrade number, rounded down before multiplying. The board and **My Empire** show current rates, completed projects, and the next upgrade’s effect under current district conditions. Zama verifies the payment before a project changes the property.

In these rooms, players pay Sepolia ETH to create or join a match. The wallet signs in-match actions and MOGUL submits them through a dedicated testnet sponsor. The relay verifies the player, destination, exact calldata, nonce, and expiration. Ciphertext inputs are sealed for the relay and the game still grants decryption to the authorized player wallets. Earlier rooms, Ranked, and Tournaments continue to use their original on-chain rules.

Deploy with `MOGUL_DEPLOY_CONTRACT=DevelopmentMogul`, set `NEXT_PUBLIC_MOGUL_DEVELOPMENT_ADDRESS` and `MOGUL_QUICK_DEVELOPMENT_CONTRACT`, and provision `MOGUL_MATCH_SPONSOR_KEY` as a private production environment variable for the funded Sepolia sponsor. Room links use `development=1` or `quick=12`.

### Property classes and on-board city effects

New [Living World rooms](https://playmogul.vercel.app/app/lobby/?classes=1) and Quick Play matches use residential, commercial, and industrial properties. Residential purchase prices are 90% of the original city price and base rent is 16% of that adjusted price. Commercial properties use 100% and 20%. Industrial properties use 115% and 24%. The game rounds down each step before applying developments, district market rates, and district ownership bonuses. The board includes a class legend, and each property card in **My Empire** shows its class and effective rent.

Confirm **Play Turn** to start the Quick Play or Practice countdown. Quick Play passes an expired turn on the server and holds the next human turn. Ordinary multiplayer shows its current on-chain deadline. **Nature Sounds** plays a loop of wind and birdsong.

A forecast outlines the district during the warning round. At impact, flooding and sewer failures show water effects on the board. Funded infrastructure shows roadworks until opening, then a transit scene. Active repairs show a work crew at the property. City editions with motorcade and transit events animate those scenes too. The live board renders these scenes with Three.js and keeps its SVG markers and City News available on browsers without WebGL.

Deploy with `MOGUL_DEPLOY_CONTRACT=ClassMogul` and configure `NEXT_PUBLIC_MOGUL_CLASS_ADDRESS` and `MOGUL_QUICK_CLASS_CONTRACT`. Links use `classes=1` for ordinary rooms and `quick=11` for Quick Play. Set `NEXT_PUBLIC_MOGUL_HISTORY_RPC_URL` to override the historical event reader if the primary RPC has pruned older blocks.

### District ownership rent bonus

In new [Living World rooms](https://playmogul.vercel.app/app/lobby/?districts=1) and Quick Play matches, own every purchasable property in a district to earn **25% extra rent** on those properties. City tiles do not count. The game applies the bonus after market and infrastructure effects, rounds down to whole Mogul Cash, and updates it when ownership changes. The board marks boosted properties, and **My Empire** shows district progress and the adjusted rent rates.

Deploy with `MOGUL_DEPLOY_CONTRACT=DistrictMogul` and configure `NEXT_PUBLIC_MOGUL_DISTRICT_ADDRESS` and `MOGUL_QUICK_DISTRICT_CONTRACT`. Living World links for this deployment use `districts=1`; Quick Play links use `quick=10`.

### Private trade bundles and counteroffers

In a new Quick Play match or [Living World room](https://playmogul.vercel.app/app/lobby/?bundles=1), open **Deal Room**. A seller can select up to four owned properties and name one buyer and one encrypted total price. The recipient can reveal the price, accept, reject, or send a counteroffer for the same bundle. Each counteroffer replaces the earlier offer and starts a new six-minute response window.

Accept the latest terms during **Manage** on your own turn. A buyer’s counteroffer authorizes that buyer’s payment if the seller accepts. The contract checks ownership, loan collateral, and encrypted affordability. Once the public proof verifies, payment and every property transfer settle together. The bundle, participants, and result are public. Both wallets can authorize viewing their own negotiated prices through Zama.

Set `MOGUL_DEPLOY_CONTRACT=TradeMogul` to deploy the match contract and register its negotiation ledger. Set `NEXT_PUBLIC_MOGUL_TRADE_ADDRESS` for the frontend and `MOGUL_QUICK_TRADE_CONTRACT` for the worker. Use `bundles=1` for private lobbies or `quick=9` for managed rooms. Earlier room links continue to open their original deployments.

### District infrastructure

The original infrastructure rooms use [InfrastructureMogul on Sepolia](https://sepolia.etherscan.io/address/0x33E9891BBfe18F87e2dbf735c80e2e450a3aE8C6). Owners can open **City Economy** during their turn and spend **M$ 300** to fund one upgrade in a district where they own property. The payment requires a Zama affordability proof. Ordinary four-wallet rooms have a **Verify Result** button for that proof.

The upgrade opens at the next round boundary and stays in effect for the rest of the match. It raises purchase prices and property values by **10%** and rents by **15%** across the district. The contract combines the upgrade with any district hazard or repair adjustment. City News shows the sponsor and opening round while work is funded, then shows the active rates.

Set `MOGUL_DEPLOY_CONTRACT=InfrastructureMogul` to deploy the game and its infrastructure ledger. Use `NEXT_PUBLIC_MOGUL_INFRASTRUCTURE_ADDRESS` for the static export and `MOGUL_QUICK_INFRASTRUCTURE_CONTRACT` for the worker. The new rooms use `infrastructure=1` or `quick=8`. Earlier room links keep their original contracts.

### Property insurance and repairs

The earlier insurance and repairs rooms use [ProtectedMogul on Sepolia](https://sepolia.etherscan.io/address/0xD8F638436ccF860364410309223303742f523827). The opening round gives players time to buy and insure properties. Starting in round two, the first eligible verified roll forecasts a sewer failure or flood in a district with property owners. City News keeps the warning, impact, and recovery timeline.

Open **Insurance & Repairs** from the match navigation. During your turn, insure an owned property for **4% of its base price** before its district is warned. The policy stays active while you own the property. File one claim during impact or recovery for **8% of base price**. The payout goes to your encrypted Mogul Cash balance.

Owners can pay **12% of base price** to repair an affected property during impact or the first recovery round. City News shows the expected completion round. At the start of that round, the repaired property’s rates return to baseline while the other properties in its district follow the regular timeline. The insurance premium and repair fee use the Zama affordability proof. In an ordinary room, choose **Verify Result** to confirm the payment.

Deploy with `MOGUL_DEPLOY_CONTRACT=ProtectedMogul`. Its constructor deploys the protection ledger. Set `NEXT_PUBLIC_MOGUL_PROTECTED_ADDRESS` in the static export and `MOGUL_QUICK_PROTECTED_CONTRACT` in the worker. New private rooms use `protected=1` and managed rooms use `quick=7`.

### Quick Play against three bots

Open [Play MOGUL](https://playmogul.vercel.app/app/play/) and follow the three steps. Connect an Ethereum wallet and add or switch to Sepolia. Copy your public wallet address to request test ETH from a faucet. Return to Play to refresh the balance, or choose **Recheck balance**. Test ETH pays network fees. The match gives each player their starting Mogul Cash.

Choose a city and select **Start Quick Play**. Confirm room creation in your wallet, then sign the separate, free authorization for the three bots to play in that room. If you decline the signature, choose **Continue Quick Play Setup** to resume the room you already created. **Play without a wallet** opens the practice match immediately.

The **Your first turn** guide sits above the board. Confirm **Play Turn** to start the 60-second clock, roll the dice, and follow the actions for the tile you land on. When available, you can buy the property, open an auction, or pass. Use **End Turn** when you’re done.

After you end your turn, the server completes the three bot turns even with the game tab closed. When the bots finish, the match holds your seat until you choose **Play Turn** and confirm it in your wallet. This starts a 60-second onchain countdown that runs with the tab closed. The server submits a pass at expiry and completes the bot turns. The server retries pending proofs while your turn is active. Any remaining proof or auction settlement finishes before the pass. On the board, **Lobby Music** plays the jazz loop and **City News** tracks purchases, developments, and auctions.

The Quick Play API and Vercel Queues worker limit requests to a signed room intent, validate the caller against the onchain room host and uses the public board plus each bot's authorized Zama values. Bot keys are held in the sensitive Vercel variable `MOGUL_QUICK_PLAY_KEYS` as a JSON array of three dedicated Sepolia signer keys. The Otari-generated numeric profiles are bundled with the bot runner. Each bot needs an available testnet gas balance.

To reproduce the Quick Play build, keep `NEXT_PUBLIC_MOGUL_ADDRESS` set to the original Sepolia contract for existing room links. Keep `NEXT_PUBLIC_MOGUL_QUICK_WAIT_ADDRESS` set to the previous waiting-turn contract. Set `NEXT_PUBLIC_MOGUL_QUICK_TIMED_ADDRESS` to the timed Quick Play contract and `NEXT_PUBLIC_MOGUL_QUICK_PLAY=1`. Run `npm run build` and `node scripts/stage-quick-play.mjs <empty-directory>`. Deploy the staged directory to Vercel with `MOGUL_QUICK_PLAY_KEYS`, `MOGUL_QUICK_WAIT_CONTRACT` and `MOGUL_QUICK_TIMED_CONTRACT` configured. Use matching contract addresses in the frontend build and the server. The staging script configures the queue topic and its turn worker.

### Ranked matchmaking

Open the [Competitive Arena](https://playmogul.vercel.app/app/competitive/) with a funded Sepolia wallet and choose **Join Ranked Queue**. The first four eligible wallets form a match in order of entry. A queue slot expires after 15 minutes, and **Leave Ranked Queue** removes it earlier. Reconnect the same wallet to recover the queue or open the assigned match. Ranked matches use the Classic board and standings start when a ranked match completes.

The leaderboard reads the ranked contract's public counters and refreshes automatically. Wins are worth three points. Ties are ordered by win rate, then wallet address. A player can concede during their own turn between proof or auction settlements. Conceding counts as a loss once the match finishes. Private rooms, practice and Quick Play are outside these standings.

Run `npm run compile` to export both contract ABIs. To deploy another ranked contract, set `MOGUL_DEPLOY_CONTRACT=RankedMogul` in the deployer's local environment and run `npm run deploy:sepolia`. Set `NEXT_PUBLIC_MOGUL_RANKED_ADDRESS` to the resulting address when building the site. Ranked room links carry `ranked=1`.

### Emerald City Cup

Open [Tournaments](https://playmogul.vercel.app/app/tournaments/) and sign up with a funded Sepolia wallet. You can withdraw until eight wallets have signed up. The eight entrants are seated in sign-up order across two four-player semifinals. The bracket shows confirmed semifinal results. Once both semifinal winners are verified, the game contract opens a two-wallet final with those winners. The final result records the champion and opens registration for the next cup.

Spectators can open the bracket and watch any tournament room. Entrants use the same wallet to reopen their matches. From a match or results page, choose **Tournament Bracket** to return to the cup. The bracket can also be shared with `?bracket=<id>`.

To deploy another instance, set `MOGUL_DEPLOY_CONTRACT=TournamentMogul` in the deployer's local environment and run `npm run deploy:sepolia`. Build the hosted site with `NEXT_PUBLIC_MOGUL_TOURNAMENT_ADDRESS` set to that deployment. Tournament room links include `tournament=1`.

### View your Sepolia portfolio

Open **My Empire** from the match navigation, or visit [My Empire](https://playmogul.vercel.app/app/empire/) with your match wallet connected. The page uses onchain ownership and development data for the selected room. Choose **Practice** to see your browser-saved holdings. The **Private Vault** needs a separate wallet authorization to reveal your cash.

Open **Play** in a browser with a wallet extension or a mobile wallet's browser. The guided flow links to MetaMask Mobile, the [MetaMask installer](https://metamask.io/download/), the [Google Cloud Sepolia faucet](https://cloud.google.com/application/web3/faucet/ethereum/sepolia), and the [Sepolia PoW faucet](https://sepolia-faucet.pk910.de/). A faucet can require sign-in or limit claims. Use the [Ethereum Sepolia faucet list](https://ethereum.org/developers/docs/networks/#sepolia) for alternatives.

### Borrow against a property

Start a new Quick Play match from [Play](https://playmogul.vercel.app/app/play/) or create a four-wallet match in the [Lending Lobby](https://playmogul.vercel.app/app/lobby/?lending=1). Buy a property, open **Private Vault**, and choose that property as collateral during your turn. You can borrow up to half its base purchase price in Mogul Cash at zero interest. There is one outstanding loan per player per match.

The Vault keeps the debt masked until you authorize **Reveal Loan Balance**. Submit a whole amount for partial repayment or choose **Use Full Balance** after revealing it. Successful payments reduce cash and debt together. Full payoff unlocks the collateral. A pledged property still earns rent, and debt reduces net worth at scoring. In timed Quick Play, banking is available before you start your turn clock. In a four-wallet lending room, use **Verify Result** to settle each request.

To deploy the lending contract, set `MOGUL_DEPLOY_CONTRACT=LendingMogul` and run `npm run deploy:sepolia`. Publish its address as `NEXT_PUBLIC_MOGUL_LENDING_ADDRESS` in the frontend build and `MOGUL_QUICK_LENDING_CONTRACT` for the Quick Play worker. Lending room links use `quick=3` or `lending=1`.

### Dynamic city economy

Start [Quick Play](https://playmogul.vercel.app/app/play/) or create a four-wallet room in the [Market Lobby](https://playmogul.vercel.app/app/lobby/?market=1). The first verified dice roll of each round selects a district and announces an investment surge, market slowdown, transit expansion, or business closures. The chosen event changes property values and rent for that district until the next event. City News announces both percentages and keeps the active event visible.

**City Economy** shows the current prices, asset values, and rent for the selected room. The contract uses those prices for purchases and auction reserves, those rents for payments, and those property values in the final score. Development costs and property-backed lending limits use base prices.

Deploy `MarketMogul` by setting `MOGUL_DEPLOY_CONTRACT=MarketMogul` and running `npm run deploy:sepolia`. Use its address as `NEXT_PUBLIC_MOGUL_MARKET_ADDRESS` in the frontend build and `MOGUL_QUICK_MARKET_CONTRACT` in the worker. Market room URLs use `market=1` or `quick=4`.

### Choose a city

Pick **Emerald City**, **New Manhattan**, or **Neo Tokyo** before starting [Quick Play](https://playmogul.vercel.app/app/play/) or opening a room in the [City Lobby](https://playmogul.vercel.app/app/lobby/?cities=1). The picker previews the board and its four districts. Quick Play seats three managed bots. The City Lobby gives you an invite link for three other Sepolia wallets.

New Manhattan features Hudsonfront, Exchange District, Grand Avenue, and East Docks. Neo Tokyo features Sakura Ward, Neon Crossing, Quantum Heights, and Bay Arc. Each board has 24 tiles, including 18 properties with its own base prices and rents. City News, the City Economy, auctions, private deals, and My Empire use the room’s city.

To deploy the multi-city contract, set `MOGUL_DEPLOY_CONTRACT=CityMogul` and run `npm run deploy:sepolia`. Set `NEXT_PUBLIC_MOGUL_CITY_ADDRESS` in the frontend build and `MOGUL_QUICK_CITY_CONTRACT` in the worker. City Lobby rooms use `cities=1`; managed rooms use `quick=5`. Browser practice, ranked matchmaking, and tournaments continue on Emerald City.

### Living World

In City Lobby and current Quick Play rooms, MOGUL Live presents the verified market event as a presidential visit, residential flooding, transit expansion, or sewer failure. The affected district shows the event on the board. The existing Sepolia contract sets the public value and rent changes. A sewer failure, for example, uses the early market contract’s business-closure rates of −20% property values and −25% rent.

### Player profiles and XP

Open [Player Profile](https://playmogul.vercel.app/app/profile/) from the header and connect your Sepolia wallet. Profiles show XP, level, match record, and links to match results and Sepolia receipts. **Copy Profile Link** shares a public, wallet-specific view.

Every completed Sepolia match gives seated wallets 100 XP. The winner receives another 150 XP. Every 250 XP advances one level from Level 1. Results enter the profile after two block confirmations, including results from earlier deployments. Players can check progress from any browser with the same wallet or public profile link.

The profile shows three achievements, each with a Sepolia receipt once earned. **First Investment** comes from a verified direct purchase. **Auction Winner** comes from the first settled sealed auction the wallet wins. **Match Winner** comes from the first confirmed match win. Purchase and auction badges can unlock before the match ends.

The profile reads indexed public events from the configured MOGUL deployments. Set `NEXT_PUBLIC_MOGUL_PROFILE_START_BLOCK` before rebuilding if a custom deployment requires an earlier scan start.

### Friends and match invites

Open [Community](https://playmogul.vercel.app/app/community/) with a Sepolia wallet. Enter a friend’s wallet address or choose **Add Friend** on their player profile. The recipient accepts the request from **Friend Requests**, and both wallets then see the friendship.

Create a room in the [City Lobby](https://playmogul.vercel.app/app/lobby/?cities=1), choose a friend under **Invite Friends**, and confirm **Send Match Invite**. The recipient opens the same room from **Community → Match Invites** and confirms **Join Room**. The fourth seat starts the match. An invite lets them find the lobby while a seat is open.

Friendships and invites use public Sepolia data. Sending or responding uses a wallet transaction and test ETH. To deploy that contract, configure the Classic, City, Lending, and Market contract addresses and set `MOGUL_DEPLOY_CONTRACT=MogulSocial` before running `npm run deploy:sepolia`. Set `NEXT_PUBLIC_MOGUL_SOCIAL_ADDRESS` for the frontend build.

### Reproduce the contract deployment

The [Sepolia integration guide](https://docs.zama.org/protocol/solidity-guides/getting-started/quick-start-tutorial/turn_it_into_fhevm) describes the FHEVM network configuration.

1. Copy `.env.example` to `.env.local`. Configure the Sepolia RPC and funded testnet deployer in the gitignored file.
2. Run `npm run compile` and `npm run deploy:sepolia`. Record the address and transaction hash from the deployment output.
3. Set `NEXT_PUBLIC_MOGUL_ADDRESS` to the deployed address and `NEXT_PUBLIC_SEPOLIA_RPC_URL` to a browser-accessible Sepolia endpoint. Rebuild the static export. A public host should serve the export over HTTPS.
4. On **Play → Online Lobby**, connect a Sepolia wallet and create a room. Copy the invite link and join it with three other funded wallets. The fourth seat starts the match. Reopen the same URL with the same wallet to resume.
5. After a roll or financial action requests verification, choose **Verify Result**. The client gets the Zama proof and sends it to the match contract.

Each solvent seat can send one sealed bid or pass. Once all have responded or the deadline has expired, request and verify the winner. Release escrow until the match returns to Manage. For trades, the seller names the property, recipient and encrypted asking price. The buyer reveals the price and accepts during Manage. Verify the affordability result to settle the sale. At the end of eight rounds, score each seat and verify the winning seat.

## Verify

```sh
npm run compile
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

The browser suite expects a local practice build at `http://localhost:3500`. Start one with `npm run dev -- --port 3500` or serve the static export on that port. Set `MOGUL_SMOKE_URL` for a different URL.

The contract suite runs through the Zama Hardhat mock and uses its HCU accounting. It covers owner-only balances, proof validation, four-player auction settlement, refunds, confidential trade ACLs and winner verification. The eight-round Sepolia run confirmed wallet signing, owner-only balance access, sealed auction settlement, private trade settlement, and onchain winner verification. See the transaction receipts for live gas usage.

## Submission materials

- [Architecture and privacy](architecture.md)
- [Live Sepolia match and transaction receipts](live-verification.md)
- [Local HCU measurements](benchmarks.md)
- [Live recording walkthrough](demo.md)
- [Artwork and generation prompts](artwork.md)

Standard Sepolia auctions have a five-minute bidding window. In timed Quick Play, the human auction closes by the turn deadline and settlement can continue afterward. The prototype uses Next.js, TypeScript, a keyboard-accessible SVG board, ethers and Zama's Relayer SDK. The match contract is the multiplayer authority, and browsers follow its state over Sepolia RPC.

The Zama Relayer SDK version is pinned for compatibility with the installed Hardhat plugin. Review the contract and toolchain independently before promoting the game beyond testnet.


### Private reveals with a match approval

Set `NEXT_PUBLIC_MOGUL_PRIVATE_SESSION_ADDRESS` for the static build and `MOGUL_QUICK_PRIVATE_SESSION_CONTRACT` for the Quick Play API, sponsor, and proof worker. Keep the previous session addresses configured for existing rooms. Use the freshly deployed DevelopmentMogul and MatchRelay pair for the new addresses.

In the private session edition, players confirm the Sepolia entry transaction and sign one `PrivateMatchSession` approval. That approval lets the browser key sign moves and request sponsored access to the seated player's current cash or loan balance and the price of a trade in that room where the player is the buyer or seller. The relay matches the ciphertext handle to the room and seat or offer, and only grants access to the approved browser key. The browser signs Zama's decryption request and opens the result locally. The server receives the signed action and ciphertext handle. It never receives the browser's private key or the amount.

The approval expires after two hours. Previously granted handles can still be decrypted by the same key. Access to new handles requires a valid approval. MOGUL stores the approval and its match key in encrypted IndexedDB storage in the current browser profile. Closing a tab or browser preserves the approval until it expires. Clearing site data, using a new profile, or blocking storage can require approval again. An active approval from the older tab-only build is migrated when the updated match page opens while that tab's data is still available. Legacy rooms keep their original reveal authorization.

### Approvals that last until the match ends

For new Quick Play and Living World rooms, configure `NEXT_PUBLIC_MOGUL_LIFETIME_SESSION_ADDRESS` on the frontend and `MOGUL_QUICK_LIFETIME_SESSION_CONTRACT` for the sponsor and bot worker. Leave the previous deployment addresses configured for room links and verified profile history.

The player's `ApproveUntilMatchEnds` signature authorizes one browser key and one room. The relay requires the player to be seated and checks the room phase on each use. Actions retain their own short signature deadline and nonce. The browser keeps the approval across restarts and clears the saved key when it confirms that the match ended. The relay stops accepting the approval at completion. Ciphertexts already shared with a browser key remain readable with that key if it was retained.

The two-hour approval remains available for rooms on the earlier relay. Players can start a new room to use the match-length approval.

### Entry confirmation and two-minute Quick Play turns

For new rooms, set `NEXT_PUBLIC_MOGUL_ENTRY_SESSION_ADDRESS` in the static build and `MOGUL_QUICK_ENTRY_SESSION_CONTRACT` for the relayer and bot worker. The wallet calls `enterCity` or `joinRoom` on the match relay, which seats the wallet on the board and registers its browser key in one transaction. The browser saves the key before asking for confirmation so it can recover if the tab closes. Subsequent moves and reveals use the registered key, without a separate wallet signature. The relay stops accepting the key at match completion.

In new Quick Play rooms, Roll Dice below the board starts the two-minute clock and requests encrypted dice randomness in the same sponsored transaction. The sponsor attaches the transaction to the timeout worker, which verifies the activation receipt and settles Zama proofs even after the tab closes. The board shows a pending roll until Sepolia confirms the result. Practice also starts a two-minute turn when the player rolls.

### Ranked and tournament entry on Sepolia

Configure the new ranked and tournament game addresses separately from their earlier deployments. Use `NEXT_PUBLIC_MOGUL_RANKED_ENTRY_ADDRESS` and `NEXT_PUBLIC_MOGUL_TOURNAMENT_ENTRY_ADDRESS` on the frontend and `MOGUL_RANKED_ENTRY_CONTRACT` and `MOGUL_TOURNAMENT_ENTRY_CONTRACT` on the sponsor and proof worker. Configure each game with its own MatchRelay using zero addresses for the unused bundle and property ledgers.

Queue entry or tournament signup registers a browser key. Ranked seating attaches it to that room. Tournament seating attaches the same key to the entrant’s semifinal and, when they qualify, to the final. The signed actions remain scoped to the active room. The same key can withdraw an open sign-up or leave the queue without another wallet confirmation.

Competitive turns start automatically and use a fixed two-minute deadline, including any auction within the turn. A server worker discovers seated matches, schedules each two-minute expiry, and passes expired turns even when every player is offline. Pending Zama proofs and auction escrow settle before the pass. The same worker handles scoring and tournament advancement. A seated player can still retry a delayed pass from the board. The leaderboard combines results from both ranked deployments, and earlier brackets keep their existing links.

Set a production `CRON_SECRET` for `/api/competitive-sweep`. After a rollout, send this endpoint on the production alias an authenticated GET to start its recurring queue scan. Vercel's daily schedule also restarts a missing scan. Only the live production deployment keeps scanning. The worker uses the funded `MOGUL_MATCH_SPONSOR_KEY` for pass and proof transactions. Keep that wallet separate from player seats.

## Last player standing

New Practice, Classic, Quick Play, ranked, and tournament matches continue until one player remains. Round numbers track progress. An unaffordable rent or city payment eliminates the debtor and immediately advances play.

Ranked and tournament seats have two minutes to roll. Expiring in the roll phase counts one miss. Requesting a roll resets the streak, and the server waits for any pending proof before passing. A third consecutive missed turn eliminates the seat. Each tournament final begins with fresh counts.

Deploy SurvivalMogul, RankedMogul and TournamentMogul with their own MatchRelay instances. Pair the three game addresses with the SURVIVAL, STANDING_RANKED and STANDING_TOURNAMENT settings in .env.example. Keep earlier addresses configured for active rooms and match history.
