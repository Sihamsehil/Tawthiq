import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  connectWallet,
  createRegistryClient,
  getChainConfig,
  getCurrentAccount,
  getWalletChainId,
  isWalletAvailable,
  isWrongNetwork,
  subscribeWalletEvents,
  switchNetwork,
} from '../lib/chain';
import { MOCK_ACCOUNTS, MockRegistry } from '../lib/MockRegistry';
import {
  DEFAULT_ADMIN_ROLE,
  ISSUER_ROLE,
  RegistryClient,
  UserRole,
} from '../types/credential';

export type MockVerifyStateOverride =
  | 'auto'
  | 'valid'
  | 'expired'
  | 'revoked'
  | 'not-found'
  | 'serial';

export interface ChainContextValue {
  client: RegistryClient;
  isMock: boolean;
  account: string | null;
  chainId: number | null;
  expectedChainId: number;
  wrongNetwork: boolean;
  walletAvailable: boolean;
  isAdmin: boolean;
  isIssuer: boolean;
  role: UserRole;
  roleLoading: boolean;
  issuerName: string;
  connect: () => Promise<string | null>;
  switchToExpectedNetwork: () => Promise<void>;
  refreshRole: () => Promise<void>;
  setMockRole: (nextRole: UserRole) => void;
  mockVerifyOverride: MockVerifyStateOverride;
  setMockVerifyOverride: (next: MockVerifyStateOverride) => void;
}

const ChainContext = createContext<ChainContextValue | null>(null);

export interface ChainProviderProps {
  children: ReactNode;
  clientOverride?: RegistryClient;
  isMockOverride?: boolean;
  initialAccount?: string | null;
}

