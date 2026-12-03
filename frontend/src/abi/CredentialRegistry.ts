/**
 * PLACEHOLDER ABI — generated from frontend/CONTRACT_INTERFACE.md.
 *
 * WHERE TO SWAP ONCE PERSON A COMMITS THE REAL ABI:
 * 1) Person A commits the compiled ABI JSON into `frontend/src/abi/`
 *    (for example `frontend/src/abi/CredentialRegistry.json`).
 * 2) Replace `PLACEHOLDER_CREDENTIAL_REGISTRY_ABI` (or re-export `abi` from
 *    Person A's JSON file) below, and update `RealRegistryClient` in
 *    `frontend/src/lib/chain.ts` if any function or event signature differs.
 */
export const PLACEHOLDER_CREDENTIAL_REGISTRY_ABI = [
  'function hasRole(bytes32 role, address account) view returns (bool)',
  'function issuerName(address account) view returns (string)',
  'function addIssuer(address issuer, string name)',
  'function removeIssuer(address issuer)',
  'function issueCredential(bytes32 docHash, uint8 credType, uint64 expiresAt, bytes32 holderRef, string title) returns (uint32)',
  'function issueBatch(bytes32[] docHashes, uint8[] credTypes, uint64[] expiresAts, bytes32[] holderRefs, string[] titles) returns (uint32[])',
  'function revokeCredential(bytes32 docHash, string reason)',
  'function verify(bytes32 docHash) view returns (uint8 status, tuple(bytes32 docHash, uint32 serial, address issuer, uint8 credType, string title, uint64 issuedAt, uint64 expiresAt, uint64 revokedAt, bytes32 holderRef) credential, string issuerName)',
  'function verifyBySerial(uint32 serial) view returns (uint8 status, tuple(bytes32 docHash, uint32 serial, address issuer, uint8 credType, string title, uint64 issuedAt, uint64 expiresAt, uint64 revokedAt, bytes32 holderRef) credential, string issuerName)',
  'function getByHolderRef(bytes32 ref) view returns (bytes32[])',
  'event IssuerAdded(address indexed issuer, string name)',
  'event IssuerRemoved(address indexed issuer)',
  'event CredentialIssued(bytes32 indexed docHash, uint32 serial, address indexed issuer, bytes32 holderRef)',
  'event CredentialRevoked(bytes32 indexed docHash, address indexed issuer, string reason)',
] as const;

export const CREDENTIAL_REGISTRY_ABI = PLACEHOLDER_CREDENTIAL_REGISTRY_ABI;
