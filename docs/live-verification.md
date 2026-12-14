# MOGUL live Sepolia verification

[Play MOGUL](https://mogul-hackathon-preview.vercel.app/app/) · [Room 1 result](https://mogul-hackathon-preview.vercel.app/app/match/?room=1) · [Public source](https://github.com/greyw0rks/mogul-hackathon)

## Deployment

Contract [`0xFb4eE5Af42D03A8c419c34C1bBc72f5e6AA53A13`](https://sepolia.etherscan.io/address/0xFb4eE5Af42D03A8c419c34C1bBc72f5e6AA53A13) on Ethereum Sepolia, chain ID 11155111.
Deployment confirmed at block 12303670 with 26,141,014 gas. [Deployment transaction](https://sepolia.etherscan.io/tx/0x3e6443f18beca67a9e9f2b7c3c30d4e0305677c040f43c91a20f19ef35ad9b16)

## Live match evidence

| Step | Block | Transaction |
| --- | ---: | --- |
| Create room | 12303872 | [`0x2242539b8979…`](https://sepolia.etherscan.io/tx/0x2242539b8979d015ad499444ea5c763a86aa59db86203afe563fa1d4de9c7d19) |
| Fourth wallet joins | 12303875 | [`0x4e55980b2ef0…`](https://sepolia.etherscan.io/tx/0x4e55980b2ef0ab653fe70839bb7e63bfba4531d38bf97dd3838c9b98149b0aa9) |
| Verified random roll | 12303881 | [`0xfecc883c727f…`](https://sepolia.etherscan.io/tx/0xfecc883c727fea95c24730776a7f476d4710904cad112e86da93a5e9de5d4c34) |
| Sealed bid from seat 1 | 12303883 | [`0x7a34a572b688…`](https://sepolia.etherscan.io/tx/0x7a34a572b688683073b64bcc3bc20c770280d5ba19b2322da8b65876e14d2972) |
| Sealed bid from seat 2 | 12303883 | [`0x27cc71c0c566…`](https://sepolia.etherscan.io/tx/0x27cc71c0c566883cfa2d226a1319652cb761eff37584a117bb4af4fc6e5d1d5e) |
| Sealed bid from seat 3 | 12303883 | [`0x138e4240f47f…`](https://sepolia.etherscan.io/tx/0x138e4240f47f37f4617a95aae14284384207115495801c3d7a02151bdfd58ca8) |
| Seal pass from seat 4 | 12303883 | [`0x23de4bfc9c92…`](https://sepolia.etherscan.io/tx/0x23de4bfc9c9249fdcfb3e72daa9548d9262445a8b348792a8b9e374a0cbdda1b) |
| Verify auction winner | 12303886 | [`0x000465e0a3ce…`](https://sepolia.etherscan.io/tx/0x000465e0a3ceb00b9e8dcae4df533bd93ca1e49b4eb8b718116950bb4d27b6ab) |
| Release losing escrow | 12303887 | [`0xe47f9ba7d63d…`](https://sepolia.etherscan.io/tx/0xe47f9ba7d63d4b61fc0ddf0edd49daaf5ddb471dd2185fc1c7797415210842a9) |
| Encrypted offer | 12303892 | [`0xd3c2fd8a73fb…`](https://sepolia.etherscan.io/tx/0xd3c2fd8a73fb84c7a00fdedea83e3f44259271e78a323edfb563562dfb8b6da0) |
| Accept offer | 12303893 | [`0xddbcebb19162…`](https://sepolia.etherscan.io/tx/0xddbcebb191623800cf8afbea6315c6d61ec47ad8628177a3bda04cf67aab842a) |
| Settle private trade | 12303894 | [`0xd3c87413f062…`](https://sepolia.etherscan.io/tx/0xd3c87413f062a5768cac0dd20b87e58b82c7ec1cbd4d76b1bd84f70e992dff5b) |
| Verify a mandatory payment | 12303929 | [`0x4cac2e115027…`](https://sepolia.etherscan.io/tx/0x4cac2e1150275bfe494692222187c546a08a877ef8cfb36cd1d1d622b158ca84) |
| Verify match winner | 12303970 | [`0xf331c0e237d3…`](https://sepolia.etherscan.io/tx/0xf331c0e237d325702594441714fafeb02a9c5b916106ba8fbd56bee3711fc558) |

Room 1 completed with seat 1 as the winner.
The balance owner could decrypt their own balance, and a different wallet was denied. The seller and buyer could decrypt the same deal price, while a third wallet was denied. The auction selected the highest eligible sealed bid and refunded losing funds. Each result was checked against the live contract.

The match used four dedicated test wallets. The hosted room and wallet-authorized views were checked in a browser.

## Timed Quick Play

The browser test opened a timed Quick Play room on Sepolia and left the human seat idle for over one minute. The turn advanced only after the player confirmed **Play Turn**, the 60-second deadline expired, and the server submitted an expired pass. The tab was closed before expiry. All three bot seats rolled and completed their turns. A fresh tab showed **Play Turn** on the next human turn. [Open the test room](https://mogul-hackathon-preview.vercel.app/app/match/?room=1&quick=2)

| Step | Evidence |
| --- | --- |
| Timed contract deployment | [Sepolia contract](https://sepolia.etherscan.io/address/0x28463e25496BA4Be515D3b11A24e5A87642Af38c) |
| Human activates the 60-second turn | [Activation transaction](https://sepolia.etherscan.io/tx/0xa25db21d97fdd5b6f4d083f43f12b2cdcc2890461fa3ce96d986f45d03559ede) |
| Server passes the expired human turn | [Pass transaction](https://sepolia.etherscan.io/tx/0x6ba3e1c157ad3a43b0102df98481e6b42c0f9f126df2349e7a79e1579774a953), mined 24 seconds after expiry |
| Third bot returns control to the human | [Turn handoff](https://sepolia.etherscan.io/tx/0xff9002bf1ced8f8a9564e002601f350456b6887037d1e23489d36e49a81e93c9) |

## Live portfolio and wallet setup

Browser verification compared My Empire against live Sepolia holdings on Classic and both Quick Play contract versions. It checked the wallet’s owned properties, levels, public valuation, room-aware links and room discovery in a new browser session. A simulated wallet exercised adding Sepolia, the zero-balance faucet step, and the funded Quick Play state. A mobile guest entered the practice match without a wallet. [My Empire](https://mogul-hackathon-preview.vercel.app/app/empire/) · [Play](https://mogul-hackathon-preview.vercel.app/app/play/)

## Ranked Sepolia result

Four separately signed wallet transactions produced the first ranked room. One wallet joined, left, rejoined, then reopened the assigned match in a fresh tab. The match included a verified Zama dice roll and ended after three active players conceded in turn. The guest leaderboard refreshed automatically with one played match per wallet and three points for the verified winner. Local FHEVM tests also exercise the normal eight-round scoring path and reject replayed results. [Competitive Arena](https://mogul-hackathon-preview.vercel.app/app/competitive/) · [Ranked test match](https://mogul-hackathon-preview.vercel.app/app/match/?room=1&ranked=1)

| Step | Evidence |
| --- | --- |
| Ranked contract deployed | [RankedMogul on Sepolia](https://sepolia.etherscan.io/address/0x016502AebEa72B6C547835dF7Cf06Dfaa3c4D44b) |
| Fourth wallet starts ranked room 1 | [Match creation transaction](https://sepolia.etherscan.io/tx/0xcf9c0fb89e115db905990c67810361b3a4da89b19ed5f5206767ce0787b9c448) |
| Verify the dice roll | [Zama proof transaction](https://sepolia.etherscan.io/tx/0x38922d14f5b638ae60f1c3ea8416685407736dc2b365523dd69b3b21a5fe64e1) |
| Finish and update standings in block 12304589 | [Ranked result transaction](https://sepolia.etherscan.io/tx/0x5fe4f35e832e165f6f0faf91f6815de36bf7d30ed21c620a51a51aa0c85418d6) |

## Emerald City Cup on Sepolia

Eight funded test wallets filled Cup #1. The eighth sign-up opened two four-player semifinals. The first semifinal included a verified Zama dice roll. The matches ended through player concessions. An open guest tab showed the first winner with the final still waiting, then showed the two-wallet final once the second semifinal finished. The final transaction recorded the champion and opened Cup #2. The normal eight-round final scoring path also passed in the local FHEVM tests. [Completed bracket](https://mogul-hackathon-preview.vercel.app/app/tournaments/?bracket=1) · [Current sign-ups](https://mogul-hackathon-preview.vercel.app/app/tournaments/)

| Step | Evidence |
| --- | --- |
| Tournament deployment | [TournamentMogul on Sepolia](https://sepolia.etherscan.io/address/0x4648e5b962863dDfBe8fA70ff65b56dF9c0407c5) |
| Eighth sign-up opens two semifinals | [Sign-up transaction](https://sepolia.etherscan.io/tx/0xad3a7b2b057dd30c109c11a5a1ed0ccb8d0c26620e874dd0c81cb445e0788d9c) |
| Verify a semifinal roll | [Zama proof transaction](https://sepolia.etherscan.io/tx/0x1cdf4ef60ef3200bc65549c9866aa539f3850f3412a7b9c4a649b7cc68d13a40) |
| First semifinal records its winner | [Semifinal A transaction](https://sepolia.etherscan.io/tx/0xb8bca2a183696a9e1c0572167e9fd53583f018ea4e17153829241741f6970561) |
| Second semifinal opens the final | [Semifinal B transaction](https://sepolia.etherscan.io/tx/0x85d5b5a45f7fd14aee77b4e33900c06e467cf956502cdeec79119a6292866eb8) |
| Final records the champion and opens Cup #2 | [Championship transaction](https://sepolia.etherscan.io/tx/0xc76975c8b3ec6ab5bacec6badc9df25e0156ab1fd82f107100822525bc456766) |

## Encrypted lending on Sepolia

Four funded test wallets filled a lending room. A buyer acquired a property, pledged it from the hosted Private Vault, and revealed the encrypted debt with the borrower's wallet authorization. A different wallet and a public decryption request could not open the debt. The same browser submitted a partial repayment and a full payoff. The property stayed pledged after the partial payment and became tradeable after payoff. Local FHEVM tests also check over-limit requests, held collateral against preexisting offers, and the encrypted scoring deduction. [Lending Lobby](https://mogul-hackathon-preview.vercel.app/app/lobby/?lending=1) · [Test room](https://mogul-hackathon-preview.vercel.app/app/bank/?room=1&lending=1)

| Step | Evidence |
| --- | --- |
| Deploy the lending game | [LendingMogul on Sepolia](https://sepolia.etherscan.io/address/0x625c91Fc03f5FAdcEed726079C18bb897C86e499) |
| Credit a loan and lock the collateral | [Loan settlement](https://sepolia.etherscan.io/tx/0x273388e27c617440c6424bcee9504f7d92a1b98af49db95ead57f09193717923) |
| Reduce debt and keep the property pledged | [Partial repayment settlement](https://sepolia.etherscan.io/tx/0x588799b3b879ccf6bcededb6d58e7478b7dd44bac5adf0665b54822bfb51130e) |
| Clear debt and release the property | [Full payoff settlement](https://sepolia.etherscan.io/tx/0xe178007411f171cc307bbe71793462aab51683228c87868370467d6ff009e257) |

A separate hosted Quick Play test used the lending contract, seated three Otari-profiled bots through the worker, held the human turn, and opened the lending controls in the Vault. [Quick Play lending room](https://mogul-hackathon-preview.vercel.app/app/match/?room=2&quick=3) · [Room creation transaction](https://sepolia.etherscan.io/tx/0xd377e668684733f4ce20c37113a079123ed3a365add5af4649fab2ee44e7b634)

## Dynamic market event on Sepolia

A hosted Quick Play match seated a test wallet and three managed bots. The first verified roll published **Transit Expansion** in Market Quarter. The open match showed a City News toast and kept the event visible as an active market brief. The City Economy table and property panel matched the Sepolia quotes. Paper Lantern Market moved from M$ 630 to M$ 724 in purchase price and from M$ 126 to M$ 151 in rent. Prices and rent in an unaffected district matched their base rates. Local FHEVM tests also confirmed actual purchases and rent payments at changed rates and replacement of the event in the next round. [Live City Economy](https://mogul-hackathon-preview.vercel.app/app/economy/?room=1&quick=4)

| Step | Evidence |
| --- | --- |
| Deploy the market game | [MarketMogul on Sepolia](https://sepolia.etherscan.io/address/0xD236AC3D9c2A3841A12AEbF2DA0E2Fd5E3C104A6) |
| Create the market Quick Play room | [Room creation transaction](https://sepolia.etherscan.io/tx/0x582d392516bd8c7d85286f91c46f92e6bab38d740a0b927d78d01d6f25b20772) |
| Verify the roll and publish the event | [Market event transaction](https://sepolia.etherscan.io/tx/0xcf63f509ada479fd8f52d6d97659371701386e07261242f9fab69f0dc288379d) |

## Additional cities

[CityMogul](https://sepolia.etherscan.io/address/0xB0cDF04e567e732D06222B6cC7fB1BeddB2593dB) was deployed on Sepolia at block 12308648. [Deployment transaction](https://sepolia.etherscan.io/tx/0xe68aa224fda046703bd044252a159776973462643cdcb42a88bab13708ca2552)

In both Quick Play browser tests, the picker preview matched the onchain city ID, three managed bot wallets filled the room, and the human confirmed **Play Turn** and rolled. City News showed the selected district’s market event, and the City Economy table agreed with the contract’s purchase and rent quotes. My Empire resolved both named cities from the test wallet’s Sepolia room links.

| City | Quick Play | Room creation | Verified opening roll | Affected property | Live quotes |
| --- | --- | --- | --- | --- | --- |
| New Manhattan | [Room 1](https://mogul-hackathon-preview.vercel.app/app/match/?room=1&quick=5) | [Create](https://sepolia.etherscan.io/tx/0xe9b011c4ccb2aeba2d65215b27055907f1a5696ba44fa998c763afbdf03fd080) | [Market proof](https://sepolia.etherscan.io/tx/0x09aa8233d56bb8b50d6eb140684477ed9d5be8c67f42323ec6bdd180a6f22f50) | Copper Exchange, Exchange District | M$ 516 purchase · M$ 96 rent |
| Neo Tokyo | [Room 2](https://mogul-hackathon-preview.vercel.app/app/match/?room=2&quick=5) | [Create](https://sepolia.etherscan.io/tx/0xa91cb62d69d1706799beae815f9f3223040c18b7c94c559f4621127400ac27fd) | [Market proof](https://sepolia.etherscan.io/tx/0xcbc3ab86b9d7b5de42aaddd617de898eed03adba166cea508e3ea406d6cfe69d) | Quantum Spire, Quantum Heights | M$ 1272 purchase · M$ 265 rent |

The City Lobby also created [a Neo Tokyo room](https://mogul-hackathon-preview.vercel.app/app/lobby/?room=3&cities=1) on a mobile-width browser. Four test wallets filled its seats, and the game opened on the selected board. [Room creation](https://sepolia.etherscan.io/tx/0x4225886d7754e25eea104420b1d6e887feee14212aa969dfda7bfcd20ecc37a6) · [Fourth wallet joins](https://sepolia.etherscan.io/tx/0xd0bd9c2d29ffe438057e2d78fd0195b9605155c262cd6aa658485ed92d53c3f0)

## Wallet profile progression

The mobile public profile found the original Classic win and linked to its verified Zama scoring receipt. The profile also loaded earlier Ranked and Tournament results. Wallet switching, the public share link, and a reload returned the same totals for each wallet.

Four dedicated test wallets started [ranked room 2](https://mogul-hackathon-preview.vercel.app/app/match/?room=2&ranked=1). The room contributed zero XP while in progress. A contract-validated concession completed the result in block 12308766. The browser check compared live logs at a block cutoff before completion, then lifted that cutoff. Both open profiles updated automatically to the confirmed result. The winner moved from 500 XP at Level 3 to 750 XP at Level 4, and the other tested wallet gained 100 XP. [Winner’s profile](https://mogul-hackathon-preview.vercel.app/app/profile/?wallet=0x37855e9d3e40a9C10f6555BB752e41d375c6cEE5) · [Sepolia result receipt](https://sepolia.etherscan.io/tx/0xadd59fde08de58f25fcd0606abad49bb48b3c7b17687094f7455b31739687d07)

## Verified player achievements

The production browser check matched each badge to its earliest qualifying Sepolia receipt. A read cutoff at block 12304137 left First Investment locked while Auction Winner was already earned. Lifting the cutoff let the open profile unlock First Investment on its next refresh. The confirmed badges persisted after reload. The mobile profile showed the original match winner’s badge and a wallet with no qualifying actions showed all three badges locked.

| Badge | Profile | Verified Sepolia receipt |
| --- | --- | --- |
| First Investment | [Test buyer](https://mogul-hackathon-preview.vercel.app/app/profile/?wallet=0xADd56d4C9F82D567f2966e045e0b820E2D3Ba3e9) | [Direct property purchase](https://sepolia.etherscan.io/tx/0xeada871a45c1378d270a7052b4665931a6c16148429a93fd3c289c21c27cd9aa) |
| Auction Winner | [Test auction winner](https://mogul-hackathon-preview.vercel.app/app/profile/?wallet=0xADd56d4C9F82D567f2966e045e0b820E2D3Ba3e9) | [Sealed auction settlement](https://sepolia.etherscan.io/tx/0x000465e0a3ceb00b9e8dcae4df533bd93ca1e49b4eb8b718116950bb4d27b6ab) |
| Match Winner | [Test match winner](https://mogul-hackathon-preview.vercel.app/app/profile/?wallet=0xE57d43683D9d2ED42ADBcC92FC3F1Da84d872080) | [Match result](https://sepolia.etherscan.io/tx/0xf331c0e237d325702594441714fafeb02a9c5b916106ba8fbd56bee3711fc558) |

## Wallet friends and invites

[MogulSocial](https://sepolia.etherscan.io/address/0x9BfDA79D6C4AEf902900646059E12Db4668625eD) was deployed on Sepolia in block 12310274. [Deployment transaction](https://sepolia.etherscan.io/tx/0xbfd2e9f527e762ddd5ea470ace0b0355ca32a1c833d85346fad1f47819d9f8f3)

Two dedicated wallets sent and accepted a friend request through the production UI. Both Community views recognized the friendship. The host selected its friend from the New Manhattan lobby. The recipient’s mobile inbox displayed the invite and opened the exact room, then the recipient signed the join. Two more test wallets filled the room and the browser opened the board. After joining, the inbox showed the room as joined. Dismissing the invite stayed in effect after reload. A different wallet’s inbox had no copy of the invite. [Community](https://mogul-hackathon-preview.vercel.app/app/community/) · [Open test room](https://mogul-hackathon-preview.vercel.app/app/match/?room=4&cities=1)

| Step | Sepolia receipt |
| --- | --- |
| Send request | [Friend request](https://sepolia.etherscan.io/tx/0x3bb4b2031a4cc9662bc459050801953da0db17620e8b1ba7beb157fc96737024) |
| Accept request | [Wallet acceptance](https://sepolia.etherscan.io/tx/0x3ddb60dbc51223e72709727a3aac1c1e0f0b91c4b7943cb9904f4494f97d3e9b) |
| Create New Manhattan lobby | [Room creation](https://sepolia.etherscan.io/tx/0x4f6e85807447afca96a6d239ad9fcd485f8ff786c9530bceddf7c8b7c96dd996) |
| Send room invitation | [Direct invite](https://sepolia.etherscan.io/tx/0x1904a4a87ec0bcbd5fe194b21e0f180645015fed78075650acfb0f3de06e8e87) |
| Recipient joins | [Invited wallet joins](https://sepolia.etherscan.io/tx/0xae638b63372a455b50e1cc852daf9700acd6526238eb907ca037262f554e9e66) |
| Fourth seat joins and opens match | [Fourth wallet joins](https://sepolia.etherscan.io/tx/0x9eb9bf4da45f71f1315939b1c25d95ca03fedcd271fb77a340bea2381be1e08b) |
| Mark invitation dismissed | [Dismiss invite](https://sepolia.etherscan.io/tx/0x200d41e9dbdb39acd321ca2a07e7f4fdd0d0d5ffeab283e6e02f4e3c605d5db4) |

## MOGUL Live and Living World

The production browser check opened [New Manhattan Quick Play room 1](https://mogul-hackathon-preview.vercel.app/app/match/?room=1&quick=5). MOGUL Live showed a sewer failure in the Exchange District, with six affected board tiles. City Economy agreed with the live Sepolia quote for Copper Exchange at M$ 516 to buy and M$ 96 rent after the event. [Verified market event](https://sepolia.etherscan.io/tx/0x09aa8233d56bb8b50d6eb140684477ed9d5be8c67f42323ec6bdd180a6f22f50)

## Full Quick Play match and recovery

[New Manhattan Quick Play room 5](https://mogul-hackathon-preview.vercel.app/app/match/?room=5&quick=5) ran an eight-round match with one dedicated human test wallet and three production managed bots. The browser created the room and exercised the failure cases. The test harness submitted the remaining human moves through the same Sepolia contract and queued them through the production API. The production workers handled the bots and final scoring.

The wallet adapter rejected the first **Play Turn** transaction and the board remained held. A retry activated the turn. A deliberate duplicate activation reverted on Sepolia. It neither restarted the clock nor advanced the turn. The test then withheld the browser’s dice-proof handoff for the test room and closed the tab. The original worker recovered the proof after the deadline and passed the expired turn.

After deployment of the fix, the test withheld the handoff again in the same room. This time the already-scheduled timeout worker verified the roll with **36 seconds left**. The player continued that turn and bought a property. The fault injection was limited to the test browser’s queue request. The shared Zama relayer remained live.

The contract counted **32 turn steps** and recorded market events in all eight rounds. Scoring evaluated four seats and the final receipt disclosed only the winning seat code, which matched seat **3** in the match state. The test wallet’s profile recorded the result once, awarded **100 XP**, and moved from **450 to 550 XP**. Reloading the profile preserved the result and its receipt link.

| Check | Sepolia receipt |
| --- | --- |
| Room creation | [Create Quick Play room](https://sepolia.etherscan.io/tx/0x035524bc5403fbc68b671af532b79302d80896ec1ea36989e36eb503b085f924) |
| Failed duplicate activation | [Reverted transaction](https://sepolia.etherscan.io/tx/0xe48d29d36984cba19392c541c5ec1727e4eb16804a6081e81afc873013caa06f) |
| Original offline proof recovery | [Proof verified after expiry](https://sepolia.etherscan.io/tx/0x9aa0cff549faac204605e17e77cb62cd7a6ac5abcb5af3fe28580a934e173089) |
| Recovery during the active turn | [Proof verified before expiry](https://sepolia.etherscan.io/tx/0x3a32af0b7ade758a6507f3457f06713f7a0cd42f7ae154488dd7b75deaacde2e) |
| Request final winner proof | [Encrypted score outcome request](https://sepolia.etherscan.io/tx/0x034e4040e0c725df3142368328946816572bc05f755f1933bbcb3d685981583a) |
| Final result and XP source | [Confirmed match result](https://sepolia.etherscan.io/tx/0xc15679170db1ab3c7fd47da3c51fe3a28e5b5cf721cedf63bf4233389b48c19b) |

[Open the test wallet profile](https://mogul-hackathon-preview.vercel.app/app/profile/?wallet=0x4908c697eab8a8a2FE95121d7dF8E3b5c16dc0a7)

## Guided live onboarding

A mobile Chromium test on production checked the no-wallet options, the MetaMask Mobile link, network switching with Sepolia added when missing, both faucet links, and copying the public wallet address. The test simulated a zero balance and then rechecked against a funded Sepolia test wallet. It did not request a faucet payout or open the mobile wallet app.

That funded wallet created a Neo Tokyo room in production. The browser rejected the first bot authorization, retried it, and confirmed that only one room creation transaction was sent. Three server-managed bots joined. The browser confirmed that the first human turn waited for **Play Turn**, displayed the guide above the board, then started the 60-second clock, rolled the dice, and ended the turn. [Play MOGUL](https://mogul-hackathon-preview.vercel.app/app/play/) · [Neo Tokyo test room](https://mogul-hackathon-preview.vercel.app/app/match/?room=6&quick=5)

A follow-up test used Pixel 7 browser emulation and a new test wallet with zero balance. The Sepolia PoW faucet paid **0.21 Sepolia ETH**. MOGUL recognized the funds, opened a Neo Tokyo room with three bots, and confirmed the opening roll and end turn. The new wallet signed real transactions through the test browser’s wallet adapter. [Faucet payout](https://sepolia.etherscan.io/tx/0xe0ee97f9a42b43db0f1a73f0b5bc3ab89f51b052ba62cf66f7853c9645e0190f) · [Neo Tokyo room 7](https://mogul-hackathon-preview.vercel.app/app/match/?room=7&quick=5) · [First turn completion](https://sepolia.etherscan.io/tx/0xa3e86cc41b9e950cca54e194aa972fdd9edceb13d9fef166c8cf17bbd3bc32a7)

| Step | Sepolia receipt |
| --- | --- |
| Create Neo Tokyo Quick Play room | [Room creation](https://sepolia.etherscan.io/tx/0x5bfe633cfaef19f8693573398a0ee1b15871ee69f0d84281806bdedb0eabaa4e) |
| Start the first-turn countdown | [Play Turn](https://sepolia.etherscan.io/tx/0x2dfde7ed36f76a392b4eba32da9008208bdffea677232da81f930951c4d5474e) |
| Roll the dice | [Roll Dice](https://sepolia.etherscan.io/tx/0x6c71505cfe7857342948ce717ec79d285a9da7e36a2dc5c38d6aedc073b63145) |
| Complete the first turn | [End Turn](https://sepolia.etherscan.io/tx/0x2a65776da2f02155f874d20e82f7969e6d9379ff12a83f479db6bb56d5e31943) |

## Ordinary multiplayer recovery

Four test wallets joined a New Manhattan room on Ethereum Sepolia. The production mobile browser test kept the last confirmed board visible during a simulated Sepolia read failure and recovered with **Retry Room Update**. It then disconnected and reconnected the second player’s test wallet without leaving the room.

The host rolled first. The second player blocked one Zama proof request in the test browser, waited for the retry control, and declined the first verification transaction. A second retry submitted the live proof successfully. After the host’s turn expired, the second player advanced the turn and the contract handed them the next seat. [Open test room](https://mogul-hackathon-preview.vercel.app/app/match/?room=8&cities=1)

| Step | Sepolia receipt |
| --- | --- |
| Create an ordinary four-wallet room | [Room creation](https://sepolia.etherscan.io/tx/0x1b98e13e3e47158deb8e930d4b0f7cd25bcfe53e0815e4b2c4e0cebc3a18eb80) |
| Request the dice proof | [Host rolls](https://sepolia.etherscan.io/tx/0xd623408d894bc887b26b330d3130249a1333383fa5025854f5d8cca86be2e7e6) |
| Verify the host’s result from a different seat | [Proof settlement](https://sepolia.etherscan.io/tx/0xa5c4a95b0f5a23333f44591421950efe89c31da0c001c1beaf099a041b953b98) |
| Advance the host’s expired turn | [Turn advancement](https://sepolia.etherscan.io/tx/0x90f288d3ed0ee19cef83dc9e25191111982c17eb4b72adb0e678fcc8a79b2239) |

## Living World district warnings and recovery

[WorldMogul](https://sepolia.etherscan.io/address/0xC8F8f66859Bd8351a472710399564335c0b03874) deployed on Sepolia in block 12311054. [Deployment receipt](https://sepolia.etherscan.io/tx/0x5ba1dce4838a5651add6bfd81170bc6248cc7025a05eeb33cc9f06fde9c57191)

The production Quick Play test used one test wallet and three server-managed opponents in New Manhattan. The first verified roll published a district forecast for Hudsonfront. Mobile Chromium showed the current stage in City News at each boundary. City Economy agreed with the contract quote for Juniper Brownstones through the warning, full impact, both recovery rounds, and restoration. [Live City Economy](https://mogul-hackathon-preview.vercel.app/app/economy/?room=1&quick=6) · [Match board](https://mogul-hackathon-preview.vercel.app/app/match/?room=1&quick=6)

| Round | Stage | Property values | Rent | Purchase quote | Rent quote | Sepolia receipt |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Advance warning | 0% | 0% | M$ 340 | M$ 68 | [Stage transition](https://sepolia.etherscan.io/tx/0xf50bbb8d7701826e8b2ea577cc1f166832acfa0e47703538a5c87450f759f2c2) |
| 2 | Full impact | -20% | -25% | M$ 272 | M$ 51 | [Stage transition](https://sepolia.etherscan.io/tx/0x437b9ae4e3a4fe043822d9c876b837e5a3d003b43bcb5e2e8a57e63c4f900881) |
| 3 | Recovery 1 | -10% | -12.5% | M$ 306 | M$ 59 | [Stage transition](https://sepolia.etherscan.io/tx/0xb13706574b98a094b300e26b407f41c6678e654f4dfd96fbbc63b000221609b9) |
| 4 | Recovery 2 | -5% | -6.25% | M$ 323 | M$ 63 | [Stage transition](https://sepolia.etherscan.io/tx/0x4963b982eb824c40fade3bdab620443c1bae8378af32fb885c84b85179908a20) |
| 5 | Restored | 0% | 0% | M$ 340 | M$ 136 | [Stage transition](https://sepolia.etherscan.io/tx/0x672b6e1dc6c4f98233ff273fdaffbd1359f9bbce72c110b86f20f9533301e406) |

Juniper Brownstones gained one development level during the second recovery round. The restored M$ 136 rent is the property’s level-one baseline. The production board also displayed a City News notification as the second recovery round began.

## Living World insurance and repairs

[ProtectedMogul](https://sepolia.etherscan.io/address/0xD8F638436ccF860364410309223303742f523827) deployed on Sepolia in block 12311260. It created a [property protection ledger](https://sepolia.etherscan.io/address/0x75Ab148FD0b84774E185f65A8Eed0E5Dc046397E) for premiums, claims, and repair progress. [Deployment receipt](https://sepolia.etherscan.io/tx/0xa442e2a4137afa003f8d279618686a054dc72c4376263af617d733744f6e88f0)

A four-wallet New Manhattan match insured **Ledger House** for **M$ 38** in the opening round. After the district hazard took effect, the production mobile browser filed a **M$ 76** claim and verified that exact credit in the owner’s encrypted balance. It then submitted the **M$ 115** repair expense. City News showed the work scheduled for the next round, then confirmed completion. The property value returned from **M$ 768** to **M$ 960**, and rent returned from **M$ 144** to **M$ 192**. An unrepaired property in the same district still used the recovery rate. City Economy matched the on-chain quotes. [Live City News](https://mogul-hackathon-preview.vercel.app/app/economy/?room=1&protected=1)

The corrected deployment also seated all three managed bots in a new Quick Play match and showed the Insurance & Repairs tab before the opening turn. [Quick Play room](https://mogul-hackathon-preview.vercel.app/app/match/?room=2&quick=7)

| Check | Sepolia receipt |
| --- | --- |
| Coverage requested | [Premium request](https://sepolia.etherscan.io/tx/0x30aa0068d44d33d3bb40ae2b33b7c593eb892b89519e1e83d951017af1d47881) |
| Zama confirms premium affordability | [Coverage starts](https://sepolia.etherscan.io/tx/0xaae7c77734469dd82a48d1275bd0e4fb78056992ff63de021cbb009f04f0b980) |
| Insurance claim credited | [Claim payout](https://sepolia.etherscan.io/tx/0x37caa6fe0414e84073e96b3c7e57eb5a8f366a05bc4fedd7294fd2d4aeaa17c4) |
| Repair requested | [Repair payment request](https://sepolia.etherscan.io/tx/0x8e1ec5802e7f116c39249bb182765e3c56340f74a455d0b6f66c89699b8b3d5a) |
| Zama confirms repair affordability | [Work scheduled](https://sepolia.etherscan.io/tx/0xb33025fd9e0239edf64ea219f856e097b93222f9c23372f1b4872a11c833cdf6) |
| Next round begins and repair completes | [Round boundary](https://sepolia.etherscan.io/tx/0xa45d8ae74bed4215d39f88d7fc7308c7335fd518c933c5b2102e12a7d69ee968) |

## District infrastructure

[InfrastructureMogul](https://sepolia.etherscan.io/address/0x33E9891BBfe18F87e2dbf735c80e2e450a3aE8C6) deployed on Sepolia in block 12311672. The game creates an [infrastructure ledger](https://sepolia.etherscan.io/address/0xE7C222d3b96bb9747721db0E27327E9dE93Dc6c6) for district projects. [Deployment receipt](https://sepolia.etherscan.io/tx/0x6dbee0bfa1f832e54a6f522adba6c24ec74929199d59d8e8259345174948d87a)

A four-wallet New Manhattan test used the production mobile browser to fund **Exchange District** for **M$ 300**. The wallet’s authorized view confirmed the deduction from its encrypted balance. City News announced the funded project and its opening round while the property rates stayed unchanged. At the next round boundary, Guild Square rose from **M$ 870 to M$ 957** in property value and from **M$ 174 to M$ 200** in rent. City Economy matched the Sepolia quote. A property in a different district kept its original rates. [Live City News and City Economy](https://playmogul.vercel.app/app/economy/?room=1&infrastructure=1)

The new Quick Play contract seated the three managed bots and opened the board on the short production domain. [Quick Play room](https://playmogul.vercel.app/app/match/?room=2&quick=8)

| Check | Sepolia receipt |
| --- | --- |
| District funding submitted | [Fund upgrade](https://sepolia.etherscan.io/tx/0xb99b319e513b3a2f38074205e8f4a968c2de21119cd74c549f66d7e3ccb76e82) |
| Affordability proof settles payment | [Funding confirmed](https://sepolia.etherscan.io/tx/0xadf00fc19eecb40191b1e84c2bc2065eb819d5845a9adb36a8c59f5431d03dde) |
| Next round starts and the upgrade opens | [Round boundary](https://sepolia.etherscan.io/tx/0xd74ae488aa8f719265ef479d0cd9b7ee466464244537783cf8cc4f6b8ac7cecc) |

## Encrypted trade bundles and counteroffers

[TradeMogul](https://sepolia.etherscan.io/address/0x4988BBdF9341c58dF70135fe17c0Cb96e5508d9e) deployed on Sepolia in block 12311826. It registers a [bundle ledger](https://sepolia.etherscan.io/address/0xf4eaCAA3117543702eD17dB1fb1004D653C8E04d) and verifies encrypted affordability before settling each bundle. [Deployment receipt](https://sepolia.etherscan.io/tx/0x4e6ec4e71986b9484e0ce7b65e4adc4cfdc240de28c83140502ac3cd482dcf6f) · [Ledger registration](https://sepolia.etherscan.io/tx/0xcf6da884b93be9be2c23689587173b8aa6a65ffe48a320ddd1032e8ffd8c83e0)

The production Quick Play flow created a Neo Tokyo match, seated all three managed bots, and opened **Deal Room** from the board. [Quick Play room](https://playmogul.vercel.app/app/match/?room=2&quick=9) · [Room creation receipt](https://sepolia.etherscan.io/tx/0x7627ea440822fbfb80598178db26081d4adf80094a7d6058f3b1419b0e5920)

In a four-wallet New Manhattan room, the seller bundled **Ferry Row** and **Liberty Gate** using the production mobile Deal Room. The buyer sent a counteroffer, and the first offer became superseded. Each participant revealed the revised total with their own wallet. The Zama relayer denied the same request from a third seated wallet. Verification moved both properties in one transaction and the participants' authorized balance reads confirmed one **M$ 400** payment. [Live Deal Room](https://playmogul.vercel.app/app/empire/deals/?room=1&bundles=1)

| Check | Sepolia receipt |
| --- | --- |
| Original encrypted offer | [View transaction](https://sepolia.etherscan.io/tx/0x95b8bfebb2bf45a1ce3e5eec34a966bff3ad1426edb9f9f6f26181942ea84494) |
| Buyer counteroffer | [View transaction](https://sepolia.etherscan.io/tx/0x6c669ea6fb49c2a5636eea746354627c491bbe3d6f3724dd05b11476cfe9da55) |
| Seller accepts latest terms | [View transaction](https://sepolia.etherscan.io/tx/0xb8a03ca7a26bc145a11d06e994605925d5b06c406a39405e7165d2eb73c9656a) |
| Affordability proof and both transfers | [View transaction](https://sepolia.etherscan.io/tx/0xfbcb78d0916a0fb4b83fb354b5680c0b5b17b2e449deed38f31d7a37518cc204) |

## District ownership rent and wallet permissions

[DistrictMogul](https://sepolia.etherscan.io/address/0xed2F327f21E0e01B90679D258cFa84fC1aaAE139) deployed on Sepolia in block 12324166, with its trade ledger registered. [Deployment receipt](https://sepolia.etherscan.io/tx/0x515928c012d8bbc3d463c00258b457225632b92d91801a451e76c26aadb1c11c) · [Ledger registration](https://sepolia.etherscan.io/tx/0x4eba600aec92e1be9d207e58c033ecf37d53050722a13a70036077217e7e8208)

The live Neo Tokyo Quick Play check confirmed seating all three bots, opening the board and Deal Room, and reading the district bonus state. A local contract test completed a district, verified an actual encrypted rent payment, then changed ownership and confirmed the bonus cleared. A production mobile browser check with a controlled complete-district RPC response verified matching amounts on the board, property details and My Empire. [Live room](https://playmogul.vercel.app/app/match/?room=1&quick=10) · [Room creation receipt](https://sepolia.etherscan.io/tx/0xacbb15e421414edf500bdd996a45935825c941311be1fe5c060b084ff38064c7)

Browser tests against Player Profile covered a wallet that rejects unauthorized account reads, a wallet that requires an explicit permission request, a wallet that cannot open the permission request, and a user declining the connection. [Player Profile](https://playmogul.vercel.app/app/profile/)

## Property classes, match feedback, and city effects

[ClassMogul deployed on Sepolia](https://sepolia.etherscan.io/tx/0x1f9bee025c21c10306f6b40eb194fa23cc31232011d397a2bc3b8378105ee7cf). New Manhattan room 1 returned **M$ 306 price and M$ 48 rent** for residential Juniper Brownstones, **M$ 390 and M$ 78** for commercial Hudson Pier Lofts, and **M$ 540 and M$ 129** for industrial Ferry Row. A verified purchase of commercial Ledger House appeared on the live board and in the buyer’s My Empire portfolio at **M$ 192 rent**. [Verified purchase](https://sepolia.etherscan.io/tx/0xfd2b211d74e8811e0d4be93e06618b33230c314ca29ab1607318352364242114)

The live Neo Tokyo Quick Play test started the countdown, closed the tab, and let the server pass the expired turn and play all three bot seats. On reopening, the fourth turn transition had returned to the human seat and the **Your turn** popup was waiting behind **Play Turn**. Practice passed the same held and auto-pass flow in a mobile browser. The ordinary New Manhattan room displayed the real on-chain countdown. [Quick Play room](https://playmogul.vercel.app/app/match/?room=2&quick=11) · [Countdown activation](https://sepolia.etherscan.io/tx/0x5bce1dc862305dcc7d25caf5b252d80507cb935a8c1c95589dbb2b4037e45764)

The verified Round 2 sewer forecast opened a City News popup and stayed highlighted after dismissal. When Round 3 began, the affected property displayed a water jet and spreading ripples. Production browser checks exercised both the WebGL and animated SVG paths, and controlled chain responses exercised the additional scenes. The same live test played the 48-second wind and birdsong loop. [Live board](https://playmogul.vercel.app/app/match/?room=1&classes=1) · [Verified forecast](https://sepolia.etherscan.io/tx/0x5b39570fc8b8882db2486156b74b96ea91e6fc75e34da6299e0983dc6d8209c9) · [Impact round](https://sepolia.etherscan.io/tx/0x930c55b830314fadc9a55da15d1820232a12a13015a1ad07b012fc5c877b8b16)

The history reader splits address filters and reads pruned ranges from a Sepolia history provider. On production it restored the connected profile that reported the error and reproduced the known ranked winner’s 750 XP and verified results. [Known results profile](https://playmogul.vercel.app/app/profile/?wallet=0x37855e9d3e40a9C10f6555BB752e41d375c6cEE5)

## Alternate development and sponsored turns

[DevelopmentMogul](https://sepolia.etherscan.io/address/0xBe7BC54AfA5202576276eb9bDB3eaE323d200b25) deployed on Sepolia in block 12324376. A separate [match relay](https://sepolia.etherscan.io/address/0xd86D03C4a43FDf2B42458e5Df9Fb964302C24998) verifies the player’s typed signature and submits that action using a funded Sepolia sponsor. [Deployment receipt](https://sepolia.etherscan.io/tx/0x616a980c0b81147a0d16d517d69a89c20c395fb486b29437e0fddeab85fb2c35) · [Relay registration](https://sepolia.etherscan.io/tx/0x4c3491932c53e950f8b2ddf11e59d4e5833ce4aade85eb5ce98ee970d4a36e64)

In a four-wallet New Manhattan match, the player signed a roll, purchase, both industrial developments, and the corresponding proof transactions. **Automated Fulfillment** brought Copper Exchange to **M$ 354 rent and M$ 926 value**. Adding **Facility Modernization** brought it to **M$ 442 rent and M$ 1,482 value**. My Empire displayed the same rates and both completed upgrades. The player’s Sepolia ETH balance did not change after joining. Local tests also verified that the relay rejects changed or reused signatures and accepts a signed encrypted auction bid. [Live property](https://playmogul.vercel.app/app/match/?room=1&development=1&tile=6) · [First upgrade proof](https://sepolia.etherscan.io/tx/0xa63bdc91c5b9c7565477a78e7fd3cf84bffda4fd5725f001b84907f2466c2437) · [Second upgrade proof](https://sepolia.etherscan.io/tx/0xaace958a7b1401d30fa1762866cd8d6fc873ed8f9590084659a9e438f54faba3)

In the production Quick Play check, the wallet sent one fee-paying room creation transaction. It then authorized **Play Turn** and **Roll Dice** with free signatures. The roll appeared below the board and its receipt identified the sponsor wallet as the transaction sender. The player’s Sepolia ETH balance stayed unchanged after creating the room. [Quick Play room](https://playmogul.vercel.app/app/match/?room=4&quick=12) · [Sponsored roll](https://sepolia.etherscan.io/tx/0x01ac95fa461e86b019cd8d47a7166f4dcb63bc65903e676757f4248340793c6d)

Two players then submitted private bids concurrently in a live Emerald City auction. The contract recorded both encrypted bids and neither player’s Sepolia ETH balance changed. [First sponsored sealed bid](https://sepolia.etherscan.io/tx/0x9b828c0f6bbdefa7f3d620a6228f6e054b318116796c579cb93bfb4a21096dde) · [Second sponsored sealed bid](https://sepolia.etherscan.io/tx/0xdae4b59d1fb3f6aedd7a1c0089c512dbc29696c25e6e4d345fd7c760308aa170)

## One match approval and automatic dice verification

The session-enabled game and relay are registered on Sepolia. The production Quick Play test paid for room creation, gave one typed approval for that match, then activated the turn and rolled with no further wallet prompts. The Zama proof settled in the background, and the player’s Sepolia ETH balance was unchanged after room creation. [Session deployment](https://sepolia.etherscan.io/tx/0xfd889a6882692a8d4ed3bf55023195344127af5684234e3d5586491a53198a1d) · [Live Quick Play room](https://playmogul.vercel.app/app/match/?room=2&quick=13) · [Sponsored roll receipt](https://sepolia.etherscan.io/tx/0x1b5afb34ee46dc59da8339db24c9c4f083d6912e7bee00bf405ef91334fb666c)

Contract tests confirmed that the session can sign more than one action and that an altered authorization, a different room, a replay, or an expired session is rejected.

In a live four-wallet room, the host gave one match approval, rolled, and purchased a property. Both proofs settled automatically, and the host's Sepolia ETH balance stayed unchanged after entering the room. [Four-wallet room](https://playmogul.vercel.app/app/match/?room=3&session=1) · [Sponsored roll](https://sepolia.etherscan.io/tx/0xf91dfee4af8b01e77881b334811ad394eadb92e540caaa2c3279456bd5588169) · [Sponsored purchase](https://sepolia.etherscan.io/tx/0x8e3a8ca05910da16905a949fdbed0bcadbad15dc50330d3e03a6be2535d91351)

## Private reveals with one match approval

The private-session edition uses one room approval for gameplay and private access. The Sepolia relay checks the room, the seated wallet, the handle, and the session key. Contract tests confirmed that the key opens the correct balance and cannot open a rival's balance, another room's balance, or grant access to a different key. A legacy gameplay approval cannot authorize private access. [Game deployment](https://sepolia.etherscan.io/tx/0xe6e59da327656b3fca51311cdad63afe1ed8daf7afbbb581c598c1872163fa6c) · [Relay registration](https://sepolia.etherscan.io/tx/0x3f9c248857e2455cedf5e053e9cc27e49d936e07aba4abeb1c4594c5d94225a2)

In production Quick Play, the player confirmed the room creation transaction and gave one match approval. The same approval covered Reveal Balance, Play Turn, and Roll Dice. The player spent no Sepolia ETH after room creation, and the public dice proof settled automatically. [Quick Play room](https://playmogul.vercel.app/app/match/?room=2&quick=14) · [Sponsored roll](https://sepolia.etherscan.io/tx/0x3ed6bc6221c21a51fd5cd53403b03e2a632038d65756490e82f8acf8f0943fab)

The buyer and seller each opened the M$ 321 test offer in a live four-wallet match using their own single match approval. The seller also opened the updated balance after a sponsored purchase. Neither wallet paid gas for the reveals. [Four-wallet Deal Room](https://playmogul.vercel.app/app/empire/deals/?room=1&private-session=1) · [Encrypted offer](https://sepolia.etherscan.io/tx/0x0dc6d2ec434582366323ddaaea9d9873a501a7e89acca16d21e35b8a0f6efbe7)

## Resuming after closing the tab

The browser recovered the same approval after the Quick Play tab closed. The player reopened the room, revealed the balance, started the turn, and rolled with one total match approval and no Sepolia gas after room creation. In a four-wallet room, the buyer and seller reopened the same Chromium profile after a full browser restart. Each used the original approval to reveal their balance and the same encrypted trade price. A browser storage test confirmed that the encrypted record survives a restart, is scoped to the match, and expires. [Quick Play room](https://playmogul.vercel.app/app/match/?room=3&quick=14) · [Four-wallet Deal Room](https://playmogul.vercel.app/app/empire/deals/?room=1&private-session=1)

## Approval until match completion

A contract test advanced the chain clock by three hours, then used the same match approval for a sponsored private balance reveal and turn action. The test finished and verified the match score, then confirmed that the same approval could no longer grant a private reveal or advance a turn. Browser storage tests kept the approval beyond the former time limit and cleared it on request. [Sepolia deployment](https://sepolia.etherscan.io/tx/0xf1f7535010c080987379b40a6bbfa776a17777ba6d67f371fd5cd80eb643a4b4) · [Relay registration](https://sepolia.etherscan.io/tx/0xb49f5da20448ebf489d48a874aaf65e914cb1d517047734159c7705cc0f9eab5)

A production Quick Play browser closed its tab and reopened the same room, then revealed its balance, started the timed turn, and rolled with the original approval. In a separate four-wallet match, the buyer and seller revealed the same encrypted trade price with one approval each. [Quick Play room](https://playmogul.vercel.app/app/match/?room=3&quick=15) · [Sponsored roll](https://sepolia.etherscan.io/tx/0xdc9343ffaf6adcefc38f43003c46e3af31a99c4fcfa306840f2a36206fd3da3d) · [Four-wallet Deal Room](https://playmogul.vercel.app/app/empire/deals/?room=4&lifetime-session=1)

## One entry confirmation and two-minute turns

Live Quick Play used one player wallet transaction to create and authorize the room. After reopening the tab, one Roll Dice click produced a sponsored receipt containing both the 120-second timer activation and the Zama proof request. The proof settled while the tab was closed. The same browser later revealed its balance with no extra wallet signature or gas. In a four-wallet Living World room, the creator and a joining player each used one entry transaction and then opened their own encrypted balance. Practice desktop and mobile smoke tests and all 43 automated tests passed. [Game deployment](https://sepolia.etherscan.io/tx/0x2fdd42022deddf5d9919f81da1a606e26a1ff03eafcfa5f8e9b1e10ebf524237) · [Sponsored roll](https://sepolia.etherscan.io/tx/0xa8d9ea64779046f32726754db4a3cac011ed90f29a2d7fe7d69e0dcc6d9cf6c5) · [Quick Play room](https://playmogul.vercel.app/app/match/?room=2&quick=16) · [Living World room](https://playmogul.vercel.app/app/lobby/?room=1&entry-session=1)

## One confirmation in ranked and tournaments

A live four-wallet ranked match registered the player’s browser key during queue entry. The two-minute deadline was confirmed on Sepolia. The player rolled and reopened the tab to reveal cash with the same key, and the dice proof settled in the background. [Ranked deployment](https://sepolia.etherscan.io/tx/0x737a32ba0907f38d1c3dad08ff5899e829fbb7de14b65a71625e727e18edf07c) · [Ranked room](https://playmogul.vercel.app/app/match/?room=2&ranked-entry=1) · [Sponsored ranked roll](https://sepolia.etherscan.io/tx/0xd89903d2ae4179ab8c576da21702971df39876554ae671fe64b8982a72294d02)

An eight-wallet tournament carried the key from one signup into the player’s semifinal and the final. Both rooms used two-minute turns. The player rolled in both rooms, the worker verified both rolls, and the player signed no more wallet transactions after signup. Local tests also covered sponsored queue cancellation, signup withdrawal, and expiry of the active turn. [Tournament deployment](https://sepolia.etherscan.io/tx/0xcbedaf523363d419acbd6c6dd157f62196a5d43d7138cc8b9f4a48bf3c0f046c) · [Tournament bracket](https://playmogul.vercel.app/app/tournaments/?bracket=2&entry=1) · [Sponsored final roll](https://sepolia.etherscan.io/tx/0xc975bbb7044e6a5460419fe4dbc5a1535d36cf49f458636838eb347604a67c8a)

## Competitive turns advance with every tab closed

In ranked room 2 and both semifinals of tournament 3, the production worker passed expired turns from the independent Sepolia sponsor wallet. The receipts start the next turn with an onchain deadline exactly 120 seconds later. [Ranked pass](https://sepolia.etherscan.io/tx/0xf4e61af107d131149a2524628c94e6b099f07f7441dda4b32f5979319e91dfa4) · [Next ranked pass](https://sepolia.etherscan.io/tx/0xe5d5a637f6b97a9db1d37d9123abf1894340be3037c6cf3b20122498147b67a8) · [Semifinal one pass](https://sepolia.etherscan.io/tx/0xf5900734aa92be98604be07a94e84459e5da02dbe40bffe700eea962b4b6c189) · [Semifinal two pass](https://sepolia.etherscan.io/tx/0x8d329c739994b926d7f2c53647d81b1e1993b7a5f46d93bc4d6864e0a7a6c9bc)

The ranked player then reopened the room using the original browser approval, rolled once, and closed the tab. The sponsor settled the Zama proof and the worker passed at expiry. The browser sent no wallet transaction and requested no new wallet signature. [Sponsored roll](https://sepolia.etherscan.io/tx/0xebd1a8740da974d3314222adb8408eeeced00fa6134030d5397a771a196c7705) · [Onchain Zama resolution](https://sepolia.etherscan.io/tx/0x9271d18d48d9fc7eee01a0a4ec389e4965b8bfefec86bcaadffa0e3149fabba6)

## Last player standing

In [Neo Tokyo Quick Play room 1](https://playmogul.vercel.app/app/match/?room=1&quick=17), the player confirmed [entry](https://sepolia.etherscan.io/tx/0xbf326d6db9add0769f8a0e784295599b39e14d365a4ab27cbdd5720e56d1135e) once. The [sponsored roll](https://sepolia.etherscan.io/tx/0xe982086cb69e571c53bbf1433a2518fb688d88cb1f04a4485aa1e2557342f2d5) started a 120-second turn and resolved to three with the tab closed.

Local contract tests took a match through 260 turns, checked that rolling resets consecutive misses, and verified elimination after three missed turns in competitive play. Tournament tests advanced both semifinals into a fresh final. The live check covered Quick Play entry and rolling only.
