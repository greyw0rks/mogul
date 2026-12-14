const fs = require("node:fs");
const { abi } = require("../artifacts/contracts/Mogul.sol/Mogul.json");
const { abi: ranked } = require("../artifacts/contracts/RankedMogul.sol/RankedMogul.json");
const { abi: tournaments } = require("../artifacts/contracts/TournamentMogul.sol/TournamentMogul.json");
const { abi: lending } = require("../artifacts/contracts/LendingMogul.sol/LendingMogul.json");
const { abi: market } = require("../artifacts/contracts/MarketMogul.sol/MarketMogul.json");
const { abi: cities } = require("../artifacts/contracts/CityMogul.sol/CityMogul.json");
const { abi: world } = require("../artifacts/contracts/WorldMogul.sol/WorldMogul.json");
const { abi: protection } = require("../artifacts/contracts/ProtectedMogul.sol/ProtectedMogul.json");
const { abi: protectionLedger } = require("../artifacts/contracts/ProtectionLedger.sol/ProtectionLedger.json");
const { abi: infrastructure } = require("../artifacts/contracts/InfrastructureLedger.sol/InfrastructureLedger.json");
const infrastructureNames = new Set(["fundDistrict","districtState","DistrictFunded","DistrictForecast"]);
const protectionNames = new Set(["protectionLedger"]);
const worldNames = new Set(["viewWorld","DistrictForecast"]);
const cityNames = new Set(["createCityMatch","createCityQuickMatch","cityOf","basePriceForRoom","cityTilePrice","CitySelected"]);
const marketNames = new Set(["viewMarket","quoteProperty","MarketChanged"]);
const lendingNames = new Set(["viewLoan","borrow","repayLoan","LoanOpened","LoanRepaid","LoanDefaulted","LoanDecision"]);
const tournamentNames = new Set([
  "missedTurns", "TurnMissed", "signUpWithKey", "entryDelegate", "viewTournament", "signUpTournament", "withdrawTournament", "tournamentRooms", "concedeTournament",
  "TournamentSignedUp", "TournamentWithdrew", "TournamentRoomOpened", "TournamentAdvanced", "TournamentCompleted"
]);
const rankedNames = new Set([
  "missedTurns", "TurnMissed", "joinRankedWithKey", "entryDelegate", "rankedMatches", "rankedQueue", "rankedStandings", "joinRankedQueue", "leaveRankedQueue", "concedeRanked",
  "RankedMatchCreated", "RankedResult", "RankedQueueJoined", "RankedQueueLeft", "RankedConceded"
]);

fs.writeFileSync("lib/mogul.abi.json", JSON.stringify(abi, null, 2) + "\n");
fs.writeFileSync("lib/ranked.abi.json", JSON.stringify(ranked.filter(item=>rankedNames.has(item.name)), null, 2) + "\n");
fs.writeFileSync("lib/tournament.abi.json", JSON.stringify(tournaments.filter(item=>tournamentNames.has(item.name)), null, 2) + "\n");
fs.writeFileSync("lib/lending.abi.json", JSON.stringify(lending.filter(item=>lendingNames.has(item.name)), null, 2) + "\n");
fs.writeFileSync("lib/market.abi.json", JSON.stringify(market.filter(item=>marketNames.has(item.name)), null, 2) + "\n");
fs.writeFileSync("lib/city.abi.json", JSON.stringify(cities.filter(item=>cityNames.has(item.name)), null, 2) + "\n");

fs.writeFileSync("lib/world.abi.json", JSON.stringify(world.filter(item=>worldNames.has(item.name)), null, 2) + "\n");

fs.writeFileSync("lib/protection.abi.json", JSON.stringify([...protection.filter(item=>protectionNames.has(item.name)),...protectionLedger.filter(item=>["protectProperty","viewProtection","PropertyProtection"].includes(item.name))], null, 2) + "\n");

fs.writeFileSync("lib/infrastructure.abi.json", JSON.stringify(infrastructure.filter(item=>infrastructureNames.has(item.name)), null, 2) + "\n");

const {abi: trades}=require("../artifacts/contracts/TradeMogul.sol/TradeMogul.json");
const {abi: bundles}=require("../artifacts/contracts/BundleLedger.sol/BundleLedger.json");
const tradeNames=new Set(["bundleLedger","submitBundle","acceptBundle"]);
const bundleNames=new Set(["viewOffer","recentOffers","closeOffer","BundleOffered","BundleClosed"]);
fs.writeFileSync("lib/bundle.abi.json", JSON.stringify([...trades.filter(item=>tradeNames.has(item.name)),...bundles.filter(item=>bundleNames.has(item.name))],null,2)+"\n");

const {abi: districts}=require("../artifacts/contracts/DistrictMogul.sol/DistrictMogul.json");
fs.writeFileSync("lib/district.abi.json",JSON.stringify(districts.filter(item=>item.name==="districtRentBonuses"),null,2)+"\n");

const {abi: development}=require("../artifacts/contracts/DevelopmentMogul.sol/DevelopmentMogul.json");
fs.writeFileSync("lib/development.abi.json",JSON.stringify(development.filter(item=>["develop","matchRelay","revealPrivate"].includes(item.name)),null,2)+"\n");

const {abi: relay}=require("../artifacts/contracts/MatchRelay.sol/MatchRelay.json");
fs.writeFileSync("lib/match-relay.abi.json",JSON.stringify(relay.filter(item=>["execute","executeSession","nonces","enterCity","joinRoom","registeredDelegate","MatchKeyRegistered","cancelEntry"].includes(item.name)),null,2)+"\n");

const { abi: social } = require("../artifacts/contracts/MogulSocial.sol/MogulSocial.json");
fs.writeFileSync("lib/social.abi.json", JSON.stringify(social, null, 2) + "\n");
