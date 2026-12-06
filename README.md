
# Tawthiq

Blockchain-based academic credential verification. An issuer (university, competition organizer, company) registers the **SHA-256 hash** of a credential PDF on a local Ethereum network, and anyone can later verify the file by themselves, without contacting the issuer.

> Local network only. No tokens, no payments, no real-money value.

---

## How it works

1. The issuer picks a PDF. The browser computes its SHA-256 hash.
2. The contract stores the hash with the issuer, dates, type, and a short public title.
3. A verifier drops a PDF on the Verify page. The browser hashes it and asks the contract.
4. Result: **Valid**, **Expired**, **Revoked**, or **Not found**.

Only hashes and non-personal metadata go on-chain. Student names, matricule numbers, and grades stay in the PDF.

## Roles (enforced by the contract)

| Role | Can do |
|---|---|
| Admin (deployer) | Add or remove issuers, revoke any credential |
| Issuer | Issue credentials, revoke its own |
| Anyone | Verify (read-only, no wallet needed) |

## Tech stack

- Solidity + Hardhat + OpenZeppelin `AccessControl`
- Chai/Mocha tests
- React + Vite + ethers.js v6
- i18n: Arabic (RTL), French, English

## Project structure

```
certchain/
├── contracts/     CredentialRegistry.sol, ICredentialRegistry.sol
├── scripts/       deploy.ts, seed.ts
├── test/          CredentialRegistry.test.ts
├── deployments/   localhost.json
├── samples/       valid.pdf, valid-tampered.pdf, valid-resaved.pdf
├── frontend/      React app (pages, components, lib, i18n, abi)
├── docs/          proposal, report, slides
└── README.md
```

## Setup

Requirements: Node.js 22 or newer recommended (Node 20 works with a Hardhat warning).
Also required: Git, MetaMask (for issuer and admin actions).

```bash
git clone https://github.com/<username>/certchain.git
cd certchain
npm install
cd frontend && npm install && cd ..
```

## Run the demo

```bash
# Terminal 1: local blockchain
npm run node

# Terminal 2: deploy and seed demo data
npm run deploy:local
npm run seed:local

# Terminal 3: frontend
cd frontend && npm run dev
```

MetaMask: add the network `http://127.0.0.1:8545` (chain ID `31337`) and import the test accounts printed by `npm run node` (account 0 = admin, 1 and 2 = issuers).

## Run the tests

```bash
npm test
npm run coverage
```

---

