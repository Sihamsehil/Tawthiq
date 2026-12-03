import { Link } from 'react-router';
import { useChain } from '../context/ChainContext';
import { useI18n } from '../i18n';
import { ICONS } from '../lib/icons';
import { PageContainer } from './PageContainer';

export interface AccessRestrictedProps {
  requiredRole: 'admin' | 'issuer';
}

/**
 * Security note: Hiding navigation links and rendering this screen in the UI is
 * purely user experience. The smart contract (`CredentialRegistry.sol`) enforces
 * `hasRole(...)` on-chain and rejects all unauthorized calls — that is the real security.
 */
export function AccessRestricted({ requiredRole }: AccessRestrictedProps) {
  const { isMock, walletAvailable } = useChain();
  const { t } = useI18n();
  const ShieldIcon = ICONS.admin_panel_settings;
  const WalletIcon = ICONS.account_balance_wallet;
  const isAdminGate = requiredRole === 'admin';
  const showNoWalletNote = !isMock && !walletAvailable;

  return (
    <PageContainer variant="narrow">
      <section
        role="region"
        aria-label={isAdminGate ? t.accessRestricted.adminTitle : t.accessRestricted.issuerTitle}
        className="flex flex-col gap-gutter-lg"
      >
        <div className="rounded-DEFAULT border border-expired bg-expired-container text-on-expired-container p-gutter-lg flex items-start gap-gutter-md">
          <ShieldIcon className="w-6 h-6 text-expired shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-gutter-sm">
            <h1 className="font-title text-title-lg">
              {isAdminGate ? t.accessRestricted.adminTitle : t.accessRestricted.issuerTitle}
            </h1>
            <p className="font-body text-body-md">
              {isAdminGate ? t.accessRestricted.adminBody : t.accessRestricted.issuerBody}
            </p>
            {showNoWalletNote && (
              <p className="inline-flex items-center gap-gutter-xs font-body text-body-md font-semibold">
                <WalletIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.accessRestricted.noWalletInstalled}</span>
              </p>
            )}
            <p className="font-body text-label-md opacity-90">
              {t.accessRestricted.securityFootnote}
            </p>
          </div>
        </div>

        <div>
          <Link
            to="/verify"
            className="inline-flex items-center justify-center min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            {t.common.backToVerify}
          </Link>
        </div>
      </section>
    </PageContainer>
  );
}
