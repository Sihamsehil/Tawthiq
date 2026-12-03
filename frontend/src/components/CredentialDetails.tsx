import { useI18n } from '../i18n';
import { formatSerial } from '../lib/serial';
import { CredentialRecord, CredentialType } from '../types/credential';
import { CopyableHash } from './CopyableHash';

export function formatUtcDate(timestampSeconds: number): string {
  const date = new Date(timestampSeconds * 1000);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export type CredentialDetailsMode = 'valid' | 'expired' | 'revoked' | 'serial';

export interface CredentialDetailsProps {
  credential: CredentialRecord;
  issuerName: string;
  mode?: CredentialDetailsMode;
}

export function CredentialDetails({
  credential,
  issuerName,
  mode = 'valid',
}: CredentialDetailsProps) {
  const { t } = useI18n();

  const typeLabelMap: Record<CredentialType, string> = {
    [CredentialType.Course]: t.credentialTypes.course,
    [CredentialType.Award]: t.credentialTypes.award,
    [CredentialType.Internship]: t.credentialTypes.internship,
    [CredentialType.Project]: t.credentialTypes.project,
  };

  const formattedSerial = formatSerial(credential.serial, credential.issuedAt);
  const displayIssuer = issuerName || credential.issuer;
  const hasExpiry = credential.expiresAt > 0;

  if (mode === 'serial') {
    return (
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-xl gap-y-gutter-md border-t border-light-outline-variant pt-gutter-lg">
        <div>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.issuer}
          </dt>
          <dd className="font-body text-body-lg font-semibold text-light-on-surface">
            {displayIssuer}
          </dd>
        </div>

        <div>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.serial}
          </dt>
          <dd dir="ltr" className="font-mono text-mono-md text-light-on-surface tabular-nums">
            {formattedSerial}
          </dd>
        </div>
      </dl>
    );
  }

  if (mode === 'revoked') {
    return (
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-xl gap-y-gutter-md border-t border-light-outline-variant pt-gutter-lg">
        <div>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.issuer}
          </dt>
          <dd className="font-body text-body-lg font-semibold text-light-on-surface">
            {displayIssuer}
          </dd>
        </div>

        <div>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.revokeDate}
          </dt>
          <dd dir="ltr" className="font-mono text-mono-md text-revoked font-semibold tabular-nums">
            {credential.revokedAt > 0 ? formatUtcDate(credential.revokedAt) : '—'}
          </dd>
        </div>

        <div>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.serial}
          </dt>
          <dd dir="ltr" className="font-mono text-mono-md text-light-on-surface tabular-nums">
            {formattedSerial}
          </dd>
        </div>

        <div>
          <dt className="font-label text-label-md text-light-on-surface-variant">
            {t.details.fingerprint}
          </dt>
          <dd>
            <CopyableHash
              value={credential.docHash}
              label={t.details.copyFingerprint}
            />
          </dd>
        </div>
      </dl>
    );
  }

  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-xl gap-y-gutter-md border-t border-light-outline-variant pt-gutter-lg">
      <div>
        <dt className="font-label text-label-md text-light-on-surface-variant">
          {t.details.issuer}
        </dt>
        <dd className="font-body text-body-lg font-semibold text-light-on-surface">
          {displayIssuer}
        </dd>
      </div>

      <div>
        <dt className="font-label text-label-md text-light-on-surface-variant">
          {t.details.type}
        </dt>
        <dd className="font-body text-body-lg text-light-on-surface">
          {typeLabelMap[credential.credType] ?? t.credentialTypes.course}
        </dd>
      </div>

      <div className="sm:col-span-2">
        <dt className="font-label text-label-md text-light-on-surface-variant">
          {t.details.title}
        </dt>
        <dd className="font-headline text-headline-md text-light-on-surface">
          {credential.title}
        </dd>
      </div>

      <div>
        <dt className="font-label text-label-md text-light-on-surface-variant">
          {t.details.issueDate}
        </dt>
        <dd dir="ltr" className="font-mono text-mono-md text-light-on-surface tabular-nums">
          {formatUtcDate(credential.issuedAt)}
        </dd>
      </div>

      <div>
        <dt className="font-label text-label-md text-light-on-surface-variant">
          {t.details.expiryDate}
        </dt>
        <dd
          dir={hasExpiry ? 'ltr' : undefined}
          className={
            hasExpiry
              ? mode === 'expired'
                ? 'font-mono text-mono-md text-expired font-semibold tabular-nums'
                : 'font-mono text-mono-md text-light-on-surface tabular-nums'
              : 'font-body text-body-md text-light-on-surface'
          }
        >
          {hasExpiry ? formatUtcDate(credential.expiresAt) : t.details.noExpiry}
        </dd>
      </div>

      <div>
        <dt className="font-label text-label-md text-light-on-surface-variant">
          {t.details.serial}
        </dt>
        <dd dir="ltr" className="font-mono text-mono-md text-light-on-surface tabular-nums">
          {formattedSerial}
        </dd>
      </div>

      <div>
        <dt className="font-label text-label-md text-light-on-surface-variant">
          {t.details.fingerprint}
        </dt>
        <dd>
          <CopyableHash
            value={credential.docHash}
            label={t.details.copyFingerprint}
          />
        </dd>
      </div>
    </dl>
  );
}
