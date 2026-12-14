const assert = require("node:assert/strict");
const { ethers, fhevm, network } = require("hardhat");

describe("Sepolia tournament bracket", function() {
  this.timeout(120000);
  let game,players,outsider;

  beforeEach(async()=>{
    const signers=await ethers.getSigners();
    players=signers.slice(0,8);
    outsider=signers[8];
    game=await ethers.deployContract("TournamentMogul",[ethers.ZeroAddress]);
    await game.waitForDeployment();
  });

  async function fill() {
    for(const player of players) {
      const receipt=await (await game.connect(player).signUpTournament(1)).wait();
      const {globalHCU,maxHCUDepth}=fhevm.computeTransactionHCU(receipt);
      assert.ok(globalHCU<=20_000_000&&maxHCUDepth<=5_000_000);
    }
  }
  async function finishWithConcessions(id,seats) {
    for(const player of seats) {
      const receipt=await (await game.connect(player).concedeTournament(id)).wait();
      const {globalHCU,maxHCUDepth}=fhevm.computeTransactionHCU(receipt);
      assert.ok(globalHCU<=20_000_000&&maxHCUDepth<=5_000_000);
    }
  }

  it("supports withdrawing before eight entrants and locks the seated semifinals",async()=>{
    await game.signUpTournament(1);
    await assert.rejects(game.signUpTournament(1));
    await game.withdrawTournament(1);
    await assert.rejects(game.withdrawTournament(1));
    assert.equal((await game.viewTournament(1)).bracket.signedUp,0n);
    await assert.rejects(game.signUpTournament(2));
    for (const player of players.slice(0,7)) await game.connect(player).signUpTournament(1);
    assert.deepEqual([...(await game.viewTournament(1)).bracket.rooms],[0n,0n,0n]);
    await game.connect(players[7]).signUpTournament(1);
    const {bracket}=await game.viewTournament(0);
    assert.deepEqual([...bracket.entrants],players.map(player=>player.address));
    assert.deepEqual([...bracket.rooms],[1n,2n,0n]);
    assert.deepEqual([...(await game.viewMatch(2)).players],players.slice(4).map(player=>player.address));
    await assert.rejects(game.withdrawTournament(1));
    await assert.rejects(game.connect(outsider).joinMatch(1));
    await assert.rejects(game.connect(outsider).concedeTournament(1));
    await assert.rejects(game.connect(outsider).signUpTournament(1));
  });

  it("opens the two-seat final after both verified semifinals, then records the champion",async()=>{
    await fill();
    await finishWithConcessions(2,players.slice(4,7));
    let {bracket}=await game.viewTournament(1);
    assert.deepEqual([...bracket.winners],[ethers.ZeroAddress,players[7].address,ethers.ZeroAddress]);
    assert.equal(bracket.rooms[2],0n);

    await finishWithConcessions(1,players.slice(0,3));
    ({bracket}=await game.viewTournament(1));
    assert.deepEqual([...bracket.winners],[players[3].address,players[7].address,ethers.ZeroAddress]);
    const final=bracket.rooms[2];
    let view=await game.viewMatch(final);
    assert.deepEqual([...view.players],[players[3].address,players[7].address,ethers.ZeroAddress,ethers.ZeroAddress]);
    assert.deepEqual([...view.bankrupt],[false,false,true,true]);
    assert.equal(view.seats,2n);
    assert.equal(view.phase,1n);
    await assert.rejects(game.connect(outsider).joinMatch(final));

    for(let i=0;i<16;i++) {
      await network.provider.send("evm_increaseTime",[181]);
      await (await game.connect(outsider).endTurn(final)).wait();
    }
    assert.equal((await game.viewMatch(final)).phase,5n);
    for(let i=0;i<5;i++) await (await game.scoreNext(final)).wait();
    const {handle}=await game.pendingJob(final);
    const proof=await fhevm.publicDecrypt([handle]);
    await (await game.resolve(final,proof.abiEncodedClearValues,proof.decryptionProof)).wait();
    await assert.rejects(game.resolve(final,proof.abiEncodedClearValues,proof.decryptionProof));
    view=await game.viewMatch(final);
    assert.equal(view.phase,6n);
    assert.equal(view.winner,1n);
    assert.equal((await game.viewTournament(1)).bracket.winners[2],players[3].address);
    const next=await game.viewTournament(0);
    assert.equal(next.id,2n);
    assert.equal(next.bracket.signedUp,0n);
    await game.connect(players[3]).signUpTournament(2);
    assert.equal((await game.viewTournament(1)).bracket.winners[2],players[3].address);
  });
});
