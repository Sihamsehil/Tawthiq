import {
  BrowserProvider,
  Contract,
  EventLog,
  getAddress,
  isAddress,
  JsonRpcProvider,
  Log,
  toQuantity,
  ZeroHash,
} from 'ethers';
import { CREDENTIAL_REGISTRY_ABI } from '../abi/CredentialRegistry';
import {
  CredentialIssuedRawEvent,
  CredentialRecord,
  CredentialRevokedRawEvent,
  CredentialStatus,
  CredentialType,
  IssueCredentialParams,
  IssuerAddedRawEvent,
  IssuerRemovedRawEvent,
  RawRegistryEvents,
  RegistryClient,
  VerifyResult,
  WriteTxResult,
} from '../types/credential';
import {
  MissingDeploymentError,
  WalletMissingError,
  WrongNetworkError,
} from './errors';
import { MockRegistry } from './MockRegistry';

export interface ChainConfig {
  useMock: boolean;
  rpcUrl: string;
  expectedChainId: number;
}

export interface DeploymentInfo {
  chainId: number;
  registry: string;
}

export interface Eip1193RequestArgs {
  method: string;
  params?: unknown[];
}

export interface Eip1193Provider {
  request(args: Eip1193RequestArgs): Promise<unknown>;
  on?(eventName: string, listener: (...args: unknown[]) => void): void;
  removeListener?(eventName: string, listener: (...args: unknown[]) => void): void;
}

// Raw import via Vite glob avoids build failure while deployments/localhost.json is 0 bytes.
const RAW_DEPLOYMENTS = import.meta.glob('../../../deployments/localhost.json', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export function getChainConfig(
  envOverride?: Partial<Record<'VITE_USE_MOCK' | 'VITE_RPC_URL' | 'VITE_CHAIN_ID', string | undefined>>
): ChainConfig {
  const useMockRaw = envOverride?.VITE_USE_MOCK ?? import.meta.env.VITE_USE_MOCK ?? 'true';
  const rpcUrl = envOverride?.VITE_RPC_URL ?? import.meta.env.VITE_RPC_URL ?? 'http://127.0.0.1:8545';
  const chainIdRaw = envOverride?.VITE_CHAIN_ID ?? import.meta.env.VITE_CHAIN_ID ?? '31337';

  const parsedChainId = Number.parseInt(chainIdRaw, 10);
  return {
    useMock: useMockRaw.trim().toLowerCase() === 'true',
    rpcUrl: rpcUrl.trim() || 'http://127.0.0.1:8545',
    expectedChainId: Number.isFinite(parsedChainId) && parsedChainId > 0 ? parsedChainId : 31337,
  };
}

export function loadDeployment(): DeploymentInfo | null {
  const raw = Object.values(RAW_DEPLOYMENTS)[0];
  if (!raw || !raw.trim()) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<DeploymentInfo>;
    if (
      typeof parsed.chainId === 'number' &&
      typeof parsed.registry === 'string' &&
      isAddress(parsed.registry)
    ) {
      return {
        chainId: parsed.chainId,
        registry: getAddress(parsed.registry),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function getWindowEthereum(): Eip1193Provider | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as Window & { ethereum?: Eip1193Provider };
  return win.ethereum ?? null;
}

export function isWalletAvailable(): boolean {
  return getWindowEthereum() !== null;
}

function requireEthereum(): Eip1193Provider {
  const eth = getWindowEthereum();
  if (!eth) {
    throw new WalletMissingError();
  }
  return eth;
}

export async function connectWallet(): Promise<string | null> {
  const eth = requireEthereum();
  const result = await eth.request({ method: 'eth_requestAccounts' });
  if (!Array.isArray(result) || result.length === 0 || typeof result[0] !== 'string') {
    return null;
  }
  return getAddress(result[0]);
}

export async function getCurrentAccount(): Promise<string | null> {
  const eth = getWindowEthereum();
  if (!eth) {
    return null;
  }
  const result = await eth.request({ method: 'eth_accounts' });
  if (!Array.isArray(result) || result.length === 0 || typeof result[0] !== 'string') {
    return null;
  }
  return getAddress(result[0]);
}

export async function getWalletChainId(): Promise<number | null> {
  const eth = getWindowEthereum();
  if (!eth) {
    return null;
  }
  const hexChainId = await eth.request({ method: 'eth_chainId' });
  if (typeof hexChainId !== 'string') {
    return null;
  }
  const parsed = Number.parseInt(hexChainId, 16);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isWrongNetwork(chainId: number | null, expectedChainId: number): boolean {
  return chainId !== null && chainId !== expectedChainId;
}

function extractNumericErrorCode(err: unknown): number | null {
  if (typeof err !== 'object' || err === null) return null;
  const record = err as Record<string, unknown>;
  if (typeof record.code === 'number') return record.code;
  if (typeof record.error === 'object' && record.error !== null) {
    const inner = record.error as Record<string, unknown>;
    if (typeof inner.code === 'number') return inner.code;
  }
  return null;
}

export async function switchNetwork(
  expectedChainId: number,
  rpcUrl: string
): Promise<void> {
  const eth = requireEthereum();
  const chainIdHex = toQuantity(expectedChainId);

  try {
    await eth.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: chainIdHex }],
    });
  } catch (err: unknown) {
    if (extractNumericErrorCode(err) !== 4902) {
      throw err;
    }

    await eth.request({
      method: 'wallet_addEthereumChain',
      params: [
        {
          chainId: chainIdHex,
          chainName: 'CertChain Local (Hardhat)',
          rpcUrls: [rpcUrl],
          nativeCurrency: {
            name: 'Ether',
            symbol: 'ETH',
            decimals: 18,
          },
        },
      ],
    });
  }
}

