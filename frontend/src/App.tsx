import { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AccessRestricted } from './components/AccessRestricted';
import { AppShell } from './components/AppShell';
import { SkeletonCard } from './components/Skeleton';
import { ToastProvider } from './components/Toast';
import { ChainProvider, useChain } from './context/ChainContext';
import { I18nProvider } from './i18n';
import { SupportedLang } from './lib/errors';
import { ActivityPage } from './pages/ActivityPage';
import { AdminPage } from './pages/AdminPage';
import { HolderPage } from './pages/HolderPage';
import { IssuePage } from './pages/IssuePage';
import { VerifyPage } from './pages/VerifyPage';
import { RegistryClient } from './types/credential';

/**
 * Security note: Hiding pages and navigation links in the UI is strictly for user
 * experience. The smart contract (`CredentialRegistry.sol`) enforces `hasRole(...)`
 * on-chain and rejects unauthorized transactions — that is the real security.
 */
function RequireIssuer({ children }: { children: ReactNode }) {
  const { isIssuer, roleLoading } = useChain();
  if (roleLoading) {
    return <SkeletonCard />;
  }
  if (!isIssuer) {
    return <AccessRestricted requiredRole="issuer" />;
  }
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin, roleLoading } = useChain();
  if (roleLoading) {
    return <SkeletonCard />;
  }
  if (!isAdmin) {
    return <AccessRestricted requiredRole="admin" />;
  }
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/verify" replace />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route
          path="/issue"
          element={
            <RequireIssuer>
              <IssuePage />
            </RequireIssuer>
          }
        />
        <Route path="/holder" element={<HolderPage />} />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <AdminPage />
            </RequireAdmin>
          }
        />
        <Route path="/activity" element={<ActivityPage />} />
        <Route path="*" element={<Navigate to="/verify" replace />} />
      </Routes>
    </AppShell>
  );
}

export interface AppProvidersProps {
  children: ReactNode;
  initialLang?: SupportedLang;
  clientOverride?: RegistryClient;
  isMockOverride?: boolean;
  initialAccount?: string | null;
}

export function AppProviders({
  children,
  initialLang,
  clientOverride,
  isMockOverride,
  initialAccount,
}: AppProvidersProps) {
  return (
    <I18nProvider initialLang={initialLang}>
      <ToastProvider>
        <ChainProvider
          clientOverride={clientOverride}
          isMockOverride={isMockOverride}
          initialAccount={initialAccount}
        >
          {children}
        </ChainProvider>
      </ToastProvider>
    </I18nProvider>
  );
}

export function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProviders>
  );
}

export default App;
