import {
  CredentialStatus,
  CredentialType,
  RegistryClient,
} from '../types/credential';

export interface IssuerRecord {
  address: string;
  name: string;
  authorized: boolean;
  updatedAt: number;
  transactionHash: string;
}

export type ActivityEventType = 'Issued' | 'Revoked';

export interface ActivityEntry {
  id: string;
  type: ActivityEventType;
  timestamp: number;
  issuedAt?: number;
  blockNumber: number;
  logIndex: number;
  transactionHash: string;
  issuerAddress: string;
  issuerName: string;
  docHash: string;
  serial: number | null;
  reason?: string;
}

export interface InstitutionCredentialItem {
  docHash: string;
  serial: number;
  title: string;
  credType: CredentialType;
  issuedAt: number;
  expiresAt: number;
  revokedAt: number;
  status: CredentialStatus;
}

interface EventsCache {
  blockTimestamps: Map<number, number>;
  issuerNames: Map<string, string>;
  issuersList?: IssuerRecord[];
  activityFeed?: ActivityEntry[];
  issuerCredentials: Map<string, InstitutionCredentialItem[]>;
}

const cacheByClient = new WeakMap<RegistryClient, EventsCache>();

function getOrCreateCache(client: RegistryClient): EventsCache {
  let entry = cacheByClient.get(client);
  if (!entry) {
    entry = {
      blockTimestamps: new Map(),
      issuerNames: new Map(),
      issuerCredentials: new Map(),
    };
    cacheByClient.set(client, entry);
  }
  return entry;
}

export function invalidateEventsCache(client: RegistryClient): void {
  const existing = cacheByClient.get(client);
  if (!existing) return;
  existing.issuersList = undefined;
  existing.activityFeed = undefined;
  existing.issuerCredentials.clear();
}

async function resolveTimestamp(
  client: RegistryClient,
  cache: EventsCache,
  blockNumber: number,
  embeddedTimestamp?: number
): Promise<number> {
  if (embeddedTimestamp !== undefined) {
    cache.blockTimestamps.set(blockNumber, embeddedTimestamp);
    return embeddedTimestamp;
  }
  const cached = cache.blockTimestamps.get(blockNumber);
  if (cached !== undefined) {
    return cached;
  }
  const ts = await client.getBlockTimestamp(blockNumber);
  cache.blockTimestamps.set(blockNumber, ts);
  return ts;
}

async function resolveIssuerName(
  client: RegistryClient,
  cache: EventsCache,
  address: string
): Promise<string> {
  const key = address.toLowerCase();
  const cached = cache.issuerNames.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const name = await client.getIssuerName(address);
  cache.issuerNames.set(key, name);
  return name;
}

function compareChronologicalAsc(
  a: { blockNumber: number; logIndex: number },
  b: { blockNumber: number; logIndex: number }
): number {
  if (a.blockNumber !== b.blockNumber) {
    return a.blockNumber - b.blockNumber;
  }
  return a.logIndex - b.logIndex;
}

/**
 * Rebuilds the issuers list by replaying IssuerAdded and IssuerRemoved events
 * in chronological order, resolving block timestamps, and sorting newest first.
 */
