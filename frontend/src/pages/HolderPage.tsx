import { DragEvent, FormEvent, useRef, useState } from 'react';
import { AlertBanner } from '../components/AlertBanner';
import { formatUtcDate } from '../components/CredentialDetails';
import { EmptyState } from '../components/EmptyState';
import { FormField, getFieldBorderClasses } from '../components/FormField';
import { PageContainer } from '../components/PageContainer';
import { ReceiptCard } from '../components/ReceiptCard';
import { SkeletonCard } from '../components/Skeleton';
import {
  credentialStatusToBadgeKind,
  StatusBadge,
} from '../components/StatusBadge';
import { useChain } from '../context/ChainContext';
import { useI18n } from '../i18n';
import { getErrorMessage } from '../lib/errors';
import { computeHolderRef } from '../lib/hash';
import { ICONS } from '../lib/icons';
import {
  getReceiptParseErrorMessage,
  readStudentReceiptFile,
} from '../lib/receipt';
import { formatSerial } from '../lib/serial';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';
import {
  cleanSaltInput,
  SALT_CHARS,
  validateMatricule,
  validateSalt,
} from '../lib/validation';
import { CredentialReceipt, VerifyResult } from '../types/credential';

interface HolderCredentialEntry {
  verifyResult: VerifyResult;
  serialFormatted: string;
  issueDateFormatted: string;
}

function buildReceiptFromVerifyResult(result: VerifyResult): CredentialReceipt | null {
  const cred = result.credential;
  if (!cred) return null;

  // Deliberately omits matricule and salt because Holder receipts are rebuilt
  // strictly from public on-chain data.
  return {
    version: '1.0',
    serial: formatSerial(cred.serial, cred.issuedAt),
    rawSerial: cred.serial,
    docHash: cred.docHash,
    issuerAddress: cred.issuer,
    issuerName: result.issuerName,
    credType: cred.credType,
    title: cred.title,
    issuedAt: cred.issuedAt,
    issuedDate: formatUtcDate(cred.issuedAt),
    expiresAt: cred.expiresAt,
    expiryDate: cred.expiresAt > 0 ? formatUtcDate(cred.expiresAt) : null,
  };
}

