import fs from "fs";
import path from "path";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";

// Helper for deterministic hashes when no PDF file is attached.
const h = (label: string) => ethers.sha256(ethers.toUtf8Bytes(label));

const TYPE_LABELS = ["Course", "Award", "Internship", "Project"];
const STATUS_LABELS = ["NotFound", "Valid", "Revoked", "Expired"];

async function main() {
  const deploymentPath = path.resolve(__dirname, "..", "deployments", "localhost.json");
  if (!fs.existsSync(deploymentPath)) {
    throw new Error("Missing deployments/localhost.json. Run deploy script first.");
  }

  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
  const registry = await ethers.getContractAt("CredentialRegistry", deployment.registry);

  const [admin, issuer1, issuer2] = await ethers.getSigners();
  const ISSUER_ROLE = await registry.ISSUER_ROLE();

  // Ensure issuer 1 and issuer 2 have ISSUER_ROLE (idempotent).
  if (!(await registry.hasRole(ISSUER_ROLE, issuer1.address))) {
    const tx = await registry
      .connect(admin)
      .addIssuer(issuer1.address, "Université d'Alger 1");
    await tx.wait();
  }
  if (!(await registry.hasRole(ISSUER_ROLE, issuer2.address))) {
    const tx = await registry.connect(admin).addIssuer(issuer2.address, "USTHB");
    await tx.wait();
  }

  // Hash the exact bytes of samples/valid.pdf for credential #1.
  const validPdfPath = path.resolve(__dirname, "..", "samples", "valid.pdf");
  const validPdfHash = ethers.sha256(fs.readFileSync(validPdfPath));

  const latestBlock = await ethers.provider.getBlock("latest");
  const now = latestBlock!.timestamp;
  const oneYearFromNow = now + 365 * 24 * 60 * 60;

  // Define the 5 demo credentials (never register samples/valid-tampered.pdf).
  const seedItems = [
    {
      docHash: validPdfHash,
      credType: 0, // course
      expiresAt: 0,
      holderRef: h("202331048291:9f4a8c21e07b4d3e9a10b2c4d6e8f012"),
      title: "Licence en Informatique",
      issuer: issuer1,
      revokeReason: null as string | null,
      expireAfterIssue: false,
    },
    {
      docHash: h("seed-credential-2"),
      credType: 1, // award
      expiresAt: oneYearFromNow,
      holderRef: h("holder-demo-2"),
      title: "1st Place Hackathon AI",
      issuer: issuer1,
      revokeReason: null,
      expireAfterIssue: false,
    },
    {
      docHash: h("seed-credential-3"),
      credType: 2, // internship
      expiresAt: 0,
      holderRef: h("holder-demo-3"),
      title: "Software Engineering Internship",
      issuer: issuer2,
      revokeReason: null,
      expireAfterIssue: false,
    },
    {
      docHash: h("seed-credential-4"),
      credType: 3, // project
      expiresAt: 0,
      holderRef: h("holder-demo-4"),
      title: "Capstone Blockchain Prototype",
      issuer: issuer1,
      revokeReason: "Issued by mistake",
      expireAfterIssue: false,
    },
    {
      docHash: h("seed-credential-5"),
      credType: 0, // course
      expiresAt: now + 60,
      holderRef: h("holder-demo-5"),
      title: "Temporary Workshop Certificate",
      issuer: issuer2,
      revokeReason: null,
      expireAfterIssue: true,
    },
  ];

  let shouldAdvanceTime = false;

  for (const item of seedItems) {
    const [status] = await registry.verify(item.docHash);
    if (status === 0n) {
      // Refresh expiresAt relative to current chain time in case prior txs advanced it.
      const currentBlock = await ethers.provider.getBlock("latest");
      const currentTs = currentBlock!.timestamp;
      const expiresAt = item.expireAfterIssue ? currentTs + 60 : item.expiresAt;

      const tx = await registry
        .connect(item.issuer)
        .issueCredential(
          item.docHash,
          item.credType,
          expiresAt,
          item.holderRef,
          item.title
        );
      await tx.wait();

      if (item.revokeReason) {
        const revTx = await registry
          .connect(item.issuer)
          .revokeCredential(item.docHash, item.revokeReason);
        await revTx.wait();
      }

      if (item.expireAfterIssue) {
        shouldAdvanceTime = true;
      }
    }
  }

  // Advance local node clock past the 60s expiry and mine a block.
  if (shouldAdvanceTime) {
    await time.increase(120);
  }

  // Print summary table (serial, type, status).
  const rows = [];
  for (const item of seedItems) {
    const [status, cred] = await registry.verify(item.docHash);
    rows.push({
      serial: Number(cred.serial),
      type: TYPE_LABELS[Number(cred.credType)] ?? String(cred.credType),
      status: STATUS_LABELS[Number(status)] ?? String(status),
    });
  }

  console.table(rows);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
