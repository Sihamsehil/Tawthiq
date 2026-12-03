# CertChain Frontend

React + Vite + strict TypeScript frontend for **CertChain** (academic credential anchoring and independent verification), supporting **English** and **French** with 100% offline bundled fonts (`@fontsource/amiri`, `@fontsource/cairo`, `@fontsource/jetbrains-mono`) and icons (`lucide-react`).

---

## 1. Prerequisites & Install

- Node.js 18+ and npm
- MetaMask browser extension *(only needed in Real Mode when signing Issuer or Admin transactions; public verification requires no wallet)*

Install dependencies from the `frontend/` directory:

```bash
cd frontend
npm install
```

> **Windows PowerShell note:** If PowerShell blocks `npm` with a script execution-policy error, run **`npm.cmd`** instead (for example `npm.cmd install`, `npm.cmd run dev`, `npm.cmd test`, `npm.cmd run build`).

---

## 2. Environment Variables (`frontend/.env`)

Copy `.env.example` to `.env`:

```env
VITE_RPC_URL=http://127.0.0.1:8545
VITE_USE_MOCK=true
VITE_CHAIN_ID=31337
```

| Variable | Default | Purpose |
|---|---|---|
| `VITE_USE_MOCK` | `true` | `true` uses the in-memory `MockRegistry`; `false` connects to the deployed `CredentialRegistry` contract over RPC + MetaMask. |
| `VITE_RPC_URL` | `http://127.0.0.1:8545` | Local JSON-RPC endpoint for wallet-free reads (`/verify`, `/holder`, `/activity`). |
| `VITE_CHAIN_ID` | `31337` | Expected Ethereum chain ID (Hardhat local network) checked before MetaMask write transactions. |

---

## 3. Mock Mode vs Real Mode

- **Mock Mode (`VITE_USE_MOCK=true`)**
  - Runs completely in browser memory via `src/lib/MockRegistry.ts` with pre-seeded Algerian university issuers, 4 sample credentials, and demo student `202331048291`.
  - Displays the bottom **`DevMockPanel`** bar (`Mock mode`) so you can switch roles (`Visitor`, `Issuer`, `Admin`) and preview all `/verify` result cards (`Valid`, `Expired`, `Revoked`, `Not found`, `Serial`) without a blockchain node or MetaMask.
  - All mock writes persist only in memory and **reset on page refresh**.

- **Real Mode (`VITE_USE_MOCK=false`)**
  - Hides `DevMockPanel` completely.
  - Uses `RealRegistryClient` (`src/lib/chain.ts`):
    - **Read calls** go directly to `VITE_RPC_URL` (`JsonRpcProvider`) so anyone can verify files, look up student credentials, or browse `/activity` without connecting a wallet.
    - **Write calls** (`Approve`, `Remove issuer`, `Confirm and sign`, `Sign & issue batch`, `Revoke credential`) require MetaMask on chain ID `31337` (`BrowserProvider` + `Signer`).
  - Reads contract address from root `deployments/localhost.json` and ABI from `frontend/src/abi/CredentialRegistry.ts`.

---

## 4. Running the Three-Terminal Local Demo (Real Mode)

Set `VITE_USE_MOCK=false` in `frontend/.env`, then run three terminals:

```bash
# Terminal 1 (repo root): start local Hardhat blockchain node & print test accounts
npx hardhat node
```

```bash
# Terminal 2 (repo root): deploy CredentialRegistry & seed initial data
npx hardhat run scripts/deploy.ts --network localhost
npx hardhat run scripts/seed.ts --network localhost
```

```bash
# Terminal 3 (frontend/): start the React dev server (or use npm.cmd run dev on Windows)
cd frontend
npm run dev
```

Open `http://localhost:5173`.

---

## 5. MetaMask Setup

1. **Add the local network** (or click **`Switch network`** in the top warning banner when connected):
   - **Network name:** `CertChain Local (Hardhat)`
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency symbol:** `ETH`
2. **Import Hardhat test accounts** from Terminal 1's output (`npx hardhat node` prints 20 accounts and private keys):
   - **Account `#0`:** Admin / contract deployer (`/admin` access to add or remove issuers).
   - **Accounts `#1`, `#2`:** Authorized university issuers (`/issue` access after being approved or seeded).
   - *(Note: never use Hardhat test keys on public networks or mainnet.)*

---

## 6. Sample Files (`frontend/samples/`)

Regenerate samples anytime with `npm run samples`:

