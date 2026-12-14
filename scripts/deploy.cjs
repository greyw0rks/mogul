const { ethers, network } = require("hardhat");

async function main() {
  const [signer] = await ethers.getSigners();
  if (!signer) throw new Error("Set DEPLOYER_PRIVATE_KEY to a funded Sepolia deployer.");
  const contract = process.env.MOGUL_DEPLOY_CONTRACT || "Mogul";
  const games = [
    process.env.NEXT_PUBLIC_MOGUL_CITY_ADDRESS,
    process.env.NEXT_PUBLIC_MOGUL_LENDING_ADDRESS,
    process.env.NEXT_PUBLIC_MOGUL_MARKET_ADDRESS
  ].filter(Boolean);
  if (!["Mogul","RankedMogul","TournamentMogul","LendingMogul","MarketMogul","CityMogul","WorldMogul","ProtectedMogul","InfrastructureMogul","TradeMogul","DistrictMogul","ClassMogul","DevelopmentMogul","SurvivalMogul","MogulSocial"].includes(contract)) throw new Error("Choose Mogul, RankedMogul, TournamentMogul, LendingMogul, MarketMogul, CityMogul, WorldMogul, ProtectedMogul, InfrastructureMogul, TradeMogul, DistrictMogul, ClassMogul, DevelopmentMogul, SurvivalMogul or MogulSocial.");
  const competitive=["RankedMogul","TournamentMogul"].includes(contract);
  const relay=(contract==="DevelopmentMogul"||contract==="SurvivalMogul")||competitive?await ethers.deployContract("MatchRelay"):null;
  if (relay) await relay.waitForDeployment();
  const args = relay ? [await relay.getAddress()] : contract==="MogulSocial" ? [process.env.NEXT_PUBLIC_MOGUL_ADDRESS || ethers.ZeroAddress,games] : [];
  const game = await ethers.deployContract(contract,args);
  await game.waitForDeployment();
  let bundleLedger;
  if (contract==="TradeMogul" || contract==="DistrictMogul" || contract==="ClassMogul" || (contract==="DevelopmentMogul"||contract==="SurvivalMogul")) {
    const ledger = await ethers.deployContract("BundleLedger",[await game.getAddress()]);
    await ledger.waitForDeployment();
    bundleLedger = await ledger.getAddress();
    await (await game.configureBundleLedger(bundleLedger)).wait();
    if(relay) await (await relay.configure(await game.getAddress(),bundleLedger,await game.protectionLedger())).wait();
  }
  if(competitive) await (await relay.configure(await game.getAddress(),ethers.ZeroAddress,ethers.ZeroAddress)).wait();
  console.log(JSON.stringify({
    network: network.name,
    contract,
    address: await game.getAddress(),
    transaction: game.deploymentTransaction().hash,
    bundleLedger,
    matchRelay:relay?await relay.getAddress():undefined
  }, null, 2));
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
