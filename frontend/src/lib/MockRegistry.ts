import { getAddress, isAddress, toUtf8Bytes, ZeroAddress, ZeroHash } from 'ethers';
import {
  CredentialIssuedRawEvent,
  CredentialReceipt,
  CredentialRecord,
  CredentialRevokedRawEvent,
  CredentialStatus,
  CredentialType,
  DEFAULT_ADMIN_ROLE,
  ISSUER_ROLE,
  IssueCredentialParams,
  IssuerAddedRawEvent,
  IssuerRemovedRawEvent,
  MAX_BATCH,
  MAX_TITLE_BYTES,
  RawRegistryEvents,
  RegistryClient,
  VerifyResult,
  WriteTxResult,
} from '../types/credential';
import { ContractCustomError } from './errors';
import { computeHolderRef } from './hash';
import { SAMPLE_VALID_PDF_HASH } from './sampleHashes';

function utcSeconds(year: number, month1Based: number, day: number): number {
  return Math.floor(Date.UTC(year, month1Based - 1, day, 10, 0, 0) / 1000);
}

/**
 * Valid checksummed demo accounts matching the design pages.
 */
export const MOCK_ACCOUNTS = {
  ADMIN: getAddress('0x9a020000000000000000000000000000000011f0'),
  ALGER1: getAddress('0x71c9000000000000000000000000000000004a2b'),
  USTHB: getAddress('0x3e820000000000000000000000000000000091d4'),
  ESI: getAddress('0xb410000000000000000000000000000000007c03'),
  VISITOR: getAddress('0x1000000000000000000000000000000000000001'),
} as const;

/**
 * Demo student credentials for testing the Holder page (/holder).
 */
export const MOCK_HOLDER_DEMO = {
  matricule: '202331048291',
  salt: '9f4a8c21e07b4d3e9a10b2c4d6e8f012',
} as const;

export const MOCK_SEED_HASHES = {
  HACKATHON_VALID: SAMPLE_VALID_PDF_HASH,
  INTERNSHIP_EXPIRED: '0x8b142c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789ab90df',
  SYMPOSIUM_REVOKED: '0x19d23c4d5e6f708192a3b4c5d6e7f809102132435465768798a9bacbdceda74c',
  CRYPTO_VALID: '0x7c104d5e6f708192a3b4c5d6e7f809102132435465768798a9bacbdcede41b2f',
} as const;

export const MOCK_HOLDER_DEMO_RECEIPT: CredentialReceipt = {
  version: '1.0',
  serial: 'CC-2026-00419',
  rawSerial: 419,
  docHash: SAMPLE_VALID_PDF_HASH,
  issuerAddress: MOCK_ACCOUNTS.ESI,
  issuerName: "École nationale supérieure d'informatique (ESI)",
  credType: CredentialType.Award,
  title: 'Hackathon national, 1ère place',
  issuedAt: utcSeconds(2026, 5, 18),
  issuedDate: '2026-05-18',
  expiresAt: 0,
  expiryDate: null,
  matricule: MOCK_HOLDER_DEMO.matricule,
  salt: MOCK_HOLDER_DEMO.salt,
  note: 'Keep this receipt: you need the salt to look up your credentials.',
};

export interface MockRegistryOptions {
  initialCaller?: string;
  writeDelayMs?: number;
  nowProvider?: () => number;
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeFakeTxHash(seed: number): string {
  return `0x${seed.toString(16).padStart(64, 'a')}`;
}

function normalizeHash(hash: string): string {
  return hash.trim().toLowerCase();
}

function isValidBytes32Hex(value: string): boolean {
  return /^0x[0-9a-f]{64}$/i.test(value);
}

/**
 * In-memory CredentialRegistry mirror enforcing all planned smart-contract rules,
 * custom error names, status precedence (Revoked > Expired), and event logs.
 */
export class MockRegistry implements RegistryClient {
  private readonly writeDelayMs: number;
  private readonly nowProvider: () => number;
  private caller: string;

  private readonly admins = new Set<string>();
  private readonly issuers = new Set<string>();
  private readonly issuerNames = new Map<string, string>();

  private readonly credentialsByHash = new Map<string, CredentialRecord>();
  private readonly hashBySerial = new Map<number, string>();
  private readonly hashesByHolderRef = new Map<string, string[]>();

  private nextSerial = 421;
  private nextBlock = 10;
  private nextTxSeq = 1;

