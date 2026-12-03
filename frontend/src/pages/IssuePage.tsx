import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { AlertBanner } from '../components/AlertBanner';
import { ConfirmModal } from '../components/ConfirmModal';
import { CopyableHash, shortenHex } from '../components/CopyableHash';
import { formatUtcDate } from '../components/CredentialDetails';
import { EmptyState } from '../components/EmptyState';
import { FileDropZone } from '../components/FileDropZone';
import { FormField, getFieldBorderClasses } from '../components/FormField';
import { PageContainer } from '../components/PageContainer';
import { downloadReceiptsJson, ReceiptCard } from '../components/ReceiptCard';
import { Skeleton } from '../components/Skeleton';
import {
  credentialStatusToBadgeKind,
  StatusBadge,
} from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useChain } from '../context/ChainContext';
import { useI18n } from '../i18n';
import { getErrorMessage } from '../lib/errors';
import {
  getIssuerCredentials,
  InstitutionCredentialItem,
  invalidateEventsCache,
} from '../lib/events';
import {
  computeHolderRef,
  generateSalt,
  hashFile,
  ZERO_BYTES32,
} from '../lib/hash';
import { ICONS } from '../lib/icons';
import {
  getReceiptParseErrorMessage,
  readStudentReceiptFile,
} from '../lib/receipt';
import { formatSerial } from '../lib/serial';
import {
  cleanSaltInput,
  getUtf8ByteLength,
  MAX_REVOKE_REASON_CHARS,
  parseExpiryDateSeconds,
  SALT_CHARS,
  validateExpiryDate,
  validateMatricule,
  validatePublicTitle,
  validateRevokeReason,
  validateSalt,
} from '../lib/validation';
import {
  CredentialReceipt,
  CredentialStatus,
  CredentialType,
  IssueCredentialParams,
  MAX_BATCH,
  MAX_TITLE_BYTES,
} from '../types/credential';

type IssueMode = 'single' | 'batch';

type BatchItemStatus = 'hashing' | 'ready' | 'duplicate' | 'error';

interface BatchQueueItem {
  id: string;
  fileName: string;
  docHash: string | null;
  title: string;
  credType: CredentialType;
  status: BatchItemStatus;
  onChainDuplicate: boolean;
}

export { getUtf8ByteLength };

function defaultTitleFromFilename(fileName: string, fallbackTitle: string): string {
  const withoutExt = fileName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
  if (!withoutExt) return fallbackTitle;
  let result = '';
  for (const ch of withoutExt) {
    if (getUtf8ByteLength(result + ch) > MAX_TITLE_BYTES) break;
    result += ch;
  }
  return result.trim() || fallbackTitle;
}

function recomputeBatchStatuses(items: BatchQueueItem[]): BatchQueueItem[] {
  const seenHashes = new Set<string>();
  return items.map((item) => {
    if (!item.docHash) {
      return { ...item, status: item.status === 'error' ? 'error' : 'hashing' };
    }
    const duplicateInQueue = seenHashes.has(item.docHash);
    seenHashes.add(item.docHash);

    if (item.onChainDuplicate || duplicateInQueue) {
      return { ...item, status: 'duplicate' };
    }

    const bytes = getUtf8ByteLength(item.title);
    if (!item.title.trim() || bytes > MAX_TITLE_BYTES) {
      return { ...item, status: 'error' };
    }

    return { ...item, status: 'ready' };
  });
}

