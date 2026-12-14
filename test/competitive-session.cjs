const assert = require("node:assert/strict");
const {ethers,fhevm,network}=require("hardhat");
const {FhevmType}=require("@fhevm/hardhat-plugin");

describe("Registered competitive matches",function () {
  this.timeout(120000);

  async function fixture(name) {
    const players=(await ethers.getSigners()).slice(0,8);
    const relay=await ethers.deployContract("MatchRelay");
    const relayAddress=await relay.getAddress();
    const game=await ethers.deployContract(name,[relayAddress]);
    const target=await game.getAddress();
    await relay.configure(target,ethers.ZeroAddress,ethers.ZeroAddress);
    const {matchActionDomain,matchActionTypes}=await import("../lib/match-action.mjs");
    const domain={...matchActionDomain(relayAddress),chainId:31337};
    const keys=players.map(()=>ethers.Wallet.createRandom());
    async function action(index,room,method,args,cancel=false,key=keys[index]) {
      const player=players[index].address;
      const input=game.interface.encodeFunctionData(method,args);
      const {timestamp}=await ethers.provider.getBlock("latest");
      const tx={target,input,deadline:timestamp+300,nonce:await relay.nonces(player)};
      const signature=await key.signTypedData(domain,matchActionTypes,{player,target,inputHash:ethers.keccak256(input),nonce:tx.nonce,deadline:tx.deadline});
      if(cancel)return relay.cancelEntry(player,tx,signature);
      return relay.executeSession({player,delegate:key.address,room,expires:0},"0x",tx,signature);
    }
    return {players,relay,game,target,keys,action};
  }
  async function confirmRoll(game,room) {
    const pending=await game.pendingJob(room);
    const result=await fhevm.publicDecrypt([pending.handle]);
    await game.resolve(room,result.abiEncodedClearValues,result.decryptionProof);
  }
  it("registers ranked keys at queue entry and keeps the same two-minute cutoff through the first roll",async()=>{
    const {players,relay,game,target,keys,action}=await fixture("RankedMogul");
    await assert.rejects(game.joinRankedQueue());
    await game.joinRankedWithKey(keys[0].address);
    await assert.rejects(action(0,0,"leaveRankedQueue",[],true,keys[1]));
    await (await action(0,0,"leaveRankedQueue",[],true)).wait();
    assert.equal(await game.entryDelegate(0,players[0].address),ethers.ZeroAddress);
    let filled;
    for(let i=0;i<4;i++) filled=await (await game.connect(players[i]).joinRankedWithKey(keys[i].address)).wait();
    assert.equal((await game.viewMatch(1)).deadline,BigInt((await ethers.provider.getBlock(filled.blockNumber)).timestamp+120));
    for(let i=0;i<4;i++) assert.equal(await relay.registeredDelegate(1,players[i].address),keys[i].address);
    const cutoff=(await game.viewMatch(1)).deadline;
    await (await action(0,1,"roll",[1])).wait();
    await confirmRoll(game,1);
    assert.equal((await game.viewMatch(1)).deadline,cutoff);
    const handle=await game.viewBalance(1,2);
    await (await action(1,1,"revealPrivate",[1,2,0,handle,keys[1].address])).wait();
    assert.equal(await fhevm.userDecryptEuint(FhevmType.euint32,handle,target,keys[1]),3500n);
    await assert.rejects(action(1,1,"revealPrivate",[1,2,0,handle,keys[0].address]));
  });
  it("uses the original tournament signup key in both the semifinal and final",async()=>{
    const {players,game,relay,keys,action}=await fixture("TournamentMogul");
    await assert.rejects(game.signUpTournament(1));
    await game.signUpWithKey(1,keys[0].address);
    await (await action(0,1,"withdrawTournament",[1],true)).wait();
    assert.equal(await game.entryDelegate(1,players[0].address),ethers.ZeroAddress);
    let filled;
    for(let i=0;i<8;i++) filled=await (await game.connect(players[i]).signUpWithKey(1,keys[i].address)).wait();
    const {timestamp}=await ethers.provider.getBlock(filled.blockNumber);
    for(const id of [1,2]) assert.equal((await game.viewMatch(id)).deadline,BigInt(timestamp+120));
    for(const i of [0,1,2,4,5,6]) await (await action(i,i<4?1:2,"concedeTournament",[i<4?1:2])).wait();
    assert.equal(await relay.registeredDelegate(3,players[3].address),keys[3].address);
    assert.equal(await relay.registeredDelegate(3,players[7].address),keys[7].address);
    await assert.rejects(action(3,1,"roll",[1]));
    const cutoff=(await game.viewMatch(3)).deadline;
    await (await action(3,3,"roll",[3])).wait();
    await confirmRoll(game,3);
    assert.equal((await game.viewMatch(3)).deadline,cutoff);
    await network.provider.send("evm_setNextBlockTimestamp",[Number(cutoff)+1]);
    const pending=await game.pendingJob(3);
    if(pending.kind!==0n) await confirmRoll(game,3);
    await (await action(7,3,"endTurn",[3])).wait();
    assert.equal((await game.viewMatch(3)).turn,2n);
  });

  async function expire(game,room) {
    const {deadline}=await game.viewMatch(room);
    await network.provider.send("evm_setNextBlockTimestamp",[Number(deadline)+1]);
    await (await game.endTurn(room)).wait();
  }

  it("eliminates on the third consecutive missed ranked turn and resets on a roll",async()=>{
    const {game,players,keys}=await fixture("RankedMogul");
    for (let i=0;i<4;i++) await game.connect(players[i]).joinRankedWithKey(keys[i].address);
    for (let i=0;i<8;i++) await expire(game,1);
    assert.equal(await game.missedTurns(1,0),2n);
    await game.roll(1);
    assert.equal(await game.missedTurns(1,0),0n);
    while ((await game.pendingJob(1)).kind!==0n) await confirmRoll(game,1);
    await expire(game,1);
    for (let i=1;i<=3;i++) await expire(game,1);
    const result=await game.viewMatch(1);
    assert.equal(result.phase,6n);
    assert.equal(result.winner,1n);
    assert.equal(await game.missedTurns(1,3),3n);
  });

  it("advances abandoned semifinals into a fresh final with its own missed-turn streaks",async()=>{
    const {game,players,keys}=await fixture("TournamentMogul");
    for(let i=0;i<8;i++) await game.connect(players[i]).signUpWithKey(1,keys[i].address);
    for(let i=0;i<11;i++) {
      for (const room of [1,2]) {
        const state=await game.viewMatch(room);
        const latest=await ethers.provider.getBlock("latest");
        if (state.deadline>=latest.timestamp) await network.provider.send("evm_setNextBlockTimestamp",[Number(state.deadline)+1]);
        await game.endTurn(room);
      }
    }
    assert.equal((await game.viewMatch(3)).seats,2n);
    assert.equal(await game.missedTurns(3,0),0n);
    for(let i=0;i<5;i++) await expire(game,3);
    assert.equal((await game.viewMatch(3)).winner,2n);
    assert.equal(await game.currentTournament(),2n);
  });

  it("keeps a classic room live beyond round eight and the original byte counter",async()=>{
    const players=await ethers.getSigners();
    const game=await ethers.deployContract("SurvivalMogul",[ethers.ZeroAddress]);
    await game.createCityMatch(0);
    for (const player of players.slice(1,4)) await game.connect(player).joinMatch(1);
    for(let i=0;i<260;i++) await expire(game,1);
    const view=await game.viewMatch(1);
    assert.equal(view.turns,260n);
    assert.equal(view.phase,1n);
    assert.equal(view.winner,0n);
  });
});
