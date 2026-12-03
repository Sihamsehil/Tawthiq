import { ZeroHash } from 'ethers';
import { describe, expect, it, vi } from 'vitest';
import {
  CredentialStatus,
  CredentialType,
  RegistryClient,
} from '../../types/credential';
import {
  getActivityFeed,
  getActiveIssuers,
  getIssuerCredentials,
  getIssuersList,
  invalidateEventsCache,
} from '../events';
import { MOCK_ACCOUNTS, MockRegistry } from '../MockRegistry';

describe('lib/events', () => {
  it('rebuilds issuers list across IssuerAdded and IssuerRemoved and sorts newest first', async () => {
    let clock = 1_780_000_000;
    const registry = new MockRegistry({
      writeDelayMs: 0,
      initialCaller: MOCK_ACCOUNTS.ADMIN,
      nowProvider: () => clock,
    });

    const initial = await getIssuersList(registry);
    expect(initial).toHaveLength(3);
    expect(initial.every((item) => item.authorized)).toBe(true);
    expect(initial[0].name).toContain('ESI');

    // Remove USTHB and add Oran 1
    clock += 100;
    await (await registry.removeIssuer(MOCK_ACCOUNTS.USTHB)).wait();
    clock += 100;
    const oran = '0x4444444444444444444444444444444444444444';
    await (await registry.addIssuer(oran, "Université d'Oran 1")).wait();

    invalidateEventsCache(registry);
    const updatedAll = await getIssuersList(registry);
    expect(updatedAll[0].address).toBe(oran);
    expect(updatedAll[0].authorized).toBe(true);

    const usthb = updatedAll.find((i) => i.address === MOCK_ACCOUNTS.USTHB);
    expect(usthb?.authorized).toBe(false);

    const activeOnly = await getActiveIssuers(registry);
    expect(activeOnly.map((i) => i.address)).not.toContain(MOCK_ACCOUNTS.USTHB);
    expect(activeOnly).toHaveLength(3);
  });

  it('builds chronological activity feed and institution credentials sorted newest first', async () => {
    const registry = new MockRegistry({ writeDelayMs: 0 });
    const feed = await getActivityFeed(registry);

    expect(feed.length).toBe(5); // 4 seeded issued + 1 seeded revoked
    for (let i = 1; i < feed.length; i++) {
      expect(feed[i - 1].timestamp).toBeGreaterThanOrEqual(feed[i].timestamp);
    }
    expect(feed[0].serial).toBe(420);
    expect(feed[0].type).toBe('Issued');

    const revokedEntry = feed.find((e) => e.type === 'Revoked');
    expect(revokedEntry?.serial).toBe(302);
    expect(revokedEntry?.issuerName).toBe('USTHB — Bab Ezzouar');

    const algerCreds = await getIssuerCredentials(registry, MOCK_ACCOUNTS.ALGER1);
    expect(algerCreds.map((c) => c.serial)).toEqual([420, 184]);
    expect(algerCreds[0].status).toBe(CredentialStatus.Valid);
    expect(algerCreds[1].status).toBe(CredentialStatus.Expired);
  });

  it('resolves block timestamps when omitted in real events and caches results', async () => {
    const getBlockTimestamp = vi.fn(async (block: number) => 1_700_000_000 + block * 10);
    const getRawEvents = vi.fn(async () => ({
      issuerAdded: [
        {
          issuer: MOCK_ACCOUNTS.ESI,
          name: 'ESI',
          blockNumber: 12,
          transactionHash: `0x${'a'.repeat(64)}`,
          logIndex: 0,
        },
      ],
      issuerRemoved: [],
      credentialIssued: [
        {
          docHash: `0x${'b'.repeat(64)}`,
          serial: 1,
          issuer: MOCK_ACCOUNTS.ESI,
          holderRef: ZeroHash,
          blockNumber: 15,
          transactionHash: `0x${'c'.repeat(64)}`,
          logIndex: 0,
        },
      ],
      credentialRevoked: [],
    }));

    const fakeRealClient: RegistryClient = {
      hasRole: vi.fn(async () => false),
      getIssuerName: vi.fn(async () => 'ESI'),
      addIssuer: vi.fn(),
      removeIssuer: vi.fn(),
      issueCredential: vi.fn(),
      issueBatch: vi.fn(),
      revokeCredential: vi.fn(),
      verify: vi.fn(async () => ({
        status: CredentialStatus.Valid,
        credential: {
          docHash: `0x${'b'.repeat(64)}`,
          serial: 1,
          issuer: MOCK_ACCOUNTS.ESI,
          credType: CredentialType.Award,
          title: 'Award',
          issuedAt: 1_700_000_150,
          expiresAt: 0,
          revokedAt: 0,
          holderRef: ZeroHash,
        },
        issuerName: 'ESI',
      })),
      verifyBySerial: vi.fn(),
      getByHolderRef: vi.fn(async () => []),
      getBlockTimestamp,
      getRawEvents,
    };

    const feedFirst = await getActivityFeed(fakeRealClient);
    expect(feedFirst[0].timestamp).toBe(1_700_000_150);
    expect(getRawEvents).toHaveBeenCalledTimes(1);
    expect(getBlockTimestamp).toHaveBeenCalledTimes(1);

    // Second call uses cache and does not refetch RPC logs
    const feedSecond = await getActivityFeed(fakeRealClient);
    expect(feedSecond).toHaveLength(1);
    expect(getRawEvents).toHaveBeenCalledTimes(1);

    // Invalidating triggers fresh fetch while still reusing block timestamp cache
    invalidateEventsCache(fakeRealClient);
    await getActivityFeed(fakeRealClient);
    expect(getRawEvents).toHaveBeenCalledTimes(2);
    expect(getBlockTimestamp).toHaveBeenCalledTimes(1);
  });
});
