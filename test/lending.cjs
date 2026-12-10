const assert=require("node:assert/strict");
const {ethers,fhevm,network}=require("hardhat");
const {FhevmType}=require("@fhevm/hardhat-plugin");

const JOB={dice:1,purchase:2,rent:3,trade:6,victory:7,borrow:8,repay:9};

describe("Encrypted property-backed lending", function() {
  this.timeout(120000);
  let game,players,address;

  beforeEach(async()=>{
    players=(await ethers.getSigners()).slice(0,4);
    game=await ethers.deployContract("LendingMogul");
    await game.waitForDeployment();
    address=await game.getAddress();
  });

  async function create() {
    await (await game.createMatch()).wait();
    const id=await game.matchCount();
    for (const player of players.slice(1)) await (await game.connect(player).joinMatch(id)).wait();
    return id;
  }

  async function seal(player,value) {
    const result=await fhevm.createEncryptedInput(address,player.address).add32(value).encrypt();
    return [result.handles[0],result.inputProof];
  }

  async function resolve(id,job) {
    const {kind,handle}=await game.pendingJob(id);
    if(job!==undefined) assert.equal(kind,BigInt(job));
    const proof=await fhevm.publicDecrypt([handle]);
    const receipt=await (await game.resolve(id,proof.abiEncodedClearValues,proof.decryptionProof)).wait();
    const {globalHCU,maxHCUDepth}=fhevm.computeTransactionHCU(receipt);
    assert.ok(globalHCU<=20_000_000&&maxHCUDepth<=5_000_000);
  }

  async function roll(id,player) {
    do {
      await (await game.connect(player).roll(id)).wait();
      await resolve(id,JOB.dice);
    } while ((await game.viewMatch(id)).phase===1n);
    if ((await game.pendingJob(id)).kind!==0n) await resolve(id,JOB.rent);
    return game.viewMatch(id);
  }

  async function expire(id) {
    await network.provider.send("evm_increaseTime",[181]);
    await (await game.endTurn(id)).wait();
  }

  async function buySeatTwo() {
    for(let n=0;n<12;n++) {
      const id=await create();
      await expire(id);
      const view=await roll(id,players[1]);
      if(view.phase!==2n) continue;
      const tile=Number(view.positions[1]);
      await (await game.connect(players[1]).buy(id)).wait();
      await resolve(id,JOB.purchase);
      return [id,tile];
    }
    throw new Error("Seat two did not land on a property.");
  }

  async function cash(id,index) {
    const handle=await game.viewBalance(id,index+1);
    return fhevm.userDecryptEuint(FhevmType.euint32,handle,address,players[index]);
  }

  it("seals borrowing and repayment, enforces collateral, and unlocks it after full payoff", async()=>{
    const [id,tile]=await buySeatTwo();
    const [,owner,buyer]=players;
    const original=await cash(id,1);
    await (await game.connect(owner).propose(id,tile,3,...await seal(owner,650))).wait();
    const offer=await game.dealCount();
    const cap=Number(await game.tilePrice(tile))/2;
    await assert.rejects(game.connect(buyer).borrow(id,tile,...await seal(buyer,100)));
    await (await game.connect(owner).borrow(id,tile,...await seal(owner,Math.floor(cap)+1))).wait();
    await resolve(id,JOB.borrow);
    assert.equal((await game.connect(owner).viewLoan(id,2)).status,6n);
    assert.equal(await cash(id,1),original);

    await (await game.connect(owner).borrow(id,tile,...await seal(owner,100))).wait();
    await resolve(id,JOB.borrow);
    const loan=await game.connect(owner).viewLoan(id,2);
    assert.equal(loan.collateral,BigInt(tile+1));
    assert.equal(loan.status,3n);
    assert.equal(await cash(id,1),original+100n);
    await assert.rejects(game.connect(buyer).viewLoan(id,2));
    await assert.rejects(fhevm.userDecryptEuint(FhevmType.euint32,loan.outstanding,address,buyer));
    await assert.rejects(fhevm.publicDecrypt([loan.outstanding]));
    assert.equal(await fhevm.userDecryptEuint(FhevmType.euint32,loan.outstanding,address,owner),100n);
    await assert.rejects(game.connect(owner).borrow(id,tile,...await seal(owner,50)));
    await assert.rejects(game.connect(owner).propose(id,tile,3,...await seal(owner,650)));
    await assert.rejects(game.connect(buyer).accept(offer));

    await (await game.connect(owner).repayLoan(id,...await seal(owner,40))).wait();
    await resolve(id,JOB.repay);
    const partial=await game.connect(owner).viewLoan(id,2);
    assert.equal(partial.collateral,BigInt(tile+1));
    assert.equal(partial.status,4n);
    assert.equal(await fhevm.userDecryptEuint(FhevmType.euint32,partial.outstanding,address,owner),60n);
    assert.equal(await cash(id,1),original+60n);

    await (await game.connect(owner).repayLoan(id,...await seal(owner,61))).wait();
    await resolve(id,JOB.repay);
    assert.equal((await game.connect(owner).viewLoan(id,2)).outstanding,partial.outstanding);
    assert.equal(await cash(id,1),original+60n);

    await (await game.connect(owner).repayLoan(id,...await seal(owner,60))).wait();
    await resolve(id,JOB.repay);
    const paid=await game.connect(owner).viewLoan(id,2);
    assert.equal(paid.collateral,0n);
    assert.equal(paid.status,5n);
    assert.equal(await cash(id,1),original);
    await (await game.connect(buyer).accept(offer)).wait();
    await resolve(id,JOB.trade);
    assert.equal((await game.viewMatch(id)).owners[tile],3n);
  });

  it("subtracts outstanding debt from the encrypted match score", async()=>{
    const [id,tile]=await buySeatTwo();
    const owner=players[1];
    await (await game.connect(owner).borrow(id,tile,...await seal(owner,100))).wait();
    await resolve(id,JOB.borrow);
    const assets=await game.tilePrice(tile);
    assert.equal(await cash(id,1)+assets,3600n);

    for(let turn=1;turn<32;turn++) await expire(id);
    assert.equal((await game.viewMatch(id)).phase,5n);
    for(let step=0;step<5;step++) await (await game.scoreNext(id)).wait();
    await resolve(id,JOB.victory);
    assert.equal((await game.viewMatch(id)).winner,1n,"Borrowed cash must not improve the owner's net worth.");
  });
});
