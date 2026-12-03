import { keccak256, toUtf8Bytes, ZeroHash } from 'ethers';

export const DEFAULT_ADMIN_ROLE = ZeroHash;
export const ISSUER_ROLE = keccak256(toUtf8Bytes('ISSUER_ROLE'));

export const MAX_BATCH = 50;
export const MAX_TITLE_BYTES = 64;

export enum CredentialStatus {
  NotFound = 0,
  Valid = 1,
  Revoked = 2,
  Expired = 3,
}

export enum CredentialType {
  Course = 0,
  Award = 1,
  Internship = 2,
  Project = 3,
}

export type UserRole = 'admin' | 'issuer' | 'visitor';

export interface CredentialRecord {
  docHash: string;
  serial: number;
  issuer: string;
  credType: CredentialType;
  title: string;
  issuedAt: number;
  expiresAt: number;
  revokedAt: number;
  holderRef: string;
}

export interface VerifyResult {
  status: CredentialStatus;
  credential: CredentialRecord | null;
  issuerName: string;
}

export interface IssueCredentialParams {
  docHash: string;
  credType: CredentialType;
  expiresAt: number;
  holderRef: string;
  title: string;
}

export interface WriteTxResult<TData = void> {
  hash: string;
  wait: () => Promise<TData>;
}

export interface CredentialReceipt {
  version: '1.0';
  serial: string;
  rawSerial: number;
  docHash: string;
  issuerAddress: string;
  issuerName: string;
  credType: CredentialType;
  title: string;
  issuedAt: number;
  issuedDate: string;
  expiresAt: number;
  expiryDate: string | null;
  transactionHash?: string;
  matricule?: string;
  salt?: string;
  note?: string;
}

export interface IssuerAddedRawEvent {
  issuer: string;
  name: string;
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
  timestamp?: number;
}

export interface IssuerRemovedRawEvent {
  issuer: string;
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
  timestamp?: number;
}

export interface CredentialIssuedRawEvent {
  docHash: string;
  serial: number;
  issuer: string;
  holderRef: string;
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
  timestamp?: number;
}

export interface CredentialRevokedRawEvent {
  docHash: string;
  issuer: string;
  reason: string;
  blockNumber: number;
  transactionHash: string;
  logIndex: number;
  timestamp?: number;
}

export interface RawRegistryEvents {
  issuerAdded: IssuerAddedRawEvent[];
  issuerRemoved: IssuerRemovedRawEvent[];
  credentialIssued: CredentialIssuedRawEvent[];
  credentialRevoked: CredentialRevokedRawEvent[];
}

/**
 * Shared contract client interface implemented by both MockRegistry
 * and the real ethers.js CredentialRegistry client.
 */
export interface RegistryClient {
  hasRole(role: string, account: string): Promise<boolean>;
  getIssuerName(address: string): Promise<string>;
  addIssuer(address: string, name: string): Promise<WriteTxResult<void>>;
  removeIssuer(address: string): Promise<WriteTxResult<void>>;
  issueCredential(params: IssueCredentialParams): Promise<WriteTxResult<number>>;
  issueBatch(items: IssueCredentialParams[]): Promise<WriteTxResult<number[]>>;
  revokeCredential(docHash: string, reason: string): Promise<WriteTxResult<void>>;
  verify(docHash: string): Promise<VerifyResult>;
  verifyBySerial(serial: number): Promise<VerifyResult>;
  getByHolderRef(ref: string): Promise<string[]>;
  getBlockTimestamp(blockNumber: number): Promise<number>;
  getRawEvents(): Promise<RawRegistryEvents>;
}
