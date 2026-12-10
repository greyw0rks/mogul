const assert=require("node:assert/strict");
const {ethers,fhevm,network}=require("hardhat");
const {FhevmType}=require("@fhevm/hardhat-plugin");

describe("Living World insurance and repairs",function(){
  let game,ledger,host,players,address,room;

  before(async()=>{
    players=(await ethers.getSigners()).slice(0,4);
    [host]=players;
    game=await ethers.deployContract("ProtectedMogul");
    await game.waitForDeployment();
    address=await game.getAddress();
    ledger=await ethers.getContractAt("ProtectionLedger",await game.protectionLedger());
  });

  async function resolve(kind){
    const pending=await game.pendingJob(room);
    assert.equal(pending.kind,BigInt(kind));
    const proof=await fhevm.publicDecrypt([pending.handle]);
    await (await game.resolve(room,proof.abiEncodedClearValues,proof.decryptionProof)).wait();
  }

  async function roll(seat){
    let view;
    do {
      await (await game.connect(players[seat]).roll(room)).wait();
      await resolve(1);
      view=await game.viewMatch(room);
    } while (view.phase===1n);
    if ((await game.pendingJob(room)).kind===3n) await resolve(3);
    return view;
  }

  async function ownedOnOpeningTurn(){
    for(let attempts=0;attempts<9;attempts++){
      await (await game.createCityMatch(1)).wait();
      room=await game.matchCount();
      for(const player of players.slice(1)) await (await game.connect(player).joinMatch(room)).wait();
      const view=await roll(0);
      if(view.phase===2n){
        const tile=Number(view.positions[0]);
        await (await game.buy(room)).wait();
        await resolve(2);
        return tile;
      }
    }
    throw Error("No purchasable landing in the test fixtures.");
  }

  async function passToRound(round) {
    while ((await game.viewMatch(room)).turns<BigInt(4*(round-1))) {
      const view=await game.viewMatch(room);
      await network.provider.send("evm_setNextBlockTimestamp",[Number(view.deadline)+1]);
      await (await game.endTurn(room)).wait();
    }
  }

  const state=async tile=>(await ledger.viewProtection(room))[tile];
  const balance=async()=>fhevm.userDecryptEuint(FhevmType.euint32,await game.viewBalance(room,1),address,host);

  it("collects a private premium, pays one eligible claim, and restores only the repaired property",async()=>{
    const tile=await ownedOnOpeningTurn();
    const base=await game.basePriceForRoom(room,tile);
    const cash=await balance();
    assert.deepEqual([...(await game.viewWorld(room))],[]);
    await assert.rejects(ledger.connect(players[1]).protectProperty(room,tile,0));
    await assert.rejects(game.applyProtection(room,tile,1,1000));
    await assert.rejects(ledger.protectProperty(room,tile,1));
    await (await ledger.protectProperty(room,tile,0)).wait();
    assert.equal((await state(tile)).coveredRound,0n);
    await resolve(10);
    assert.equal((await state(tile)).coveredRound,1n);
    assert.equal(await balance(),cash-base*4n/100n);
    await assert.rejects(ledger.protectProperty(room,tile,0));

    await passToRound(2);
    await roll(0);
    const [warning]=await game.viewWorld(room);
    assert.equal(warning.round,2n);
    assert.equal(warning.district,BigInt(Math.floor(tile/6)));
    assert.ok(warning.rentBps<10000n);
    await assert.rejects(ledger.protectProperty(room,tile,1));
    await assert.rejects(ledger.protectProperty(room,tile,2));

    await passToRound(3);
    const loss=await game.quoteProperty(room,tile);
    assert.ok(loss.value<base&&loss.rent<base/5n);
    const preClaim=await balance();
    await (await ledger.protectProperty(room,tile,1)).wait();
    assert.equal(await balance(),preClaim+base*8n/100n);
    assert.equal((await state(tile)).claimedForecast,2n);
    await assert.rejects(ledger.protectProperty(room,tile,1));
    await (await ledger.protectProperty(room,tile,2)).wait();
    assert.equal((await state(tile)).readyRound,0n);
    await resolve(10);
    assert.equal(await balance(),preClaim+base*8n/100n-base*12n/100n);
    assert.equal((await state(tile)).readyRound,4n);
    assert.deepEqual([...(await game.quoteProperty(room,tile))],[...loss]);
    await assert.rejects(ledger.protectProperty(room,tile,2));

    await passToRound(4);
    assert.deepEqual([...(await game.quoteProperty(room,tile))],[base,base,base/5n]);
    const others=await Promise.all(Array.from({length:6},(_,i)=>game.basePriceForRoom(room,Math.floor(tile/6)*6+i)));
    const offset=others.findIndex((price,i)=>price>0n&&(Math.floor(tile/6)*6+i)!==tile);
    const other=await game.quoteProperty(room,Math.floor(tile/6)*6+offset);
    assert.ok(other.price<others[offset]);
  });

  it("blocks retroactive insurance and allows an uninsured owner to order repairs",async()=>{
    const tile=await ownedOnOpeningTurn();
    await passToRound(2);
    await roll(0);
    await assert.rejects(ledger.protectProperty(room,tile,0));
    await passToRound(3);
    await assert.rejects(ledger.protectProperty(room,tile,1));
    await (await ledger.protectProperty(room,tile,2)).wait();
    await resolve(10);
    assert.equal((await state(tile)).readyRound,4n);
  });
  it("ends the seller’s policy when a private deal changes ownership",async()=>{
    const tile=await ownedOnOpeningTurn();
    await (await ledger.protectProperty(room,tile,0)).wait();
    await resolve(10);
    const input=await fhevm.createEncryptedInput(address,host.address).add32(100).encrypt();
    await (await game.propose(room,tile,2,input.handles[0],input.inputProof)).wait();
    const offer=await game.dealCount();
    await (await game.endTurn(room)).wait();
    const view=await roll(1);
    if(view.phase===2n) {
      await (await game.connect(players[1]).buy(room)).wait();
      await resolve(2);
    }
    await (await game.connect(players[1]).accept(offer)).wait();
    await resolve(6);
    assert.equal((await game.viewMatch(room)).owners[tile],2n);
    assert.equal((await state(tile)).coveredRound,0n);
  });

});
