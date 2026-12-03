# CertChain — Final Frontend / Smart Contract Interface Specification

This document lists **every** contract address assumption, role constant, enum/constant, function signature, struct/tuple return shape, event signature with indexed arguments, and custom error name expected by the frontend (`branch: frontend`).

**Person A (`branch: chain`)**: please review line by line and replace **`to confirm`** with **`confirmed`** (or flag differences) before finalizing integration and dropping the compiled ABI JSON under `frontend/src/abi/`.

> **Security Note:** Hiding navigation links and route views in the UI is purely for user experience. `CredentialRegistry.sol` is the security boundary and must enforce `hasRole(...)` and validate every write parameter on-chain.

---

## 1. Network, Deployment & ABI Location

- **JSON-RPC URL (read-only verification):** `http://127.0.0.1:8545` — **confirmed**
- **Expected Chain ID (MetaMask writes):** `31337` — **confirmed**
- **Deployment artifact path read by frontend:** `deployments/localhost.json` containing `{ "chainId": 31337, "registry": "0x..." }` — **confirmed** *(currently 0 bytes on frontend branch until deployed/merged)*
- **ABI location read by frontend (`src/lib/chain.ts`):** `frontend/src/abi/CredentialRegistry.ts` (`CREDENTIAL_REGISTRY_ABI`, currently backed by `PLACEHOLDER_CREDENTIAL_REGISTRY_ABI`) — **confirmed** *(compiled artifact to be supplied by Person A)*

---

## 2. Roles & Access Control (`OpenZeppelin AccessControl`)

- **Role check view (`AccessControl`):** `hasRole(bytes32 role, address account) external view returns (bool)` — **confirmed**
- **`DEFAULT_ADMIN_ROLE`:** `0x0000000000000000000000000000000000000000000000000000000000000000` (`bytes32(0)`) — **confirmed**
- **`ISSUER_ROLE`:** `keccak256("ISSUER_ROLE")` (`0x114e74f6ea3bd819998f78687bfcb11b140da08e9b7d222fa9c1f1ba1f2aa122`) — **confirmed**
- **Unauthorized role revert (`OpenZeppelin v5`):** `AccessControlUnauthorizedAccount(address account, bytes32 neededRole)` — **to confirm** *(if OpenZeppelin `AccessControl` is used, `lib/errors.ts` inspects `neededRole` to distinguish Admin vs Issuer error messages)*

---

## 3. Shared Data Conventions, Constants & Enums

- **`docHash` (`bytes32`):** SHA-256 digest of exact PDF bytes (`ethers.sha256` -> `0x` + 64 lowercase hex characters); `bytes32(0)` is rejected — **confirmed**
- **Serial number (`uint32`):** Sequential positive integer starting at `1` (UI formats as `CC-{UTC year of issuedAt}-{serial zero-padded to 5 digits}`, e.g. `CC-2026-00419`) — **confirmed**
- **`CredentialStatus` (`uint8` enum return order):**
  - `0` = `NotFound` — **confirmed**
  - `1` = `Valid` — **confirmed**
  - `2` = `Revoked` *(must take precedence over `Expired` if both revoked and past expiry)* — **confirmed**
  - `3` = `Expired` *(when `expiresAt != 0 && block.timestamp >= expiresAt` and not revoked)* — **to confirm** *(exact `>` vs `>=` boundary)*
- **`CredentialType` (`uint8`):**
  - `0` = `Course` — **confirmed**
  - `1` = `Award` — **confirmed**
  - `2` = `Internship` — **confirmed**
  - `3` = `Project` — **confirmed**
- **Sentinels & limits:**
  - `expiresAt = 0` means no expiry — **confirmed**
  - `holderRef = bytes32(0)` means no student reference (anonymous / batch issuance) — **confirmed**
  - Batch maximum size: `50` items (`MAX_BATCH = 50`) — **confirmed** *(check contract limit `<= 50`)* — **to confirm**
  - Public `title` maximum length: `64` UTF-8 bytes (`bytes(title).length <= 64`) — **to confirm**