  private readonly blockTimestamps = new Map<number, number>();
  private readonly issuerAddedEvents: IssuerAddedRawEvent[] = [];
  private readonly issuerRemovedEvents: IssuerRemovedRawEvent[] = [];
  private readonly credentialIssuedEvents: CredentialIssuedRawEvent[] = [];
  private readonly credentialRevokedEvents: CredentialRevokedRawEvent[] = [];

  constructor(options: MockRegistryOptions = {}) {
    this.writeDelayMs = options.writeDelayMs ?? 400;
    this.nowProvider = options.nowProvider ?? (() => Math.floor(Date.now() / 1000));
    this.caller = getAddress(options.initialCaller ?? MOCK_ACCOUNTS.ADMIN);

    this.seedInitialState();
  }

  getCaller(): string {
    return this.caller;
  }

  setCaller(address: string): void {
    if (!isAddress(address)) {
      throw new ContractCustomError('ZeroAddress');
    }
    this.caller = getAddress(address);
  }

  private seedInitialState(): void {
    this.admins.add(MOCK_ACCOUNTS.ADMIN.toLowerCase());

    const seededIssuers: Array<{ address: string; name: string; block: number; ts: number }> = [
      {
        address: MOCK_ACCOUNTS.ALGER1,
        name: "Université d'Alger 1 — Benyoucef Benkhedda",
        block: 1,
        ts: utcSeconds(2026, 1, 15),
      },
      {
        address: MOCK_ACCOUNTS.USTHB,
        name: 'USTHB — Bab Ezzouar',
        block: 2,
        ts: utcSeconds(2026, 1, 16),
      },
      {
        address: MOCK_ACCOUNTS.ESI,
        name: "École nationale supérieure d'informatique (ESI)",
        block: 3,
        ts: utcSeconds(2026, 1, 17),
      },
    ];

    for (const item of seededIssuers) {
      const key = item.address.toLowerCase();
      this.issuers.add(key);
      this.issuerNames.set(key, item.name);
      this.blockTimestamps.set(item.block, item.ts);
      this.issuerAddedEvents.push({
        issuer: item.address,
        name: item.name,
        blockNumber: item.block,
        timestamp: item.ts,
        transactionHash: makeFakeTxHash(this.nextTxSeq++),
        logIndex: 0,
      });
    }

    const holderRef = computeHolderRef(MOCK_HOLDER_DEMO.matricule, MOCK_HOLDER_DEMO.salt);

    const seededCreds: Array<{
      record: CredentialRecord;
      issueBlock: number;
      revokeBlock?: number;
      revokeReason?: string;
    }> = [
      {
        record: {
          docHash: MOCK_SEED_HASHES.INTERNSHIP_EXPIRED,
          serial: 184,
          issuer: MOCK_ACCOUNTS.ALGER1,
          credType: CredentialType.Internship,
          title: 'Embedded Systems Internship',
          issuedAt: utcSeconds(2026, 3, 1),
          expiresAt: utcSeconds(2026, 9, 1),
          revokedAt: 0,
          holderRef,
        },
        issueBlock: 4,
      },
      {
        record: {
          docHash: MOCK_SEED_HASHES.SYMPOSIUM_REVOKED,
          serial: 302,
          issuer: MOCK_ACCOUNTS.USTHB,
          credType: CredentialType.Course,
          title: 'National AI Symposium Participation',
          issuedAt: utcSeconds(2026, 4, 10),
          expiresAt: 0,
          revokedAt: utcSeconds(2026, 11, 12),
          holderRef,
        },
        issueBlock: 5,
        revokeBlock: 8,
        revokeReason: 'Withdrawn by issuing institution',
      },
      {
        record: {
          docHash: MOCK_SEED_HASHES.HACKATHON_VALID,
          serial: 419,
          issuer: MOCK_ACCOUNTS.ESI,
          credType: CredentialType.Award,
          title: 'Hackathon national, 1ère place',
          issuedAt: utcSeconds(2026, 5, 18),
          expiresAt: 0,
          revokedAt: 0,
          holderRef,
        },
        issueBlock: 6,
      },
      {
        record: {
          docHash: MOCK_SEED_HASHES.CRYPTO_VALID,
          serial: 420,
          issuer: MOCK_ACCOUNTS.ALGER1,
          credType: CredentialType.Course,
          title: 'Introduction to Cryptography',
          issuedAt: utcSeconds(2026, 12, 2),
          expiresAt: 0,
          revokedAt: 0,
          holderRef: ZeroHash,
        },
        issueBlock: 9,
      },
    ];

    for (const entry of seededCreds) {
      const { record } = entry;
      const hashKey = normalizeHash(record.docHash);
      this.credentialsByHash.set(hashKey, { ...record });
      this.hashBySerial.set(record.serial, hashKey);
      if (record.holderRef !== ZeroHash) {
        const list = this.hashesByHolderRef.get(record.holderRef) ?? [];
        list.push(hashKey);
        this.hashesByHolderRef.set(record.holderRef, list);
      }

      this.blockTimestamps.set(entry.issueBlock, record.issuedAt);
      this.credentialIssuedEvents.push({
        docHash: hashKey,
        serial: record.serial,
        issuer: record.issuer,
        holderRef: record.holderRef,
        blockNumber: entry.issueBlock,
        timestamp: record.issuedAt,
        transactionHash: makeFakeTxHash(this.nextTxSeq++),
        logIndex: 0,
      });

      if (record.revokedAt > 0 && entry.revokeBlock !== undefined) {
        this.blockTimestamps.set(entry.revokeBlock, record.revokedAt);
        this.credentialRevokedEvents.push({
          docHash: hashKey,
          issuer: record.issuer,
          reason: entry.revokeReason ?? '',
          blockNumber: entry.revokeBlock,
          timestamp: record.revokedAt,
          transactionHash: makeFakeTxHash(this.nextTxSeq++),
          logIndex: 0,
        });
      }
    }
  }

