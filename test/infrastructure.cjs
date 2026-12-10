const assert=require("node:assert/strict");
const {ethers,fhevm,network}=require("hardhat");
const {FhevmType}=require("@fhevm/hardhat-plugin");

describe("District infrastructure",function(){
  it("charges encrypted cash once and applies the new rates at the round boundary",async()=>{
    const players=(await ethers.getSigners()).slice(0,4);
    const [owner,guest]=players;
    const game=await ethers.deployContract("InfrastructureMogul");
    await game.waitForDeployment();
    const address=await game.getAddress();
    const ledger=await ethers.getContractAt("InfrastructureLedger",await game.protectionLedger());
    let room,tile;
    const checkProof=async kind=>{
      const job=await game.pendingJob(room);
      assert.equal(job.kind,BigInt(kind));
      const result=await fhevm.publicDecrypt([job.handle]);
      await (await game.resolve(room,result.abiEncodedClearValues,result.decryptionProof)).wait();
    };
    const roll=async()=>{
      do {
        await (await game.roll(room)).wait();
        await checkProof(1);
      } while((await game.viewMatch(room)).phase===1n);
      if((await game.pendingJob(room)).kind===3n) await checkProof(3);
      return game.viewMatch(room);
    };
    for(let attempt=0;attempt<12;attempt++){
      await (await game.createCityMatch(1)).wait();
      room=await game.matchCount();
      for(const player of players.slice(1)) await (await game.connect(player).joinMatch(room)).wait();
      const view=await roll();
      if(view.phase!==2n) continue;
      tile=Number(view.positions[0]);
      await (await game.buy(room)).wait();
      await checkProof(2);
      break;
    }
    assert.notEqual(tile,undefined);
    const district=Math.floor(tile/6);
    const baseline=[...(await game.quoteProperty(room,tile))];
    const balance=async()=>fhevm.userDecryptEuint(FhevmType.euint32,await game.viewBalance(room,1),address,owner);
    const before=await balance();
    await assert.rejects(ledger.fundDistrict(room,4));
    await assert.rejects(ledger.connect(guest).fundDistrict(room,district));
    await assert.rejects(ledger.fundDistrict(room,(district+1)%4));
    await (await ledger.fundDistrict(room,district)).wait();
    await assert.rejects(ledger.fundDistrict(room,district));
    assert.equal((await ledger.districtState(room)).upgrades[district].opensRound,0n);
    await checkProof(10);
    const project=(await ledger.districtState(room)).upgrades[district];
    assert.equal(project.sponsor,1n);
    assert.equal(project.opensRound,2n);
    assert.equal(await balance(),before-300n);
    assert.deepEqual([...(await game.quoteProperty(room,tile))],baseline);
    await assert.rejects(ledger.fundDistrict(room,district));

    async function passToRound(round) {
      while((await game.viewMatch(room)).turns<BigInt((round-1)*4)){
        const view=await game.viewMatch(room);
        await network.provider.send("evm_setNextBlockTimestamp",[Number(view.deadline)+1]);
        await (await game.endTurn(room)).wait();
      }
    }
    await passToRound(2);
    const expected=[baseline[0]*110n/100n,baseline[1]*110n/100n,baseline[2]*115n/100n];
    assert.deepEqual([...(await game.quoteProperty(room,tile))],expected);
    await assert.rejects(ledger.fundDistrict(room,district));
    const elsewhere=[1,6,12,18][(district+1)%4];
    const outsideBase=await game.basePriceForRoom(room,elsewhere);
    assert.deepEqual([...(await game.quoteProperty(room,elsewhere))],[outsideBase,outsideBase,outsideBase/5n]);

    await roll();
    await passToRound(3);
    const hazard=await game.viewMarket(room);
    assert.equal(hazard.district,BigInt(district));
    assert.equal(hazard.round,3n);
    const valueBps=hazard.valueBps*11n/10n,rentBps=hazard.rentBps*115n/100n;
    assert.deepEqual([...(await game.quoteProperty(room,tile))],
      [baseline[0]*valueBps/10000n,baseline[1]*valueBps/10000n,baseline[2]*rentBps/10000n]);
    await passToRound(6);
    assert.deepEqual([...(await game.quoteProperty(room,tile))],expected);
  });
});
