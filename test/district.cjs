const assert = require("node:assert/strict");
const { ethers, fhevm } = require("hardhat");
const { FhevmType } = require("@fhevm/hardhat-plugin");

describe("District ownership rent", function () {
  it("updates the quote and encrypted rent when the last property changes owner", async function () {
    const [owner, visitor, third, fourth] = await ethers.getSigners();
    const game = await ethers.deployContract("DistrictRentFixture");
    const address = await game.getAddress();
    await (await game.createCityMatch(1)).wait();
    const room = await game.matchCount();
    for (const player of [visitor, third, fourth]) await (await game.connect(player).joinMatch(room)).wait();
    const acquire = async (tile, seat, level = 0) => (await game.setProperty(room, tile, seat, level)).wait();
    for (const tile of [1, 2, 3]) await acquire(tile, 1);
    await acquire(4, 2, 1);
    const standard = await game.quoteProperty(room, 4);
    assert.deepEqual(Array.from(await game.districtRentBonuses(room)), [0n, 0n, 0n, 0n]);
    await acquire(4, 1, 1);
    assert.deepEqual(Array.from(await game.districtRentBonuses(room)), [2500n, 0n, 0n, 0n]);
    const boosted = await game.quoteProperty(room, 4);
    assert.equal(boosted.rent, standard.rent + standard.rent / 4n);
    assert.equal(boosted.price, standard.price);
    assert.equal(boosted.value, standard.value);
    assert.equal((await game.quoteProperty(room, 5)).rent, 0n);

    async function rollTo(actor, tile) {
      for (;;) {
        await (await game.connect(actor).roll(room)).wait();
        const job = await game.pendingJob(room);
        const result = await fhevm.publicDecrypt([job.handle]);
        const random = BigInt(result.clearValues[job.handle]);
        const first = Number(random & 65535n), second = Number(random >> 16n);
        if (first < 65532 && second < 65532) {
          const total = first % 6 + second % 6 + 2;
          await (await game.setRollPosition(room, (tile + 24 - total) % 24)).wait();
        }
        await (await game.resolve(room, result.abiEncodedClearValues, result.decryptionProof)).wait();
        if ((await game.viewMatch(room)).phase !== 1n) break;
      }
    }

    await rollTo(owner, 0);
    await (await game.endTurn(room)).wait();
    await rollTo(visitor, 4);
    const pending = await game.pendingJob(room);
    assert.equal(pending.kind, 3n);
    const balance = async (seat, signer) => fhevm.userDecryptEuint(FhevmType.euint32, await game.viewBalance(room, seat), address, signer);
    const ownerBefore = await balance(1, owner);
    const visitorBefore = await balance(2, visitor);
    const proof = await fhevm.publicDecrypt([pending.handle]);
    await (await game.resolve(room, proof.abiEncodedClearValues, proof.decryptionProof)).wait();
    assert.equal(await balance(1, owner), ownerBefore + boosted.rent);
    assert.equal(await balance(2, visitor), visitorBefore - boosted.rent);

    await acquire(4, 2, 1);
    assert.equal((await game.districtRentBonuses(room))[0], 0n);
    assert.equal((await game.quoteProperty(room, 4)).rent, standard.rent);
  });
});
