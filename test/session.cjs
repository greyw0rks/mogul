const assert=require("node:assert/strict");
const {ethers,fhevm,network}=require("hardhat");
const {FhevmType}=require("@fhevm/hardhat-plugin");

describe("Match session approvals", function () {
  it("registers the create and join keys and starts the 120-second turn with one roll transaction",async function () {
    const [host,guest,third,fourth,payer,delegate,guestDelegate]=await ethers.getSigners();
    const relay=await ethers.deployContract("MatchRelay");
    const relayAddress=await relay.getAddress();
    const game=await ethers.deployContract("DevelopmentMogul",[relayAddress]);
    const target=await game.getAddress();
    const ledger=await ethers.deployContract("BundleLedger",[target]);
    await game.configureBundleLedger(await ledger.getAddress());
    await relay.configure(target,await ledger.getAddress(),await game.protectionLedger());
    const {matchActionDomain,matchActionTypes}=await import("../lib/match-action.mjs");
    const domain={...matchActionDomain(relayAddress),chainId:31337};
    const bots=[guest,third,fourth];
    await assert.rejects(relay.enterCity(2,bots.map(bot=>bot.address),ethers.ZeroAddress));
    assert.equal(await game.matchCount(),0n);
    await relay.enterCity(2,bots.map(bot=>bot.address),delegate.address);
    assert.equal(await relay.registeredDelegate(1,host.address),delegate.address);
    assert.equal((await game.viewMatch(1)).players[0],host.address);
    for(const bot of bots) await game.connect(bot).joinMatch(1);
    await relay.enterCity(1,[ethers.ZeroAddress,ethers.ZeroAddress,ethers.ZeroAddress],delegate.address);
    await relay.connect(guest).joinRoom(2,guestDelegate.address);
    await assert.rejects(relay.connect(guest).joinRoom(2,delegate.address));
    assert.equal(await relay.registeredDelegate(2,guest.address),guestDelegate.address);
    assert.equal((await game.viewMatch(2)).players[1],guest.address);

    const combined=new ethers.Interface(["function startAndRoll(uint256,uint8)"]);
    const grant={player:host.address,delegate:delegate.address,room:1,expires:0};
    const execute=async (input,signer=delegate,session=grant)=>{
      const {timestamp}=await ethers.provider.getBlock("latest");
      const action={target,input,nonce:await relay.nonces(host.address),deadline:timestamp+300};
      const signature=await signer.signTypedData(domain,matchActionTypes,{player:host.address,target,inputHash:ethers.keccak256(input),nonce:action.nonce,deadline:action.deadline});
      return relay.connect(payer).executeSession(session,"0x",action,signature);
    };
    const roll=combined.encodeFunctionData("startAndRoll",[1,0]);
    await assert.rejects(execute(roll,guestDelegate));
    await assert.rejects(execute(combined.encodeFunctionData("startAndRoll",[2,0])));
    await assert.rejects(execute(combined.encodeFunctionData("startAndRoll",[1,1])));
    assert.equal((await game.viewMatch(1)).deadline,(1n<<64n)-1n);
    const confirmed=await (await execute(roll)).wait();
    const {timestamp}=await ethers.provider.getBlock(confirmed.blockNumber);
    assert.equal((await game.viewMatch(1)).deadline,BigInt(timestamp+120));
    assert.equal((await game.pendingJob(1)).kind,1n);
    assert.equal(await relay.nonces(host.address),1n);
    await assert.rejects(execute(roll));
    const balance=await game.viewBalance(1,1);
    await (await execute(game.interface.encodeFunctionData("revealPrivate",[1,1,0,balance,delegate.address]))).wait();
    assert.equal(await fhevm.userDecryptEuint(FhevmType.euint32,balance,target,delegate),await game.START_CASH());
  });

  it("uses timed and match-length approvals only within their authorized room and lifetime",async function () {
    const [host,visitor,third,fourth,payer,delegate]=await ethers.getSigners();
    const relay=await ethers.deployContract("MatchRelay");
    const relayAddress=await relay.getAddress();
    const game=await ethers.deployContract("DevelopmentMogul",[relayAddress]);
    const target=await game.getAddress();
    const ledger=await ethers.deployContract("BundleLedger",[target]);
    await (await game.configureBundleLedger(await ledger.getAddress())).wait();
    await (await relay.configure(target,await ledger.getAddress(),await game.protectionLedger())).wait();
    for (const room of [1,2]) {
      await (await game.createCityMatch(0)).wait();
      for(const player of [visitor,third,fourth])await (await game.connect(player).joinMatch(room)).wait();
    }
    const signing=await import("../lib/match-action.mjs");
    const domain={...signing.matchActionDomain(relayAddress),chainId:31337};
    const block=await ethers.provider.getBlock("latest");
    const grant={player:host.address,delegate:delegate.address,room:1n,expires:block.timestamp+360};
    const permit=await host.signTypedData(domain,signing.matchSessionTypes,grant);
    async function sign(method,args,actor=delegate) {
      const input=game.interface.encodeFunctionData(method,args);
      const action={target,input,nonce:await relay.nonces(host.address),deadline:grant.expires};
      const signature=await actor.signTypedData(domain,signing.matchActionTypes,{player:host.address,target,inputHash:ethers.keccak256(input),nonce:action.nonce,deadline:action.deadline});
      return [action,signature];
    }
    await assert.rejects(relay.connect(payer).executeSession(grant,permit,...await sign("roll",[2n])));
    await assert.rejects(relay.connect(payer).executeSession(grant,permit,...await sign("createCityMatch",[1])));
    await assert.rejects(relay.connect(payer).executeSession(grant,permit,...await sign("roll",[1n],visitor)));
    const first=await sign("roll",[1n]);
    const confirmed=await (await relay.connect(payer).executeSession(grant,permit,...first)).wait();
    assert.equal(confirmed.from,payer.address);
    await assert.rejects(relay.connect(payer).executeSession(grant,permit,...first));
    const proof=await fhevm.publicDecrypt([(await game.pendingJob(1n)).handle]);
    await (await relay.connect(payer).executeSession(grant,permit,...await sign("resolve",[1n,proof.abiEncodedClearValues,proof.decryptionProof]))).wait();
    const afterRoll=await game.pendingJob(1n);
    assert.notEqual(afterRoll.kind,1n);
    assert.equal(await relay.nonces(host.address),2n);
    if (afterRoll.kind!==0n) {
      const payment=await fhevm.publicDecrypt([afterRoll.handle]);
      await (await game.resolve(1n,payment.abiEncodedClearValues,payment.decryptionProof)).wait();
    }
    const privatePermit=await host.signTypedData(domain,signing.privateMatchSessionTypes,grant);
    const ownCash=await game.viewBalance(1n,1);
    const rivalCash=await game.viewBalance(1n,2);
    const otherRoomCash=await game.viewBalance(2n,1);
    const decrypt=(handle,account)=>fhevm.userDecryptEuint(FhevmType.euint32,handle,target,account);
    const share=async (args,approval=privatePermit) =>
      relay.connect(payer).executeSession(grant,approval,...await sign("revealPrivate",args));
    await assert.rejects(game.revealPrivate(1n,1,0n,ownCash,delegate.address));
    await assert.rejects(share([1n,1,0n,ownCash,delegate.address],permit));
    await assert.rejects(share([1n,2,0n,rivalCash,delegate.address]));
    await assert.rejects(share([1n,1,0n,otherRoomCash,delegate.address]));
    await assert.rejects(share([1n,1,0n,ownCash,visitor.address]));
    await (await share([1n,1,0n,ownCash,delegate.address])).wait();
    const expected=await decrypt(ownCash,host);
    assert.equal(await decrypt(ownCash,delegate),expected);
    await assert.rejects(decrypt(rivalCash,delegate));
    await assert.rejects(decrypt(otherRoomCash,delegate));
    await assert.rejects(fhevm.publicDecrypt([ownCash]));
    const balanceActions = await sign("revealPrivate",[1n,1,0n,ownCash,delegate.address]);
    await assert.rejects(relay.connect(payer).executeSession(grant,privatePermit,...first));
    const later=await sign("endTurn",[1n]);
    await network.provider.send("evm_setNextBlockTimestamp",[grant.expires+1]);
    await assert.rejects(relay.connect(payer).executeSession(grant,permit,...later));
    await assert.rejects(relay.connect(payer).executeSession(grant,privatePermit,...balanceActions));
    const lifetime={...grant,expires:0};
    const untilEnd=await host.signTypedData(domain,signing.matchLifetimeTypes,lifetime);
    const revealArgs=[1n,1,0n,ownCash,delegate.address];
    async function lifetimeAction(method,args,ttl=300) {
      const {timestamp}=await ethers.provider.getBlock("latest");
      const input=game.interface.encodeFunctionData(method,args);
      const action={target,input,nonce:await relay.nonces(host.address),deadline:timestamp+ttl};
      const signature=await delegate.signTypedData(domain,signing.matchActionTypes,{player:host.address,target,inputHash:ethers.keccak256(input),nonce:action.nonce,deadline:action.deadline});
      return [action,signature];
    }
    const afterTwoHours=block.timestamp+3*60*60;
    await network.provider.send("evm_setNextBlockTimestamp",[afterTwoHours]);
    await network.provider.send("evm_mine");
    const revealAfterBreak=await lifetimeAction("revealPrivate",revealArgs);
    await assert.rejects(relay.connect(payer).executeSession(lifetime,privatePermit,...revealAfterBreak));
    await assert.rejects(relay.connect(payer).executeSession(lifetime,untilEnd,...await lifetimeAction("revealPrivate",revealArgs,900)));
    await assert.rejects(relay.connect(payer).executeSession(lifetime,untilEnd,...await lifetimeAction("roll",[2n])));
    await (await relay.connect(payer).executeSession(lifetime,untilEnd,...revealAfterBreak)).wait();
    await (await relay.connect(payer).executeSession(lifetime,untilEnd,...await lifetimeAction("endTurn",[1n]))).wait();
    while ((await game.viewMatch(1n)).phase < 5n) {
      const state=await game.viewMatch(1n);
      await network.provider.send("evm_setNextBlockTimestamp",[Number(state.deadline)+1]);
      await (await game.endTurn(1n)).wait();
    }
    for(let i=0;i<5;i++) await (await game.scoreNext(1n)).wait();
    const score=await fhevm.publicDecrypt([(await game.pendingJob(1n)).handle]);
    await (await game.resolve(1n,score.abiEncodedClearValues,score.decryptionProof)).wait();
    assert.equal((await game.viewMatch(1n)).phase,6n);
    await assert.rejects(relay.connect(payer).executeSession(lifetime,untilEnd,...await lifetimeAction("revealPrivate",revealArgs)));
    await assert.rejects(relay.connect(payer).executeSession(lifetime,untilEnd,...await lifetimeAction("endTurn",[1n])));

  });
});
