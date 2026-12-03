import { Contract, getAddress, ZeroAddress } from 'ethers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CREDENTIAL_REGISTRY_ABI } from '../../abi/CredentialRegistry';
import {
  connectWallet,
  createRegistryClient,
  Eip1193Provider,
  getChainConfig,
  isWrongNetwork,
  loadDeployment,
  RealRegistryClient,
  subscribeWalletEvents,
  switchNetwork,
} from '../chain';
import { MockRegistry } from '../MockRegistry';

describe('lib/chain', () => {
  afterEach(() => {
    delete (window as Window & { ethereum?: Eip1193Provider }).ethereum;
  });

  it('selects MockRegistry when VITE_USE_MOCK=true and RealRegistryClient when false', () => {
    expect(getChainConfig({ VITE_USE_MOCK: 'true' }).useMock).toBe(true);
    expect(getChainConfig({ VITE_USE_MOCK: 'false' }).useMock).toBe(false);

    const mockClient = createRegistryClient({ useMock: true });
    expect(mockClient).toBeInstanceOf(MockRegistry);

    const realClient = createRegistryClient({
      useMock: false,
      rpcUrl: 'http://127.0.0.1:8545',
      expectedChainId: 31337,
    });
    expect(realClient).toBeInstanceOf(RealRegistryClient);
  });

  it('connects wallet and detects wrong network', async () => {
    const mockEth: Eip1193Provider = {
      request: vi.fn(async ({ method }) => {
        if (method === 'eth_requestAccounts') {
          return ['0x9a020000000000000000000000000000000011f0'];
        }
        return null;
      }),
    };
    (window as Window & { ethereum?: Eip1193Provider }).ethereum = mockEth;

    const account = await connectWallet();
    expect(account).toBe(getAddress('0x9a020000000000000000000000000000000011f0'));
    expect(isWrongNetwork(1, 31337)).toBe(true);
    expect(isWrongNetwork(31337, 31337)).toBe(false);
  });

  it('switches network and falls back to wallet_addEthereumChain on 4902', async () => {
    const requestMock = vi.fn(async ({ method }: { method: string }) => {
      if (method === 'wallet_switchEthereumChain') {
        throw { code: 4902, message: 'Unrecognized chain ID' };
      }
      return null;
    });

    (window as Window & { ethereum?: Eip1193Provider }).ethereum = {
      request: requestMock,
    };

    await switchNetwork(31337, 'http://127.0.0.1:8545');

    expect(requestMock).toHaveBeenNthCalledWith(1, {
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: '0x7a69' }],
    });
    expect(requestMock).toHaveBeenNthCalledWith(2, {
      method: 'wallet_addEthereumChain',
      params: [
        expect.objectContaining({
          chainId: '0x7a69',
          rpcUrls: ['http://127.0.0.1:8545'],
        }),
      ],
    });
  });

  it('subscribes and unsubscribes accountsChanged and chainChanged events', () => {
    const listeners = new Map<string, (...args: unknown[]) => void>();
    const on = vi.fn((event: string, cb: (...args: unknown[]) => void) => {
      listeners.set(event, cb);
    });
    const removeListener = vi.fn((event: string) => {
      listeners.delete(event);
    });

    (window as Window & { ethereum?: Eip1193Provider }).ethereum = {
      request: vi.fn(async () => null),
      on,
      removeListener,
    };

    const onAccountsChanged = vi.fn();
    const onChainChanged = vi.fn();
    const unsubscribe = subscribeWalletEvents({ onAccountsChanged, onChainChanged });

    listeners.get('accountsChanged')?.(['0xb410000000000000000000000000000000007c03']);
    listeners.get('chainChanged')?.('0x7a69');

    expect(onAccountsChanged).toHaveBeenCalledWith([
      getAddress('0xb410000000000000000000000000000000007c03'),
    ]);
    expect(onChainChanged).toHaveBeenCalledWith(31337);

    unsubscribe();
    expect(removeListener).toHaveBeenCalledTimes(2);
  });

  it('loads deployment info from root deployments/localhost.json', () => {
    const deployment = loadDeployment();
    expect(deployment).not.toBeNull();
    expect(deployment?.chainId).toBe(31337);
    expect(deployment?.registry).toMatch(/^0x[0-9a-fA-F]{40}$/);
  });

  it('exports a valid compiled CredentialRegistry ABI array', () => {
    expect(Array.isArray(CREDENTIAL_REGISTRY_ABI)).toBe(true);
    expect(CREDENTIAL_REGISTRY_ABI.length).toBeGreaterThan(10);
    const contract = new Contract(ZeroAddress, CREDENTIAL_REGISTRY_ABI);
    expect(contract.interface.getFunction('verify')).not.toBeNull();
    expect(contract.interface.getFunction('issuerNames')).not.toBeNull();
  });
});
