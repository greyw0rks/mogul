# Local FHEVM benchmark

The Zama Hardhat plugin measured the following peak operations in the four-player test suite. Numbers are captured from mock transaction receipts, using the Zama executor's HCU accounting.

| Operation | Aggregate HCU | Sequential HCU |
| --- | ---: | ---: |
| Create or join room | 384,000 | 384,000 |
| Generate dice sample | 24,000 | 24,000 |
| Request purchase or development affordability | 84,000 | 84,000 |
| Settle approved purchase or development | 95,000 | 95,000 |
| Submit and reserve a sealed bid | 768,064 | 559,000 |
| Request the auction winner | 32,000 | 32,000 |
| Release one losing bid hold | 125,000 | 125,000 |
| Request private trade affordability | 227,000 | 143,000 |
| Settle an approved private trade | 250,000 | 125,000 |
| Score one seat | 402,000 | 402,000 |
| Request the match winner | 32,000 | 32,000 |

The test compares each executed operation to the published devnet limits of 20,000,000 aggregate and 5,000,000 sequential HCU. The actual Sepolia meter configuration, gas costs, latency and six-player modes were outside this four-seat benchmark. [Zama HCU limits](https://docs.zama.org/protocol/solidity-guides/development-guide/hcu)
