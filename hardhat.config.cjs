require("dotenv").config({ path: ".env.local", quiet: true });
require("dotenv").config({ quiet: true });
require("@nomicfoundation/hardhat-ethers");
require("@fhevm/hardhat-plugin");

module.exports = {
  solidity: {
    version: "0.8.27",
    settings: { optimizer: { enabled: true, runs: 150 }, viaIR: true, evmVersion: "cancun" }
  },
  networks: {
    hardhat: { chainId: 31337 },
    sepolia: {
      chainId: 11155111,
      url: process.env.SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com",
      accounts: process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : []
    }
  }
};
