const assert=require("node:assert/strict");
const {ethers,fhevm,network}=require("hardhat");

describe("Match session approvals", function () {
  it("authorizes repeated game actions and forbids replay, other rooms, and lifetime extension",async function () {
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
    assert.equal((await game.pendingJob(1n)).kind,0n);
    assert.equal(await relay.nonces(host.address),2n);
    const later=await sign("endTurn",[1n]);
    await network.provider.send("evm_setNextBlockTimestamp",[grant.expires+1]);
    await assert.rejects(relay.connect(payer).executeSession(grant,permit,...later));
  });
});
