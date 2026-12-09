const fs = require("node:fs");
const { abi } = require("../artifacts/contracts/Mogul.sol/Mogul.json");
fs.writeFileSync("lib/mogul.abi.json", JSON.stringify(abi, null, 2) + "\n");