export interface WalletEventHandlers {
  onAccountsChanged?: (accounts: string[]) => void;
  onChainChanged?: (chainId: number) => void;
}

export function subscribeWalletEvents(handlers: WalletEventHandlers): () => void {
  const eth = getWindowEthereum();
  if (!eth || !eth.on || !eth.removeListener) {
    return () => {};
  }

  const accountsListener = (rawAccounts: unknown) => {
    if (!handlers.onAccountsChanged) return;
    if (!Array.isArray(rawAccounts)) {
      handlers.onAccountsChanged([]);
      return;
    }
    const normalized = rawAccounts
      .filter((item): item is string => typeof item === 'string' && isAddress(item))
      .map((addr) => getAddress(addr));
    handlers.onAccountsChanged(normalized);
  };

  const chainListener = (rawChainId: unknown) => {
    if (!handlers.onChainChanged) return;
    if (typeof rawChainId === 'string') {
      const parsed = Number.parseInt(rawChainId, 16);
      if (Number.isFinite(parsed)) {
        handlers.onChainChanged(parsed);
      }
    } else if (typeof rawChainId === 'number' && Number.isFinite(rawChainId)) {
      handlers.onChainChanged(rawChainId);
    }
  };

  eth.on('accountsChanged', accountsListener);
  eth.on('chainChanged', chainListener);

  return () => {
    eth.removeListener?.('accountsChanged', accountsListener);
    eth.removeListener?.('chainChanged', chainListener);
  };
}

interface RawTupleCredential {
  docHash?: string;
  serial: bigint | number;
  issuer: string;
  credType: bigint | number;
  title: string;
  issuedAt: bigint | number;
  expiresAt: bigint | number;
  revokedAt: bigint | number;
  holderRef: string;
}

function mapVerifyTuple(
  raw: [bigint | number, RawTupleCredential, string],
  fallbackDocHash = ZeroHash
): VerifyResult {
  const statusNum = Number(raw[0]) as CredentialStatus;
  if (statusNum === CredentialStatus.NotFound) {
    return { status: CredentialStatus.NotFound, credential: null, issuerName: '' };
  }

  const cred = raw[1];
  const record: CredentialRecord = {
    docHash: String(cred.docHash ?? fallbackDocHash).toLowerCase(),
    serial: Number(cred.serial),
    issuer: getAddress(String(cred.issuer)),
    credType: Number(cred.credType) as CredentialType,
    title: String(cred.title),
    issuedAt: Number(cred.issuedAt),
    expiresAt: Number(cred.expiresAt),
    revokedAt: Number(cred.revokedAt),
    holderRef: String(cred.holderRef).toLowerCase(),
  };

  return {
    status: statusNum,
    credential: record,
    issuerName: String(raw[2] ?? ''),
  };
}

function isEventLog(log: Log | EventLog): log is EventLog {
  return 'args' in log;
}

export interface RealRegistryClientOptions {
  rpcUrl: string;
  expectedChainId: number;
  contractAddress?: string | null;
}

/**
 * Ethers v6 implementation of RegistryClient:
 * - Read operations use JsonRpcProvider (no MetaMask needed).
 * - Write operations use BrowserProvider + Signer (MetaMask) and verify chainId.
 */