  private isAdminSync(account: string): boolean {
    return this.admins.has(account.toLowerCase());
  }

  private isIssuerSync(account: string): boolean {
    return this.issuers.has(account.toLowerCase());
  }

  private computeStatus(record: CredentialRecord): CredentialStatus {
    if (record.revokedAt > 0) {
      return CredentialStatus.Revoked;
    }
    if (record.expiresAt > 0 && this.nowProvider() >= record.expiresAt) {
      return CredentialStatus.Expired;
    }
    return CredentialStatus.Valid;
  }

  private validateIssueItem(params: IssueCredentialParams, now: number): void {
    const hashKey = normalizeHash(params.docHash);
    if (!isValidBytes32Hex(hashKey) || hashKey === ZeroHash) {
      throw new ContractCustomError('ZeroHash');
    }
    if (this.credentialsByHash.has(hashKey)) {
      throw new ContractCustomError('DuplicateCredential');
    }
    if (!Number.isInteger(params.credType) || params.credType < 0 || params.credType > 3) {
      throw new ContractCustomError('InvalidCredentialType');
    }
    if (params.expiresAt !== 0 && params.expiresAt <= now) {
      throw new ContractCustomError('ExpiryInPast');
    }
    const trimmedTitle = params.title.trim();
    if (!trimmedTitle) {
      throw new ContractCustomError('EmptyTitle');
    }
    if (toUtf8Bytes(params.title).length > MAX_TITLE_BYTES) {
      throw new ContractCustomError('TitleTooLong');
    }
  }

  private commitSingleCredential(
    params: IssueCredentialParams,
    issuerAddress: string,
    blockNumber: number,
    timestamp: number,
    txHash: string,
    logIndex: number
  ): number {
    const hashKey = normalizeHash(params.docHash);
    const holderRef = params.holderRef ? normalizeHash(params.holderRef) : ZeroHash;
    const serial = this.nextSerial++;
    const record: CredentialRecord = {
      docHash: hashKey,
      serial,
      issuer: issuerAddress,
      credType: params.credType,
      title: params.title,
      issuedAt: timestamp,
      expiresAt: params.expiresAt,
      revokedAt: 0,
      holderRef,
    };

    this.credentialsByHash.set(hashKey, record);
    this.hashBySerial.set(serial, hashKey);
    if (holderRef !== ZeroHash) {
      const existing = this.hashesByHolderRef.get(holderRef) ?? [];
      existing.push(hashKey);
      this.hashesByHolderRef.set(holderRef, existing);
    }

    this.credentialIssuedEvents.push({
      docHash: hashKey,
      serial,
      issuer: issuerAddress,
      holderRef,
      blockNumber,
      timestamp,
      transactionHash: txHash,
      logIndex,
    });

    return serial;
  }

  async hasRole(role: string, account: string): Promise<boolean> {
    if (!isAddress(account)) return false;
    const normalizedRole = role.toLowerCase();
    const key = account.toLowerCase();
    if (normalizedRole === DEFAULT_ADMIN_ROLE.toLowerCase()) {
      return this.admins.has(key);
    }
    if (normalizedRole === ISSUER_ROLE.toLowerCase()) {
      return this.issuers.has(key);
    }
    return false;
  }

