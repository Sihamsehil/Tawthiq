import { ReactNode, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useChain } from '../context/ChainContext';
import { useI18n } from '../i18n';
import { getErrorMessage } from '../lib/errors';
import { ICONS } from '../lib/icons';
import { shortenHex } from './CopyableHash';
import { DevMockPanel } from './DevMockPanel';
import { HowItWorksModal } from './HowItWorksModal';
import { useToast } from './Toast';
import { WrongNetworkBanner } from './WrongNetworkBanner';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  const base =
    'inline-flex items-center gap-1 whitespace-nowrap px-gutter-sm sm:px-gutter-md py-1 sm:py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary';
  if (isActive) {
    return `${base} bg-light-secondary-container text-light-on-secondary-container`;
  }
  return `${base} text-light-on-surface-variant hover:bg-light-surface-container-low`;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { account, isAdmin, isIssuer, isMock, role, connect } = useChain();
  const { t, lang, setLang } = useI18n();
  const { showToast } = useToast();
  const location = useLocation();
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  const WalletIcon = ICONS.account_balance_wallet;
  const GlobeIcon = ICONS.public;
  const AdminIcon = ICONS.admin_badge;
  const VerifiedIcon = ICONS.verified;
  const LanguagesIcon = ICONS.languages;

  async function handleConnectWallet() {
    try {
      await connect();
      if (isMock) {
        showToast('info', t.wallet.mockConnectedToast);
      }
    } catch (err: unknown) {
      showToast('error', getErrorMessage(err, lang));
    }
  }

  const roleBadgeConfig =
    role === 'admin'
      ? {
          label: t.roles.admin,
          Icon: AdminIcon,
          classes: 'bg-valid-container text-on-valid-container border-valid/30',
        }
      : role === 'issuer'
        ? {
            label: t.roles.issuer,
            Icon: VerifiedIcon,
            classes: 'bg-valid-container text-on-valid-container border-valid/30',
          }
        : {
            label: t.roles.visitor,
            Icon: GlobeIcon,
            classes:
              'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant',
          };

  const RoleBadgeIcon = roleBadgeConfig.Icon;
  const showRoleBadge = !(role === 'admin' && location.pathname === '/admin');

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body">
      <header className="no-print bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-[1120px] mx-auto px-gutter-md sm:px-gutter-xl py-gutter-sm sm:py-gutter-md flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-sm md:gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-x-gutter-sm gap-y-gutter-xs sm:gap-gutter-lg min-w-0">
            <NavLink
              to="/verify"
              className="flex items-center shrink-0 whitespace-nowrap text-light-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-sm"
            >
              <span className="font-headline text-title-lg sm:text-headline-md text-light-on-surface whitespace-nowrap">
                {t.common.brandName}
              </span>
            </NavLink>

            {/* Security note: Hiding Issue/Admin nav links is UX only; the smart contract enforces hasRole on-chain. */}
            <nav aria-label={t.nav.ariaLabel} className="flex flex-wrap items-center gap-gutter-xs">
              <NavLink to="/verify" className={navLinkClass}>
                {t.nav.verify}
              </NavLink>

              {!isIssuer && !isAdmin && (
                <NavLink to="/holder" className={navLinkClass}>
                  {t.nav.holder}
                </NavLink>
              )}

              {isIssuer && (
                <NavLink to="/issue" className={navLinkClass}>
                  <span>{t.nav.issue}</span>
                  <WalletIcon
                    className="w-4 h-4 text-light-outline"
                    aria-hidden="true"
                  />
                </NavLink>
              )}

              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  <span>{t.nav.admin}</span>
                  <WalletIcon
                    className="w-4 h-4 text-light-outline"
                    aria-hidden="true"
                  />
                </NavLink>
              )}
            </nav>
          </div>

          <div className="flex items-center justify-between md:justify-end gap-gutter-xs sm:gap-gutter-sm flex-nowrap min-w-0">
            {showRoleBadge && (
              <span
                data-testid="role-badge"
                className={`inline-flex items-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-1 sm:py-gutter-xs rounded-sm border font-label text-xs sm:text-label-md whitespace-nowrap shrink-0 ${roleBadgeConfig.classes}`}
              >
                <RoleBadgeIcon
                  className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0"
                  aria-hidden="true"
                />
                <span>{roleBadgeConfig.label}</span>
              </span>
            )}

            {account ? (
              <span
                dir="ltr"
                title={account}
                aria-label={`${t.wallet.connectedLabel}: ${account}`}
                className="inline-flex items-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-1 sm:py-gutter-xs rounded-sm bg-valid-container text-on-valid-container border border-valid/30 font-mono text-xs sm:text-mono-sm tabular-nums whitespace-nowrap shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-valid shrink-0" aria-hidden="true" />
                <span>{shortenHex(account)}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void handleConnectWallet()}
                className="inline-flex items-center gap-gutter-xs min-w-0 px-gutter-sm sm:px-gutter-md py-1 sm:py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-xs sm:text-label-md whitespace-nowrap transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
              >
                <WalletIcon
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-light-primary shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{t.wallet.connect}</span>
              </button>
            )}

            <div
              role="group"
              aria-label={t.common.languageLabel}
              className="inline-flex items-center gap-0.5 rounded-sm border border-light-outline-variant bg-light-surface-container-low p-0.5 shrink-0"
            >
              <LanguagesIcon
                className="hidden sm:inline-block w-4 h-4 text-light-on-surface-variant ms-1.5 me-0.5"
                aria-hidden="true"
              />
              {(['en', 'fr'] as const).map((code) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLang(code)}
                    className={`px-1.5 sm:px-gutter-sm py-0.5 sm:py-1 rounded-sm font-label text-xs sm:text-label-md whitespace-nowrap transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${
                      active
                        ? 'bg-light-primary text-light-on-primary'
                        : 'text-light-on-surface-variant hover:bg-light-surface-container'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      <WrongNetworkBanner />

      <main className="flex-1 max-w-[1120px] w-full mx-auto px-gutter-md sm:px-gutter-xl py-gutter-lg sm:py-section print:p-0 print:max-w-none">
        {children}
      </main>

      <DevMockPanel />

      <footer className="no-print border-t border-light-outline-variant bg-light-surface-container-low">
        <div className="max-w-[1120px] mx-auto px-gutter-md sm:px-gutter-xl py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-lg">
            <button
              type="button"
              onClick={() => setHowItWorksOpen(true)}
              className="font-body text-body-md text-light-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-sm"
            >
              {t.common.howItWorks}
            </button>

            <Link
              to="/activity"
              className="font-body text-body-md text-light-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-sm"
            >
              {t.nav.activity}
            </Link>
          </div>

          <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant">
            <span className="w-2 h-2 rounded-full bg-valid" aria-hidden="true" />
            <span>{t.common.localDemoNetwork}</span>
          </span>
        </div>
      </footer>

      <HowItWorksModal
        open={howItWorksOpen}
        onClose={() => setHowItWorksOpen(false)}
      />
    </div>
  );
}
