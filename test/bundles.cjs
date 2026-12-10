const assert=require("node:assert/strict");
const {ethers,fhevm,network}=require("hardhat");
const {FhevmType}=require("@fhevm/hardhat-plugin");

describe("Private bundle negotiations",function(){
  let game,ledger,players,seller,buyer,observer,room,address;
  before(async()=>{
    players=(await ethers.getSigners()).slice(0,4);
    [seller,buyer,observer]=players;
    game=await ethers.deployContract("TradeMogul");
    await game.waitForDeployment();
    address=await game.getAddress();
    ledger=await ethers.deployContract("BundleLedger",[address]);
    await ledger.waitForDeployment();
    await assert.rejects(game.connect(observer).configureBundleLedger(await ledger.getAddress()));
    await (await game.configureBundleLedger(await ledger.getAddress())).wait();
    await assert.rejects(game.configureBundleLedger(await ledger.getAddress()));
  });

  async function resolve(kind) {
    const job=await game.pendingJob(room);
    assert.equal(job.kind,BigInt(kind));
    const reply=await fhevm.publicDecrypt([job.handle]);
    await (await game.resolve(room,reply.abiEncodedClearValues,reply.decryptionProof)).wait();
  }

  async function acquireBundle() {
    for(let attempt=0;attempt<4;attempt++){
      await (await game.createCityMatch(1)).wait();
      room=await game.matchCount();
      for(const player of players.slice(1)) await (await game.connect(player).joinMatch(room)).wait();
      const properties=[];
      for(let round=0;round<6;round++){
        do {
          await (await game.roll(room)).wait();
          await resolve(1);
        } while((await game.viewMatch(room)).phase===1n);
        if((await game.pendingJob(room)).kind===3n) await resolve(3);
        const view=await game.viewMatch(room);
        if(view.phase===2n) {
          await (await game.buy(room)).wait();
          await resolve(2);
          const tile=Number(view.positions[0]);
          if((await game.viewMatch(room)).owners[tile]===1n) properties.push(tile);
        }
        if(properties.length===2) return properties;
        for(let turn=0;turn<4;turn++){
          const current=await game.viewMatch(room);
          await network.provider.send("evm_setNextBlockTimestamp",[Number(current.deadline)+1]);
          await (await game.endTurn(room)).wait();
        }
      }
    }
    throw Error("Could not acquire two test properties");
  }

  const seal=(actor,amount)=>fhevm.createEncryptedInput(address,actor.address).add32(amount).encrypt();
  async function submit(actor,assets,seat,previous,total) {
    const price=await seal(actor,total);
    await (await game.connect(actor).submitBundle(room,assets,seat,previous,price.handles[0],price.inputProof)).wait();
    return (await ledger.recentOffers(room,0))[0];
  }
  const decrypt=(handle,actor)=>fhevm.userDecryptEuint(FhevmType.euint32,handle,address,actor);
  const balance=async(account,seat)=>decrypt(await game.viewBalance(room,seat),account);

  it("keeps offer revisions private and applies a verified payment to the whole bundle",async()=>{
    const tiles=await acquireBundle();
    const mask=tiles.reduce((bits,tile)=>bits|(1<<tile),0);
    const other=Array.from({length:24},(_,tile)=>tile).find(tile=>!tiles.includes(tile));
    await assert.rejects(submit(seller,mask|(1<<other),2,0n,500));
    const original=await submit(seller,mask,2,0n,500);
    const offer=await ledger.viewOffer(original);
    assert.equal(await decrypt(offer.price,seller),500n);
    assert.equal(await decrypt(offer.price,buyer),500n);
    await assert.rejects(decrypt(offer.price,observer));
    await assert.rejects(submit(observer,0,0,original,400));
    await assert.rejects(submit(seller,0,0,original,400));
    await assert.rejects(submit(buyer,mask,2,original,400));
    await assert.rejects(ledger.connect(observer).closeOffer(original));

    const expensive=await submit(buyer,0,0,original,100000);
    const outdated=await ledger.viewOffer(original);
    assert.equal(outdated.status,5n);
    assert.equal(outdated.replacement,expensive);
    await assert.rejects(game.acceptBundle(original));
    await assert.rejects(game.connect(observer).acceptBundle(expensive));
    const beforeSeller=await balance(seller,1);
    const beforeBuyer=await balance(buyer,2);
    await (await game.acceptBundle(expensive)).wait();
    await resolve(6);
    assert.equal((await ledger.viewOffer(expensive)).status,4n);
    const blocked=await game.viewMatch(room);
    assert.ok(tiles.every(tile=>blocked.owners[tile]===1n));
    assert.equal(await balance(seller,1),beforeSeller);
    assert.equal(await balance(buyer,2),beforeBuyer);

    const fresh=await submit(seller,mask,2,0n,500);
    const counter=await submit(buyer,0,0,fresh,400);
    const revision=await ledger.viewOffer(counter);
    assert.equal(revision.previous,fresh);
    assert.equal(revision.bundle,BigInt(mask));
    assert.equal(revision.author,2n);
    assert.equal(await decrypt(revision.price,seller),400n);
    assert.equal(await decrypt(revision.price,buyer),400n);
    await assert.rejects(decrypt(revision.price,observer));
    await (await game.acceptBundle(counter)).wait();
    assert.equal((await ledger.viewOffer(counter)).status,2n);
    await assert.rejects(ledger.connect(buyer).closeOffer(counter));
    const pending=await game.viewMatch(room);
    assert.ok(tiles.every(tile=>pending.owners[tile]===1n));
    await resolve(6);
    const after=await game.viewMatch(room);
    assert.ok(tiles.every(tile=>after.owners[tile]===2n));
    assert.equal((await ledger.viewOffer(counter)).status,3n);
    assert.equal(await balance(seller,1),beforeSeller+400n);
    assert.equal(await balance(buyer,2),beforeBuyer-400n);
    await assert.rejects(game.acceptBundle(counter));
  });
});