  async getIssuerName(address: string): Promise<string> {
    if (!isAddress(address)) return '';
    return this.issuerNames.get(address.toLowerCase()) ?? '';
  }

  async addIssuer(address: string, name: string): Promise<WriteTxResult<void>> {
    if (!this.isAdminSync(this.caller)) {
      throw new ContractCustomError('NotAdmin');
    }
    if (!isAddress(address) || address.toLowerCase() === ZeroAddress.toLowerCase()) {
      throw new ContractCustomError('ZeroAddress');
    }
    const cleanName = name.trim();
    if (!cleanName) {
      throw new ContractCustomError('EmptyIssuerName');
    }

    const checksummed = getAddress(address);
    const txHash = makeFakeTxHash(this.nextTxSeq++);

    return {
      hash: txHash,
      wait: async () => {
        await sleep(this.writeDelayMs);
        const block = this.nextBlock++;
        const ts = this.nowProvider();
        this.blockTimestamps.set(block, ts);
        this.issuers.add(checksummed.toLowerCase());
        this.issuerNames.set(checksummed.toLowerCase(), cleanName);
        this.issuerAddedEvents.push({
          issuer: checksummed,
          name: cleanName,
          blockNumber: block,
          timestamp: ts,
          transactionHash: txHash,
          logIndex: 0,
        });
      },
    };
  }

  async removeIssuer(address: string): Promise<WriteTxResult<void>> {
    if (!this.isAdminSync(this.caller)) {
      throw new ContractCustomError('NotAdmin');
    }
    if (!isAddress(address) || address.toLowerCase() === ZeroAddress.toLowerCase()) {
      throw new ContractCustomError('ZeroAddress');
    }

    const checksummed = getAddress(address);
    const key = checksummed.toLowerCase();
    if (!this.issuers.has(key)) {
      throw new ContractCustomError('IssuerNotFound');
    }

    const txHash = makeFakeTxHash(this.nextTxSeq++);

    return {
      hash: txHash,
      wait: async () => {
        await sleep(this.writeDelayMs);
        const block = this.nextBlock++;
        const ts = this.nowProvider();
        this.blockTimestamps.set(block, ts);
        this.issuers.delete(key);
        this.issuerRemovedEvents.push({
          issuer: checksummed,
          blockNumber: block,
          timestamp: ts,
          transactionHash: txHash,
          logIndex: 0,
        });
      },
    };
  }

  async issueCredential(params: IssueCredentialParams): Promise<WriteTxResult<number>> {
    if (!this.isIssuerSync(this.caller)) {
      throw new ContractCustomError('NotIssuer');
    }
    const now = this.nowProvider();
    this.validateIssueItem(params, now);

    const issuerAddress = this.caller;
    const txHash = makeFakeTxHash(this.nextTxSeq++);

    return {
      hash: txHash,
      wait: async () => {
        await sleep(this.writeDelayMs);
        // Re-validate inside confirmation step in case state changed while pending.
        this.validateIssueItem(params, this.nowProvider());
        const block = this.nextBlock++;
        const ts = this.nowProvider();
        this.blockTimestamps.set(block, ts);
        return this.commitSingleCredential(params, issuerAddress, block, ts, txHash, 0);
      },
    };
  }

  async issueBatch(items: IssueCredentialParams[]): Promise<WriteTxResult<number[]>> {
    if (!this.isIssuerSync(this.caller)) {
      throw new ContractCustomError('NotIssuer');
    }
    if (items.length === 0) {
      throw new ContractCustomError('EmptyBatch');
    }
    if (items.length > MAX_BATCH) {
      throw new ContractCustomError('BatchTooLarge');
    }

    const now = this.nowProvider();
    const seenHashes = new Set<string>();
    for (const item of items) {
      this.validateIssueItem(item, now);
      const hashKey = normalizeHash(item.docHash);
      if (seenHashes.has(hashKey)) {
        throw new ContractCustomError('DuplicateCredential');
      }
      seenHashes.add(hashKey);
    }

    const issuerAddress = this.caller;
    const txHash = makeFakeTxHash(this.nextTxSeq++);

    return {
      hash: txHash,
      wait: async () => {
        await sleep(this.writeDelayMs);
        const confirmNow = this.nowProvider();
        const block = this.nextBlock++;
        this.blockTimestamps.set(block, confirmNow);
        const serials: number[] = [];
        items.forEach((item, index) => {
          this.validateIssueItem(item, confirmNow);
          const serial = this.commitSingleCredential(
            item,
            issuerAddress,
            block,
            confirmNow,
            txHash,
            index
          );
          serials.push(serial);
        });
        return serials;
      },
    };
  }