export function HolderPage() {
  const { client } = useChain();
  const { t, lang } = useI18n();

  const [matricule, setMatricule] = useState('');
  const [salt, setSalt] = useState('');
  const [matriculeTouched, setMatriculeTouched] = useState(false);
  const [saltTouched, setSaltTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [draggingReceipt, setDraggingReceipt] = useState(false);
  const [receiptLoaded, setReceiptLoaded] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [rpcError, setRpcError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [lastLookup, setLastLookup] = useState<{ matricule: string; salt: string } | null>(null);
  const [items, setItems] = useState<HolderCredentialEntry[]>([]);
  const [selectedReceipt, setSelectedReceipt] = useState<CredentialReceipt | null>(null);

  const modalRef = useRef<HTMLDivElement | null>(null);
  const receiptCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);
  const ReceiptIcon = ICONS.receipt_long;
  const CloseIcon = ICONS.close;
  const UploadIcon = ICONS.upload_file;
  const LockIcon = ICONS.lock;
  const CheckIcon = ICONS.check_circle;

  useModalFocusTrap({
    open: selectedReceipt !== null,
    panelRef: modalRef,
    onClose: () => setSelectedReceipt(null),
    fallbackFocusRef: receiptCloseButtonRef,
    preferFirstInput: false,
  });

  const cleanedSalt = cleanSaltInput(salt);
  const rawMatriculeError = validateMatricule(matricule, { required: true }, t);
  const rawSaltError = validateSalt(salt, { required: true }, t);
  const visibleMatriculeError =
    matriculeTouched || submitAttempted ? rawMatriculeError : null;
  const visibleSaltError = saltTouched || submitAttempted ? rawSaltError : null;
  const hasRequiredError = rawMatriculeError !== null || rawSaltError !== null;

  async function executeLookup(cleanMatricule: string, cleanSalt: string) {
    setRpcError(null);
    setLastLookup({ matricule: cleanMatricule, salt: cleanSalt });
    setLoading(true);

    try {
      const holderRef = computeHolderRef(cleanMatricule, cleanSalt);
      const hashes = await client.getByHolderRef(holderRef);
      const results = await Promise.all(hashes.map((docHash) => client.verify(docHash)));

      const validEntries: HolderCredentialEntry[] = results
        .filter((res) => res.credential !== null)
        .sort((a, b) => {
          const issuedDiff = (b.credential?.issuedAt ?? 0) - (a.credential?.issuedAt ?? 0);
          if (issuedDiff !== 0) return issuedDiff;
          return (b.credential?.serial ?? 0) - (a.credential?.serial ?? 0);
        })
        .map((res) => {
          const cred = res.credential!;
          return {
            verifyResult: res,
            serialFormatted: formatSerial(cred.serial, cred.issuedAt),
            issueDateFormatted: formatUtcDate(cred.issuedAt),
          };
        });

      setItems(validEntries);
      setHasSearched(true);
    } catch (err: unknown) {
      setRpcError(getErrorMessage(err, lang));
      setHasSearched(false);
    } finally {
      setLoading(false);
    }
  }

  async function handleReceiptFile(file: File | undefined) {
    if (!file || loading) return;
    setReceiptError(null);
    try {
      const parsed = await readStudentReceiptFile(file);
      setMatricule(parsed.matricule);
      setSalt(parsed.salt);
      setMatriculeTouched(false);
      setSaltTouched(false);
      setSubmitAttempted(false);
      setReceiptLoaded(true);
      await executeLookup(parsed.matricule, parsed.salt);
    } catch (err: unknown) {
      setReceiptLoaded(false);
      setReceiptError(getReceiptParseErrorMessage(err, t));
    }
  }

  function handleReceiptDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDraggingReceipt(false);
    void handleReceiptFile(event.dataTransfer.files[0]);
  }

  async function handleLookup(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    setSubmitAttempted(true);

    if (rawMatriculeError !== null || rawSaltError !== null) {
      return;
    }

    await executeLookup(matricule.trim(), cleanedSalt);
  }

  return (
    <PageContainer variant="narrow" className="gap-gutter-xl">
      <div className="no-print flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          {t.pages.holderTitle}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {t.pages.holderSubtitle}
        </p>
      </div>

      {/* Primary Action: Upload Receipt JSON locally */}
      <section
        aria-label={t.holder.uploadHeading}
        className="no-print flex flex-col gap-gutter-md"
      >
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!loading) setDraggingReceipt(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDraggingReceipt(false);
          }}
          onDrop={handleReceiptDrop}
          className={`rounded-DEFAULT border-2 border-dashed p-gutter-xl text-center flex flex-col items-center gap-gutter-md transition-colors duration-state-change ease-state-change ${
            draggingReceipt
              ? 'border-light-primary bg-light-secondary-container/30'
              : 'border-light-outline bg-light-surface-container-lowest'
          }`}
        >
          <input
            ref={receiptInputRef}
            type="file"
            accept=".json,application/json"
            aria-label={t.holder.uploadButton}
            className="sr-only"
            disabled={loading}
            onChange={(e) => {
              void handleReceiptFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            disabled={loading}
            onClick={() => receiptInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-gutter-sm min-h-[44px] px-gutter-xl py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            <UploadIcon className="w-5 h-5" aria-hidden="true" />
            <span>{t.holder.uploadButton}</span>
          </button>

          <p className="font-body text-body-md text-light-on-surface-variant">
            {t.holder.uploadHint}
          </p>
        </div>

        <div className="flex items-center justify-center gap-gutter-sm text-light-on-surface-variant">
          <LockIcon className="w-[18px] h-[18px] text-light-primary shrink-0" aria-hidden="true" />
          <p className="font-body text-body-md">{t.holder.uploadPrivacyNote}</p>
        </div>

        {receiptLoaded && !receiptError && (
          <div
            role="status"
            className="flex items-center gap-gutter-sm p-gutter-md rounded-DEFAULT bg-valid-container text-on-valid-container border border-valid"
          >
            <CheckIcon className="w-5 h-5 text-valid shrink-0" aria-hidden="true" />
            <p className="font-body text-body-md font-semibold">
              {t.holder.receiptLoadedNotice}
            </p>
          </div>
        )}

        {receiptError && <AlertBanner message={receiptError} />}
      </section>

      <div className="no-print flex items-center gap-gutter-md">
        <div className="h-px flex-1 bg-light-outline-variant" />
        <span className="font-label text-label-md text-light-on-surface-variant">
          {t.holder.dividerOr}
        </span>
        <div className="h-px flex-1 bg-light-outline-variant" />
      </div>

      {/* Secondary Action: Manual Entry */}
      <form
        onSubmit={(e) => void handleLookup(e)}
        noValidate
        className="no-print rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-md"
      >
        <h2 className="font-title text-title-md text-light-on-surface">
          {t.holder.manualHeading}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-start">
          <FormField
            label={t.holder.matriculeLabel}
            requirement="required"
            hint={t.validation.matriculeHint}
            error={visibleMatriculeError}
            validMessage={rawMatriculeError === null ? t.form.validField : null}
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
                value={matricule}
                placeholder={t.holder.matriculePlaceholder}
                onChange={(e) => {
                  setMatricule(e.target.value);
                  setReceiptLoaded(false);
                }}
                onBlur={() => setMatriculeTouched(true)}
                className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm font-mono text-mono-md border tabular-nums ${getFieldBorderClasses(
                  { invalid, warning, valid }
                )}`}
              />
            )}
          </FormField>

          <FormField
            label={t.holder.saltLabel}
            requirement="required"
            hint={t.validation.existingSaltHint}
            headerRight={
              <span
                data-testid="holder-salt-counter"
                dir="ltr"
                className={`font-mono text-mono-sm tabular-nums ${
                  cleanedSalt.length > SALT_CHARS
                    ? 'text-revoked font-semibold'
                    : 'text-light-on-surface-variant'
                }`}
              >
                {cleanedSalt.length} / {SALT_CHARS}
              </span>
            }
            error={visibleSaltError}
            validMessage={rawSaltError === null ? t.form.validField : null}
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
                value={salt}
                placeholder={t.holder.saltPlaceholder}
                onChange={(e) => {
                  setSalt(cleanSaltInput(e.target.value));
                  setReceiptLoaded(false);
                }}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text');
                  if (pasted) {
                    e.preventDefault();
                    setSalt(cleanSaltInput(pasted));
                    setReceiptLoaded(false);
                  }
                }}
                onBlur={() => setSaltTouched(true)}
                className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm font-mono text-mono-md border tabular-nums ${getFieldBorderClasses(
                  { invalid, warning, valid }
                )}`}
              />
            )}
          </FormField>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
          {!loading && hasRequiredError && (
            <p className="flex-1 min-w-[200px] font-body text-label-md text-light-on-surface-variant">
              {t.holder.disabledLookupHint}
            </p>
          )}
          <button
            type="submit"
            disabled={loading || hasRequiredError}
            className="min-h-[44px] px-gutter-xl py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            {t.holder.lookupButton}
          </button>
        </div>
      </form>

      {rpcError && (
        <AlertBanner
          className="no-print"
          message={rpcError}
          onRetry={
            lastLookup
              ? () => void executeLookup(lastLookup.matricule, lastLookup.salt)
              : undefined
          }
          retryLabel={t.verify.tryAgain}
        />
      )}

      {loading && (
        <div className="no-print flex flex-col gap-gutter-md">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {!loading && hasSearched && items.length === 0 && (
        <div className="no-print">
          <EmptyState
            icon={ICONS.help_outline}
            title={t.holder.emptyTitle}
            description={t.holder.emptyBody}
          />
        </div>
      )}

      {!loading && hasSearched && items.length > 0 && (
        <section className="no-print flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-lg text-light-on-surface">
            {t.holder.recordedCount.replace('{{count}}', String(items.length))}
          </h2>

          <div className="flex flex-col divide-y divide-light-outline-variant rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest">
            {items.map((entry) => {
              const cred = entry.verifyResult.credential!;
              return (
                <article
                  key={cred.docHash}
                  className="p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md"
                >
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <StatusBadge
                        kind={credentialStatusToBadgeKind(entry.verifyResult.status)}
                      />
                      <span
                        dir="ltr"
                        className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums"
                      >
                        {entry.serialFormatted}
                      </span>
                    </div>

                    <h3 className="font-headline text-headline-md text-light-on-surface">
                      {cred.title}
                    </h3>

                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {entry.verifyResult.issuerName || cred.issuer} ·{' '}
                      <span dir="ltr" className="font-mono text-mono-sm tabular-nums">
                        {entry.issueDateFormatted}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedReceipt(buildReceiptFromVerifyResult(entry.verifyResult))
                    }
                    className="inline-flex items-center gap-gutter-xs min-h-[40px] px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                  >
                    <ReceiptIcon className="w-[18px] h-[18px]" aria-hidden="true" />
                    <span>{t.holder.viewReceipt}</span>
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {selectedReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-light-on-surface/40 p-gutter-md sm:py-gutter-xl overflow-y-auto print:static print:bg-transparent print:p-0"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedReceipt(null);
            }
          }}
        >
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-label={t.holder.receiptModalTitle}
            tabIndex={-1}
            className="max-w-2xl w-full flex flex-col gap-gutter-sm focus:outline-none print:max-w-none"
          >
            <div className="no-print flex items-center justify-between gap-gutter-sm px-gutter-xs">
              <p className="font-body text-label-md text-light-surface bg-light-on-surface/75 px-gutter-sm py-1 rounded-sm">
                {t.holder.receiptPrivacyNote}
              </p>
              <button
                ref={receiptCloseButtonRef}
                type="button"
                onClick={() => setSelectedReceipt(null)}
                aria-label={t.common.close}
                className="shrink-0 p-2 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
              >
                <CloseIcon className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <ReceiptCard receipt={selectedReceipt} />
          </div>
        </div>
      )}
    </PageContainer>
  );
}
