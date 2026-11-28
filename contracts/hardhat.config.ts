import type { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox-viem";
import * as dotenv from "dotenv";

dotenv.config();

// Las claves NUNCA van acá: se leen de contracts/.env (que no se commitea).
const deployer = process.env.DEPLOYER_PRIVATE_KEY;
const cuentas = deployer ? [deployer.startsWith("0x") ? deployer : `0x${deployer}`] : [];

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      viaIR: true, // evita "stack too deep" con los structs grandes
    },
  },
  networks: {
    localhost: { url: "http://127.0.0.1:8545" },
    amoy: {
      url: process.env.AMOY_RPC_URL || "https://rpc-amoy.polygon.technology",
      chainId: 80002,
      accounts: cuentas,
    },
    baseSepolia: {
      url: process.env.BASE_SEPOLIA_RPC_URL || "https://sepolia.base.org",
      chainId: 84532,
      accounts: cuentas,
    },
  },
  etherscan: {
    // Etherscan API v2: una sola key sirve para Amoy y Base Sepolia.
    apiKey: process.env.ETHERSCAN_API_KEY || "",
  },
  sourcify: { enabled: false },
};

export default config;