export class RealRegistryClient implements RegistryClient {
  private readonly rpcUrl: string;
  private readonly expectedChainId: number;
  private readonly contractAddress: string | null;
  private readonly readProvider: JsonRpcProvider;

  constructor(options: RealRegistryClientOptions) {
    this.rpcUrl = options.rpcUrl;
    this.expectedChainId = options.expectedChainId;
    this.contractAddress = options.contractAddress ?? loadDeployment()?.registry ?? null;
    this.readProvider = new JsonRpcProvider(this.rpcUrl);
  }

  getContractAddress(): string | null {
    return this.contractAddress;
  }

  private getReadContract(): Contract {
    if (!this.contractAddress) {
      throw new MissingDeploymentError();
    }
    return new Contract(this.contractAddress, CREDENTIAL_REGISTRY_ABI, this.readProvider);
  }

  private async getWriteContract(): Promise<Contract> {
    if (!this.contractAddress) {
      throw new MissingDeploymentError();
    }
    const eth = requireEthereum();
    const browserProvider = new BrowserProvider(eth);
    const network = await browserProvider.getNetwork();
    const currentChainId = Number(network.chainId);
    if (currentChainId !== this.expectedChainId) {
      throw new WrongNetworkError(currentChainId, this.expectedChainId);
    }
    const signer = await browserProvider.getSigner();
    return new Contract(this.contractAddress, CREDENTIAL_REGISTRY_ABI, signer);
  }

  async hasRole(role: string, account: string): Promise<boolean> {
    if (!isAddress(account)) return false;
    const contract = this.getReadContract();
    return Boolean(await contract.hasRole(role, getAddress(account)));
  }

  async getIssuerName(address: string): Promise<string> {
    if (!isAddress(address)) return '';
    const contract = this.getReadContract();
    return String(await contract.issuerNames(getAddress(address)));
  }

  async verify(docHash: string): Promise<VerifyResult> {
    const contract = this.getReadContract();
    const raw = (await contract.verify(docHash)) as [
      bigint | number,
      RawTupleCredential,
      string,
    ];
    return mapVerifyTuple(raw, docHash);
  }

  async verifyBySerial(serial: number): Promise<VerifyResult> {
    const contract = this.getReadContract();
    const raw = (await contract.verifyBySerial(serial)) as [
      bigint | number,
      RawTupleCredential,
      string,
    ];
    const result = mapVerifyTuple(raw);
    if (result.credential && result.credential.docHash === ZeroHash) {
      const issuedLogs = await contract.queryFilter(
        contract.filters.CredentialIssued(null, serial)
      );
      const firstLog = issuedLogs.find(isEventLog);
      if (firstLog) {
        result.credential.docHash = String(firstLog.args[0]).toLowerCase();
      }
    }
    return result;
  }

  async getByHolderRef(ref: string): Promise<string[]> {
    if (!ref || ref === ZeroHash) return [];
    const contract = this.getReadContract();
    const hashes = (await contract.getByHolderRef(ref)) as string[];
    return hashes.map((h) => String(h).toLowerCase());
  }

  async getBlockTimestamp(blockNumber: number): Promise<number> {
    const block = await this.readProvider.getBlock(blockNumber);
    return block ? Number(block.timestamp) : Math.floor(Date.now() / 1000);
  }

  async getRawEvents(): Promise<RawRegistryEvents> {
    const contract = this.getReadContract();
    const [addedLogs, removedLogs, issuedLogs, revokedLogs] = await Promise.all([
      contract.queryFilter(contract.filters.IssuerAdded()),
      contract.queryFilter(contract.filters.IssuerRemoved()),
      contract.queryFilter(contract.filters.CredentialIssued()),
      contract.queryFilter(contract.filters.CredentialRevoked()),
    ]);

    const issuerAdded: IssuerAddedRawEvent[] = addedLogs
      .filter(isEventLog)
      .map((log) => ({
        issuer: getAddress(String(log.args[0])),
        name: String(log.args[1]),
        blockNumber: log.blockNumber,
        transactionHash: log.transactionHash,
        logIndex: log.index,
      }));

    const issuerRemoved: IssuerRemovedRawEvent[] = removedLogs
      .filter(isEventLog)
      .map((log) => ({
        issuer: getAddress(String(log.args[0])),
        blockNumber: log.blockNumber,
        transactionHash: log.transactionHash,
        logIndex: log.index,
      }));

    const credentialIssued: CredentialIssuedRawEvent[] = issuedLogs
      .filter(isEventLog)
      .map((log) => ({
        docHash: String(log.args[0]).toLowerCase(),
        serial: Number(log.args[1]),
        issuer: getAddress(String(log.args[2])),
        holderRef: String(log.args[3]).toLowerCase(),
        blockNumber: log.blockNumber,
        transactionHash: log.transactionHash,
        logIndex: log.index,
      }));

    const credentialRevoked: CredentialRevokedRawEvent[] = revokedLogs
      .filter(isEventLog)
      .map((log) => ({
        docHash: String(log.args[0]).toLowerCase(),
        issuer: getAddress(String(log.args[1])),
        reason: String(log.args[2]),
        blockNumber: log.blockNumber,
        transactionHash: log.transactionHash,
        logIndex: log.index,
      }));

    return { issuerAdded, issuerRemoved, credentialIssued, credentialRevoked };
  }

