const assert=require("node:assert/strict");
const {ethers,fhevm,network}=require("hardhat");

describe("Living World district timelines",function(){
  let game,players,room;

  beforeEach(async()=>{
    players=(await ethers.getSigners()).slice(0,4);
    game=await ethers.deployContract("WorldMogul");
    await game.waitForDeployment();
    await (await game.createCityMatch(2)).wait();
    room=await game.matchCount();
    for (const player of players.slice(1)) await (await game.connect(player).joinMatch(room)).wait();
  });

  async function verifyRoll(seat){
    do {
      await (await game.connect(players[seat]).roll(room)).wait();
      const {handle}=await game.pendingJob(room);
      const proof=await fhevm.publicDecrypt([handle]);
      await (await game.resolve(room,proof.abiEncodedClearValues,proof.decryptionProof)).wait();
    } while ((await game.viewMatch(room)).phase===1n);
    const pending=await game.pendingJob(room);
    if (pending.kind!==0n) {
      const proof=await fhevm.publicDecrypt([pending.handle]);
      await (await game.resolve(room,proof.abiEncodedClearValues,proof.decryptionProof)).wait();
    }
  }

  async function passToRound(round){
    while ((await game.viewMatch(room)).turns<4n*BigInt(round-1)) {
      const view=await game.viewMatch(room);
      await network.provider.send("evm_setNextBlockTimestamp",[Number(view.deadline)+1]);
      await (await game.endTurn(room)).wait();
    }
  }

  it("warns before prices change, recomputes them on passing turns and restores the district",async()=>{
    assert.deepEqual([...(await game.viewWorld(room))],[]);
    await verifyRoll(0);
    const [forecast]=await game.viewWorld(room);
    assert.equal(forecast.round,1n);
    await (await game.endTurn(room)).wait();
    await verifyRoll(1);
    assert.equal((await game.viewWorld(room)).length,1);
    const tiles=await Promise.all(Array.from({length:24},(_,tile)=>game.basePriceForRoom(room,tile)));
    for (let round=1;round<=5;round++){
      await passToRound(round);
      const market=await game.viewMarket(room);
      const divisor=[0n,1n,2n,4n,0n][round-1];
      assert.equal(market.round,divisor?BigInt(round):0n);
      const adjusted=bps=>divisor?(bps+(divisor-1n)*10000n)/divisor:10000n;
      const quotes=await Promise.all(tiles.map((_,tile)=>game.quoteProperty(room,tile)));
      for (const [tile,base] of tiles.entries()){
        const affected=BigInt(Math.floor(tile/6))===forecast.district;
        const expected=affected?base*adjusted(forecast.valueBps)/10000n:base;
        const rent=affected?(base/5n)*adjusted(forecast.rentBps)/10000n:base/5n;
        assert.deepEqual([...quotes[tile]],[expected,expected,rent]);
      }
    }

    await verifyRoll(0);
    const history=await game.viewWorld(room);
    assert.equal(history.length,2);
    assert.deepEqual([...history[0]],[...forecast]);
    assert.equal(history[1].round,5n);
    assert.equal((await game.viewMarket(room)).round,0n);
    await passToRound(8);
    assert.equal((await game.viewMarket(room)).round,8n);
    await passToRound(9);
    assert.equal((await game.viewMatch(room)).phase,5n);
    assert.equal((await game.viewMarket(room)).round,0n);
  });

  it("does not open a forecast without time to complete both recovery rounds",async()=>{
    await passToRound(6);
    await verifyRoll(0);
    assert.deepEqual([...(await game.viewWorld(room))],[]);
    assert.equal((await game.viewMarket(room)).round,0n);
  });
});