  /**
   * Simulates the raw 5-array Solidity issueBatch(docHashes, credTypes, expiresAts, holderRefs, titles)
   * signature so array length mismatch enforcement is testable directly.
   */
  async issueBatchArrays(
    docHashes: string[],
    credTypes: CredentialType[],
    expiresAts: number[],
    holderRefs: string[],
    titles: string[]
  ): Promise<WriteTxResult<number[]>> {
    const len = docHashes.length;
    if (
      credTypes.length !== len ||
      expiresAts.length !== len ||
      holderRefs.length !== len ||
      titles.length !== len
    ) {
      throw new ContractCustomError('ArrayLengthMismatch');
    }

    const items: IssueCredentialParams[] = docHashes.map((docHash, idx) => ({
      docHash,
      credType: credTypes[idx],
      expiresAt: expiresAts[idx],
      holderRef: holderRefs[idx],
      title: titles[idx],
    }));

    return this.issueBatch(items);
  }

  async revokeCredential(docHash: string, reason: string): Promise<WriteTxResult<void>> {
    const hashKey = normalizeHash(docHash);
    if (!isValidBytes32Hex(hashKey) || hashKey === ZeroHash) {
      throw new ContractCustomError('ZeroHash');
    }
    const existing = this.credentialsByHash.get(hashKey);
    if (!existing) {
      throw new ContractCustomError('CredentialNotFound');
    }

    const callerIsAdmin = this.isAdminSync(this.caller);
    const callerIsActiveOriginalIssuer =
      this.isIssuerSync(this.caller) &&
      existing.issuer.toLowerCase() === this.caller.toLowerCase();

    if (!callerIsAdmin && !callerIsActiveOriginalIssuer) {
      throw new ContractCustomError('NotOriginalIssuerOrAdmin');
    }
    if (existing.revokedAt > 0) {
      throw new ContractCustomError('AlreadyRevoked');
    }

    const actor = this.caller;
    const txHash = makeFakeTxHash(this.nextTxSeq++);

    return {
      hash: txHash,
      wait: async () => {
        await sleep(this.writeDelayMs);
        if (existing.revokedAt > 0) {
          throw new ContractCustomError('AlreadyRevoked');
        }
        const block = this.nextBlock++;
        const ts = this.nowProvider();
        this.blockTimestamps.set(block, ts);
        existing.revokedAt = ts;
        this.credentialRevokedEvents.push({
          docHash: hashKey,
          issuer: actor,
          reason: reason.trim(),
          blockNumber: block,
          timestamp: ts,
          transactionHash: txHash,
          logIndex: 0,
        });
      },
    };
  }

  async verify(docHash: string): Promise<VerifyResult> {
    const hashKey = normalizeHash(docHash);
    const record = this.credentialsByHash.get(hashKey);
    if (!record) {
      return { status: CredentialStatus.NotFound, credential: null, issuerName: '' };
    }
    const issuerName = this.issuerNames.get(record.issuer.toLowerCase()) ?? '';
    return {
      status: this.computeStatus(record),
      credential: { ...record },
      issuerName,
    };
  }

  async verifyBySerial(serial: number): Promise<VerifyResult> {
    if (!Number.isInteger(serial) || serial < 1) {
      return { status: CredentialStatus.NotFound, credential: null, issuerName: '' };
    }
    const docHash = this.hashBySerial.get(serial);
    if (!docHash) {
      return { status: CredentialStatus.NotFound, credential: null, issuerName: '' };
    }
    return this.verify(docHash);
  }

  async getByHolderRef(ref: string): Promise<string[]> {
    const normalized = normalizeHash(ref);
    if (!isValidBytes32Hex(normalized) || normalized === ZeroHash) {
      return [];
    }
    return [...(this.hashesByHolderRef.get(normalized) ?? [])];
  }

  async getBlockTimestamp(blockNumber: number): Promise<number> {
    return this.blockTimestamps.get(blockNumber) ?? this.nowProvider();
  }

  async getRawEvents(): Promise<RawRegistryEvents> {
    return {
      issuerAdded: this.issuerAddedEvents.map((e) => ({ ...e })),
      issuerRemoved: this.issuerRemovedEvents.map((e) => ({ ...e })),
      credentialIssued: this.credentialIssuedEvents.map((e) => ({ ...e })),
      credentialRevoked: this.credentialRevokedEvents.map((e) => ({ ...e })),
    };
  }
}
