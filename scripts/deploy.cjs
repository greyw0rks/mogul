const { ethers, network } = require("hardhat");

async function main() {
  const [signer] = await ethers.getSigners();
  if (!signer) throw new Error("Set DEPLOYER_PRIVATE_KEY to a funded Sepolia deployer.");
  const game = await ethers.deployContract("Mogul");
  await game.waitForDeployment();
  console.log(JSON.stringify({
    network: network.name,
    address: await game.getAddress(),
    transaction: game.deploymentTransaction().hash
  }, null, 2));
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
