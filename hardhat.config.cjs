require("dotenv").config({ path: ".env.local", quiet: true });
require("dotenv").config({ quiet: true });
require("@nomicfoundation/hardhat-ethers");
require("@fhevm/hardhat-plugin");

module.exports = {
  solidity: {
    compilers: [{version:"0.8.27",settings:{optimizer:{enabled:true,runs:150},viaIR:true,evmVersion:"cancun"}}],
    overrides: {
      "contracts/ProtectedMogul.sol": {version:"0.8.27",settings:{optimizer:{enabled:true,runs:1},metadata:{bytecodeHash:"none",appendCBOR:false},viaIR:true,evmVersion:"cancun"}},
      "contracts/InfrastructureMogul.sol": {version:"0.8.27",settings:{optimizer:{enabled:true,runs:1},metadata:{bytecodeHash:"none",appendCBOR:false},viaIR:true,evmVersion:"cancun"}},
      "contracts/TradeMogul.sol": {version:"0.8.27",settings:{optimizer:{enabled:true,runs:1},metadata:{bytecodeHash:"none",appendCBOR:false},viaIR:true,evmVersion:"cancun"}},
      "contracts/DistrictMogul.sol": {version:"0.8.27",settings:{optimizer:{enabled:true,runs:1},metadata:{bytecodeHash:"none",appendCBOR:false},viaIR:true,evmVersion:"cancun"}},
      "contracts/ClassMogul.sol": {version:"0.8.27",settings:{optimizer:{enabled:true,runs:1},metadata:{bytecodeHash:"none",appendCBOR:false},viaIR:true,evmVersion:"cancun"}},
      "contracts/SurvivalMogul.sol": {version:"0.8.27",settings:{optimizer:{enabled:true,runs:1},metadata:{bytecodeHash:"none",appendCBOR:false},viaIR:true,evmVersion:"cancun"}},
      "contracts/DevelopmentMogul.sol": {version:"0.8.27",settings:{optimizer:{enabled:true,runs:1},metadata:{bytecodeHash:"none",appendCBOR:false},viaIR:true,evmVersion:"cancun"}},
      "contracts/test/DistrictRentFixture.sol": {version:"0.8.27",settings:{optimizer:{enabled:true,runs:1},metadata:{bytecodeHash:"none",appendCBOR:false},viaIR:true,evmVersion:"cancun"}}
    }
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
