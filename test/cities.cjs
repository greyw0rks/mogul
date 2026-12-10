const assert=require("node:assert/strict");
const {ethers,fhevm}=require("hardhat");
const boards=require("../lib/cities.json");

describe("Live match cities",function(){
  this.timeout(120000);
  let game,players;

  before(async()=>{
    players=(await ethers.getSigners()).slice(0,5);
    game=await ethers.deployContract("CityMogul");
    await game.waitForDeployment();
  });

  it("matches every board price and isolates city selection by room",async()=>{
    await assert.rejects(game.createCityMatch(3));
    await assert.rejects(game.cityTilePrice(1,24));
    await (await game.createMatch()).wait();
    const emerald=await game.matchCount();
    assert.equal(await game.cityOf(emerald),0n);
    for(const [index,board] of boards.entries()) {
      const city=index+1;
      assert.equal(board.names.length,24);
      assert.equal(board.districts.length,4);
      await (await game.createCityMatch(city)).wait();
      const room=await game.matchCount();
      for(const player of players.slice(1,4)) await (await game.connect(player).joinMatch(room)).wait();
      assert.equal(await game.connect(players[3]).cityOf(room),BigInt(city));
      assert.equal((await game.viewMatch(room)).seats,4n);
      for(const [tile,amount] of board.prices.entries()) {
        const price=BigInt(amount);
        assert.equal(await game.cityTilePrice(city,tile),price);
        assert.equal(await game.basePriceForRoom(room,tile),price);
        assert.equal(await game.basePriceForRoom(emerald,tile),await game.tilePrice(tile));
        assert.deepEqual([...(await game.quoteProperty(room,tile))],[price,price,price/5n]);
      }
    }
  });

  it("retains the managed turn flow and uses the chosen city prices when its market changes",async()=>{
    const bots=players.slice(1,4);
    await (await game.createCityQuickMatch(2,bots.map(bot=>bot.address))).wait();
    const room=await game.matchCount();
    await assert.rejects(game.connect(players[4]).joinMatch(room));
    for(const bot of bots) await (await game.connect(bot).joinMatch(room)).wait();
    assert.equal(await game.cityOf(room),2n);
    assert.equal((await game.viewMatch(room)).deadline,(1n<<64n)-1n);
    await (await game.startQuickTurn(room,0)).wait();
    while((await game.viewMarket(room)).round===0n) {
      await (await game.roll(room)).wait();
      const {handle}=await game.pendingJob(room);
      const proof=await fhevm.publicDecrypt([handle]);
      await (await game.resolve(room,proof.abiEncodedClearValues,proof.decryptionProof)).wait();
    }
    const market=await game.viewMarket(room);
    const tile=[1,6,12,18][Number(market.district)];
    const base=BigInt(boards[1].prices[tile]);
    assert.notEqual(base,await game.tilePrice(tile));
    assert.deepEqual([...(await game.quoteProperty(room,tile))],[
      base*market.valueBps/10000n,base*market.valueBps/10000n,(base/5n)*market.rentBps/10000n
    ]);
  });
});