export function IssuePage() {
  const { client, account, issuerName } = useChain();
  const { t, lang } = useI18n();
  const { showToast } = useToast();

  const [mode, setMode] = useState<IssueMode>('single');

  // Single-mode form state
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    docHash: string;
  } | null>(null);
  const [credType, setCredType] = useState<CredentialType>(CredentialType.Course);
  const [noExpiry, setNoExpiry] = useState(true);
  const [expiryDateInput, setExpiryDateInput] = useState('');
  const [title, setTitle] = useState('');
  const [studentMode, setStudentMode] = useState<'new' | 'existing'>('new');
  const [matricule, setMatricule] = useState('');
  const [salt, setSalt] = useState<string>(() => generateSalt());
  const [existingSalt, setExistingSalt] = useState('');
  const [existingReceiptLoaded, setExistingReceiptLoaded] = useState(false);
  const [existingReceiptError, setExistingReceiptError] = useState<string | null>(null);
  const [expiryTouched, setExpiryTouched] = useState(false);
  const [titleTouched, setTitleTouched] = useState(false);
  const [matriculeTouched, setMatriculeTouched] = useState(false);
  const [existingSaltTouched, setExistingSaltTouched] = useState(false);
  const [singleSubmitAttempted, setSingleSubmitAttempted] = useState(false);
  const [newSaltCopied, setNewSaltCopied] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const existingReceiptInputRef = useRef<HTMLInputElement | null>(null);

  // Batch-mode state
  const [batchItems, setBatchItems] = useState<BatchQueueItem[]>([]);
  const [batchDefaultType, setBatchDefaultType] = useState<CredentialType>(
    CredentialType.Course
  );
  const [batchNoExpiry, setBatchNoExpiry] = useState(true);
  const [batchExpiryInput, setBatchExpiryInput] = useState('');
  const [batchExpiryTouched, setBatchExpiryTouched] = useState(false);
  const [batchSubmitAttempted, setBatchSubmitAttempted] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchReceipts, setBatchReceipts] = useState<CredentialReceipt[] | null>(null);

  // Transaction pending & receipt state
  const [submitting, setSubmitting] = useState(false);
  const [pendingTxHash, setPendingTxHash] = useState<string | null>(null);
  const [issuedReceipt, setIssuedReceipt] = useState<CredentialReceipt | null>(null);

  // Institution credentials table & revoke modal
  const [tableItems, setTableItems] = useState<InstitutionCredentialItem[]>([]);
  const [tableLoading, setTableLoading] = useState(true);
  const [tableError, setTableError] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<InstitutionCredentialItem | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revokeReasonTouched, setRevokeReasonTouched] = useState(false);
  const [revokeSubmitAttempted, setRevokeSubmitAttempted] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);

  const EditIcon = ICONS.edit_document;
  const SpinnerIcon = ICONS.progress_activity;
  const CloseIcon = ICONS.close;
  const DownloadIcon = ICONS.download;
  const VerifiedIcon = ICONS.verified;
  const UploadIcon = ICONS.upload_file;
  const CopyIcon = ICONS.content_copy;
  const CheckIcon = ICONS.check_circle;
  const ClockIcon = ICONS.schedule;
  const CopiedIcon = ICONS.copied_check;

  // Derived validation for Single mode
  const titleValidation = validatePublicTitle(title, t);
  const titleOverLimit = titleValidation.bytes > MAX_TITLE_BYTES;
  const rawExpiryError = validateExpiryDate(expiryDateInput, noExpiry, t);
  const cleanExistingSalt = cleanSaltInput(existingSalt);
  const matriculeNeedsValue = studentMode === 'existing' && cleanExistingSalt.length > 0;
  const existingSaltNeedsValue = studentMode === 'existing' && matricule.trim().length > 0;
  const rawMatriculeError = validateMatricule(
    matricule,
    { required: matriculeNeedsValue },
    t
  );
  const rawExistingSaltError = validateSalt(
    existingSalt,
    { required: existingSaltNeedsValue },
    t
  );

  const visibleExpiryError =
    !noExpiry && (expiryTouched || singleSubmitAttempted) ? rawExpiryError : null;
  const visibleTitleError =
    titleTouched || singleSubmitAttempted ? titleValidation.error : null;
  const visibleTitleWarning =
    visibleTitleError === null ? titleValidation.warning : null;
  const visibleMatriculeError =
    matriculeTouched || singleSubmitAttempted ? rawMatriculeError : null;
  const visibleExistingSaltError =
    studentMode === 'existing' && (existingSaltTouched || singleSubmitAttempted)
      ? rawExistingSaltError
      : null;

  const hasSingleRequiredError =
    selectedFile === null ||
    titleValidation.error !== null ||
    rawExpiryError !== null;

  // Derived validation for Batch mode & Revoke modal
  const rawBatchExpiryError = validateExpiryDate(batchExpiryInput, batchNoExpiry, t);
  const visibleBatchExpiryError =
    !batchNoExpiry && (batchExpiryTouched || batchSubmitAttempted)
      ? rawBatchExpiryError
      : null;
  const hasBatchRequiredError =
    batchItems.length === 0 || rawBatchExpiryError !== null;

  const rawRevokeReasonError = validateRevokeReason(revokeReason, t);
  const visibleRevokeReasonError =
    revokeReasonTouched || revokeSubmitAttempted ? rawRevokeReasonError : null;

  const loadInstitutionTable = useCallback(
    async (forceRefresh = false) => {
      if (!account) {
        setTableItems([]);
        setTableError(null);
        setTableLoading(false);
        return;
      }
      setTableLoading(true);
      setTableError(null);
      try {
        const list = await getIssuerCredentials(client, account, forceRefresh);
        setTableItems(list);
      } catch (err: unknown) {
        setTableError(getErrorMessage(err, lang));
      } finally {
        setTableLoading(false);
      }
    },
    [client, account, lang]
  );

  useEffect(() => {
    void loadInstitutionTable(false);
  }, [loadInstitutionTable]);

  async function handleSingleFileAccepted(files: File[]) {
    const file = files[0];
    if (!file) return;
    setFormError(null);
    try {
      const docHash = await hashFile(file);
      setSelectedFile({ name: file.name, docHash });
      if (!title.trim()) {
        setTitle(defaultTitleFromFilename(file.name, t.issue.defaultFilenameTitle));
      }
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, lang));
    }
  }

  async function handleCopyNewSalt() {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(salt);
      }
      setNewSaltCopied(true);
      showToast('success', t.common.copied);
      window.setTimeout(() => setNewSaltCopied(false), 1800);
    } catch {
      showToast('error', t.common.copy);
    }
  }

  async function handleSingleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSingleSubmitAttempted(true);

    if (!selectedFile) {
      setFormError(t.issue.errors.noFile);
      return;
    }

    if (titleValidation.error !== null || rawExpiryError !== null) {
      return;
    }

    if (rawMatriculeError !== null) {
      return;
    }

    if (studentMode === 'existing' && rawExistingSaltError !== null) {
      return;
    }

    const trimmedTitle = title.trim();
    const expiresAt = noExpiry ? 0 : (parseExpiryDateSeconds(expiryDateInput) ?? 0);
    const trimmedMatricule = matricule.trim();
    const effectiveSalt = studentMode === 'existing' ? cleanExistingSalt : salt;

    const holderRef = trimmedMatricule
      ? computeHolderRef(trimmedMatricule, effectiveSalt)
      : ZERO_BYTES32;

    setFormError(null);
    setSubmitting(true);
    setPendingTxHash(null);

    try {
      const tx = await client.issueCredential({
        docHash: selectedFile.docHash,
        credType,
        expiresAt,
        holderRef,
        title: trimmedTitle,
      });
      setPendingTxHash(tx.hash);

      const serialNum = await tx.wait();
      const verified = await client.verify(selectedFile.docHash);
      const issuedAt = verified.credential?.issuedAt ?? Math.floor(Date.now() / 1000);
      const formattedSerial = formatSerial(serialNum, issuedAt);

      const receipt: CredentialReceipt = {
        version: '1.0',
        serial: formattedSerial,
        rawSerial: serialNum,
        docHash: selectedFile.docHash,
        issuerAddress: account ?? verified.credential?.issuer ?? '',
        issuerName: verified.issuerName || issuerName,
        credType,
        title: trimmedTitle,
        issuedAt,
        issuedDate: formatUtcDate(issuedAt),
        expiresAt,
        expiryDate: expiresAt > 0 ? formatUtcDate(expiresAt) : null,
        transactionHash: tx.hash,
        ...(trimmedMatricule
          ? {
              matricule: trimmedMatricule,
              salt: effectiveSalt,
              note: t.receipt.keepSaltWarning,
            }
          : {}),
      };

      invalidateEventsCache(client);
      await loadInstitutionTable(true);
      setIssuedReceipt(receipt);
      showToast('success', t.issue.issuedSuccessToast);
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
      setPendingTxHash(null);
    }
  }

  async function handleExistingReceiptSelected(file: File | undefined) {
    if (!file) return;
    setExistingReceiptError(null);
    setFormError(null);
    try {
      const parsed = await readStudentReceiptFile(file);
      setMatricule(parsed.matricule);
      setExistingSalt(parsed.salt);
      setExistingReceiptLoaded(true);
    } catch (err: unknown) {
      setExistingReceiptLoaded(false);
      setExistingReceiptError(getReceiptParseErrorMessage(err, t));
    }
  }

  function handleIssueAnother() {
    setSelectedFile(null);
    setTitle('');
    setNoExpiry(true);
    setExpiryDateInput('');
    setStudentMode('new');
    setMatricule('');
    setSalt(generateSalt());
    setExistingSalt('');
    setExistingReceiptLoaded(false);
    setExistingReceiptError(null);
    setExpiryTouched(false);
    setTitleTouched(false);
    setMatriculeTouched(false);
    setExistingSaltTouched(false);
    setSingleSubmitAttempted(false);
    setNewSaltCopied(false);
    setFormError(null);
    setIssuedReceipt(null);
  }

  async function handleBatchFilesAccepted(files: File[]) {
    setBatchError(null);
    if (batchItems.length + files.length > MAX_BATCH) {
      setBatchError(t.issue.errors.batchLimit);
      return;
    }

    const added: BatchQueueItem[] = files.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      fileName: file.name,
      docHash: null,
      title: defaultTitleFromFilename(file.name, t.issue.defaultFilenameTitle),
      credType: batchDefaultType,
      status: 'hashing',
      onChainDuplicate: false,
    }));

    setBatchItems((prev) => recomputeBatchStatuses([...prev, ...added]));

    await Promise.all(
      files.map(async (file, idx) => {
        const targetId = added[idx].id;
        try {
          const docHash = await hashFile(file);
          const verifyRes = await client.verify(docHash);
          const onChainDuplicate = verifyRes.status !== CredentialStatus.NotFound;

          setBatchItems((prev) =>
            recomputeBatchStatuses(
              prev.map((item) =>
                item.id === targetId
                  ? { ...item, docHash, onChainDuplicate }
                  : item
              )
            )
          );
        } catch {
          setBatchItems((prev) =>
            recomputeBatchStatuses(
              prev.map((item) =>
                item.id === targetId ? { ...item, status: 'error' } : item
              )
            )
          );
        }
      })
    );
  }

  function updateBatchItem(
    id: string,
    patch: Partial<Pick<BatchQueueItem, 'title' | 'credType'>>
  ) {
    setBatchError(null);
    setBatchItems((prev) =>
      recomputeBatchStatuses(
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      )
    );
  }

  function removeBatchItem(id: string) {
    setBatchError(null);
    setBatchItems((prev) =>
      recomputeBatchStatuses(prev.filter((item) => item.id !== id))
    );
  }

  function applyDefaultTypeToBatch() {
    setBatchItems((prev) =>
      recomputeBatchStatuses(
        prev.map((item) => ({ ...item, credType: batchDefaultType }))
      )
    );
  }

  async function handleBatchSubmit() {
    if (submitting) return;
    setBatchSubmitAttempted(true);
    if (batchItems.length === 0) {
      setBatchError(t.issue.errors.batchEmpty);
      return;
    }
    if (batchItems.length > MAX_BATCH) {
      setBatchError(t.issue.errors.batchLimit);
      return;
    }
    if (batchItems.some((item) => item.status === 'duplicate')) {
      setBatchError(t.issue.errors.batchHasDuplicates);
      return;
    }
    if (batchItems.some((item) => item.status !== 'ready' || !item.docHash)) {
      setBatchError(t.issue.errors.batchHasErrors);
      return;
    }

    if (rawBatchExpiryError !== null) {
      return;
    }

    const expiresAt = batchNoExpiry ? 0 : (parseExpiryDateSeconds(batchExpiryInput) ?? 0);

    const paramsList: IssueCredentialParams[] = batchItems.map((item) => ({
      docHash: item.docHash ?? ZERO_BYTES32,
      credType: item.credType,
      expiresAt,
      holderRef: ZERO_BYTES32,
      title: item.title.trim(),
    }));

    setBatchError(null);
    setSubmitting(true);
    setPendingTxHash(null);

    try {
      const tx = await client.issueBatch(paramsList);
      setPendingTxHash(tx.hash);

      const serials = await tx.wait();
      const nowSec = Math.floor(Date.now() / 1000);

      const receipts: CredentialReceipt[] = await Promise.all(
        paramsList.map(async (item, index) => {
          const serialNum = serials[index] ?? 0;
          const verified = await client.verify(item.docHash);
          const issuedAt = verified.credential?.issuedAt ?? nowSec;
          return {
            version: '1.0',
            serial: formatSerial(serialNum, issuedAt),
            rawSerial: serialNum,
            docHash: item.docHash,
            issuerAddress: account ?? verified.credential?.issuer ?? '',
            issuerName: verified.issuerName || issuerName,
            credType: item.credType,
            title: item.title,
            issuedAt,
            issuedDate: formatUtcDate(issuedAt),
            expiresAt: item.expiresAt,
            expiryDate: item.expiresAt > 0 ? formatUtcDate(item.expiresAt) : null,
            transactionHash: tx.hash,
          };
        })
      );

      invalidateEventsCache(client);
      await loadInstitutionTable(true);
      setBatchReceipts(receipts);
      showToast('success', t.issue.issuedSuccessToast);
    } catch (err: unknown) {
      setBatchError(getErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
      setPendingTxHash(null);
    }
  }

  async function handleConfirmRevoke() {
    if (!revokeTarget || revoking) return;
    setRevokeSubmitAttempted(true);
    if (rawRevokeReasonError !== null) {
      return;
    }
    const cleanReason = revokeReason.trim();

    setRevokeError(null);
    setRevoking(true);
    try {
      const tx = await client.revokeCredential(revokeTarget.docHash, cleanReason);
      await tx.wait();
      invalidateEventsCache(client);
      await loadInstitutionTable(true);
      setRevokeTarget(null);
      setRevokeReason('');
      setRevokeReasonTouched(false);
      setRevokeSubmitAttempted(false);
      showToast('success', t.issue.revokeModal.successToast);
    } catch (err: unknown) {
      setRevokeError(getErrorMessage(err, lang));
    } finally {
      setRevoking(false);
    }
  }

  const singleSelectedSummary = selectedFile
    ? `${selectedFile.name} · SHA-256: ${shortenHex(selectedFile.docHash)}`
    : null;

  const modeToggle = (
    <div className="inline-flex rounded-sm border border-light-outline-variant bg-light-surface-container-low p-0.5">
      <button
        type="button"
        disabled={submitting}
        aria-pressed={mode === 'single'}
        onClick={() => {
          setMode('single');
          setBatchReceipts(null);
        }}
        className={`px-gutter-sm py-1 rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${
          mode === 'single'
            ? 'bg-light-primary text-light-on-primary'
            : 'text-light-on-surface-variant hover:bg-light-surface-container'
        }`}
      >
        {t.issue.singleMode}
      </button>
      <button
        type="button"
        disabled={submitting}
        aria-pressed={mode === 'batch'}
        onClick={() => {
          setMode('batch');
          setIssuedReceipt(null);
        }}
        className={`px-gutter-sm py-1 rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${
          mode === 'batch'
            ? 'bg-light-primary text-light-on-primary'
            : 'text-light-on-surface-variant hover:bg-light-surface-container'
        }`}
      >
        {t.issue.batchMode}
      </button>
    </div>
  );

  return (
    <PageContainer variant="wide" className="gap-gutter-xl">
      <div className="no-print">
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          {t.pages.issueTitle}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {issuerName || (account ? shortenHex(account) : t.pages.issueSubtitle)}
        </p>
      </div>

      {/* PENDING STATE */}
      {submitting && (
        <section
          aria-busy="true"
          className="no-print max-w-xl mx-auto w-full rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl text-center flex flex-col items-center gap-gutter-md"
        >
          <div className="w-14 h-14 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary">
            <SpinnerIcon className="w-8 h-8 animate-spin" aria-hidden="true" />
          </div>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            {t.issue.waitingTitle}
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {t.issue.waitingBody}
          </p>
          {pendingTxHash && (
            <div className="flex items-center gap-gutter-xs pt-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">
                {t.issue.txHashLabel}:
              </span>
              <CopyableHash value={pendingTxHash} />
            </div>
          )}
        </section>
      )}

      {/* SINGLE RECEIPT */}
      {!submitting && mode === 'single' && issuedReceipt && (
        <section className="max-w-2xl mx-auto w-full flex flex-col gap-gutter-md">
          <ReceiptCard receipt={issuedReceipt} />
          <div className="no-print flex justify-start">
            <button
              type="button"
              onClick={handleIssueAnother}
              className="min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
            >
              {t.issue.issueAnother}
            </button>
          </div>
        </section>
      )}

      {/* SINGLE FORM */}
      {!submitting && mode === 'single' && !issuedReceipt && (
        <section className="no-print grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
          <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
            <div className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex flex-wrap items-center gap-gutter-xs">
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    {t.issue.stepChoosePdf}
                  </h2>
                  <span className="px-1.5 py-0.5 rounded-sm bg-light-surface-container text-light-on-surface-variant font-label text-xs">
                    {t.form.required}
                  </span>
                </div>
                {modeToggle}
              </div>
              <FileDropZone
                compact
                selectedSummary={singleSelectedSummary}
                onFilesAccepted={(files) => void handleSingleFileAccepted(files)}
              />
              {selectedFile && (
                <p className="inline-flex items-center gap-1.5 font-body text-label-md text-valid">
                  <CheckIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.form.validField}</span>
                </p>
              )}
            </div>

            <form
              onSubmit={(e) => void handleSingleSubmit(e)}
              noValidate
              className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-lg"
            >
              <h2 className="font-title text-title-lg text-light-on-surface">
                {t.issue.stepDetails}
              </h2>

              {/* Required fields first */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-start">
                <FormField
                  label={t.issue.credTypeLabel}
                  requirement="required"
                  hint={t.validation.credTypeHint}
                  validMessage={t.form.validField}
                >
                  {({ id, describedBy, invalid, warning, valid }) => (
                    <select
                      id={id}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      value={credType}
                      onChange={(e) =>
                        setCredType(Number(e.target.value) as CredentialType)
                      }
                      className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm text-body-md border ${getFieldBorderClasses(
                        { invalid, warning, valid }
                      )}`}
                    >
                      <option value={CredentialType.Course}>
                        {t.credentialTypes.course}
                      </option>
                      <option value={CredentialType.Award}>
                        {t.credentialTypes.award}
                      </option>
                      <option value={CredentialType.Internship}>
                        {t.credentialTypes.internship}
                      </option>
                      <option value={CredentialType.Project}>
                        {t.credentialTypes.project}
                      </option>
                    </select>
                  )}
                </FormField>

                <FormField
                  label={t.issue.expiryDateLabel}
                  requirement="required"
                  hint={t.validation.expiryHint}
                  headerRight={
                    <label className="inline-flex items-center gap-gutter-xs text-label-md text-light-on-surface-variant cursor-pointer">
                      <input
                        type="checkbox"
                        checked={noExpiry}
                        onChange={(e) => {
                          setNoExpiry(e.target.checked);
                          if (e.target.checked) {
                            setExpiryTouched(false);
                            setFormError(null);
                          }
                        }}
                        className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
                      />
                      <span>{t.issue.noExpiry}</span>
                    </label>
                  }
                  error={visibleExpiryError}
                  validMessage={
                    noExpiry
                      ? t.validation.expiryNoExpirySet
                      : rawExpiryError === null
                        ? t.form.validField
                        : null
                  }
                >
                  {({ id, describedBy, invalid, warning, valid }) => (
                    <input
                      id={id}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      type="date"
                      dir="ltr"
                      autoComplete="off"
                      disabled={noExpiry}
                      value={expiryDateInput}
                      placeholder="YYYY-MM-DD"
                      onChange={(e) => {
                        setExpiryDateInput(e.target.value);
                        setFormError(null);
                      }}
                      onBlur={() => {
                        if (!noExpiry) setExpiryTouched(true);
                      }}
                      className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm font-mono text-mono-md border tabular-nums ${getFieldBorderClasses(
                        { invalid, warning, valid, disabled: noExpiry }
                      )}`}
                    />
                  )}
                </FormField>
              </div>

              <FormField
                label={t.issue.titleLabel}
                requirement="required"
                hint={t.validation.titleHint}
                headerRight={
                  <span
                    data-testid="title-byte-counter"
                    dir="ltr"
                    className={`font-mono text-mono-sm tabular-nums ${
                      titleOverLimit
                        ? 'text-revoked font-semibold'
                        : titleValidation.warning !== null
                          ? 'text-expired font-semibold'
                          : 'text-light-on-surface-variant'
                    }`}
                  >
                    {titleValidation.bytes} / {MAX_TITLE_BYTES} {t.issue.bytesLabel}
                  </span>
                }
                error={visibleTitleError}
                warning={visibleTitleWarning}
                validMessage={
                  titleValidation.error === null && titleValidation.warning === null
                    ? t.form.validField
                    : null
                }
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
                    value={title}
                    placeholder={t.issue.titlePlaceholder}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setFormError(null);
                    }}
                    onBlur={() => setTitleTouched(true)}
                    className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm text-body-md border ${getFieldBorderClasses(
                      { invalid, warning, valid }
                    )}`}
                  />
                )}
              </FormField>

              {/* Optional section */}
              <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <span className="px-1.5 py-0.5 rounded-sm border border-light-outline-variant text-light-on-surface-variant font-label text-xs">
                      {t.form.optionalSection}
                    </span>
                    <h3 className="font-title text-title-md text-light-on-surface">
                      {t.issue.studentRefHeading}
                    </h3>
                  </div>

                  <div className="inline-flex rounded-sm border border-light-outline-variant bg-light-surface-container-low p-0.5">
                    <button
                      type="button"
                      aria-pressed={studentMode === 'new'}
                      onClick={() => {
                        setStudentMode('new');
                        setExistingReceiptError(null);
                        setFormError(null);
                      }}
                      className={`px-gutter-sm py-1 rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${
                        studentMode === 'new'
                          ? 'bg-light-primary text-light-on-primary'
                          : 'text-light-on-surface-variant hover:bg-light-surface-container'
                      }`}
                    >
                      {t.issue.studentModeNew}
                    </button>
                    <button
                      type="button"
                      aria-pressed={studentMode === 'existing'}
                      onClick={() => {
                        setStudentMode('existing');
                        setFormError(null);
                      }}
                      className={`px-gutter-sm py-1 rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${
                        studentMode === 'existing'
                          ? 'bg-light-primary text-light-on-primary'
                          : 'text-light-on-surface-variant hover:bg-light-surface-container'
                      }`}
                    >
                      {t.issue.studentModeExisting}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                  <p className="font-body text-label-md text-light-on-surface-variant">
                    {t.issue.sameSaltHint}
                  </p>
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    {t.issue.storedAsHash}
                  </span>
                </div>

                {studentMode === 'existing' && (
                  <div className="flex flex-col gap-gutter-xs">
                    <input
                      ref={existingReceiptInputRef}
                      type="file"
                      accept=".json,application/json"
                      aria-label={t.issue.uploadPreviousReceipt}
                      className="sr-only"
                      onChange={(e) => {
                        void handleExistingReceiptSelected(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <button
                        type="button"
                        onClick={() => existingReceiptInputRef.current?.click()}
                        className="inline-flex items-center gap-gutter-xs min-h-[40px] px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-md hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                      >
                        <UploadIcon className="w-4 h-4 text-light-primary" aria-hidden="true" />
                        <span>{t.issue.uploadPreviousReceipt}</span>
                      </button>

                      {existingReceiptLoaded && !existingReceiptError && (
                        <span className="font-body text-label-md text-valid font-semibold">
                          {t.issue.existingReceiptLoaded}
                        </span>
                      )}
                    </div>

                    {existingReceiptError && (
                      <AlertBanner message={existingReceiptError} />
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-start">
                  <FormField
                    label={t.issue.matriculeLabel}
                    requirement="optional"
                    hint={t.validation.matriculeHint}
                    error={visibleMatriculeError}
                    validMessage={
                      matricule.trim().length > 0 && rawMatriculeError === null
                        ? t.form.validField
                        : null
                    }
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
                        placeholder={t.issue.matriculePlaceholder}
                        onChange={(e) => {
                          setMatricule(e.target.value);
                          setExistingReceiptLoaded(false);
                          setFormError(null);
                        }}
                        onBlur={() => setMatriculeTouched(true)}
                        className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm font-mono text-mono-md border tabular-nums ${getFieldBorderClasses(
                          { invalid, warning, valid }
                        )}`}
                      />
                    )}
                  </FormField>

                  {studentMode === 'new' ? (
                    <FormField
                      label={t.issue.saltLabel}
                      requirement="optional"
                      hint={t.validation.newSaltHint}
                      validMessage={
                        matricule.trim().length > 0 && rawMatriculeError === null
                          ? t.form.validField
                          : null
                      }
                    >
                      {({ id, describedBy }) => (
                        <div className="flex items-center gap-gutter-xs">
                          <input
                            id={id}
                            aria-describedby={describedBy}
                            type="text"
                            dir="ltr"
                            readOnly
                            autoComplete="off"
                            value={salt}
                            className="flex-1 min-w-0 min-h-[44px] px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low font-mono text-mono-sm text-light-on-surface-variant border border-light-outline-variant tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => void handleCopyNewSalt()}
                            aria-label={t.receipt.copySalt}
                            title={t.receipt.copySalt}
                            className="inline-flex items-center gap-1 min-h-[44px] px-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md shrink-0 whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                          >
                            {newSaltCopied ? (
                              <CopiedIcon className="w-4 h-4 text-valid" aria-hidden="true" />
                            ) : (
                              <CopyIcon className="w-4 h-4" aria-hidden="true" />
                            )}
                            <span>{newSaltCopied ? t.common.copied : t.common.copy}</span>
                          </button>
                        </div>
                      )}
                    </FormField>
                  ) : (
                    <FormField
                      label={t.issue.existingSaltLabel}
                      requirement="optional"
                      hint={t.validation.existingSaltHint}
                      headerRight={
                        <span
                          data-testid="existing-salt-counter"
                          dir="ltr"
                          className={`font-mono text-mono-sm tabular-nums ${
                            cleanExistingSalt.length > SALT_CHARS
                              ? 'text-revoked font-semibold'
                              : 'text-light-on-surface-variant'
                          }`}
                        >
                          {cleanExistingSalt.length} / {SALT_CHARS}
                        </span>
                      }
                      error={visibleExistingSaltError}
                      validMessage={
                        cleanExistingSalt.length > 0 && rawExistingSaltError === null
                          ? t.form.validField
                          : null
                      }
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
                          value={existingSalt}
                          placeholder={t.issue.existingSaltPlaceholder}
                          onChange={(e) => {
                            setExistingSalt(cleanSaltInput(e.target.value));
                            setExistingReceiptLoaded(false);
                            setFormError(null);
                          }}
                          onPaste={(e) => {
                            const pasted = e.clipboardData.getData('text');
                            if (pasted) {
                              e.preventDefault();
                              setExistingSalt(cleanSaltInput(pasted));
                              setExistingReceiptLoaded(false);
                              setFormError(null);
                            }
                          }}
                          onBlur={() => setExistingSaltTouched(true)}
                          className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm font-mono text-mono-sm border tabular-nums ${getFieldBorderClasses(
                            { invalid, warning, valid }
                          )}`}
                        />
                      )}
                    </FormField>
                  )}
                </div>
              </div>

              {formError && <AlertBanner message={formError} />}

              <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-md">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                  <div
                    aria-label={t.issue.checklistTitle}
                    className="rounded-sm border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex-1 flex flex-col gap-gutter-xs"
                  >
                    <p className="font-title text-title-md text-light-on-surface">
                      {t.issue.checklistTitle}
                    </p>
                    <ul className="flex flex-col gap-gutter-xs font-body text-label-md text-light-on-surface-variant">
                      <li className="inline-flex items-center gap-1.5">
                        {selectedFile ? (
                          <CheckIcon className="w-4 h-4 shrink-0 text-valid" aria-hidden="true" />
                        ) : (
                          <ClockIcon
                            className="w-4 h-4 shrink-0 text-light-on-surface-variant"
                            aria-hidden="true"
                          />
                        )}
                        <span className={selectedFile ? 'text-light-on-surface font-semibold' : undefined}>
                          {t.issue.checklistPdf}
                        </span>
                      </li>
                      <li className="inline-flex items-center gap-1.5">
                        {titleValidation.error === null ? (
                          <CheckIcon className="w-4 h-4 shrink-0 text-valid" aria-hidden="true" />
                        ) : (
                          <ClockIcon
                            className="w-4 h-4 shrink-0 text-light-on-surface-variant"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={
                            titleValidation.error === null
                              ? 'text-light-on-surface font-semibold'
                              : undefined
                          }
                        >
                          {t.issue.checklistTitleItem}
                        </span>
                      </li>
                      <li className="inline-flex items-center gap-1.5">
                        {rawExpiryError === null ? (
                          <CheckIcon className="w-4 h-4 shrink-0 text-valid" aria-hidden="true" />
                        ) : (
                          <ClockIcon
                            className="w-4 h-4 shrink-0 text-light-on-surface-variant"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={
                            rawExpiryError === null
                              ? 'text-light-on-surface font-semibold'
                              : undefined
                          }
                        >
                          {t.issue.checklistExpiry}
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="flex flex-col items-stretch sm:items-end gap-gutter-xs shrink-0 sm:max-w-[260px]">
                    <button
                      type="submit"
                      disabled={submitting || hasSingleRequiredError}
                      className="inline-flex items-center justify-center gap-gutter-sm min-h-[44px] px-gutter-xl py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                    >
                      <EditIcon className="w-5 h-5" aria-hidden="true" />
                      <span>{t.issue.confirmAndSign}</span>
                    </button>
                    {!submitting && hasSingleRequiredError && (
                      <p className="font-body text-label-md text-light-on-surface-variant sm:text-end">
                        {t.issue.submitDisabledHint}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </form>
          </div>

          <aside className="lg:col-span-4 flex flex-col gap-gutter-md">
            <div className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-low p-gutter-lg flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">
                {t.issue.whatBecomesPublicTitle}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {t.issue.whatBecomesPublicBody}
              </p>
            </div>
          </aside>
        </section>
      )}

      {/* BATCH DONE SUMMARY */}
      {!submitting && mode === 'batch' && batchReceipts && (
        <section className="no-print max-w-2xl mx-auto w-full rounded-DEFAULT border border-valid bg-valid-container/40 p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center gap-gutter-sm text-valid">
            <VerifiedIcon className="w-6 h-6" aria-hidden="true" />
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {t.issue.batch.doneTitle.replace('{{count}}', String(batchReceipts.length))}
            </h2>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {t.issue.batch.doneBody}
          </p>
          <div className="flex flex-wrap gap-gutter-sm pt-gutter-xs">
            <button
              type="button"
              onClick={() =>
                downloadReceiptsJson(batchReceipts, 'certchain-batch-receipts.json')
              }
              className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
            >
              <DownloadIcon className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>{t.issue.batch.downloadAllJson}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setBatchReceipts(null);
                setBatchItems([]);
              }}
              className="min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
            >
              {t.issue.batch.clearQueue}
            </button>
          </div>
        </section>
      )}

      {/* BATCH FORM */}
      {!submitting && mode === 'batch' && !batchReceipts && (
        <section className="no-print flex flex-col gap-gutter-lg">
          <div className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-lg text-light-on-surface">
                {t.issue.stepChoosePdf}
              </h2>
              {modeToggle}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {t.issue.batch.hint}
                </p>
                <p className="font-body text-label-md text-light-on-surface-variant">
                  {t.issue.batch.noStudentRefNote}
                </p>
              </div>
              <span className="px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-low font-mono text-mono-md tabular-nums">
                {t.issue.batch.countLabel.replace('{{count}}', String(batchItems.length))}
              </span>
            </div>

            <FileDropZone
              compact
              multiple
              onFilesAccepted={(files) => void handleBatchFilesAccepted(files)}
            />

            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-start border-t border-light-outline-variant pt-gutter-md">
              <div className="md:col-span-4">
                <FormField
                  label={t.issue.batch.defaultType}
                  requirement="required"
                  hint={t.validation.credTypeHint}
                  validMessage={t.form.validField}
                >
                  {({ id, describedBy, invalid, warning, valid }) => (
                    <select
                      id={id}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      value={batchDefaultType}
                      onChange={(e) =>
                        setBatchDefaultType(Number(e.target.value) as CredentialType)
                      }
                      className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm text-body-md border ${getFieldBorderClasses(
                        { invalid, warning, valid }
                      )}`}
                    >
                      <option value={CredentialType.Course}>{t.credentialTypes.course}</option>
                      <option value={CredentialType.Award}>{t.credentialTypes.award}</option>
                      <option value={CredentialType.Internship}>
                        {t.credentialTypes.internship}
                      </option>
                      <option value={CredentialType.Project}>{t.credentialTypes.project}</option>
                    </select>
                  )}
                </FormField>
              </div>

              <div className="md:col-span-3 md:pt-7">
                <button
                  type="button"
                  onClick={applyDefaultTypeToBatch}
                  disabled={batchItems.length === 0}
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-md hover:bg-light-surface-container disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                >
                  {t.issue.batch.applyDefaults}
                </button>
              </div>

              <div className="md:col-span-5">
                <FormField
                  label={t.issue.expiryDateLabel}
                  requirement="required"
                  hint={t.validation.expiryHint}
                  headerRight={
                    <label className="inline-flex items-center gap-gutter-xs text-label-md text-light-on-surface-variant cursor-pointer">
                      <input
                        type="checkbox"
                        checked={batchNoExpiry}
                        onChange={(e) => {
                          setBatchNoExpiry(e.target.checked);
                          if (e.target.checked) setBatchExpiryTouched(false);
                        }}
                        className="rounded-sm border-light-outline text-light-primary"
                      />
                      <span>{t.issue.noExpiry}</span>
                    </label>
                  }
                  error={visibleBatchExpiryError}
                  validMessage={
                    batchNoExpiry
                      ? t.validation.expiryNoExpirySet
                      : rawBatchExpiryError === null
                        ? t.form.validField
                        : null
                  }
                >
                  {({ id, describedBy, invalid, warning, valid }) => (
                    <input
                      id={id}
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      type="date"
                      dir="ltr"
                      autoComplete="off"
                      disabled={batchNoExpiry}
                      value={batchExpiryInput}
                      placeholder="YYYY-MM-DD"
                      onChange={(e) => setBatchExpiryInput(e.target.value)}
                      onBlur={() => {
                        if (!batchNoExpiry) setBatchExpiryTouched(true);
                      }}
                      className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm font-mono text-mono-md border tabular-nums ${getFieldBorderClasses(
                        { invalid, warning, valid, disabled: batchNoExpiry }
                      )}`}
                    />
                  )}
                </FormField>
              </div>
            </div>
          </div>

          {batchItems.length > 0 && (
            <div className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest divide-y divide-light-outline-variant">
              {batchItems.map((item) => {
                const bytes = getUtf8ByteLength(item.title);
                const statusBadge =
                  item.status === 'ready'
                    ? { label: t.issue.batch.statusReady, tone: 'bg-valid-container text-on-valid-container' }
                    : item.status === 'duplicate'
                      ? { label: t.issue.batch.statusDuplicate, tone: 'bg-revoked-container text-on-revoked-container' }
                      : item.status === 'error'
                        ? { label: t.issue.batch.statusError, tone: 'bg-revoked-container text-on-revoked-container' }
                        : { label: t.issue.batch.statusHashing, tone: 'bg-not-found-container text-on-not-found-container' };

                return (
                  <div
                    key={item.id}
                    className="p-gutter-md grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-center"
                  >
                    <div className="md:col-span-4 min-w-0">
                      <p className="font-body text-body-md font-semibold text-light-on-surface truncate">
                        {item.fileName}
                      </p>
                      <p dir="ltr" className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        {item.docHash ? shortenHex(item.docHash) : t.issue.batch.statusHashing}
                      </p>
                    </div>

                    <div className="md:col-span-4 flex flex-col gap-1">
                      <input
                        type="text"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        aria-label={`${t.issue.titleLabel} — ${item.fileName}`}
                        value={item.title}
                        onChange={(e) =>
                          updateBatchItem(item.id, { title: e.target.value })
                        }
                        className={`w-full min-h-[40px] px-gutter-sm py-1 rounded-sm border text-body-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${
                          bytes > MAX_TITLE_BYTES || !item.title.trim()
                            ? 'border-revoked'
                            : 'border-light-outline-variant'
                        }`}
                      />
                      <span
                        dir="ltr"
                        className={`font-mono text-xs tabular-nums ${
                          bytes > MAX_TITLE_BYTES || !item.title.trim()
                            ? 'text-revoked font-semibold'
                            : bytes >= 56
                              ? 'text-expired font-semibold'
                              : 'text-light-on-surface-variant'
                        }`}
                      >
                        {bytes} / {MAX_TITLE_BYTES} {t.issue.bytesLabel}
                      </span>
                    </div>

                    <div className="md:col-span-2">
                      <select
                        aria-label={`${t.issue.credTypeLabel} — ${item.fileName}`}
                        value={item.credType}
                        onChange={(e) =>
                          updateBatchItem(item.id, {
                            credType: Number(e.target.value) as CredentialType,
                          })
                        }
                        className="w-full min-h-[40px] px-gutter-sm py-1 rounded-sm border border-light-outline-variant text-label-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                      >
                        <option value={CredentialType.Course}>{t.credentialTypes.course}</option>
                        <option value={CredentialType.Award}>{t.credentialTypes.award}</option>
                        <option value={CredentialType.Internship}>
                          {t.credentialTypes.internship}
                        </option>
                        <option value={CredentialType.Project}>{t.credentialTypes.project}</option>
                      </select>
                    </div>

                    <div className="md:col-span-2 flex items-center justify-end gap-gutter-xs">
                      <span
                        className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-md whitespace-nowrap ${statusBadge.tone}`}
                      >
                        {statusBadge.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeBatchItem(item.id)}
                        aria-label={t.issue.batch.removeFile}
                        className="p-1 rounded-sm text-light-on-surface-variant hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                      >
                        <CloseIcon className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {batchError && <AlertBanner message={batchError} />}

          <div className="flex flex-wrap items-center justify-end gap-gutter-md">
            {!submitting && hasBatchRequiredError && (
              <p className="flex-1 min-w-[200px] font-body text-label-md text-light-on-surface-variant">
                {t.issue.batchDisabledHint}
              </p>
            )}
            <button
              type="button"
              disabled={submitting || hasBatchRequiredError}
              onClick={() => void handleBatchSubmit()}
              className="inline-flex items-center justify-center gap-gutter-sm min-h-[44px] px-gutter-xl py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
            >
              <EditIcon className="w-5 h-5" aria-hidden="true" />
              <span>
                {t.issue.batch.issueAllButton.replace('{{count}}', String(batchItems.length))}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* INSTITUTION ISSUED TABLE */}
      <section className="no-print flex flex-col gap-gutter-md pt-gutter-lg border-t border-light-outline-variant">
        <h2 className="font-headline text-headline-md text-light-on-surface">
          {t.issue.table.heading}
        </h2>

        {tableLoading ? (
          <div className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-sm">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
          </div>
        ) : tableError ? (
          <AlertBanner
            message={tableError}
            onRetry={() => void loadInstitutionTable(true)}
            retryLabel={t.common.retry}
          />
        ) : tableItems.length === 0 ? (
          <EmptyState
            title={t.issue.table.emptyTitle}
            description={t.issue.table.emptyBody}
          />
        ) : (
          <div className="w-full overflow-x-auto rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest">
            <table className="w-full text-start border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    {t.issue.table.serial}
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant">
                    {t.issue.table.title}
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    {t.issue.table.issueDate}
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-start font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    {t.issue.table.status}
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-end font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    {t.issue.table.action}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {tableItems.map((row) => {
                  const isRevoked = row.status === CredentialStatus.Revoked;
                  return (
                    <tr key={row.docHash}>
                      <td
                        dir="ltr"
                        className="px-gutter-md py-gutter-md font-mono text-mono-md tabular-nums whitespace-nowrap"
                      >
                        {formatSerial(row.serial, row.issuedAt)}
                      </td>
                      <td className="px-gutter-md py-gutter-md font-body text-body-md font-semibold">
                        {row.title}
                      </td>
                      <td
                        dir="ltr"
                        className="px-gutter-md py-gutter-md font-mono text-mono-md tabular-nums whitespace-nowrap"
                      >
                        {formatUtcDate(row.issuedAt)}
                      </td>
                      <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                        <StatusBadge kind={credentialStatusToBadgeKind(row.status)} />
                      </td>
                      <td className="px-gutter-md py-gutter-md text-end whitespace-nowrap">
                        {isRevoked ? (
                          <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                            {t.issue.table.revokedLabel}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setRevokeTarget(row);
                              setRevokeReason('');
                              setRevokeReasonTouched(false);
                              setRevokeSubmitAttempted(false);
                              setRevokeError(null);
                            }}
                            className="px-gutter-sm py-1 rounded-sm border border-revoked text-revoked hover:bg-revoked-container font-label text-label-md whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                          >
                            {t.issue.table.revokeButton}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* REVOKE MODAL */}
      <ConfirmModal
        open={revokeTarget !== null}
        role="alertdialog"
        title={t.issue.revokeModal.title}
        confirmTone="danger"
        confirmLabel={t.issue.revokeModal.confirmButton}
        confirmDisabled={revoking || rawRevokeReasonError !== null}
        onClose={() => {
          if (!revoking) {
            setRevokeTarget(null);
            setRevokeReason('');
            setRevokeReasonTouched(false);
            setRevokeSubmitAttempted(false);
            setRevokeError(null);
          }
        }}
        onConfirm={() => void handleConfirmRevoke()}
      >
        <p className="font-body text-body-md text-light-on-surface-variant">
          {t.issue.revokeModal.description}
        </p>
        {revokeTarget && (
          <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
            {formatSerial(revokeTarget.serial, revokeTarget.issuedAt)} — {revokeTarget.title}
          </p>
        )}
        <FormField
          label={t.issue.revokeModal.reasonLabel}
          requirement="required"
          hint={t.validation.revokeReasonHint}
          headerRight={
            <span
              data-testid="revoke-reason-counter"
              dir="ltr"
              className={`font-mono text-mono-sm tabular-nums ${
                revokeReason.trim().length > MAX_REVOKE_REASON_CHARS
                  ? 'text-revoked font-semibold'
                  : 'text-light-on-surface-variant'
              }`}
            >
              {revokeReason.trim().length} / {MAX_REVOKE_REASON_CHARS}
            </span>
          }
          error={visibleRevokeReasonError}
          validMessage={rawRevokeReasonError === null ? t.form.validField : null}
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
              value={revokeReason}
              placeholder={t.issue.revokeModal.reasonPlaceholder}
              onChange={(e) => {
                setRevokeReason(e.target.value);
                if (revokeError) setRevokeError(null);
              }}
              onBlur={() => setRevokeReasonTouched(true)}
              className={`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm text-body-md border ${getFieldBorderClasses(
                { invalid, warning, valid }
              )}`}
            />
          )}
        </FormField>
        {revokeError && <AlertBanner message={revokeError} />}
        {!revoking && rawRevokeReasonError !== null && (
          <p className="font-body text-label-md text-light-on-surface-variant">
            {t.issue.revokeModal.reasonDisabledHint}
          </p>
        )}
      </ConfirmModal>
    </PageContainer>
  );
}
