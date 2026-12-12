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
  if (!["Mogul","RankedMogul","TournamentMogul","LendingMogul","MarketMogul","CityMogul","WorldMogul","ProtectedMogul","InfrastructureMogul","TradeMogul","DistrictMogul","ClassMogul","MogulSocial"].includes(contract)) throw new Error("Choose Mogul, RankedMogul, TournamentMogul, LendingMogul, MarketMogul, CityMogul, WorldMogul, ProtectedMogul, InfrastructureMogul, TradeMogul, DistrictMogul, ClassMogul or MogulSocial.");
  const args = contract==="MogulSocial" ? [process.env.NEXT_PUBLIC_MOGUL_ADDRESS || ethers.ZeroAddress,games] : [];
  const game = await ethers.deployContract(contract,args);
  await game.waitForDeployment();
  let bundleLedger;
  if (contract==="TradeMogul" || contract==="DistrictMogul" || contract==="ClassMogul") {
    const ledger = await ethers.deployContract("BundleLedger",[await game.getAddress()]);
    await ledger.waitForDeployment();
    bundleLedger = await ledger.getAddress();
    await (await game.configureBundleLedger(bundleLedger)).wait();
  }
  console.log(JSON.stringify({
    network: network.name,
    contract,
    address: await game.getAddress(),
    transaction: game.deploymentTransaction().hash,
    bundleLedger
  }, null, 2));
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
