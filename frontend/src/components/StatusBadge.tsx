import { useI18n } from '../i18n';
import { ICONS } from '../lib/icons';
import { CredentialStatus } from '../types/credential';

export type StatusBadgeKind =
  | 'valid'
  | 'expired'
  | 'revoked'
  | 'not-found'
  | 'issued'
  | 'authorized';

export function credentialStatusToBadgeKind(status: CredentialStatus): StatusBadgeKind {
  switch (status) {
    case CredentialStatus.Valid:
      return 'valid';
    case CredentialStatus.Expired:
      return 'expired';
    case CredentialStatus.Revoked:
      return 'revoked';
    case CredentialStatus.NotFound:
    default:
      return 'not-found';
  }
}

export interface StatusBadgeProps {
  kind: StatusBadgeKind;
  size?: 'sm' | 'md';
}

export function StatusBadge({ kind, size = 'sm' }: StatusBadgeProps) {
  const { t } = useI18n();

  const config: Record<
    StatusBadgeKind,
    {
      label: string;
      container: string;
      iconColor: string;
      Icon: typeof ICONS.check_circle;
    }
  > = {
    valid: {
      label: t.status.valid,
      container: 'bg-valid-container text-on-valid-container',
      iconColor: 'text-valid',
      Icon: ICONS.check_circle,
    },
    expired: {
      label: t.status.expired,
      container: 'bg-expired-container text-on-expired-container',
      iconColor: 'text-expired',
      Icon: ICONS.schedule,
    },
    revoked: {
      label: t.status.revoked,
      container: 'bg-revoked-container text-on-revoked-container',
      iconColor: 'text-revoked',
      Icon: ICONS.block,
    },
    'not-found': {
      label: t.status.notFound,
      container: 'bg-not-found-container text-on-not-found-container',
      iconColor: 'text-not-found',
      Icon: ICONS.help_outline,
    },
    issued: {
      label: t.status.issued,
      container: 'bg-valid-container text-on-valid-container',
      iconColor: 'text-valid',
      Icon: ICONS.add_circle,
    },
    authorized: {
      label: t.status.authorized,
      container: 'bg-valid-container text-on-valid-container',
      iconColor: 'text-valid',
      Icon: ICONS.check_circle,
    },
  };

  const { label, container, iconColor, Icon } = config[kind];
  const padding = size === 'md' ? 'px-gutter-md py-1' : 'px-gutter-sm py-0.5';

  return (
    <span
      className={`inline-flex items-center gap-gutter-xs rounded-sm font-label text-label-md whitespace-nowrap ${padding} ${container}`}
    >
      <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