export function ChainProvider({
  children,
  clientOverride,
  isMockOverride,
  initialAccount = null,
}: ChainProviderProps) {
  const config = useMemo(() => getChainConfig(), []);
  const client = useMemo(
    () => clientOverride ?? createRegistryClient(),
    [clientOverride]
  );
  const isMock = isMockOverride ?? client instanceof MockRegistry;

  const [account, setAccount] = useState<string | null>(() => {
    if (initialAccount !== undefined && initialAccount !== null) {
      return initialAccount;
    }
    return null;
  });
  const [chainId, setChainId] = useState<number | null>(() =>
    isMock ? config.expectedChainId : null
  );
  const [isAdmin, setIsAdmin] = useState(false);
  const [isIssuer, setIsIssuer] = useState(false);
  const [issuerName, setIssuerName] = useState('');
  const [roleLoading, setRoleLoading] = useState<boolean>(Boolean(initialAccount));
  const [mockVerifyOverride, setMockVerifyOverride] =
    useState<MockVerifyStateOverride>('auto');
  const roleRequestIdRef = useRef(0);

  const walletAvailable = useMemo(
    () => (isMock ? true : isWalletAvailable()),
    [isMock]
  );

  const resolveAccountRoles = useCallback(
    async (targetAccount: string | null) => {
      const requestId = ++roleRequestIdRef.current;
      if (!targetAccount) {
        setIsAdmin(false);
        setIsIssuer(false);
        setIssuerName('');
        setRoleLoading(false);
        return;
      }

      setRoleLoading(true);
      try {
        const [adminFlag, issuerFlag, instName] = await Promise.all([
          client.hasRole(DEFAULT_ADMIN_ROLE, targetAccount),
          client.hasRole(ISSUER_ROLE, targetAccount),
          client.getIssuerName(targetAccount),
        ]);
        if (requestId !== roleRequestIdRef.current) return;
        setIsAdmin(adminFlag);
        setIsIssuer(issuerFlag);
        setIssuerName(instName);
      } catch {
        if (requestId !== roleRequestIdRef.current) return;
        setIsAdmin(false);
        setIsIssuer(false);
        setIssuerName('');
      } finally {
        if (requestId === roleRequestIdRef.current) {
          setRoleLoading(false);
        }
      }
    },
    [client]
  );

  useEffect(() => {
    void resolveAccountRoles(account);
  }, [account, chainId, resolveAccountRoles]);

  useEffect(() => {
    if (isMock) {
      if (client instanceof MockRegistry) {
        client.setCaller(account ?? MOCK_ACCOUNTS.VISITOR);
      }
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const [existingAccount, existingChain] = await Promise.all([
          getCurrentAccount(),
          getWalletChainId(),
        ]);
        if (!cancelled) {
          if (existingAccount) {
            setAccount(existingAccount);
          }
          if (existingChain !== null) {
            setChainId(existingChain);
          }
        }
      } catch {
        // Ignore silent read failures when wallet is locked.
      }
    })();

    const unsubscribe = subscribeWalletEvents({
      onAccountsChanged: (accounts) => {
        setAccount(accounts[0] ?? null);
      },
      onChainChanged: (nextChainId) => {
        setChainId(nextChainId);
      },
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [isMock, client, account]);

  const connect = useCallback(async (): Promise<string | null> => {
    if (isMock) {
      const target = MOCK_ACCOUNTS.ALGER1;
      if (client instanceof MockRegistry) {
        client.setCaller(target);
      }
      setAccount(target);
      return target;
    }

    const connected = await connectWallet();
    const detectedChain = await getWalletChainId();
    setAccount(connected);
    if (detectedChain !== null) {
      setChainId(detectedChain);
    }
    return connected;
  }, [isMock, client]);

  const switchToExpectedNetwork = useCallback(async () => {
    if (isMock) {
      setChainId(config.expectedChainId);
      return;
    }
    await switchNetwork(config.expectedChainId, config.rpcUrl);
    const updatedChain = await getWalletChainId();
    if (updatedChain !== null) {
      setChainId(updatedChain);
    }
  }, [isMock, config.expectedChainId, config.rpcUrl]);

  const setMockRole = useCallback(
    (nextRole: UserRole) => {
      if (!isMock) return;
      const targetAccount =
        nextRole === 'admin'
          ? MOCK_ACCOUNTS.ADMIN
          : nextRole === 'issuer'
            ? MOCK_ACCOUNTS.ALGER1
            : null;
      if (client instanceof MockRegistry) {
        client.setCaller(targetAccount ?? MOCK_ACCOUNTS.VISITOR);
      }
      setAccount(targetAccount);
    },
    [isMock, client]
  );

  const refreshRole = useCallback(async () => {
    await resolveAccountRoles(account);
  }, [account, resolveAccountRoles]);

  const role: UserRole = isAdmin ? 'admin' : isIssuer ? 'issuer' : 'visitor';
  const wrongNetwork = !isMock && isWrongNetwork(chainId, config.expectedChainId);

  const value = useMemo<ChainContextValue>(
    () => ({
      client,
      isMock,
      account,
      chainId,
      expectedChainId: config.expectedChainId,
      wrongNetwork,
      walletAvailable,
      isAdmin,
      isIssuer,
      role,
      roleLoading,
      issuerName,
      connect,
      switchToExpectedNetwork,
      refreshRole,
      setMockRole,
      mockVerifyOverride,
      setMockVerifyOverride,
    }),
    [
      client,
      isMock,
      account,
      chainId,
      config.expectedChainId,
      wrongNetwork,
      walletAvailable,
      isAdmin,
      isIssuer,
      role,
      roleLoading,
      issuerName,
      connect,
      switchToExpectedNetwork,
      refreshRole,
      setMockRole,
      mockVerifyOverride,
    ]
  );

  return <ChainContext.Provider value={value}>{children}</ChainContext.Provider>;
}

export function useChain(): ChainContextValue {
  const ctx = useContext(ChainContext);
  if (!ctx) {
    throw new Error('useChain must be used within a ChainProvider.');
  }
  return ctx;
}
