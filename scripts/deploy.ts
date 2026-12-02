import fs from "fs";
import path from "path";
import { artifacts, ethers } from "hardhat";

async function main() {
  const [admin, issuer1, issuer2] = await ethers.getSigners();

  // Deploy CredentialRegistry with account 0 as DEFAULT_ADMIN_ROLE.
  const Factory = await ethers.getContractFactory("CredentialRegistry", admin);
  const registry = await Factory.deploy();
  await registry.waitForDeployment();
  const registryAddress = await registry.getAddress();

  // Register account 1 as the initial demo issuer.
  const addTx = await registry
    .connect(admin)
    .addIssuer(issuer1.address, "Université d'Alger 1");
  await addTx.wait();

  // Read the active network chain ID and write deployments/localhost.json.
  const network = await ethers.provider.getNetwork();
  const deployment = {
    chainId: Number(network.chainId),
    registry: registryAddress,
  };

  const deploymentsDir = path.resolve(__dirname, "..", "deployments");
  fs.mkdirSync(deploymentsDir, { recursive: true });
  fs.writeFileSync(
    path.join(deploymentsDir, "localhost.json"),
    JSON.stringify(deployment, null, 2) + "\n",
    "utf8"
  );

  // Export only the ABI array of CredentialRegistry for the frontend.
  const artifact = await artifacts.readArtifact("CredentialRegistry");
  const abiDir = path.resolve(__dirname, "..", "frontend", "src", "abi");
  fs.mkdirSync(abiDir, { recursive: true });
  fs.writeFileSync(
    path.join(abiDir, "CredentialRegistry.json"),
    JSON.stringify(artifact.abi, null, 2) + "\n",
    "utf8"
  );

  console.log("CredentialRegistry deployed to:", registryAddress);
  console.log("Admin (account 0):  ", admin.address);
  console.log("Issuer 1 (account 1):", issuer1.address);
  console.log("Issuer 2 (account 2):", issuer2.address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
