const assert = require("node:assert/strict");
const {ethers, fhevm}=require("hardhat");
const {FhevmType}=require("@fhevm/hardhat-plugin");

describe("Alternate property development", function () {
  it("settles both upgrade paths with encrypted payments and quotes their combined effect", async function () {
    const [owner,visitor,...guests]=await ethers.getSigners();
    const game=await ethers.deployContract("DevelopmentMogul",[ethers.ZeroAddress]);
    const address=await game.getAddress();
    async function resolve(room,kind) {
      const work=await game.pendingJob(room);
      assert.equal(work.kind,BigInt(kind));
      const proof=await fhevm.publicDecrypt([work.handle]);
      return (await game.resolve(room,proof.abiEncodedClearValues,proof.decryptionProof)).wait();
    }
    let room,tile;
    for(let attempt=0;attempt<10;attempt++){
      await (await game.createCityMatch(0)).wait();
      room=await game.matchCount();
      for(const player of [visitor,...guests.slice(0,2)])await (await game.connect(player).joinMatch(room)).wait();
      await (await game.roll(room)).wait();
      await resolve(room,1);
      const view=await game.viewMatch(room);
      if(view.phase===2n){tile=Number(view.positions[0]);break;}
    }
    assert.notEqual(tile,undefined);
    await (await game.buy(room)).wait();
    await resolve(room,2);
    const original=await game.quoteProperty(room,tile);
    const balance=async()=>fhevm.userDecryptEuint(FhevmType.euint32,await game.viewBalance(room,1),address,owner);
    const before=await balance();
    const fee=original.price/2n;
    await assert.rejects(game.connect(visitor).develop(room,tile,true));
    await assert.rejects(game.develop(room,0,true));

    await (await game.develop(room,tile,true)).wait();
    assert.deepEqual(Array.from(await game.quoteProperty(room,tile)),Array.from(original));
    await resolve(room,4);
    const rentFocused=await game.quoteProperty(room,tile);
    assert.equal(rentFocused.rent,original.rent*2n);
    assert.equal(rentFocused.value,original.value+original.value/4n);
    assert.equal(await balance(),before-fee);

    await (await game.develop(room,tile,false)).wait();
    await resolve(room,4);
    const mixed=await game.quoteProperty(room,tile);
    assert.equal(mixed.rent,original.rent+original.rent*3n/2n);
    assert.equal(mixed.value,original.value*2n);
    assert.equal(mixed.price,original.price);
    assert.equal((await game.viewMatch(room)).levels[tile],18n);
    assert.equal(await balance(),before-fee*3n);
  });
});


describe("Sponsored match actions",function(){
  it("binds a player's authorization to the target and input and accepts FHE input sealed for the relay",async function () {
    const [host,visitor,third,fourth,payer]=await ethers.getSigners();
    const relay=await ethers.deployContract("MatchRelay");
    const proxy=await relay.getAddress();
    const game=await ethers.deployContract("DevelopmentMogul",[proxy]);
    const target=await game.getAddress();
    const bundles=await ethers.deployContract("BundleLedger",[target]);
    await (await game.configureBundleLedger(await bundles.getAddress())).wait();
    await (await relay.configure(target,await bundles.getAddress(),await game.protectionLedger())).wait();
    const domain={name:"MOGUL Sepolia",version:"1",chainId:31337,verifyingContract:proxy};
    const types={MatchAction:[
      {name:"player",type:"address"},{name:"target",type:"address"},{name:"inputHash",type:"bytes32"},
      {name:"nonce",type:"uint256"},{name:"deadline",type:"uint64"}
    ]};
    async function prepare(actor,method,args) {
      const input=game.interface.encodeFunctionData(method,args);
      const nonce=await relay.nonces(actor.address);
      const block=await ethers.provider.getBlock("latest");
      const deadline=block.timestamp+120;
      const signature=await actor.signTypedData(domain,types,{player:actor.address,target,inputHash:ethers.keccak256(input),nonce,deadline});
      return [actor.address,target,input,nonce,deadline,signature];
    }
    let room;
    let buying=false;
    for(let i=0;i<8&&!buying;i++){
      await (await game.createCityMatch(0)).wait();
      room=await game.matchCount();
      for(const player of [visitor,third,fourth])await (await game.connect(player).joinMatch(room)).wait();
      const roll=await prepare(host,"roll",[room]);
      const altered=game.interface.encodeFunctionData("endTurn",[room]);
      await assert.rejects(relay.connect(payer).execute(roll[0],roll[1],altered,...roll.slice(3)));
      const sent=await (await relay.connect(payer).execute(...roll)).wait();
      assert.equal(sent.from,payer.address);
      await assert.rejects(relay.connect(payer).execute(...roll));
      const job=await game.pendingJob(room);
      const proof=await fhevm.publicDecrypt([job.handle]);
      await (await game.resolve(room,proof.abiEncodedClearValues,proof.decryptionProof)).wait();
      buying=(await game.viewMatch(room)).phase===2n;
    }
    assert.ok(buying);
    await (await relay.connect(payer).execute(...await prepare(host,"openAuction",[room]))).wait();
    const bid=await fhevm.createEncryptedInput(target,proxy).add32(500).encrypt();
    await (await relay.connect(payer).execute(...await prepare(visitor,"bid",[room,bid.handles[0],bid.inputProof]))).wait();
    assert.equal((await game.viewAuction(room)).submittedMask,2n);
  });
});
