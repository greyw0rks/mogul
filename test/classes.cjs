const assert = require("node:assert/strict");
const { ethers } = require("hardhat");

describe("Sepolia property classes", function () {
  it("quotes each class consistently across all three cities and leaves city spaces free", async function () {
    const { getCity, PROPERTY_CLASSES } = await import("../lib/board.ts");
    const game = await ethers.deployContract("ClassMogul");
    for (let city = 0; city < 3; city++) {
      await (await game.createCityMatch(city)).wait();
      const room = await game.matchCount();
      const board = getCity(city, true);
      const legacy = getCity(city);
      const seen = new Set();
      for (const tile of board.tiles) {
        const classId = Number(await game.propertyClass(tile.id));
        assert.equal(classId, tile.classification ? PROPERTY_CLASSES.indexOf(tile.classification) + 1 : 0);
        seen.add(classId);
        assert.equal(await game.basePriceForRoom(room, tile.id), BigInt(tile.price));
        const quote = await game.quoteProperty(room, tile.id);
        assert.equal(quote.price, BigInt(tile.price));
        assert.equal(quote.value, BigInt(tile.price));
        assert.equal(quote.rent, BigInt(tile.rent));
        if (classId === 1) {
          assert.ok(tile.price < legacy.tiles[tile.id].price);
          assert.ok(tile.rent < legacy.tiles[tile.id].rent);
        } else if (classId === 2) {
          assert.equal(tile.price, legacy.tiles[tile.id].price);
          assert.equal(tile.rent, legacy.tiles[tile.id].rent);
        } else if (classId === 3) {
          assert.ok(tile.price > legacy.tiles[tile.id].price);
          assert.ok(tile.rent > legacy.tiles[tile.id].rent);
        }
      }
      assert.deepEqual([...seen].sort(), [0, 1, 2, 3]);
    }
  });
});
