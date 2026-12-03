# CertChain — Frontend Report Sections (Draft)

> **Scope:** Drafts for Sections 1, 2, 3, and 8 plus frontend limitations and pending dependencies for Course Project 8 (*Blockchain-based Credential Verification*). Markers **`[TO VERIFY]`** highlight external academic citations to look up or smart-contract details awaiting confirmation from **Person A** (`branch: chain`).

---

## 1. Introduction, Use Case and Algerian Context

Academic diplomas, course completion certificates, competition awards, and internship validations are commonly issued as PDF files or paper printouts. Once shared with an employer or admissions office, those documents are easy to alter with standard editing tools, forcing verifiers to phone or email the issuing university’s pedagogy office for manual confirmation. That verification loop is slow, error-prone, and scales poorly during hiring or enrollment peaks.

**CertChain** addresses this problem for real actors such as a university registrar or **ENSIA’s pedagogy office** issuing official certificates, awards, internship attestations, and project validations. Instead of uploading sensitive student files onto a shared server, the issuer registers a compact cryptographic fingerprint (`SHA-256`) and minimal public metadata on an Ethereum registry, letting anyone verify a PDF independently in seconds without contacting the school. Demo scenarios use illustrative Algerian higher-education institutions (e.g., Université d'Alger 1, USTHB, ESI, Université d'Oran 1 `[TO VERIFY illustrative scope in final presentation]`).

Privacy is treated as a core design constraint from the start: **full PDFs, student names, grades, and personal identifiers never leave the user’s device**. Only non-personal labels, cryptographic hashes, issuer identifiers, and lifecycle timestamps appear on the public registry.

---

## 2. Related Work

Digital credential systems generally follow two families of open standards:

- **Blockcerts:** Initiated for anchoring academic records on public blockchains (`[TO VERIFY author/organization, publication year, and URL]`), where certificate payloads are serialized as JSON-LD documents, hashed into batches using Merkle trees, and anchored in blockchain transactions.
- **W3C Verifiable Credentials & Data Integrity:** Standardized portable JSON credentials signed cryptographically (`[TO VERIFY W3C Recommendation version, year, and citation]`), relying on canonicalized JSON serialization (such as RDF Dataset Canonicalization) so signatures remain independent of JSON key formatting.
- **Prior Ethereum certificate registries:** Academic prototypes and smart-contract registries storing document hashes paired with institutional revocation state on EVM networks (`[TO VERIFY 1–2 peer-reviewed Ethereum credential papers from bibliography]`).

Following Blockcerts-style systems and prior Ethereum certificate work, we anchor a SHA-256 hash on-chain, computed over the exact bytes of the issued PDF. We do not canonicalize a JSON representation as Blockcerts and the W3C Data Integrity suites do; the trade-off is that any re-saved copy fails verification. This design removes any dependency on external schema servers or issuer-hosted JSON files while keeping verification strictly byte-exact.

---

## 3. Architecture

The CertChain frontend is built as an **offline-first Single Page Application** in React, strict TypeScript, Vite, and Tailwind CSS v3. All fonts (`Amiri`, `Cairo`, `JetBrains Mono`) and vector icons (`lucide-react`) are bundled directly into the build so no asset request leaves `localhost`.

### Dual Provider Pattern & Execution Layers

- **Read-only verification path (no wallet):** A direct `ethers` `JsonRpcProvider` (`http://127.0.0.1:8545`) serves `/verify` (PDF hash or serial lookup), `/holder` (Student access via `holderRef`), and `/activity` (chronological Public Audit Trail parsed from event logs).
- **Authenticated write path (MetaMask):** A `BrowserProvider` + `Signer` checks Chain ID `31337` and prompts MetaMask signatures only for privileged writes (`addIssuer`, `removeIssuer`, `issueCredential`, `issueBatch`, `revokeCredential`).
- **Role-gated UI & Mock Development Layer:** Navigation links (`/issue`, `/admin`) and `AccessRestricted` guards query `hasRole(...)` purely for user experience; the Solidity contract `CredentialRegistry.sol` (`[TO VERIFY final contract filename & compiler version with Person A]`) enforces `AccessControl` permissions on-chain. During parallel development before ABI freeze (`VITE_USE_MOCK=true`), an in-memory `MockRegistry` mirrors planned contract rules, event logs, and custom error names (`[TO VERIFY final custom error names against Person A's contract]`).

### On-Chain vs. Off-Chain Boundary

```text
+------------------------------- BROWSER (React + TypeScript + Vite) -------------------------------+
| Public pages (no wallet): /verify (PDF/serial), /holder (receipt JSON or matricule+salt), /activity|
| Restricted UX pages (MetaMask): /issue (single/batch/revoke), /admin (add/remove issuers)          |
| Shared frontend logic: hash.ts (SHA-256), serial.ts, receipt.ts, events.ts, errors.ts, i18n (EN/FR)|
+-------------------+-------------------------------------------------------------+------------------+
                    | MetaMask Signer (writes: Chain ID 31337)                    | JsonRpcProvider (reads)
                    v                                                             v
+---------------------------------------------------------------------------------------------------+
|                           Hardhat Local Node (http://127.0.0.1:8545)                              |
|                CredentialRegistry.sol (OpenZeppelin AccessControl)  [TO VERIFY with Person A]     |
|                                                                                                   |
|  ON-CHAIN (Public): docHash, uint32 serial, issuer address & name, credType, title (<=64B),       |
|                     issuedAt, expiresAt, revokedAt, event logs + reasons, salted bytes32 holderRef|
+---------------------------------------------------------------------------------------------------+
  OFF-CHAIN ONLY (never leaves browser): PDF file bytes, student name, grades, matricule, 16-byte salt
```