---

## 4. Public Views & Read Functions (`RealRegistryClient` in `src/lib/chain.ts`)

1. **`hasRole(bytes32 role, address account) external view returns (bool)`** — **confirmed**
2. **`issuerName(address account) external view returns (string memory)`** — **to confirm** *(exact function name, argument order, and whether retained after removal for historical verification display)*
3. **`verify(bytes32 docHash) external view returns (uint8 status, Credential credential, string memory issuerName)`** — **to confirm**
4. **`verifyBySerial(uint32 serial) external view returns (uint8 status, Credential credential, string memory issuerName)`** — **to confirm** *(exact return tuple must match `verify`, and `NotFound` must return safe zero/empty struct values rather than reverting)*
5. **`getByHolderRef(bytes32 ref) external view returns (bytes32[] memory)`** — **to confirm** *(returns matching `docHash` array; should ignore or return `[]` for `bytes32(0)`)*

### Expected `Credential` Struct Field Names & Order (`to confirm` line by line)

Frontend `mapVerifyTuple` in `src/lib/chain.ts` accesses tuple index `[1]` by field name as returned by `ethers` v6:

1. `bytes32 docHash` — **to confirm**
2. `uint32 serial` — **to confirm**
3. `address issuer` — **to confirm**
4. `uint8 credType` — **to confirm**
5. `string title` — **to confirm**
6. `uint64 issuedAt` *(or `uint256` Unix timestamp seconds)* — **to confirm**
7. `uint64 expiresAt` *(0 for no expiry)* — **to confirm**
8. `uint64 revokedAt` *(0 if not revoked)* — **to confirm**
9. `bytes32 holderRef` *(or `bytes32(0)` if unset)* — **to confirm**

---

## 5. Write Functions & Argument Order (`RealRegistryClient` in `src/lib/chain.ts`)

1. **`addIssuer(address issuer, string calldata name)`** — **to confirm** *(restricted to `DEFAULT_ADMIN_ROLE`)*
2. **`removeIssuer(address issuer)`** — **to confirm** *(restricted to `DEFAULT_ADMIN_ROLE`; existing credentials issued earlier stay verifiable and historical `issuerName` stays readable or emitted)*
3. **`issueCredential(bytes32 docHash, uint8 credType, uint64 expiresAt, bytes32 holderRef, string calldata title) returns (uint32)`** — **to confirm** *(exact param order, integer widths `uint64` vs `uint256`, and serial return/event emission)*
4. **`issueBatch(bytes32[] calldata docHashes, uint8[] calldata credTypes, uint64[] calldata expiresAts, bytes32[] calldata holderRefs, string[] calldata titles) returns (uint32[])`** — **to confirm** *(five parallel arrays in this exact order; rejects empty batch, length mismatch, batch `> 50`, or duplicate hash)*
5. **`revokeCredential(bytes32 docHash, string calldata reason)`** — **to confirm** *(callable by original issuer or `DEFAULT_ADMIN_ROLE`; `reason` emitted in `CredentialRevoked` event only, not stored in storage)*

*(Note: when extracting serial numbers after `tx.wait()`, `RealRegistryClient` reads `CredentialIssued` event logs first and falls back to `verify(docHash)` if needed for `issueCredential`.)*

---

## 6. Contract Events & Indexed Arguments (`lib/events.ts` & `lib/chain.ts`)

Frontend queries logs from block `0` via `contract.queryFilter(...)` and reads `block.timestamp` via `getBlock(blockNumber)`:

