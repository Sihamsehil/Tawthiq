import { useCallback, useEffect, useState } from 'react';
import { AlertBanner } from '../components/AlertBanner';
import { CopyableHash, shortenHex } from '../components/CopyableHash';
import { formatUtcDate } from '../components/CredentialDetails';
import { EmptyState } from '../components/EmptyState';
import { PageContainer } from '../components/PageContainer';
import { Skeleton } from '../components/Skeleton';
import { StatusBadge } from '../components/StatusBadge';
import { useChain } from '../context/ChainContext';
import { useI18n } from '../i18n';
import { getErrorMessage } from '../lib/errors';
import { ActivityEntry, getActivityFeed } from '../lib/events';
import { ICONS } from '../lib/icons';
import { formatSerial } from '../lib/serial';

export function ActivityPage() {
  const { client } = useChain();
  const { t, lang } = useI18n();

  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const RefreshIcon = ICONS.refresh;
  const SpinnerIcon = ICONS.progress_activity;

  const loadFeed = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const list = await getActivityFeed(client, forceRefresh);
        setEntries(list);
      } catch (err: unknown) {
        setError(getErrorMessage(err, lang));
      } finally {
        setLoading(false);
      }
    },
    [client, lang]
  );

  useEffect(() => {
    void loadFeed(false);
  }, [loadFeed]);

  return (
    <PageContainer variant="wide" className="gap-gutter-xl">
      <div className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            {t.pages.activityTitle}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {t.pages.activitySubtitle}
          </p>
        </div>

        <div className="flex items-center gap-gutter-sm">
          {loading && entries.length > 0 && (
            <span
              role="status"
              className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
            >
              <SpinnerIcon
                className="w-4 h-4 animate-spin text-light-primary"
                aria-hidden="true"
              />
              <span>{t.common.loading}</span>
            </span>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadFeed(true)}
            className="inline-flex items-center gap-gutter-xs min-h-[40px] px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low disabled:opacity-60 whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            <RefreshIcon
              className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{t.activity.refresh}</span>
          </button>
        </div>
      </div>

      {error && (
        <AlertBanner
          message={error}
          onRetry={() => void loadFeed(true)}
          retryLabel={t.verify.tryAgain}
        />
      )}

      {loading && entries.length === 0 && (
        <div
          aria-busy="true"
          className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-sm"
        >
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <EmptyState
          icon={ICONS.info}
          title={t.activity.emptyTitle}
          description={t.activity.emptyBody}
        />
      )}

      {entries.length > 0 && (
        <div
          aria-busy={loading}
          className="w-full overflow-x-auto rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest"
        >
          <table className="w-full text-start border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th
                  scope="col"
                  className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  {t.activity.colDate}
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  {t.activity.colEvent}
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant"
                >
                  {t.activity.colInstitution}
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  {t.activity.colSerial}
                </th>
                <th
                  scope="col"
                  className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  {t.activity.colFingerprint}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td
                    dir="ltr"
                    className="px-gutter-md py-gutter-md font-mono text-mono-md tabular-nums whitespace-nowrap"
                  >
                    {formatUtcDate(entry.timestamp)}
                  </td>
                  <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                    <StatusBadge
                      kind={entry.type === 'Issued' ? 'issued' : 'revoked'}
                    />
                  </td>
                  <td className="px-gutter-md py-gutter-md font-body text-body-md font-semibold">
                    {entry.issuerName || shortenHex(entry.issuerAddress)}
                  </td>
                  <td
                    dir="ltr"
                    className="px-gutter-md py-gutter-md font-mono text-mono-md tabular-nums whitespace-nowrap"
                  >
                    {entry.serial !== null
                      ? formatSerial(entry.serial, entry.issuedAt ?? entry.timestamp)
                      : '—'}
                  </td>
                  <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                    <CopyableHash
                      value={entry.docHash}
                      label={t.details.copyFingerprint}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  );
}
