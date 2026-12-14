const assert = require("node:assert/strict");
const { ethers, fhevm, network } = require("hardhat");
const { FhevmType } = require("@fhevm/hardhat-plugin");

describe("MOGUL · Zama FHEVM integration", function() {
  this.timeout(120000);
  let players, outsider, game, address;
  const metrics = new Map();

  async function measured(label, tx) {
    const receipt = await (await tx).wait();
    const { globalHCU, maxHCUDepth } = fhevm.computeTransactionHCU(receipt);
    assert.ok(globalHCU <= 20_000_000, label+" exceeds the documented devnet global budget");
    assert.ok(maxHCUDepth <= 5_000_000, label+" exceeds the documented devnet depth budget");
    const [global=0,depth=0] = metrics.get(label) || [];
    metrics.set(label,[Math.max(global,globalHCU),Math.max(depth,maxHCUDepth)]);
    return receipt;
  }

  beforeEach(async () => {
    const signers = await ethers.getSigners();
    players=signers.slice(0,4);
    outsider=signers[4];
    game=await ethers.deployContract("Mogul");
    await game.waitForDeployment();
    address=await game.getAddress();
    await measured("Create room",game.createMatch());
    for(const player of players.slice(1)) await measured("Join room",game.connect(player).joinMatch(1));
  });

  after(() => {
    console.log("  Peak local HCU by tested operation (global / depth)");
    for (const [action,[global,depth]] of metrics) console.log("    "+action+" "+global+" / "+depth);
  });

  async function verify(label="Verify public result") {
    const {handle} = await game.pendingJob(1);
    const disclosure = await fhevm.publicDecrypt([handle]);
    await measured(label,game.connect(outsider).resolve(1,disclosure.abiEncodedClearValues,disclosure.decryptionProof));
    return disclosure;
  }

  async function amount(n,player) {
    const input = await fhevm.createEncryptedInput(address,player.address).add32(n).encrypt();
    return [input.handles[0],input.inputProof];
  }

  async function openBalance(seat,signer=players[seat-1]) {
    return fhevm.userDecryptEuint(FhevmType.euint32,await game.viewBalance(1,seat),address,signer);
  }

  async function rollNext() {
    const snapshot=await game.viewMatch(1);
    const active=players[Number(snapshot.turn)-1];
    let view;
    do {
      await measured("Request dice",game.connect(active).roll(1));
      await verify("Verify randomness");
      view=await game.viewMatch(1);
    } while (view.phase===1n);
    if ((await game.pendingJob(1)).kind) await verify("Settle rent or tax");
    return game.viewMatch(1);
  }

  async function findSale() {
    for (let j=0;j<12;j++) {
      const view=await rollNext();
      if (view.phase===2n) return view;
      await (await game.connect(players[Number(view.turn)-1]).endTurn(1)).wait();
    }
    assert.fail("The first 12 eligible moves did not land on an unowned property.");
  }

  it("keeps room handles access-controlled and rejects actions from the wrong turn", async () => {
    assert.equal((await game.viewMatch(1)).seats,4n);
    assert.equal(await openBalance(1),3500n);
    assert.notEqual(await game.viewBalance(1,1),await game.viewBalance(1,2));
    await assert.rejects(openBalance(1,players[1]));
    await assert.rejects(fhevm.publicDecrypt([await game.viewBalance(1,1)]));
    await assert.rejects(game.connect(outsider).joinMatch(1));
    await assert.rejects(game.connect(players[1]).roll(1));
    await measured("Create room",game.createMatch());
    assert.notEqual(await game.viewBalance(1,1),await game.viewBalance(2,1));
    await game.roll(1);
    const {handle}=await game.pendingJob(1);
    const proof=await fhevm.publicDecrypt([handle]);
    const wrong=ethers.AbiCoder.defaultAbiCoder().encode(["uint32"],[BigInt(proof.clearValues[handle])^1n]);
    await assert.rejects(game.resolve(1,wrong,proof.decryptionProof));
    await verify("Verify randomness");
    await assert.rejects(game.resolve(1,proof.abiEncodedClearValues,proof.decryptionProof));
  });

  it("holds a Quick Play turn until the human starts it, then lets anyone pass it after two minutes", async () => {
    const bots=players.slice(1);
    const maxDeadline=(1n<<64n)-1n;
    await game.createQuickMatch(bots.map(bot=>bot.address));
    assert.deepEqual([...(await game.quickMatchBots(2))],bots.map(bot=>bot.address));
    await assert.rejects(game.connect(outsider).joinMatch(2));
    for (const bot of bots) await game.connect(bot).joinMatch(2);

    assert.equal((await game.viewMatch(2)).deadline,maxDeadline);
    await network.provider.send("evm_increaseTime",[3600]);
    await network.provider.send("evm_mine");
    await assert.rejects(game.connect(outsider).endTurn(2));
    await assert.rejects(game.roll(2));
    await assert.rejects(game.connect(outsider).startQuickTurn(2,0));
    await assert.rejects(game.startQuickTurn(2,4));

    const receipt=await (await game.startQuickTurn(2,0)).wait();
    const started=await ethers.provider.getBlock(receipt.blockNumber);
    assert.equal((await game.viewMatch(2)).deadline,BigInt(started.timestamp+120));
    await assert.rejects(game.startQuickTurn(2,0));
    await assert.rejects(game.connect(outsider).endTurn(2));

    await network.provider.send("evm_setNextBlockTimestamp",[started.timestamp+121]);
    await game.connect(outsider).endTurn(2);
    const view=await game.viewMatch(2);
    assert.equal(view.turn,2n);
    assert.equal(view.turns,1n);
    assert.ok(view.deadline<maxDeadline);
  });

  it("keeps the original two-minute cutoff through dice, auction settlement, and the next turn", async () => {
    const bots=players.slice(1);
    await game.createQuickMatch(bots.map(bot=>bot.address));
    for (const bot of bots) await game.connect(bot).joinMatch(2);

    let view;
    do {
      await game.startQuickTurn(2,(await game.viewMatch(2)).turns);
      const cutoff=(await game.viewMatch(2)).deadline;
      do {
        await game.roll(2);
        const {handle}=await game.pendingJob(2);
        const proof=await fhevm.publicDecrypt([handle]);
        await game.resolve(2,proof.abiEncodedClearValues,proof.decryptionProof);
        view=await game.viewMatch(2);
      } while (view.phase===1n);
      assert.equal(view.deadline,cutoff);
      if (view.phase===2n) break;
      const pending=await game.pendingJob(2);
      if (pending.kind!==0n) {
        const proof=await fhevm.publicDecrypt([pending.handle]);
        await game.resolve(2,proof.abiEncodedClearValues,proof.decryptionProof);
      }
      await game.endTurn(2);
      for (const bot of bots) {
        await network.provider.send("evm_increaseTime",[181]);
        await game.connect(bot).endTurn(2);
      }
      view=await game.viewMatch(2);
      assert.equal(view.deadline,(1n<<64n)-1n);
    } while (view.turns<28n);

    assert.equal(view.phase,2n);
    const cutoff=view.deadline;
    await game.openAuction(2);
    assert.equal((await game.viewMatch(2)).deadline,cutoff);
    await network.provider.send("evm_setNextBlockTimestamp",[Number(cutoff)+1]);
    await game.requestAuction(2);
    const {handle}=await game.pendingJob(2);
    const proof=await fhevm.publicDecrypt([handle]);
    await game.resolve(2,proof.abiEncodedClearValues,proof.decryptionProof);
    await game.releaseBid(2);
    assert.equal((await game.viewMatch(2)).deadline,cutoff);
    await game.connect(outsider).endTurn(2);
    assert.equal((await game.viewMatch(2)).turn,2n);
  });

  it("charges an encrypted purchase and development only after verified affordability", async () => {
    const view=await findSale();
    const seat=Number(view.turn), client=game.connect(players[seat-1]);
    const tile=Number(view.positions[seat-1]), before=await openBalance(seat), price=await game.tilePrice(tile);
    await measured("Request purchase",client.buy(1));
    await assert.rejects(client.endTurn(1));
    await verify("Settle purchase");
    assert.equal((await game.viewMatch(1)).owners[tile],BigInt(seat));
    assert.equal(await openBalance(seat),before-price);
    await measured("Request development",client.upgrade(1,tile));
    await verify("Settle development");
    assert.equal((await game.viewMatch(1)).levels[tile],1n);
    assert.equal(await openBalance(seat),before-price-price/2n);
    await assert.rejects(openBalance(seat,outsider));
  });

  it("settles four sealed bids with deterministic ties, releases losing escrow, and settles a private trade", async () => {
    const initial=await findSale();
    const active=Number(initial.turn);
    const tile=Number(initial.positions[active-1]);
    const base=await Promise.all(players.map((_,i)=>openBalance(i+1)));
    await measured("Open auction",game.connect(players[active-1]).openAuction(1));
    const bids=[1000,1000,0,4294967295];
    const input=await amount(bids[0],players[0]);
    await assert.rejects(game.connect(players[1]).bid(1,...input));
    await assert.rejects(game.requestAuction(1));
    await measured("Submit sealed bid",game.bid(1,...input));
    await assert.rejects(game.bid(1,...input));
    await assert.rejects(fhevm.publicDecrypt([input[0]]));
    for (let i=1;i<4;i++) {
      await measured("Submit sealed bid",game.connect(players[i]).bid(1,...await amount(bids[i],players[i])));
    }
    assert.equal(await openBalance(1),base[0]-1000n);
    assert.equal(await openBalance(2),base[1]-1000n);
    await measured("Request auction result",game.requestAuction(1));
    const info=await verify("Settle auction winner");
    assert.deepEqual(Object.values(info.clearValues),[4n]);
    assert.equal((await game.viewMatch(1)).owners[tile],1n);
    while ((await game.viewMatch(1)).phase===4n) await measured("Release losing reservation",game.releaseBid(1));
    assert.equal(await openBalance(1),base[0]-1000n);
    assert.equal(await openBalance(2),base[1]);
    assert.equal(await openBalance(3),base[2]);
    assert.equal(await openBalance(4),base[3]);
    await assert.rejects(game.releaseBid(1));

    await measured("Open private deal",game.propose(1,tile,2,...await amount(1300,players[0])));
    const offer=await game.viewDeal(1);
    assert.deepEqual(Array.from(await game.recentDeals(1,0)),[1n]);
    assert.equal(await fhevm.userDecryptEuint(FhevmType.euint32,offer.price,address,players[1]),1300n);
    assert.equal(await fhevm.userDecryptEuint(FhevmType.euint32,offer.price,address,players[0]),1300n);
    await assert.rejects(fhevm.userDecryptEuint(FhevmType.euint32,offer.price,address,players[2]));
    await assert.rejects(fhevm.publicDecrypt([offer.price]));
    await assert.rejects(game.connect(outsider).accept(1));
    await measured("Accept private deal",game.connect(players[1]).accept(1));
    await verify("Settle private deal");
    assert.equal((await game.viewDeal(1)).state,3n);
    assert.equal((await game.viewMatch(1)).owners[tile],2n);
    assert.equal(await openBalance(1),base[0]+300n);
    assert.equal(await openBalance(2),base[1]-1300n);
    await assert.rejects(game.connect(players[1]).accept(1));
  });

  it("advances abandoned turns and reveals only the verified winner after eight rounds", async () => {
    for(let turn=0;turn<32;turn++) {
      await network.provider.send("evm_increaseTime",[181]);
      await (await game.connect(outsider).endTurn(1)).wait();
    }
    assert.equal((await game.viewMatch(1)).phase,5n);
    for(let i=0;i<4;i++) await measured("Score player",game.connect(outsider).scoreNext(1));
    await measured("Request victory result",game.scoreNext(1));
    const winner=await verify("Settle victory");
    assert.deepEqual(Object.values(winner.clearValues),[4n]);
    assert.equal((await game.viewMatch(1)).winner,1n);
    assert.equal((await game.viewMatch(1)).phase,6n);
    await assert.rejects(game.scoreNext(1));
  });
});
