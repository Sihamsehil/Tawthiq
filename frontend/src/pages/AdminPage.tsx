import { getAddress } from 'ethers';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertBanner } from '../components/AlertBanner';
import { ConfirmModal } from '../components/ConfirmModal';
import { CopyableHash } from '../components/CopyableHash';
import { EmptyState } from '../components/EmptyState';
import { FormField, getFieldBorderClasses } from '../components/FormField';
import { PageContainer } from '../components/PageContainer';
import { Skeleton } from '../components/Skeleton';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useChain } from '../context/ChainContext';
import { useI18n } from '../i18n';
import { getErrorMessage } from '../lib/errors';
import {
  getActiveIssuers,
  invalidateEventsCache,
  IssuerRecord,
} from '../lib/events';
import { ICONS } from '../lib/icons';
import {
  ADDRESS_CHARS,
  cleanAddressInput,
  MAX_INSTITUTION_NAME_CHARS,
  validateInstitutionName,
  validateWalletAddress,
} from '../lib/validation';

export function AdminPage() {
  const { client } = useChain();
  const { t, lang } = useI18n();
  const { showToast } = useToast();

  const [nameInput, setNameInput] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [addressTouched, setAddressTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [issuers, setIssuers] = useState<IssuerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [removeTarget, setRemoveTarget] = useState<IssuerRecord | null>(null);
  const [removing, setRemoving] = useState(false);

  const loadIssuers = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setLoadError(null);
      try {
        const list = await getActiveIssuers(client, forceRefresh);
        setIssuers(list);
      } catch (err: unknown) {
        setLoadError(getErrorMessage(err, lang));
      } finally {
        setLoading(false);
      }
    },
    [client, lang]
  );

  useEffect(() => {
    void loadIssuers(false);
  }, [loadIssuers]);

  const existingAddresses = issuers.map((item) => item.address);
  const cleanedNameLen = nameInput.trim().length;
  const cleanedAddress = cleanAddressInput(addressInput);
  const rawNameError = validateInstitutionName(nameInput, t);
  const rawAddressError = validateWalletAddress(addressInput, existingAddresses, t);

  const visibleNameError = nameTouched || submitAttempted ? rawNameError : null;
  const visibleAddressError = addressTouched || submitAttempted ? rawAddressError : null;
  const hasRequiredError = rawNameError !== null || rawAddressError !== null;

  async function handleAddIssuer(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSubmitAttempted(true);

    if (rawNameError !== null || rawAddressError !== null) {
      return;
    }

    const cleanName = nameInput.trim();
    const checksummed = getAddress(cleanedAddress.toLowerCase());

    setFormError(null);
    setSubmitting(true);
    try {
      const tx = await client.addIssuer(checksummed, cleanName);
      await tx.wait();
      invalidateEventsCache(client);
      await loadIssuers(true);
      setNameInput('');
      setAddressInput('');
      setNameTouched(false);
      setAddressTouched(false);
      setSubmitAttempted(false);
      showToast('success', t.admin.addSuccessToast);
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmRemove() {
    if (!removeTarget || removing) return;
    setRemoving(true);
    try {
      const tx = await client.removeIssuer(removeTarget.address);
      await tx.wait();
      invalidateEventsCache(client);
      await loadIssuers(true);
      setRemoveTarget(null);
      showToast('success', t.admin.removeModal.successToast);
    } catch (err: unknown) {
      showToast('error', getErrorMessage(err, lang));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <PageContainer variant="wide" className="gap-gutter-xl">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          {t.pages.adminTitle}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {t.pages.adminSubtitle}
        </p>
      </div>

      {/* Add Issuer Card */}
      <section className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-lg">
        <h2 className="font-title text-title-lg text-light-on-surface">
          {t.admin.addIssuerHeading}
        </h2>

        <aside
          aria-label={t.admin.guideTitle}
          className="rounded-sm border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-xs"
        >
          <h3 className="font-title text-title-md text-light-on-surface">
            {t.admin.guideTitle}
          </h3>
          <ol className="list-decimal list-inside flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface-variant">
            {t.admin.guideSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </aside>

        <form
          onSubmit={(e) => void handleAddIssuer(e)}
          noValidate
          className="flex flex-col gap-gutter-lg"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-start">
            <FormField
              label={t.admin.institutionNameLabel}
              requirement="required"
              hint={t.validation.institutionNameHint}
              headerRight={
                <span
                  data-testid="institution-name-counter"
                  dir="ltr"
                  className={`font-mono text-mono-sm tabular-nums ${
                    cleanedNameLen > MAX_INSTITUTION_NAME_CHARS
                      ? 'text-revoked font-semibold'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  {cleanedNameLen} / {MAX_INSTITUTION_NAME_CHARS}
                </span>
              }
              error={visibleNameError}
              validMessage={rawNameError === null ? t.form.validField : null}
            >
              {({ id, describedBy, invalid, warning, valid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  value={nameInput}
                  placeholder={t.admin.institutionNamePlaceholder}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  onBlur={() => setNameTouched(true)}
                  className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm text-body-md border ${getFieldBorderClasses(
                    { invalid, warning, valid }
                  )}`}
                />
              )}
            </FormField>

            <FormField
              label={t.admin.walletAddressLabel}
              requirement="required"
              hint={t.validation.walletHint}
              headerRight={
                <span
                  data-testid="wallet-address-counter"
                  dir="ltr"
                  className={`font-mono text-mono-sm tabular-nums ${
                    cleanedAddress.length > ADDRESS_CHARS
                      ? 'text-revoked font-semibold'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  {cleanedAddress.length} / {ADDRESS_CHARS}
                </span>
              }
              error={visibleAddressError}
              validMessage={rawAddressError === null ? t.form.validField : null}
            >
              {({ id, describedBy, invalid, warning, valid }) => (
                <input
                  id={id}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  value={addressInput}
                  placeholder={t.admin.walletAddressPlaceholder}
                  onChange={(e) => {
                    setAddressInput(cleanAddressInput(e.target.value));
                    if (formError) setFormError(null);
                  }}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text');
                    if (pasted) {
                      e.preventDefault();
                      setAddressInput(cleanAddressInput(pasted));
                      if (formError) setFormError(null);
                    }
                  }}
                  onBlur={() => setAddressTouched(true)}
                  className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm font-mono text-mono-md border tabular-nums ${getFieldBorderClasses(
                    { invalid, warning, valid }
                  )}`}
                />
              )}
            </FormField>
          </div>

          {formError && <AlertBanner message={formError} />}

          <div className="flex flex-wrap items-center justify-end gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
            {!submitting && hasRequiredError && (
              <p className="flex-1 min-w-[200px] font-body text-label-md text-light-on-surface-variant">
                {t.admin.submitDisabledHint}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting || hasRequiredError}
              className="min-h-[44px] px-gutter-xl py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
            >
              {submitting ? t.admin.approvingButton : t.admin.approveButton}
            </button>
          </div>
        </form>
      </section>

      {/* Authorized Issuers Table */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-light-on-surface">
          {t.admin.tableHeading}
        </h2>

        {loadError && (
          <AlertBanner
            message={loadError}
            onRetry={() => void loadIssuers(true)}
            retryLabel={t.verify.tryAgain}
          />
        )}

        {loading && (
          <div className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-sm">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
          </div>
        )}

        {!loading && !loadError && issuers.length === 0 && (
          <EmptyState
            icon={ICONS.admin_panel_settings}
            title={t.admin.emptyTitle}
            description={t.admin.emptyBody}
          />
        )}

        {!loading && !loadError && issuers.length > 0 && (
          <div className="w-full overflow-x-auto rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest">
            <table className="w-full text-start border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant"
                  >
                    {t.admin.colInstitution}
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                  >
                    {t.admin.colAddress}
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                  >
                    {t.admin.colStatus}
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm text-end font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                  >
                    {t.admin.colAction}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {issuers.map((issuer) => (
                  <tr key={issuer.address}>
                    <td className="px-gutter-md py-gutter-md font-body text-body-md font-semibold">
                      {issuer.name}
                    </td>
                    <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                      <CopyableHash
                        value={issuer.address}
                        label={t.admin.copyAddress}
                      />
                    </td>
                    <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                      <StatusBadge kind="authorized" />
                    </td>
                    <td className="px-gutter-md py-gutter-md text-end whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setRemoveTarget(issuer)}
                        className="px-gutter-sm py-1 rounded-sm border border-revoked text-revoked hover:bg-revoked-container font-label text-label-md whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                      >
                        {t.admin.removeButton}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmModal
        open={removeTarget !== null}
        role="alertdialog"
        title={t.admin.removeModal.title}
        confirmTone="danger"
        confirmLabel={t.admin.removeModal.confirmButton}
        confirmDisabled={removing}
        onClose={() => {
          if (!removing) setRemoveTarget(null);
        }}
        onConfirm={() => void handleConfirmRemove()}
      >
        <p className="font-body text-body-md text-light-on-surface-variant">
          {t.admin.removeModal.description}
        </p>
        {removeTarget && (
          <div className="rounded-sm border border-light-outline-variant bg-light-surface-container-low p-gutter-sm flex flex-col gap-gutter-xs">
            <span className="font-body text-body-md font-semibold text-light-on-surface">
              {removeTarget.name}
            </span>
            <CopyableHash value={removeTarget.address} label={t.admin.copyAddress} />
          </div>
        )}
      </ConfirmModal>
    </PageContainer>
  );
}