| File | Where to use | Expected result |
|---|---|---|
| `frontend/samples/valid.pdf` | **Verify** (`/verify`) drop zone | **Valid** (`This document is authentic` / `VERIFIED RECORD`), `Hackathon national, 1ère place`, serial `CC-2026-00419`, issuer `ESI`. *(Also mirrored in root `samples/valid.pdf`.)* |
| `frontend/samples/valid-tampered.pdf` | **Verify** (`/verify`) drop zone | **Not found** — a single changed letter (`place` -> `plaze`) produces an entirely different SHA-256 digest. |
| `frontend/samples/valid-resaved.pdf` | **Verify** (`/verify`) drop zone | **Not found** — identical visible text re-saved with different PDF producer/date metadata alters exact file bytes and changes the SHA-256 fingerprint. |
| `frontend/samples/demo-receipt.json` | **Student access** (`/holder`) OR **Issue -> Existing student** (`/issue`) | On `/holder`, auto-fills matricule `202331048291` + salt `9f4a8c21e07b4d3e9a10b2c4d6e8f012` locally and lists the 3 seeded records (`Valid` Hackathon award, `Expired` Internship, `Revoked` Symposium). On `/issue` (`Existing student`), pre-fills the same student reference to issue another credential under one shared salt. |

---

## 7. Pages by Role & Security Note

| Role | Header Nav Links | Accessible Pages | Restricted Pages |
|---|---|---|---|
| **Visitor** (`Public access`) | `Verify`, `Student access` *(+ `Public audit trail` in footer)* | `/verify`, `/holder`, `/activity` | `/issue`, `/admin` -> `AccessRestricted` |
| **Issuer** (`Issuer`) | `Verify`, `Issue` *(+ footer `Public audit trail`; `/holder` stays reachable by URL)* | `/verify`, `/issue`, `/holder`, `/activity` | `/admin` -> `AccessRestricted` *(unless also Admin)* |
| **Admin** (`Admin`) | `Verify`, `Admin` *(+ `Issue` if also Issuer; footer `Public audit trail`)* | `/verify`, `/admin`, `/activity` *(+ `/issue` if also Issuer)* | `/issue` -> `AccessRestricted` *(unless also Issuer)* |

> **Security Note:** Hiding navigation links and rendering `AccessRestricted` in the frontend is **purely for user experience**. The smart contract (`CredentialRegistry.sol`) enforces `hasRole(...)` on-chain for every state change — that is the real security boundary.

---

## 8. Privacy Design

- **On-chain (publicly readable):** `docHash` (SHA-256 of PDF bytes), sequential `serial`, `credType`, short public `title` (max 64 UTF-8 bytes), issuer address & institution name, timestamps (`issuedAt`, `expiresAt`, `revokedAt`), revocation event reason, and optional `holderRef`.
- **Off-chain only (never leaves the user's device except inside their saved `.json` or printed receipt):** the PDF file itself, student names, grades, raw `matricule`, and `salt`.
- When linking a student reference on `/issue`, the browser derives `holderRef = sha256("<matricule trimmed>:<salt>")` locally so anyone inspecting the blockchain cannot see the matricule. Re-use the same salt (via a previous receipt JSON) for subsequent credentials of the same student. **Batch mode** sets `holderRef = bytes32(0)` (no student link).

---

## 9. Offline Verification & Scripts

- All fonts (`Amiri`, `Cairo`, `JetBrains Mono`) and SVG icons (`lucide-react`) are bundled directly into `frontend/dist/`.
- With Chrome DevTools **Network tab** open and **Offline** checked: reload the built app — HTML, JS, CSS, and `.woff2`/`.woff` fonts load locally (`localhost`) with **zero external CDN or font requests**; `/verify` drop zone continues computing local SHA-256 digests (`Network tab` shows zero outgoing requests when hashing a PDF). Only blockchain queries contact `http://127.0.0.1:8545`.

```bash
npm run dev        # Start local Vite dev server (http://localhost:5173)
npm run typecheck  # Strict TypeScript check (tsc --noEmit)
npm test           # Run full Vitest unit and component test suite
npm run build      # Bundle production build to frontend/dist/
npm run preview    # Preview production build locally
npm run samples    # Regenerate frontend/samples/* and src/lib/sampleHashes.ts
```

---

## 10. Troubleshooting

- **Cannot reach local blockchain node:** Make sure Terminal 1 (`npx hardhat node`) is running at `http://127.0.0.1:8545`, contracts are deployed (`deployments/localhost.json` populated), and `VITE_RPC_URL` matches. Or switch `VITE_USE_MOCK=true` for offline UI testing.
- **Wrong network banner in MetaMask:** Click **`Switch network`** in the amber banner or configure Chain ID `31337` and RPC URL `http://127.0.0.1:8545` manually in MetaMask.
- **MetaMask `nonce too high` / transaction stuck after restarting Hardhat node:** Reset account activity in MetaMask (`Settings -> Advanced -> Clear activity tab data`) so MetaMask clears cached nonces from the previous node session.
- **PowerShell blocks `npm` (`running scripts is disabled on this system`):** Run `npm.cmd` instead of `npm` (e.g. `npm.cmd test`), or allow local scripts with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **Port already in use (`8545` or `5173`):** Close the existing Hardhat/Vite terminal or pass another Vite port (`npx vite --port 5174`).
- **Mock data disappears on reload:** Mock mode (`VITE_USE_MOCK=true`) keeps changes only in browser memory (`MockRegistry`), so reloading resets back to the initial demo seed data.
