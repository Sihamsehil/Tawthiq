
# CertChain

Blockchain-based academic credential verification. An issuer (university, competition organizer, company) registers the **SHA-256 hash** of a credential PDF on a local Ethereum network, and anyone can later verify the file by themselves, without contacting the issuer.

> Course project, Project 8: Blockchain-based Credential Verification.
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

Requirements: Node.js 18+, Git, MetaMask (for issuer and admin actions).

```bash
git clone https://github.com/<username>/certchain.git
cd certchain
npm install
cd frontend && npm install && cd ..
```

## Run the demo

```bash
# Terminal 1: local blockchain
npx hardhat node

# Terminal 2: deploy and seed demo data
npx hardhat run scripts/deploy.ts --network localhost
npx hardhat run scripts/seed.ts --network localhost

# Terminal 3: frontend
cd frontend && npm run dev
```

MetaMask: add the network `http://127.0.0.1:8545` (chain ID `31337`) and import the test accounts printed by `hardhat node` (account 0 = admin, 1 and 2 = issuers).

## Run the tests

```bash
npx hardhat test
npx hardhat coverage
```

---

## Interface agreement (do not change without telling the team)

- **Hash format:** `0x` + 64 lowercase hex characters, SHA-256 of the exact file bytes (`ethers.sha256`)
- **Status codes:** `0` NotFound, `1` Valid, `2` Revoked, `3` Expired
- **Credential types:** `0` course, `1` award, `2` internship, `3` project
- **Deployment file:** `deployments/localhost.json` as `{ "chainId": 31337, "registry": "0x..." }`
- **ABI:** committed in `frontend/src/abi/`, and only Person A edits it
- **Serial number:** a human-friendly alias for a credential, used for lookup by number

## Git workflow

- Branches: `chain` (Person A), `frontend` (Person B)
- `git pull` before starting work, merge by pull request at each checkpoint
- Never commit `.env`, `node_modules/`, `artifacts/`, `cache/`, or `frontend/dist/`

## Known limitations

- Any change to the PDF, including re-saving it in another program, changes the hash and fails verification
- Serial-only lookup proves a record exists, not that a document is genuine
- The chain proves that an issuer address registered a hash, not that the content is correct
- Local network only, so there is no real decentralization in this prototype

## Documentation

See the `docs/` folder for the project proposal, the report, and the demo slides.