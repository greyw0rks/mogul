const fs = require("node:fs");
const { abi } = require("../artifacts/contracts/Mogul.sol/Mogul.json");
const { abi: ranked } = require("../artifacts/contracts/RankedMogul.sol/RankedMogul.json");
const rankedNames = new Set([
  "rankedMatches", "rankedQueue", "rankedStandings", "joinRankedQueue", "leaveRankedQueue", "concedeRanked",
  "RankedMatchCreated", "RankedResult", "RankedQueueJoined", "RankedQueueLeft", "RankedConceded"
]);

fs.writeFileSync("lib/mogul.abi.json", JSON.stringify(abi, null, 2) + "\n");
fs.writeFileSync("lib/ranked.abi.json", JSON.stringify(ranked.filter(item=>rankedNames.has(item.name)), null, 2) + "\n");
