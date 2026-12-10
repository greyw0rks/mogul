const assert=require("node:assert/strict");
const {ethers,fhevm}=require("hardhat");
const {FhevmType}=require("@fhevm/hardhat-plugin");

describe("Verified dynamic markets",function(){
  this.timeout(120000);
  let game,players,address;

  beforeEach(async()=>{
    players=(await ethers.getSigners()).slice(0,4);
    game=await ethers.deployContract("MarketMogul");
    await game.waitForDeployment();
    address=await game.getAddress();
  });

  async function create() {
    await (await game.createMatch()).wait();
    const id=await game.matchCount();
    for(const player of players.slice(1)) await (await game.connect(player).joinMatch(id)).wait();
    return id;
  }

  async function resolve(id,kind){
    const pending=await game.pendingJob(id);
    assert.equal(pending.kind,BigInt(kind));
    const result=await fhevm.publicDecrypt([pending.handle]);
    await (await game.resolve(id,result.abiEncodedClearValues,result.decryptionProof)).wait();
    return result.clearValues[pending.handle];
  }

  async function roll(id,index){
    let sample,view;
    do {
      await (await game.connect(players[index]).roll(id)).wait();
      sample=await resolve(id,1);
      view=await game.viewMatch(id);
    } while(view.phase===1n);
    return {sample:BigInt(sample),view};
  }

  async function balance(id,seat) {
    return fhevm.userDecryptEuint(FhevmType.euint32,await game.viewBalance(id,seat),address,players[seat-1]);
  }

  function expected(base,level,affected,market) {
    const multiplier=affected?market.valueBps:10000n;
    const rate=affected?market.rentBps:10000n;
    return [base*multiplier/10000n,(base+base/2n*level)*multiplier/10000n,(base/5n)*(level+1n)*rate/10000n];
  }

  it("uses each round’s first verified roll to change exactly one district",async()=>{
    const id=await create();
    assert.equal((await game.viewMarket(id)).round,0n);
    assert.deepEqual([...(await game.quoteProperty(id,2))],[410n,410n,82n]);

    await (await game.roll(id)).wait();
    assert.equal((await game.viewMarket(id)).round,0n);
    let sample=await resolve(id,1);
    while((await game.viewMatch(id)).phase===1n) sample=(await roll(id,0)).sample;
    const first=await game.viewMarket(id);
    assert.equal(first.round,1n);
    assert.equal(first.district,BigInt(sample)&3n);
    assert.equal(first.eventType,(BigInt(sample)>>16n)&3n);
    const rates=[[12000n,12500n],[8500n,8000n],[11500n,12000n],[8000n,7500n]];
    assert.deepEqual([first.valueBps,first.rentBps],rates[Number(first.eventType)]);
    for(let tile=0;tile<24;tile++) {
      const base=await game.tilePrice(tile);
      assert.deepEqual([...(await game.quoteProperty(id,tile))],expected(base,0n,BigInt(Math.floor(tile/6))===first.district,first));
    }

    for(let index=0;index<4;index++) {
      if(index>0) await roll(id,index);
      if((await game.pendingJob(id)).kind===3n) await resolve(id,3);
      assert.deepEqual([...(await game.viewMarket(id))],[...first]);
      await (await game.connect(players[index]).endTurn(id)).wait();
    }

    await roll(id,0);
    const next=await game.viewMarket(id);
    assert.equal(next.round,2n);
    assert.ok(next.district!==first.district||next.eventType!==first.eventType);
    for(let tile=0;tile<24;tile++) {
      const base=await game.tilePrice(tile);
      assert.deepEqual([...(await game.quoteProperty(id,tile))],expected(base,0n,BigInt(Math.floor(tile/6))===next.district,next));
    }
  });

  it("charges changed purchase prices and rent through encrypted settlement",async()=>{
    let sawPurchase=false,sawRent=false;
    for(let attempt=0;attempt<5&&!(sawPurchase&&sawRent);attempt++) {
      const id=await create();
      for(let step=0;step<32&&!(sawPurchase&&sawRent);step++) {
        const state=await game.viewMatch(id);
        if(state.phase>=5n) break;
        const seat=Number(state.turn);
        const {view}=await roll(id,seat-1);
        const tile=Number(view.positions[seat-1]);
        const base=await game.tilePrice(tile);
        const quote=await game.quoteProperty(id,tile);
        const owner=Number(view.owners[tile]);

        if(view.phase===2n) {
          const cash=await balance(id,seat);
          if(cash>=quote.price) {
            await (await game.connect(players[seat-1]).buy(id)).wait();
            await resolve(id,2);
            assert.equal(await balance(id,seat),cash-quote.price);
            if(quote.price!==base) sawPurchase=true;
          }
        } else if((await game.pendingJob(id)).kind===3n) {
          if(owner&&owner!==seat) {
            const payer=await balance(id,seat);
            const recipient=await balance(id,owner);
            await resolve(id,3);
            const paid=payer<quote.rent?payer:quote.rent;
            assert.equal(await balance(id,owner),recipient+paid);
            assert.equal(await balance(id,seat),payer-paid);
            if(payer>=quote.rent&&quote.rent!==base/5n*(view.levels[tile]+1n)) sawRent=true;
          } else await resolve(id,3);
        }
        if(!(sawPurchase&&sawRent)) await (await game.connect(players[seat-1]).endTurn(id)).wait();
      }
    }
    assert.ok(sawPurchase,"An affected purchase must settle at the changed price.");
    assert.ok(sawRent,"An affected rent payment must use the changed rate.");
  });
});