1. **`IssuerAdded(address indexed issuer, string name)`** — **to confirm** *(exact event name, arg order `[0]=issuer`, `[1]=name`, and `indexed` modifier on `issuer`)*
2. **`IssuerRemoved(address indexed issuer)`** — **to confirm** *(exact event name and `indexed` modifier on `issuer`)*
3. **`CredentialIssued(bytes32 indexed docHash, uint32 serial, address indexed issuer, bytes32 holderRef)`** — **to confirm** *(exact arg order `[0]=docHash`, `[1]=serial`, `[2]=issuer`, `[3]=holderRef` and which args are `indexed`)*
4. **`CredentialRevoked(bytes32 indexed docHash, address indexed issuer, string reason)`** — **to confirm** *(exact arg order `[0]=docHash`, `[1]=issuer`, `[2]=reason` and `indexed` modifiers)*

---

## 7. Custom Errors Expected by `frontend/src/lib/errors.ts`

Because custom error names are not final until the Solidity contract compiles, `lib/errors.ts` matches `revert.name` / `errorName` / `reason` case-insensitively across primary names and documented aliases, and falls back cleanly to a generic EN/FR message without leaking raw hex.

| Frontend Code (`AppErrorCode`) | Primary Custom Error Name | Accepted Aliases in `ERROR_NAME_MAP` | Status |
|---|---|---|---|
| `NOT_ADMIN` | `NotAdmin` | `UnauthorizedAdmin`, `AccessControlUnauthorizedAccount(..., DEFAULT_ADMIN_ROLE)` | **to confirm** |
| `NOT_ISSUER` | `NotIssuer` | `UnauthorizedIssuer`, `AccessControlUnauthorizedAccount(..., ISSUER_ROLE)` | **to confirm** |
| `NOT_ORIGINAL_ISSUER` | `NotOriginalIssuerOrAdmin` | `NotOriginalIssuer`, `UnauthorizedRevoker` | **to confirm** |
| `DUPLICATE_CREDENTIAL` | `DuplicateCredential` | `CredentialAlreadyExists`, `AlreadyIssued` | **to confirm** |
| `ZERO_HASH` | `ZeroHash` | `InvalidDocHash` | **to confirm** |
| `INVALID_CRED_TYPE` | `InvalidCredentialType` | `InvalidCredType` | **to confirm** |
| `EXPIRY_IN_PAST` | `ExpiryInPast` | `InvalidExpiry` | **to confirm** |
| `TITLE_TOO_LONG` | `TitleTooLong` | — | **to confirm** |
| `EMPTY_TITLE` | `EmptyTitle` | — | **to confirm** |
| `ALREADY_REVOKED` | `AlreadyRevoked` | `CredentialAlreadyRevoked` | **to confirm** |
| `CREDENTIAL_NOT_FOUND` | `CredentialNotFound` | `NotFound` | **to confirm** |
| `BATCH_TOO_LARGE` | `BatchTooLarge` | — | **to confirm** |
| `EMPTY_BATCH` | `EmptyBatch` | — | **to confirm** |
| `ARRAY_LENGTH_MISMATCH` | `ArrayLengthMismatch` | `LengthMismatch` | **to confirm** |
| `ZERO_ADDRESS` | `ZeroAddress` | `InvalidAddress` | **to confirm** |
| `EMPTY_ISSUER_NAME` | `EmptyIssuerName` | — | **to confirm** |
| `ISSUER_NOT_FOUND` | `IssuerNotFound` | `NotAnIssuer` | **to confirm** |

*(Additional EVM/wallet states handled by `lib/errors.ts`: EIP-1193 `4001` / `ACTION_REJECTED`, `4902`, `WrongNetworkError`, `WalletMissingError`, `MissingDeploymentError`, and `NETWORK_ERROR` / `ECONNREFUSED` / `Failed to fetch`.)*

---

## 8. Off-Chain Holder Reference (`lib/hash.ts` — Frontend Only)

- **`salt`:** `16` cryptographically random bytes encoded as `32` lowercase hex chars — **confirmed** *(frontend-only; contract never sees raw salt)*
- **`holderRef` (`bytes32`):** `ethers.sha256(ethers.toUtf8Bytes("${matricule.trim()}:${salt}"))` — **confirmed** *(frontend-only; identical formula used on Issue and Student access pages)*
