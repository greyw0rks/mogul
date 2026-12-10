const { ethers, network } = require("hardhat");

async function main() {
  const [signer] = await ethers.getSigners();
  if (!signer) throw new Error("Set DEPLOYER_PRIVATE_KEY to a funded Sepolia deployer.");
  const contract = process.env.MOGUL_DEPLOY_CONTRACT || "Mogul";
  if (!["Mogul","RankedMogul","TournamentMogul","LendingMogul","MarketMogul","CityMogul"].includes(contract)) throw new Error("Choose Mogul, RankedMogul, TournamentMogul, LendingMogul, MarketMogul or CityMogul.");
  const game = await ethers.deployContract(contract);
  await game.waitForDeployment();
  console.log(JSON.stringify({
    network: network.name,
    contract,
    address: await game.getAddress(),
    transaction: game.deploymentTransaction().hash
  }, null, 2));
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
