const assert = require("node:assert/strict");
const { ethers, fhevm, network } = require("hardhat");

describe("Ranked matchmaking and verified standings", function() {
  this.timeout(120000);
  let game, players, outsider;

  beforeEach(async () => {
    const signers=await ethers.getSigners();
    players=signers.slice(0,4);
    outsider=signers[4];
    game=await ethers.deployContract("RankedMogul",[ethers.ZeroAddress]);
    await game.waitForDeployment();
  });

  async function matchFour() {
    for (const player of players) await (await game.connect(player).joinRankedQueue()).wait();
  }

  it("expires and cancels queue entries, then atomically seats four wallets", async () => {
    await game.joinRankedQueue();
    await assert.rejects(game.joinRankedQueue());
    await game.connect(outsider).joinRankedQueue();
    await game.connect(outsider).leaveRankedQueue();
    assert.equal((await game.rankedQueue(outsider.address)).expires,0n);
    assert.equal((await game.rankedQueue(players[0].address)).waitingPlayers,1n);

    await network.provider.send("evm_increaseTime",[901]);
    await network.provider.send("evm_mine");
    assert.equal((await game.rankedQueue(players[0].address)).waitingPlayers,0n);
    await matchFour();

    const view=await game.viewMatch(1);
    assert.deepEqual([...view.players],players.map(player=>player.address));
    assert.equal(view.seats,4n);
    assert.equal(view.phase,1n);
    assert.equal(await game.rankedMatches(1),true);
    const state=await game.rankedQueue(players[0].address);
    assert.equal(state.room,1n);
    assert.equal(state.active,true);
    assert.equal(state.waitingPlayers,0n);
    await assert.rejects(game.joinRankedQueue());
    await assert.rejects(game.connect(outsider).joinMatch(1));
  });

  it("records only the verified full-match result and accepts a rematch", async () => {
    await matchFour();
    assert.equal((await game.rankedStandings(0)).total,0n);
    for(let i=0;i<32;i++) {
      await network.provider.send("evm_increaseTime",[181]);
      await (await game.connect(outsider).endTurn(1)).wait();
    }
    for(let i=0;i<5;i++) await (await game.scoreNext(1)).wait();
    const pending=await game.pendingJob(1);
    const proof=await fhevm.publicDecrypt([pending.handle]);
    await (await game.resolve(1,proof.abiEncodedClearValues,proof.decryptionProof)).wait();
    await assert.rejects(game.resolve(1,proof.abiEncodedClearValues,proof.decryptionProof));
    const [total,entries]=await game.rankedStandings(0);
    assert.equal(total,4n);
    assert.deepEqual(entries.map(record=>[record.player,record.matches,record.wins]),
      players.map((player,i)=>[player.address,1n,i===0?1n:0n]));
    assert.equal((await game.rankedQueue(players[0].address)).active,false);
    await matchFour();
    assert.equal((await game.rankedQueue(players[0].address)).room,2n);
    assert.equal((await game.rankedStandings(0)).total,4n);
  });

  it("allows the active ranked player to concede and excludes private games", async () => {
    await game.createMatch();
    assert.equal(await game.rankedMatches(1),false);
    await assert.rejects(game.concedeRanked(1));
    await matchFour();
    await assert.rejects(game.connect(outsider).concedeRanked(2));
    await assert.rejects(game.connect(players[1]).concedeRanked(2));
    for (const player of players.slice(0,3)) await (await game.connect(player).concedeRanked(2)).wait();
    const view=await game.viewMatch(2);
    assert.equal(view.phase,6n);
    assert.equal(view.winner,4n);
    await assert.rejects(game.connect(players[3]).concedeRanked(2));
    assert.deepEqual((await game.rankedStandings(0))[1].map(({wins})=>wins),[0n,0n,0n,1n]);
    assert.equal((await game.rankedStandings(4))[1].length,0);
  });
});
