import { useState } from 'react';
import { Link, useInRouterContext } from 'react-router';
import { useI18n } from '../i18n';
import { ICONS } from '../lib/icons';
import { buildVerifyUrl, generateQrPngDataUrl } from '../lib/qr';
import { CredentialReceipt, CredentialType } from '../types/credential';
import { CopyableHash, shortenHex } from './CopyableHash';
import { QrCodeSvg } from './QrCodeSvg';
import { useToast } from './Toast';

export function downloadReceiptsJson(
  payload: CredentialReceipt | CredentialReceipt[],
  filename: string
): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ReceiptCardProps {
  receipt: CredentialReceipt;
}

export function ReceiptCard({ receipt }: ReceiptCardProps) {
  const { t } = useI18n();
  const { showToast } = useToast();
  const [saltCopied, setSaltCopied] = useState(false);

  const VerifiedIcon = ICONS.verified;
  const PrintIcon = ICONS.print;
  const DownloadIcon = ICONS.download;
  const InfoIcon = ICONS.info;
  const CopyIcon = ICONS.content_copy;
  const CheckIcon = ICONS.copied_check;
  const QrIcon = ICONS.qr_code;
  const inRouter = useInRouterContext();
  const verifyUrl = buildVerifyUrl(receipt.serial);
  const verifyRelativePath = `/verify?serial=${encodeURIComponent(receipt.serial)}`;

  const typeLabelMap: Record<CredentialType, string> = {
    [CredentialType.Course]: t.credentialTypes.course,
    [CredentialType.Award]: t.credentialTypes.award,
    [CredentialType.Internship]: t.credentialTypes.internship,
    [CredentialType.Project]: t.credentialTypes.project,
  };
  const hasStudentRef = Boolean(receipt.matricule && receipt.salt);

  async function handleCopySalt() {
    if (!receipt.salt) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(receipt.salt);
      }
      setSaltCopied(true);
      showToast('success', t.common.copied);
      window.setTimeout(() => setSaltCopied(false), 1800);
    } catch {
      showToast('error', t.common.copy);
    }
  }

  return (
    <article
      aria-label={t.receipt.officialStamp}
      className="print-preserve relative rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm print:shadow-none overflow-hidden"
    >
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

      <header className="flex flex-wrap items-start justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-lg mb-gutter-lg">
        <div>
          <p className="font-label text-label-md text-valid mb-gutter-xs">
            {t.receipt.registeredLabel}
          </p>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            {receipt.title}
          </h2>
        </div>

        <div className="print-preserve flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-sm border-2 border-valid text-valid bg-valid-container/40">
          <VerifiedIcon className="w-5 h-5" aria-hidden="true" />
          <span className="font-headline text-title-md font-bold">
            {t.receipt.officialStamp}
          </span>
        </div>
      </header>

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-gutter-md mb-gutter-lg">
        <div>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.issuer}
          </dt>
          <dd className="font-body text-body-md font-semibold text-light-on-surface">
            {receipt.issuerName || shortenHex(receipt.issuerAddress)}
          </dd>
        </div>

        <div>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.type}
          </dt>
          <dd className="font-body text-body-md text-light-on-surface">
            {typeLabelMap[receipt.credType] ?? t.credentialTypes.course}
          </dd>
        </div>

        <div>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.issueDate}
          </dt>
          <dd dir="ltr" className="font-mono text-mono-md text-light-on-surface tabular-nums">
            {receipt.issuedDate}
          </dd>
        </div>

        <div>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.expiryDate}
          </dt>
          <dd
            dir={receipt.expiryDate ? 'ltr' : undefined}
            className={
              receipt.expiryDate
                ? 'font-mono text-mono-md text-light-on-surface tabular-nums'
                : 'font-body text-body-md text-light-on-surface'
            }
          >
            {receipt.expiryDate ?? t.details.noExpiry}
          </dd>
        </div>

        <div>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.serial}
          </dt>
          <dd dir="ltr" className="font-mono text-mono-md text-light-on-surface tabular-nums">
            {receipt.serial}
          </dd>
        </div>

        <div className={hasStudentRef ? undefined : 'sm:col-span-2'}>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.fingerprint}
          </dt>
          <dd>
            <CopyableHash
              value={receipt.docHash}
              label={t.details.copyFingerprint}
            />
          </dd>
        </div>

        {hasStudentRef && (
          <>
            <div>
              <dt className="font-label text-label-md text-light-on-surface-variant">
                {t.receipt.matricule}
              </dt>
              <dd
                dir="ltr"
                className="font-mono text-mono-md text-light-on-surface tabular-nums"
              >
                {receipt.matricule}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-md text-light-on-surface-variant">
                {t.receipt.salt}
              </dt>
              <dd className="flex items-center gap-gutter-xs">
                <code
                  dir="ltr"
                  className="font-mono text-mono-sm text-light-on-surface tabular-nums break-all"
                >
                  {receipt.salt}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopySalt()}
                  aria-label={t.receipt.copySalt}
                  className="no-print p-1 rounded-sm text-light-on-surface-variant hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
                >
                  {saltCopied ? (
                    <CheckIcon className="w-4 h-4 text-valid" aria-hidden="true" />
                  ) : (
                    <CopyIcon className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </dd>
            </div>
          </>
        )}
      </dl>

      {receipt.matricule && receipt.salt && (
        <div
          role="note"
          className="print-preserve flex items-start gap-gutter-sm p-gutter-md rounded-DEFAULT bg-expired-container text-on-expired-container border border-expired mb-gutter-lg"
        >
          <InfoIcon className="w-5 h-5 text-expired shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-md font-semibold">
            {receipt.note ?? t.receipt.keepSaltWarning}
          </p>
        </div>
      )}

      <section
        aria-label={t.receipt.qrHeading}
        className="print-preserve flex flex-col sm:flex-row items-center gap-gutter-md p-gutter-md rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-low mb-gutter-lg"
      >
        <QrCodeSvg
          value={verifyUrl}
          size={112}
          label={t.receipt.qrImageAlt.replace('{{serial}}', receipt.serial)}
          className="shrink-0 p-1"
        />
        <div className="flex-1 flex flex-col gap-gutter-xs text-center sm:text-start min-w-0">
          <div className="inline-flex items-center justify-center sm:justify-start gap-gutter-xs font-label text-label-md text-light-on-surface">
            <QrIcon className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
            <span>{t.receipt.qrHeading}</span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {t.receipt.qrHint}
          </p>
          <div className="no-print flex flex-wrap items-center justify-center sm:justify-start gap-gutter-sm pt-gutter-xs">
            <button
              type="button"
              onClick={() => {
                void generateQrPngDataUrl(verifyUrl)
                  .then((dataUrl) => {
                    const link = document.createElement('a');
                    link.href = dataUrl;
                    link.download = `tawthiq-qr-${receipt.serial}.png`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  })
                  .catch(() => {
                    showToast('error', t.receipt.downloadQr);
                  });
              }}
              className="inline-flex items-center gap-gutter-xs min-h-[36px] px-gutter-sm py-1 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
            >
              <DownloadIcon className="w-4 h-4" aria-hidden="true" />
              <span>{t.receipt.downloadQr}</span>
            </button>
            {inRouter ? (
              <Link
                to={verifyRelativePath}
                className="inline-flex items-center gap-gutter-xs min-h-[36px] px-gutter-sm py-1 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-md hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
              >
                <span>{t.receipt.openVerifyLink}</span>
              </Link>
            ) : (
              <a
                href={verifyUrl}
                className="inline-flex items-center gap-gutter-xs min-h-[36px] px-gutter-sm py-1 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-md hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
              >
                <span>{t.receipt.openVerifyLink}</span>
              </a>
            )}
          </div>
        </div>
      </section>

      <footer className="no-print flex flex-wrap items-center justify-end gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
        >
          <PrintIcon className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>{t.receipt.print}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            downloadReceiptsJson(receipt, `tawthiq-receipt-${receipt.serial}.json`)
          }
          className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
        >
          <DownloadIcon className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>{t.receipt.downloadJson}</span>
        </button>
      </footer>
    </article>
  );
}