---

## 8. Our Extensions

Beyond basic hash storage and verification, our frontend implements ten practical extensions tailored to university deployment:

1. **Human-Readable Serial Alias (`CC-YYYY-NNNNN`):** Maps uint32 on-chain serials and `issuedAt` UTC years into printable IDs and supports forgiving serial lookup (`CC-2026-00419`, `00419`, or `419`).
2. **Issuer Registry with Institution Names:** Displays institutional names alongside addresses in verification results, issuer tables, and audit logs (`IssuerAdded` / `IssuerRemoved`).
3. **Revocation, Expiry & Public Audit Trail (`/activity`):** Distinguishes `Valid`, `Expired`, `Revoked` (permanent override precedence), and `Not found`, backed by a live reverse-chronological event feed with non-blocking refresh.
4. **One Salted Holder Reference per Student:** Computes `holderRef = sha256("<matricule trimmed>:<salt>")` in the browser so institutions can reuse the same 32-hex-character salt across all credentials of a student without exposing matricules on-chain.
5. **Batch Issuance (Up to 50 PDFs):** Client-side drop queue with pre-flight duplicate detection, UTF-8 byte checks, zero `holderRef`, and combined receipt export (`issueBatch`).
6. **Printable A4 Official Receipt & JSON Export:** Generates print-preserved receipts (hiding navigation/buttons under `@media print`) plus downloadable `.json` receipts carrying matricule, salt, and recovery warnings only when a student reference was attached.
7. **Receipt-First Student Access (`/holder`):** Lets students recover their credential list offline by dropping a saved `.json` receipt (validated locally with unknown JSON fields ignored) or entering matricule and salt manually, opening chain-rebuilt receipts on demand.
8. **Bilingual EN / FR Interface:** Full English and French UI coverage with automated translation key-parity tests and strict **64 UTF-8 byte** title counting for French accented characters.
9. **Offline-First Bundling:** Local font packages and SVG icons avoid all remote CDN dependencies.
10. **Guided Form Validation:** Shared `FormField` wrapper with format hints, neutral placeholders, blur-triggered plain errors, paste whitespace cleaning, Admin’s 3-step guide, and Issue’s live *"Before you sign"* checklist.

---

## Limitations of the Frontend

- **UI gating is not security:** Hiding links or showing `AccessRestricted` only guides navigation; anyone can call the RPC or contract directly, so smart-contract `AccessControl` is essential.
- **Public ledger visibility:** Every field recorded on-chain (institution names, public titles, dates, hashes, revocation reasons) is readable by anyone with RPC access to the node.
- **Receipt-only student recovery:** Matricule and salt live solely inside the student’s `.json` or printed receipt; losing every receipt prevents querying `"Student access"`, though direct PDF or serial verification on `/verify` still works.
- **Byte-exact PDF sensitivity:** Re-saving or compressing an authentic PDF changes its exact bytes and causes `/verify` to return `Not found` (demonstrated by `valid-resaved.pdf`).
- **Local prototype network:** Configured for a single local Hardhat node (`127.0.0.1:8545`, Chain ID `31337`), offering no public decentralization `[TO VERIFY deployment target if expanded later]`.
- **In-memory mock persistence:** Mock mode (`VITE_USE_MOCK=true`) stores transactions in memory only and resets on browser reload.
- **Anonymous batch mode:** Batch issuance sets `holderRef = bytes32(0)` for every item, so batch credentials cannot be retrieved via Student Access.

---

## Remaining Work & Dependencies

### Remaining on Frontend (`Person B`)
- Verify the live end-to-end flow against Person A’s running Hardhat node (`VITE_USE_MOCK=false`) and MetaMask once `branch: chain` merges `[TO VERIFY]`.
- Replace `PLACEHOLDER_CREDENTIAL_REGISTRY_ABI` in `frontend/src/abi/CredentialRegistry.ts` (or confirm ABI JSON import) once Person A commits the compiled artifact `[TO VERIFY]`.
- Perform manual visual inspection of Chrome DevTools Offline tab, mobile widths (`360px`), and A4 PDF print preview in a desktop browser.
- Fill in exact bibliographic references marked `[TO VERIFY]` in Section 2 before final report submission.

### Depends on Smart Contract / Tooling (`Person A`)
- Finalize `contracts/CredentialRegistry.sol`, `contracts/ICredentialRegistry.sol`, `scripts/deploy.ts`, `scripts/seed.ts`, and `deployments/localhost.json` (all currently empty on `branch: frontend`).
- Confirm line-by-line all function signatures, `Credential` struct order, `CredType`/`Status` codes, event `indexed` modifiers, and custom error names documented in `frontend/CONTRACT_INTERFACE.md`.
- Deliver the compiled contract ABI into `frontend/src/abi/`.