  async addIssuer(address: string, name: string): Promise<WriteTxResult<void>> {
    const contract = await this.getWriteContract();
    const tx = await contract.addIssuer(address, name);
    return {
      hash: String(tx.hash),
      wait: async () => {
        await tx.wait();
      },
    };
  }

  async removeIssuer(address: string): Promise<WriteTxResult<void>> {
    const contract = await this.getWriteContract();
    const tx = await contract.removeIssuer(address);
    return {
      hash: String(tx.hash),
      wait: async () => {
        await tx.wait();
      },
    };
  }

  async issueCredential(params: IssueCredentialParams): Promise<WriteTxResult<number>> {
    const contract = await this.getWriteContract();
    const tx = await contract.issueCredential(
      params.docHash,
      params.credType,
      params.expiresAt,
      params.holderRef || ZeroHash,
      params.title
    );
    return {
      hash: String(tx.hash),
      wait: async () => {
        const receipt = await tx.wait();
        const serials = this.extractIssuedSerials(contract, receipt?.logs ?? []);
        if (serials.length === 0) {
          const verified = await this.verify(params.docHash);
          return verified.credential?.serial ?? 0;
        }
        return serials[0];
      },
    };
  }

  async issueBatch(items: IssueCredentialParams[]): Promise<WriteTxResult<number[]>> {
    const contract = await this.getWriteContract();
    const tx = await contract.issueBatch(
      items.map((item) => item.docHash),
      items.map((item) => item.credType),
      items.map((item) => item.expiresAt),
      items.map((item) => item.holderRef || ZeroHash),
      items.map((item) => item.title)
    );
    return {
      hash: String(tx.hash),
      wait: async () => {
        const receipt = await tx.wait();
        return this.extractIssuedSerials(contract, receipt?.logs ?? []);
      },
    };
  }

  async revokeCredential(docHash: string, reason: string): Promise<WriteTxResult<void>> {
    const contract = await this.getWriteContract();
    const tx = await contract.revokeCredential(docHash, reason);
    return {
      hash: String(tx.hash),
      wait: async () => {
        await tx.wait();
      },
    };
  }

  private extractIssuedSerials(contract: Contract, logs: ReadonlyArray<Log>): number[] {
    const serials: number[] = [];
    for (const log of logs) {
      try {
        const parsed = contract.interface.parseLog({
          topics: [...log.topics],
          data: log.data,
        });
        if (parsed && parsed.name === 'CredentialIssued') {
          serials.push(Number(parsed.args[1]));
        }
      } catch {
        // Ignore unrelated log entries in transaction receipt.
      }
    }
    return serials;
  }
}

export interface CreateRegistryOptions {
  useMock?: boolean;
  rpcUrl?: string;
  expectedChainId?: number;
  contractAddress?: string | null;
  mockWriteDelayMs?: number;
}

/**
 * Factory returning MockRegistry when VITE_USE_MOCK=true,
 * otherwise returning the real ethers.js client.
 */
export function createRegistryClient(options: CreateRegistryOptions = {}): RegistryClient {
  const config = getChainConfig();
  const useMock = options.useMock ?? config.useMock;

  if (useMock) {
    return new MockRegistry({
      writeDelayMs: options.mockWriteDelayMs,
    });
  }

  return new RealRegistryClient({
    rpcUrl: options.rpcUrl ?? config.rpcUrl,
    expectedChainId: options.expectedChainId ?? config.expectedChainId,
    contractAddress: options.contractAddress,
  });
}
