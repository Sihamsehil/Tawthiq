import { useState } from 'react';
import { useChain } from '../context/ChainContext';
import { useI18n } from '../i18n';
import { getErrorMessage } from '../lib/errors';
import { ICONS } from '../lib/icons';
import { useToast } from './Toast';

export function WrongNetworkBanner() {
  const { wrongNetwork, expectedChainId, switchToExpectedNetwork } = useChain();
  const { t, lang } = useI18n();
  const { showToast } = useToast();
  const [switching, setSwitching] = useState(false);

  if (!wrongNetwork) {
    return null;
  }

  const WarningIcon = ICONS.warning;

  async function handleSwitch() {
    setSwitching(true);
    try {
      await switchToExpectedNetwork();
    } catch (err: unknown) {
      showToast('error', getErrorMessage(err, lang));
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div
      role="alert"
      className="no-print border-b border-expired bg-expired-container text-on-expired-container"
    >
      <div className="max-w-[1120px] mx-auto px-gutter-md sm:px-gutter-xl py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <WarningIcon className="w-5 h-5 text-expired shrink-0" aria-hidden="true" />
          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-gutter-sm">
            <span className="font-label text-label-md font-semibold">
              {t.network.wrongNetworkTitle}:
            </span>
            <span className="font-body text-body-md">
              {t.network.wrongNetworkBody.replace('{{chainId}}', String(expectedChainId))}
            </span>
          </div>
        </div>
        <button
          type="button"
          disabled={switching}
          onClick={() => void handleSwitch()}
          className="min-h-[38px] px-gutter-md py-1 rounded-sm bg-expired text-on-expired font-label text-label-md hover:opacity-95 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
        >
          {switching ? t.network.switching : t.network.switchButton}
        </button>
      </div>
    </div>
  );
}
