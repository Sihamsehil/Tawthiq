import { ZeroAddress, ZeroHash } from 'ethers';
import { describe, expect, it } from 'vitest';
import {
  CredentialStatus,
  CredentialType,
  DEFAULT_ADMIN_ROLE,
  ISSUER_ROLE,
  MAX_BATCH,
} from '../../types/credential';
import { computeHolderRef, hashFile } from '../hash';
import {
  MOCK_ACCOUNTS,
  MOCK_HOLDER_DEMO,
  MOCK_SEED_HASHES,
  MockRegistry,
} from '../MockRegistry';
import { SAMPLE_VALID_PDF_HASH } from '../sampleHashes';

describe('lib/MockRegistry', () => {
  it('seeds the design issuers and credentials accurately', async () => {
    const fixedNow = Math.floor(Date.UTC(2026, 11, 2, 12, 0, 0) / 1000);
    const registry = new MockRegistry({
      writeDelayMs: 0,
      nowProvider: () => fixedNow,
    });

    expect(await registry.hasRole(DEFAULT_ADMIN_ROLE, MOCK_ACCOUNTS.ADMIN)).toBe(true);
    expect(await registry.hasRole(ISSUER_ROLE, MOCK_ACCOUNTS.ESI)).toBe(true);
    expect(await registry.hasRole(ISSUER_ROLE, MOCK_ACCOUNTS.ALGER1)).toBe(true);
    expect(await registry.hasRole(ISSUER_ROLE, MOCK_ACCOUNTS.USTHB)).toBe(true);
    expect(await registry.hasRole(ISSUER_ROLE, MOCK_ACCOUNTS.VISITOR)).toBe(false);

    expect(await registry.getIssuerName(MOCK_ACCOUNTS.ESI)).toBe(
      "École nationale supérieure d'informatique (ESI)"
    );

    const validRes = await registry.verify(MOCK_SEED_HASHES.HACKATHON_VALID);
    expect(validRes.status).toBe(CredentialStatus.Valid);
    expect(validRes.credential?.serial).toBe(419);
    expect(validRes.credential?.title).toBe('Hackathon national, 1ère place');
    expect(validRes.credential?.credType).toBe(CredentialType.Award);
    expect(validRes.credential?.docHash).toBe(SAMPLE_VALID_PDF_HASH);

    const expiredRes = await registry.verify(MOCK_SEED_HASHES.INTERNSHIP_EXPIRED);
    expect(expiredRes.status).toBe(CredentialStatus.Expired);
    expect(expiredRes.credential?.serial).toBe(184);

    const revokedRes = await registry.verify(MOCK_SEED_HASHES.SYMPOSIUM_REVOKED);
    expect(revokedRes.status).toBe(CredentialStatus.Revoked);
    expect(revokedRes.credential?.serial).toBe(302);
    expect(revokedRes.credential?.docHash.startsWith('0x19d2')).toBe(true);
    expect(revokedRes.credential?.docHash.endsWith('a74c')).toBe(true);

    const cryptoRes = await registry.verifyBySerial(420);
    expect(cryptoRes.status).toBe(CredentialStatus.Valid);
    expect(cryptoRes.credential?.title).toBe('Introduction to Cryptography');

    const notFoundSerial = await registry.verifyBySerial(99999);
    expect(notFoundSerial.status).toBe(CredentialStatus.NotFound);
    expect(notFoundSerial.credential).toBeNull();
  });

  it('hashes real PDFs with ethers.sha256 and distinguishes unknown vs issued PDFs', async () => {
    const registry = new MockRegistry({ writeDelayMs: 0 });
    const pdf = new File(['%PDF-1.4\nStudent Diploma'], 'diploma.pdf', {
      type: 'application/pdf',
    });
    const docHash = await hashFile(pdf);

    const before = await registry.verify(docHash);
    expect(before.status).toBe(CredentialStatus.NotFound);

    registry.setCaller(MOCK_ACCOUNTS.ESI);
    const tx = await registry.issueCredential({
      docHash,
      credType: CredentialType.Award,
      expiresAt: 0,
      holderRef: ZeroHash,
      title: 'Graduating Honors',
    });
    expect(tx.hash).toMatch(/^0x[0-9a-f]{64}$/);
    const serial = await tx.wait();
    expect(serial).toBe(421);

    const after = await registry.verify(docHash);
    expect(after.status).toBe(CredentialStatus.Valid);
    expect(after.credential?.serial).toBe(421);
  });

  it('returns holder docHashes from getByHolderRef and ignores ZeroHash', async () => {
    const registry = new MockRegistry({ writeDelayMs: 0 });
    const ref = computeHolderRef(MOCK_HOLDER_DEMO.matricule, MOCK_HOLDER_DEMO.salt);

    const hashes = await registry.getByHolderRef(ref);
    expect(hashes).toHaveLength(3);
    expect(hashes).toContain(MOCK_SEED_HASHES.HACKATHON_VALID);
    expect(hashes).toContain(MOCK_SEED_HASHES.INTERNSHIP_EXPIRED);
    expect(hashes).toContain(MOCK_SEED_HASHES.SYMPOSIUM_REVOKED);

    expect(await registry.getByHolderRef(ZeroHash)).toEqual([]);
    expect(await registry.getByHolderRef('0x' + '1'.repeat(64))).toEqual([]);
  });

  it('ensures Revoked beats Expired when both apply', async () => {
    let clock = 1_780_000_000;
    const registry = new MockRegistry({
      writeDelayMs: 0,
      initialCaller: MOCK_ACCOUNTS.ESI,
      nowProvider: () => clock,
    });

    const docHash = `0x${'ab'.repeat(32)}`;
    const txIssue = await registry.issueCredential({
      docHash,
      credType: CredentialType.Course,
      expiresAt: clock + 100,
      holderRef: ZeroHash,
      title: 'Short Course',
    });
    await txIssue.wait();

    clock += 10;
    const txRevoke = await registry.revokeCredential(docHash, 'Issued in error');
    await txRevoke.wait();

    // Advance clock past expiry
    clock += 500;
    const res = await registry.verify(docHash);
    expect(res.status).toBe(CredentialStatus.Revoked);
  });

  it('enforces admin, issuer, and revoker role rules including removed issuer losing all powers', async () => {
    const registry = new MockRegistry({ writeDelayMs: 0 });
    const newIssuer = '0x5555555555555555555555555555555555555555';

    // Non-admin cannot add or remove issuers
    registry.setCaller(MOCK_ACCOUNTS.ESI);
    await expect(registry.addIssuer(newIssuer, 'Oran 1')).rejects.toMatchObject({
      errorName: 'NotAdmin',
    });
    await expect(registry.removeIssuer(MOCK_ACCOUNTS.USTHB)).rejects.toMatchObject({
      errorName: 'NotAdmin',
    });

    // Admin checks: zero address, empty name, unknown issuer
    registry.setCaller(MOCK_ACCOUNTS.ADMIN);
    await expect(registry.addIssuer(ZeroAddress, 'Bad')).rejects.toMatchObject({
      errorName: 'ZeroAddress',
    });
    await expect(registry.addIssuer(newIssuer, '   ')).rejects.toMatchObject({
      errorName: 'EmptyIssuerName',
    });
    await expect(registry.removeIssuer(newIssuer)).rejects.toMatchObject({
      errorName: 'IssuerNotFound',
    });

    // Admin adds newIssuer
    await (await registry.addIssuer(newIssuer, "Université d'Oran 1")).wait();
    expect(await registry.hasRole(ISSUER_ROLE, newIssuer)).toBe(true);

    // Non-issuer cannot issue
    registry.setCaller(MOCK_ACCOUNTS.VISITOR);
    const hashOne = `0x${'11'.repeat(32)}`;
    await expect(
      registry.issueCredential({
        docHash: hashOne,
        credType: CredentialType.Project,
        expiresAt: 0,
        holderRef: ZeroHash,
        title: 'Unauthorized',
      })
    ).rejects.toMatchObject({ errorName: 'NotIssuer' });

    // New issuer issues credential
    registry.setCaller(newIssuer);
    await (
      await registry.issueCredential({
        docHash: hashOne,
        credType: CredentialType.Project,
        expiresAt: 0,
        holderRef: ZeroHash,
        title: 'Capstone Project',
      })
    ).wait();

    // Different authorized issuer CANNOT revoke someone else's credential
    registry.setCaller(MOCK_ACCOUNTS.ESI);
    await expect(registry.revokeCredential(hashOne, 'Not mine')).rejects.toMatchObject({
      errorName: 'NotOriginalIssuerOrAdmin',
    });

    // Admin removes newIssuer -> removed issuer loses ALL powers (cannot issue OR revoke own credential)
    registry.setCaller(MOCK_ACCOUNTS.ADMIN);
    await (await registry.removeIssuer(newIssuer)).wait();
    expect(await registry.hasRole(ISSUER_ROLE, newIssuer)).toBe(false);

    registry.setCaller(newIssuer);
    await expect(
      registry.issueCredential({
        docHash: `0x${'22'.repeat(32)}`,
        credType: CredentialType.Course,
        expiresAt: 0,
        holderRef: ZeroHash,
        title: 'Blocked',
      })
    ).rejects.toMatchObject({ errorName: 'NotIssuer' });

    await expect(registry.revokeCredential(hashOne, 'Removed')).rejects.toMatchObject({
      errorName: 'NotOriginalIssuerOrAdmin',
    });

    // Admin CAN still revoke it, and cannot revoke twice
    registry.setCaller(MOCK_ACCOUNTS.ADMIN);
    await (await registry.revokeCredential(hashOne, 'Admin cleanup')).wait();
    await expect(registry.revokeCredential(hashOne, 'Twice')).rejects.toMatchObject({
      errorName: 'AlreadyRevoked',
    });

    // Revoked hash cannot be re-issued
    registry.setCaller(MOCK_ACCOUNTS.ESI);
    await expect(
      registry.issueCredential({
        docHash: hashOne,
        credType: CredentialType.Course,
        expiresAt: 0,
        holderRef: ZeroHash,
        title: 'Reissue attempt',
      })
    ).rejects.toMatchObject({ errorName: 'DuplicateCredential' });
  });

  it('enforces input validation, batch limits, mismatched arrays, and unknown hash rules', async () => {
    const now = 1_780_000_000;
    const registry = new MockRegistry({
      writeDelayMs: 0,
      initialCaller: MOCK_ACCOUNTS.ESI,
      nowProvider: () => now,
    });

    // Zero hash
    await expect(
      registry.issueCredential({
        docHash: ZeroHash,
        credType: CredentialType.Course,
        expiresAt: 0,
        holderRef: ZeroHash,
        title: 'Zero Hash',
      })
    ).rejects.toMatchObject({ errorName: 'ZeroHash' });

    // Duplicate hash
    await expect(
      registry.issueCredential({
        docHash: MOCK_SEED_HASHES.HACKATHON_VALID,
        credType: CredentialType.Award,
        expiresAt: 0,
        holderRef: ZeroHash,
        title: 'Duplicate',
      })
    ).rejects.toMatchObject({ errorName: 'DuplicateCredential' });

    // Invalid credType
    await expect(
      registry.issueCredential({
        docHash: `0x${'33'.repeat(32)}`,
        credType: 9 as CredentialType,
        expiresAt: 0,
        holderRef: ZeroHash,
        title: 'Bad Type',
      })
    ).rejects.toMatchObject({ errorName: 'InvalidCredentialType' });

    // Past expiry
    await expect(
      registry.issueCredential({
        docHash: `0x${'34'.repeat(32)}`,
        credType: CredentialType.Course,
        expiresAt: now - 1,
        holderRef: ZeroHash,
        title: 'Expired already',
      })
    ).rejects.toMatchObject({ errorName: 'ExpiryInPast' });

    // Empty title and >64 UTF-8 bytes title (33 'é' chars = 66 bytes)
    await expect(
      registry.issueCredential({
        docHash: `0x${'35'.repeat(32)}`,
        credType: CredentialType.Course,
        expiresAt: 0,
        holderRef: ZeroHash,
        title: '   ',
      })
    ).rejects.toMatchObject({ errorName: 'EmptyTitle' });

    await expect(
      registry.issueCredential({
        docHash: `0x${'36'.repeat(32)}`,
        credType: CredentialType.Course,
        expiresAt: 0,
        holderRef: ZeroHash,
        title: 'é'.repeat(33),
      })
    ).rejects.toMatchObject({ errorName: 'TitleTooLong' });

    // Revoking unknown hash
    await expect(
      registry.revokeCredential(`0x${'99'.repeat(32)}`, 'Missing')
    ).rejects.toMatchObject({ errorName: 'CredentialNotFound' });

    // Batch rules: empty, >50, mismatched arrays, valid batch
    await expect(registry.issueBatch([])).rejects.toMatchObject({
      errorName: 'EmptyBatch',
    });

    const tooMany = Array.from({ length: MAX_BATCH + 1 }, (_, i) => ({
      docHash: `0x${(i + 1).toString(16).padStart(64, '0')}`,
      credType: CredentialType.Course,
      expiresAt: 0,
      holderRef: ZeroHash,
      title: `Item ${i}`,
    }));
    await expect(registry.issueBatch(tooMany)).rejects.toMatchObject({
      errorName: 'BatchTooLarge',
    });

    await expect(
      registry.issueBatchArrays(
        [`0x${'41'.repeat(32)}`, `0x${'42'.repeat(32)}`],
        [CredentialType.Course],
        [0, 0],
        [ZeroHash, ZeroHash],
        ['One', 'Two']
      )
    ).rejects.toMatchObject({ errorName: 'ArrayLengthMismatch' });

    const validBatch = [1, 2].map((n) => ({
      docHash: `0x${n.toString(16).padStart(64, 'c')}`,
      credType: CredentialType.Course,
      expiresAt: 0,
      holderRef: ZeroHash,
      title: `Batch Cert ${n}`,
    }));
    const serials = await (await registry.issueBatch(validBatch)).wait();
    expect(serials).toEqual([421, 422]);
  });

  it('simulates ~400ms delay on writes and exposes raw events matching real event shapes', async () => {
    const registry = new MockRegistry({
      initialCaller: MOCK_ACCOUNTS.ESI,
    });

    const start = Date.now();
    const tx = await registry.issueCredential({
      docHash: `0x${'55'.repeat(32)}`,
      credType: CredentialType.Award,
      expiresAt: 0,
      holderRef: ZeroHash,
      title: 'Timed Issuance',
    });
    await tx.wait();
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(350);

    const events = await registry.getRawEvents();
    expect(events.issuerAdded).toHaveLength(3);
    expect(events.credentialIssued.length).toBeGreaterThanOrEqual(5);
    expect(events.credentialRevoked.length).toBeGreaterThanOrEqual(1);

    const latestIssued = events.credentialIssued[events.credentialIssued.length - 1];
    expect(latestIssued).toEqual(
      expect.objectContaining({
        docHash: `0x${'55'.repeat(32)}`,
        serial: 421,
        issuer: MOCK_ACCOUNTS.ESI,
        holderRef: ZeroHash,
        blockNumber: expect.any(Number),
        timestamp: expect.any(Number),
        transactionHash: expect.stringMatching(/^0x[0-9a-f]{64}$/),
        logIndex: expect.any(Number),
      })
    );
  });
});