export async function getIssuersList(
  client: RegistryClient,
  forceRefresh = false
): Promise<IssuerRecord[]> {
  const cache = getOrCreateCache(client);
  if (!forceRefresh && cache.issuersList) {
    return cache.issuersList.map((item) => ({ ...item }));
  }

  const raw = await client.getRawEvents();

  type TimelineOp =
    | {
        kind: 'added';
        issuer: string;
        name: string;
        blockNumber: number;
        logIndex: number;
        transactionHash: string;
        timestamp?: number;
      }
    | {
        kind: 'removed';
        issuer: string;
        blockNumber: number;
        logIndex: number;
        transactionHash: string;
        timestamp?: number;
      };

  const timeline: TimelineOp[] = [
    ...raw.issuerAdded.map((e) => ({ kind: 'added' as const, ...e })),
    ...raw.issuerRemoved.map((e) => ({ kind: 'removed' as const, ...e })),
  ].sort(compareChronologicalAsc);

  const uniqueBlocks = Array.from(new Set(timeline.map((op) => op.blockNumber)));
  await Promise.all(
    uniqueBlocks.map((blockNum) => {
      const sample = timeline.find((op) => op.blockNumber === blockNum);
      return resolveTimestamp(client, cache, blockNum, sample?.timestamp);
    })
  );

  const byIssuer = new Map<string, IssuerRecord>();
  for (const op of timeline) {
    const key = op.issuer.toLowerCase();
    const ts = await resolveTimestamp(client, cache, op.blockNumber, op.timestamp);
    if (op.kind === 'added') {
      cache.issuerNames.set(key, op.name);
      byIssuer.set(key, {
        address: op.issuer,
        name: op.name,
        authorized: true,
        updatedAt: ts,
        transactionHash: op.transactionHash,
      });
    } else {
      const prev = byIssuer.get(key);
      byIssuer.set(key, {
        address: op.issuer,
        name: prev?.name ?? (await resolveIssuerName(client, cache, op.issuer)),
        authorized: false,
        updatedAt: ts,
        transactionHash: op.transactionHash,
      });
    }
  }

  const result = Array.from(byIssuer.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  cache.issuersList = result;
  return result.map((item) => ({ ...item }));
}

export async function getActiveIssuers(
  client: RegistryClient,
  forceRefresh = false
): Promise<IssuerRecord[]> {
  const all = await getIssuersList(client, forceRefresh);
  return all.filter((issuer) => issuer.authorized);
}

/**
 * Builds the chronological public audit trail from CredentialIssued and
 * CredentialRevoked events, resolving block timestamps and sorting newest first.
 */
export async function getActivityFeed(
  client: RegistryClient,
  forceRefresh = false
): Promise<ActivityEntry[]> {
  const cache = getOrCreateCache(client);
  if (!forceRefresh && cache.activityFeed) {
    return cache.activityFeed.map((item) => ({ ...item }));
  }

  const raw = await client.getRawEvents();

  const uniqueBlocks = Array.from(
    new Set([
      ...raw.credentialIssued.map((e) => e.blockNumber),
      ...raw.credentialRevoked.map((e) => e.blockNumber),
    ])
  );
  await Promise.all(
    uniqueBlocks.map((blockNum) => {
      const sample =
        raw.credentialIssued.find((e) => e.blockNumber === blockNum) ??
        raw.credentialRevoked.find((e) => e.blockNumber === blockNum);
      return resolveTimestamp(client, cache, blockNum, sample?.timestamp);
    })
  );

  const serialByHash = new Map<string, number>();
  const issuedAtByHash = new Map<string, number>();
  for (const issued of raw.credentialIssued) {
    const hashKey = issued.docHash.toLowerCase();
    serialByHash.set(hashKey, issued.serial);
    const issuedTs = await resolveTimestamp(client, cache, issued.blockNumber, issued.timestamp);
    issuedAtByHash.set(hashKey, issuedTs);
  }

  const uniqueIssuers = Array.from(
    new Set([
      ...raw.credentialIssued.map((e) => e.issuer),
      ...raw.credentialRevoked.map((e) => e.issuer),
    ])
  );
  await Promise.all(uniqueIssuers.map((addr) => resolveIssuerName(client, cache, addr)));

  const issuedEntries: ActivityEntry[] = await Promise.all(
    raw.credentialIssued.map(async (event) => {
      const ts = await resolveTimestamp(client, cache, event.blockNumber, event.timestamp);
      const issuerName = await resolveIssuerName(client, cache, event.issuer);
      return {
        id: `${event.transactionHash}-${event.logIndex}-issued`,
        type: 'Issued',
        timestamp: ts,
        issuedAt: ts,
        blockNumber: event.blockNumber,
        logIndex: event.logIndex,
        transactionHash: event.transactionHash,
        issuerAddress: event.issuer,
        issuerName,
        docHash: event.docHash.toLowerCase(),
        serial: event.serial,
      };
    })
  );

  const revokedEntries: ActivityEntry[] = await Promise.all(
    raw.credentialRevoked.map(async (event) => {
      const ts = await resolveTimestamp(client, cache, event.blockNumber, event.timestamp);
      const issuerName = await resolveIssuerName(client, cache, event.issuer);
      const docKey = event.docHash.toLowerCase();
      let serial: number | null = serialByHash.get(docKey) ?? null;
      let issuedAt: number | undefined = issuedAtByHash.get(docKey);
      if (serial === null || issuedAt === undefined) {
        const verified = await client.verify(docKey);
        if (serial === null) serial = verified.credential?.serial ?? null;
        if (issuedAt === undefined) issuedAt = verified.credential?.issuedAt;
      }
      return {
        id: `${event.transactionHash}-${event.logIndex}-revoked`,
        type: 'Revoked',
        timestamp: ts,
        issuedAt,
        blockNumber: event.blockNumber,
        logIndex: event.logIndex,
        transactionHash: event.transactionHash,
        issuerAddress: event.issuer,
        issuerName,
        docHash: docKey,
        serial,
        reason: event.reason,
      };
    })
  );

  const combined = [...issuedEntries, ...revokedEntries].sort((a, b) => {
    if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
    if (b.blockNumber !== a.blockNumber) return b.blockNumber - a.blockNumber;
    return b.logIndex - a.logIndex;
  });

  cache.activityFeed = combined;
  return combined.map((item) => ({ ...item }));
}

/**
 * Returns credentials issued by a specific institution, resolved with live
 * verification state (Valid / Expired / Revoked) and sorted newest first.
 */
export async function getIssuerCredentials(
  client: RegistryClient,
  issuerAddress: string,
  forceRefresh = false
): Promise<InstitutionCredentialItem[]> {
  const cache = getOrCreateCache(client);
  const key = issuerAddress.toLowerCase();
  const cached = cache.issuerCredentials.get(key);
  if (!forceRefresh && cached) {
    return cached.map((item) => ({ ...item }));
  }

  const raw = await client.getRawEvents();
  const matchingIssued = raw.credentialIssued.filter(
    (event) => event.issuer.toLowerCase() === key
  );

  const items = await Promise.all(
    matchingIssued.map(async (event) => {
      const verified = await client.verify(event.docHash);
      const cred = verified.credential;
      const issuedAt =
        cred?.issuedAt ??
        (await resolveTimestamp(client, cache, event.blockNumber, event.timestamp));

      return {
        docHash: event.docHash.toLowerCase(),
        serial: cred?.serial ?? event.serial,
        title: cred?.title ?? '',
        credType: cred?.credType ?? CredentialType.Course,
        issuedAt,
        expiresAt: cred?.expiresAt ?? 0,
        revokedAt: cred?.revokedAt ?? 0,
        status: verified.status,
      };
    })
  );

  const sorted = items.sort((a, b) => {
    if (b.issuedAt !== a.issuedAt) return b.issuedAt - a.issuedAt;
    return b.serial - a.serial;
  });

  cache.issuerCredentials.set(key, sorted);
  return sorted.map((item) => ({ ...item }));
}
