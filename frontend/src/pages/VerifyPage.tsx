import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { AlertBanner } from '../components/AlertBanner';
import { CopyableHash } from '../components/CopyableHash';
import { CredentialDetails, formatUtcDate } from '../components/CredentialDetails';
import { FileDropZone } from '../components/FileDropZone';
import { FormField, getFieldBorderClasses } from '../components/FormField';
import { PageContainer } from '../components/PageContainer';
import {
  credentialStatusToBadgeKind,
  StatusBadge,
} from '../components/StatusBadge';
import { MockVerifyStateOverride, useChain } from '../context/ChainContext';
import { useI18n } from '../i18n';
import { getErrorMessage } from '../lib/errors';
import { hashFile } from '../lib/hash';
import { ICONS } from '../lib/icons';
import { MOCK_SEED_HASHES } from '../lib/MockRegistry';
import {
  decodeQrFromImageFile,
  decodeQrFromVideoFrame,
  parseQrVerifyPayload,
  QrDecodeError,
} from '../lib/qr';
import { parseSerial } from '../lib/serial';
import { cleanSerialInput, validateSerial } from '../lib/validation';
import { CredentialStatus, VerifyResult } from '../types/credential';

type VerifyPhase =
  | { kind: 'idle' }
  | { kind: 'checking'; label: string; mode: 'file' | 'serial' }
  | {
      kind: 'result';
      result: VerifyResult;
      source: 'file' | 'serial';
      checkedHash?: string;
    }
  | { kind: 'error'; message: string };

function formatFileSize(bytes: number, unitMb: string, unitKb: string): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} ${unitMb}`;
  }
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb} ${unitKb}`;
}

