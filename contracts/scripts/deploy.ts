/**
 * Despliega TestigoRegistry, imprime la dirección y copia el ABI a la app.
 *
 *   npx hardhat run scripts/deploy.ts --network localhost   (con `npx hardhat node` corriendo)
 *   npx hardhat run scripts/deploy.ts --network amoy        (con DEPLOYER_PRIVATE_KEY en contracts/.env)
 *
 * La wallet que despliega queda como OPERADOR (en el MVP, deployer = operador).
 */
import hre from "hardhat";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const EXPLORADORES: Record<string, string> = {
  amoy: "https://amoy.polygonscan.com",
  baseSepolia: "https://sepolia.basescan.org",
};

async function main() {
  const [deployer] = await hre.viem.getWalletClients();
  if (!deployer) {
    throw new Error("No hay wallet para desplegar. ¿Pusiste DEPLOYER_PRIVATE_KEY en contracts/.env?");
  }
  const publicClient = await hre.viem.getPublicClient();
  const operador = deployer.account.address;
  const red = hre.network.name;
  const chainId = await publicClient.getChainId();

  const saldo = await publicClient.getBalance({ address: operador });
  console.log(`Red: ${red} (chainId ${chainId})`);
  console.log(`Operador/deployer: ${operador}  saldo: ${Number(saldo) / 1e18}`);

  const registry = await hre.viem.deployContract("TestigoRegistry", [operador]);
  console.log(`\nTestigoRegistry desplegado en: ${registry.address}`);

  // ABI → app
  const artefacto = await hre.artifacts.readArtifact("TestigoRegistry");
  const destinoAbi = path.resolve(__dirname, "../../app/src/abi/TestigoRegistry.json");
  mkdirSync(path.dirname(destinoAbi), { recursive: true });
  writeFileSync(destinoAbi, JSON.stringify(artefacto.abi, null, 2) + "\n");
  console.log(`ABI copiado a: ${destinoAbi}`);

  // Registro del deploy (la dirección es pública, se puede commitear).
  const destinoDeploy = path.resolve(__dirname, `../deployments/${red}.json`);
  mkdirSync(path.dirname(destinoDeploy), { recursive: true });
  writeFileSync(
    destinoDeploy,
    JSON.stringify({ red, chainId, address: registry.address, operador, fecha: new Date().toISOString() }, null, 2) + "\n",
  );

  const explorador = EXPLORADORES[red];
  console.log("\nPegá esto en app/.env.local (y en Vercel):");
  console.log(`  CHAIN_ID=${chainId}`);
  console.log(`  CONTRACT_ADDRESS=${registry.address}`);
  if (explorador) {
    console.log(`  EXPLORER_URL=${explorador}`);
    console.log(`\nVer en el explorador: ${explorador}/address/${registry.address}`);
    console.log(`Verificar: npx hardhat verify --network ${red} ${registry.address} ${operador}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