export function VerifyPage() {
  const { client, isMock, mockVerifyOverride, setMockVerifyOverride } = useChain();
  const { t, lang } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();

  const [phase, setPhase] = useState<VerifyPhase>({ kind: 'idle' });
  const [serialInput, setSerialInput] = useState('');
  const [serialTouched, setSerialTouched] = useState(false);
  const [serialSubmitAttempted, setSerialSubmitAttempted] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [overridePreview, setOverridePreview] = useState<{
    result: VerifyResult;
    source: 'file' | 'serial';
  } | null>(null);

  const qrInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const scanFrameRef = useRef<number | null>(null);
  const lastAutoQueryRef = useRef<string | null>(null);

  const stopCamera = useCallback(() => {
    if (scanFrameRef.current !== null) {
      window.cancelAnimationFrame(scanFrameRef.current);
      scanFrameRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const runHashLookup = useCallback(
    async (digest: string, label: string) => {
      stopCamera();
      setQrError(null);
      setSerialTouched(false);
      setSerialSubmitAttempted(false);
      if (mockVerifyOverride !== 'auto') {
        setMockVerifyOverride('auto');
      }

      setPhase({
        kind: 'checking',
        label,
        mode: 'file',
      });

      try {
        const result = await client.verify(digest);
        setPhase({
          kind: 'result',
          result,
          source: 'file',
          checkedHash: digest,
        });
      } catch (err: unknown) {
        setPhase({
          kind: 'error',
          message: getErrorMessage(err, lang),
        });
      }
    },
    [client, lang, mockVerifyOverride, setMockVerifyOverride, stopCamera]
  );

  const runSerialLookup = useCallback(
    async (serialNum: number, displayLabel: string) => {
      stopCamera();
      setQrError(null);
      if (mockVerifyOverride !== 'auto') {
        setMockVerifyOverride('auto');
      }

      setPhase({
        kind: 'checking',
        label: displayLabel,
        mode: 'serial',
      });

      try {
        const result = await client.verifyBySerial(serialNum);
        setPhase({
          kind: 'result',
          result,
          source: 'serial',
        });
      } catch (err: unknown) {
        setPhase({
          kind: 'error',
          message: getErrorMessage(err, lang),
        });
      }
    },
    [client, lang, mockVerifyOverride, setMockVerifyOverride, stopCamera]
  );

  // Auto-verify when opened via QR verification URL (?serial=... or ?hash=0x...)
  const queryKey = searchParams.toString();
  useEffect(() => {
    const rawHash = searchParams.get('hash')?.trim() ?? '';
    const rawSerial = searchParams.get('serial')?.trim() ?? '';
    if (!rawHash && !rawSerial) {
      lastAutoQueryRef.current = null;
      return;
    }
    if (lastAutoQueryRef.current === queryKey) {
      return;
    }
    lastAutoQueryRef.current = queryKey;

    if (/^0x[0-9a-f]{64}$/i.test(rawHash)) {
      const normalized = rawHash.toLowerCase();
      void runHashLookup(normalized, normalized);
      return;
    }

    if (rawSerial) {
      const cleaned = cleanSerialInput(rawSerial);
      const parsed = parseSerial(cleaned);
      if (parsed !== null) {
        setSerialInput(cleaned);
        void runSerialLookup(parsed, cleaned);
      } else {
        setQrError(t.verify.qr.unsupportedPayload);
      }
    }
  }, [queryKey, searchParams, runHashLookup, runSerialLookup, t.verify.qr.unsupportedPayload]);

  // Sync DevMockPanel Verify preview overrides cleanly when VITE_USE_MOCK=true
  useEffect(() => {
    if (!isMock || mockVerifyOverride === 'auto') {
      setOverridePreview(null);
      return;
    }

    let cancelled = false;
    async function loadOverride(override: Exclude<MockVerifyStateOverride, 'auto'>) {
      if (override === 'not-found') {
        if (!cancelled) {
          setOverridePreview({
            source: 'file',
            result: { status: CredentialStatus.NotFound, credential: null, issuerName: '' },
          });
        }
        return;
      }

      if (override === 'serial') {
        const res = await client.verifyBySerial(419);
        if (!cancelled) {
          setOverridePreview({ source: 'serial', result: res });
        }
        return;
      }

      const hashByState: Record<'valid' | 'expired' | 'revoked', string> = {
        valid: MOCK_SEED_HASHES.HACKATHON_VALID,
        expired: MOCK_SEED_HASHES.INTERNSHIP_EXPIRED,
        revoked: MOCK_SEED_HASHES.SYMPOSIUM_REVOKED,
      };
      const res = await client.verify(hashByState[override]);
      if (!cancelled) {
        setOverridePreview({ source: 'file', result: res });
      }
    }

    void loadOverride(mockVerifyOverride);
    return () => {
      cancelled = true;
    };
  }, [isMock, mockVerifyOverride, client]);

  async function handleFilesAccepted(files: File[]) {
    const file = files[0];
    if (!file) return;

    stopCamera();
    setQrError(null);
    setSerialTouched(false);
    setSerialSubmitAttempted(false);
    if (mockVerifyOverride !== 'auto') {
      setMockVerifyOverride('auto');
    }

    setPhase({
      kind: 'checking',
      label: `${file.name} (${formatFileSize(file.size, t.common.unitMb, t.common.unitKb)})`,
      mode: 'file',
    });

    try {
      const digest = await hashFile(file);
      const result = await client.verify(digest);
      setPhase({
        kind: 'result',
        result,
        source: 'file',
        checkedHash: digest,
      });
    } catch (err: unknown) {
      setPhase({
        kind: 'error',
        message: getErrorMessage(err, lang),
      });
    }
  }

  const cleanedSerial = cleanSerialInput(serialInput);
  const rawSerialError = validateSerial(serialInput, t);
  const visibleSerialError =
    serialTouched || serialSubmitAttempted ? rawSerialError : null;

  async function handleSerialSubmit(event: FormEvent) {
    event.preventDefault();
    setSerialSubmitAttempted(true);
    const parsed = parseSerial(cleanedSerial);
    if (parsed === null || rawSerialError !== null) {
      return;
    }

    await runSerialLookup(parsed, cleanedSerial);
  }

  function dispatchQrPayload(rawPayload: string): boolean {
    const target = parseQrVerifyPayload(rawPayload);
    if (!target) {
      setQrError(t.verify.qr.unsupportedPayload);
      return false;
    }
    if (target.kind === 'hash') {
      void runHashLookup(target.docHash, target.docHash);
      return true;
    }
    setSerialInput(target.raw);
    void runSerialLookup(target.serialNum, target.raw);
    return true;
  }

  async function handleQrImageSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setQrError(null);
    try {
      const rawText = await decodeQrFromImageFile(file);
      dispatchQrPayload(rawText);
    } catch (err: unknown) {
      if (err instanceof QrDecodeError) {
        if (err.code === 'INVALID_IMAGE') {
          setQrError(t.verify.qr.invalidImage);
        } else if (err.code === 'NO_QR_FOUND') {
          setQrError(t.verify.qr.noQrFound);
        } else {
          setQrError(t.verify.qr.unsupportedPayload);
        }
        return;
      }
      setQrError(t.verify.qr.noQrFound);
    }
  }

  async function handleStartCamera() {
    setQrError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setQrError(t.verify.qr.cameraUnavailable);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      mediaStreamRef.current = stream;
      setCameraActive(true);
    } catch {
      setQrError(t.verify.qr.cameraDenied);
    }
  }

  useEffect(() => {
    if (!cameraActive || !videoRef.current || !mediaStreamRef.current) {
      return;
    }
    const video = videoRef.current;
    video.srcObject = mediaStreamRef.current;
    void video.play().catch(() => {});

    const canvas = document.createElement('canvas');
    let cancelled = false;

    const scanLoop = () => {
      if (cancelled) return;
      const decoded = decodeQrFromVideoFrame(video, canvas);
      if (decoded && dispatchQrPayload(decoded)) {
        return;
      }
      scanFrameRef.current = window.requestAnimationFrame(scanLoop);
    };

    scanFrameRef.current = window.requestAnimationFrame(scanLoop);
    return () => {
      cancelled = true;
      if (scanFrameRef.current !== null) {
        window.cancelAnimationFrame(scanFrameRef.current);
        scanFrameRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraActive]);

  function handleReset() {
    stopCamera();
    setQrError(null);
    setSerialTouched(false);
    setSerialSubmitAttempted(false);
    lastAutoQueryRef.current = null;
    if (searchParams.toString()) {
      setSearchParams({}, { replace: true });
    }
    if (mockVerifyOverride !== 'auto') {
      setMockVerifyOverride('auto');
    }
    setOverridePreview(null);
    setPhase({ kind: 'idle' });
  }

  const SpinnerIcon = ICONS.progress_activity;
  const RefreshIcon = ICONS.refresh;
  const VerifiedIcon = ICONS.verified;
  const ScheduleIcon = ICONS.schedule;
  const CancelIcon = ICONS.cancel;
  const HelpIcon = ICONS.help_outline;
  const InfoIcon = ICONS.info;
  const QrIcon = ICONS.qr_code;
  const CameraIcon = ICONS.camera;
  const UploadIcon = ICONS.upload_file;

  const activeResult =
    overridePreview !== null
      ? {
          kind: 'result' as const,
          result: overridePreview.result,
          source: overridePreview.source,
          checkedHash: overridePreview.result.credential?.docHash,
        }
      : phase.kind === 'result'
        ? phase
        : null;

  if (activeResult) {
    const { result, source, checkedHash } = activeResult;
    const isSerialLookup = source === 'serial';
    const record = result.credential;

    return (
      <PageContainer variant="narrow" className="gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            {t.verify.resultHeading}
          </h1>
        </div>

        {/* SERIAL-ONLY FOUND */}
        {isSerialLookup && result.status !== CredentialStatus.NotFound && record && (
          <article className="rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm">
            <div
              role="region"
              aria-label={t.verify.resultHeading}
              className="flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-expired-container text-on-expired-container border border-expired mb-gutter-lg"
            >
              <div className="flex items-start gap-gutter-md flex-1">
                <InfoIcon className="w-6 h-6 text-expired shrink-0 mt-0.5" aria-hidden="true" />
                <p className="font-body text-body-md text-on-expired-container font-semibold">
                  {t.verify.serialNotice}
                </p>
              </div>
              <StatusBadge kind={credentialStatusToBadgeKind(result.status)} size="md" />
            </div>

            <CredentialDetails
              credential={record}
              issuerName={result.issuerName}
              mode="serial"
            />
          </article>
        )}

        {/* STATE 1: VALID (PDF) */}
        {!isSerialLookup && result.status === CredentialStatus.Valid && record && (
          <article className="relative rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm overflow-hidden">
            <svg
              className="pointer-events-none absolute top-0 right-0 w-36 h-36 text-light-primary opacity-[0.04]"
              viewBox="0 0 100 100"
              fill="none"
              aria-hidden="true"
            >
              <polygon
                points="50,5 62,38 95,50 62,62 50,95 38,62 5,50 38,38"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <rect
                x="22"
                y="22"
                width="56"
                height="56"
                stroke="currentColor"
                strokeWidth="1"
                transform="rotate(45 50 50)"
              />
            </svg>

            <div
              role="region"
              aria-label={t.status.valid}
              className="flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-valid-container text-on-valid-container border border-valid mb-gutter-xl"
            >
              <div className="flex items-start gap-gutter-md flex-1 min-w-[220px]">
                <VerifiedIcon className="w-7 h-7 text-valid shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="font-headline text-headline-md text-on-valid-container">
                    {t.verify.validTitle}
                  </h2>
                  <p className="font-body text-body-md text-on-valid-container">
                    {t.verify.validBody}
                  </p>
                </div>
              </div>
              <div className="px-gutter-md py-gutter-xs rounded-sm border-2 border-valid text-valid font-headline text-title-md font-bold">
                {t.verify.verifiedStamp}
              </div>
            </div>

            <CredentialDetails
              credential={record}
              issuerName={result.issuerName}
              mode="valid"
            />
          </article>
        )}

        {/* STATE 2: EXPIRED (PDF) */}
        {!isSerialLookup && result.status === CredentialStatus.Expired && record && (
          <article className="rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm">
            <div
              role="region"
              aria-label={t.status.expired}
              className="flex flex-wrap items-start justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-expired-container text-on-expired-container border border-expired mb-gutter-xl"
            >
              <div className="flex items-start gap-gutter-md flex-1">
                <ScheduleIcon className="w-7 h-7 text-expired shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="font-headline text-headline-md text-on-expired-container">
                    {t.verify.expiredTitle.replace(
                      '{{date}}',
                      formatUtcDate(record.expiresAt)
                    )}
                  </h2>
                  <p className="font-body text-body-md text-on-expired-container">
                    {t.verify.expiredBody}
                  </p>
                </div>
              </div>
              <StatusBadge kind="expired" size="md" />
            </div>

            <CredentialDetails
              credential={record}
              issuerName={result.issuerName}
              mode="expired"
            />
          </article>
        )}

        {/* STATE 3: REVOKED (PDF) */}
        {!isSerialLookup && result.status === CredentialStatus.Revoked && record && (
          <article className="rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm">
            <div
              role="region"
              aria-label={t.status.revoked}
              className="flex flex-wrap items-start justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-revoked-container text-on-revoked-container border border-revoked mb-gutter-xl"
            >
              <div className="flex items-start gap-gutter-md flex-1">
                <CancelIcon className="w-7 h-7 text-revoked shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="font-headline text-headline-md text-on-revoked-container">
                    {t.verify.revokedTitle.replace(
                      '{{date}}',
                      formatUtcDate(record.revokedAt)
                    )}
                  </h2>
                  <p className="font-body text-body-md text-on-revoked-container">
                    {t.verify.revokedBody}
                  </p>
                </div>
              </div>
              <StatusBadge kind="revoked" size="md" />
            </div>

            <CredentialDetails
              credential={record}
              issuerName={result.issuerName}
              mode="revoked"
            />
          </article>
        )}

        {/* STATE 4: NOT FOUND (PDF or Unknown Serial) */}
        {result.status === CredentialStatus.NotFound && (
          <article className="rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
            <div
              role="region"
              aria-label={t.status.notFound}
              className="flex flex-wrap items-start justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-not-found-container text-on-not-found-container border border-not-found"
            >
              <div className="flex items-start gap-gutter-md flex-1">
                <HelpIcon className="w-7 h-7 text-not-found shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="font-headline text-headline-md text-on-not-found-container">
                    {isSerialLookup
                      ? t.verify.notFoundSerialTitle
                      : t.verify.notFoundTitle}
                  </h2>
                  <p className="font-body text-body-md text-on-not-found-container">
                    {t.verify.notFoundBody}
                  </p>
                </div>
              </div>
              <StatusBadge kind="not-found" size="md" />
            </div>

            <p className="font-body text-body-md text-light-on-surface-variant">
              {isSerialLookup ? t.verify.notFoundSerialDetail : t.verify.notFoundDetail}
            </p>

            {checkedHash && (
              <div className="border-t border-light-outline-variant pt-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  {t.verify.checkedHashLabel}
                </span>
                <CopyableHash
                  value={checkedHash}
                  label={t.details.copyFingerprint}
                />
              </div>
            )}
          </article>
        )}

        <div className="flex justify-start">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-gutter-sm min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            <RefreshIcon className="w-5 h-5" aria-hidden="true" />
            <span>{t.verify.checkAnother}</span>
          </button>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer variant="narrow" className="gap-gutter-xl">
      <div className="flex flex-col gap-gutter-sm">
        <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface">
          {t.pages.verifyTitle}
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant">
          {t.pages.verifySubtitle}
        </p>
      </div>

      {phase.kind === 'checking' && (
        <section
          aria-busy="true"
          className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl text-center"
        >
          <div className="mx-auto mb-gutter-md w-12 h-12 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary">
            <SpinnerIcon className="w-7 h-7 animate-spin" aria-hidden="true" />
          </div>
          <h2 className="font-headline text-headline-md text-light-on-surface mb-gutter-xs">
            {t.verify.checkingHeading}
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant mb-gutter-md">
            {phase.mode === 'file'
              ? t.verify.checkingFileBody
              : t.verify.checkingSerialBody}
          </p>
          <p dir="ltr" className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {phase.label}
          </p>
        </section>
      )}

      {phase.kind === 'error' && (
        <section>
          <AlertBanner
            title={t.verify.rpcErrorTitle}
            message={phase.message}
            onRetry={handleReset}
            retryLabel={t.verify.tryAgain}
          />
        </section>
      )}

      {phase.kind === 'idle' && (
        <section className="flex flex-col gap-gutter-lg">
          <FileDropZone onFilesAccepted={(files) => void handleFilesAccepted(files)} />

          <div className="flex items-center gap-gutter-md">
            <div className="h-px flex-1 bg-light-outline-variant" />
            <span className="font-label text-label-md text-light-on-surface-variant">
              {t.verify.dividerOr}
            </span>
            <div className="h-px flex-1 bg-light-outline-variant" />
          </div>

          <form
            onSubmit={(e) => void handleSerialSubmit(e)}
            noValidate
            className="flex flex-col gap-gutter-xs"
          >
            <FormField
              label={t.verify.serialLabel}
              requirement="required"
              hint={t.validation.serialHint}
              error={visibleSerialError}
              validMessage={rawSerialError === null ? t.form.validField : null}
            >
              {({ id, describedBy, invalid, warning, valid }) => (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                  <input
                    id={id}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    type="text"
                    dir="ltr"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    value={serialInput}
                    onChange={(e) => setSerialInput(cleanSerialInput(e.target.value))}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData('text');
                      if (pasted) {
                        e.preventDefault();
                        setSerialInput(cleanSerialInput(pasted));
                      }
                    }}
                    onBlur={() => setSerialTouched(true)}
                    placeholder={t.verify.serialPlaceholder}
                    className={`flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-sm font-mono text-mono-md border placeholder:text-light-outline tabular-nums ${getFieldBorderClasses(
                      { invalid, warning, valid }
                    )}`}
                  />
                  <button
                    type="submit"
                    disabled={rawSerialError !== null}
                    className="inline-flex items-center justify-center min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-60 font-label text-label-lg whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                  >
                    {t.verify.lookupButton}
                  </button>
                </div>
              )}
            </FormField>
            {rawSerialError !== null && (
              <p className="font-body text-label-md text-light-on-surface-variant">
                {t.verify.disabledLookupHint}
              </p>
            )}
          </form>

          <div className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-col gap-0.5">
                <div className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface">
                  <QrIcon className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                  <span>{t.verify.qr.heading}</span>
                </div>
                <p className="font-body text-label-md text-light-on-surface-variant">
                  {t.verify.qr.hint}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm">
                <input
                  ref={qrInputRef}
                  type="file"
                  accept="image/*"
                  aria-label={t.verify.qr.uploadImage}
                  className="sr-only"
                  onChange={(e) => void handleQrImageSelected(e)}
                />
                <button
                  type="button"
                  onClick={() => qrInputRef.current?.click()}
                  className="inline-flex items-center gap-gutter-xs min-h-[40px] px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                >
                  <UploadIcon className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                  <span>{t.verify.qr.uploadImage}</span>
                </button>

                {cameraActive ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-gutter-xs min-h-[40px] px-gutter-md py-gutter-xs rounded-sm border border-revoked bg-revoked-container text-on-revoked-container font-label text-label-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                  >
                    <CameraIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.verify.qr.stopCamera}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleStartCamera()}
                    className="inline-flex items-center gap-gutter-xs min-h-[40px] px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                  >
                    <CameraIcon className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                    <span>{t.verify.qr.scanCamera}</span>
                  </button>
                )}
              </div>
            </div>

            {cameraActive && (
              <div className="flex flex-col items-center gap-gutter-xs pt-gutter-xs">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="w-full max-w-xs rounded-sm border border-light-outline-variant bg-black"
                />
                <p className="font-body text-label-md text-light-on-surface-variant">
                  {t.verify.qr.cameraPrompt}
                </p>
              </div>
            )}

            {qrError && (
              <p role="alert" className="font-body text-label-md text-revoked">
                {qrError}
              </p>
            )}
          </div>
        </section>
      )}
    </PageContainer>
  );
}
