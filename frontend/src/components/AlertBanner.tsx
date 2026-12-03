import { useI18n } from '../i18n';
import { ICONS } from '../lib/icons';

export interface AlertBannerProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function AlertBanner({
  title,
  message,
  onRetry,
  retryLabel,
  className = '',
}: AlertBannerProps) {
  const { t } = useI18n();
  const ErrorIcon = ICONS.error;
  const RefreshIcon = ICONS.refresh;

  return (
    <div className={`flex flex-col gap-gutter-md ${className}`}>
      <div
        role="alert"
        className="flex items-start gap-gutter-sm p-gutter-md rounded-DEFAULT bg-revoked-container text-on-revoked-container border border-revoked"
      >
        <ErrorIcon className="w-5 h-5 text-revoked shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex flex-col gap-gutter-xs">
          {title && (
            <p className="font-title text-title-md text-on-revoked-container">
              {title}
            </p>
          )}
          <p className="font-body text-body-md">{message}</p>
        </div>
      </div>

      {onRetry && (
        <div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-gutter-xs min-h-[40px] px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            <RefreshIcon className="w-4 h-4" aria-hidden="true" />
            <span>{retryLabel ?? t.common.retry}</span>
          </button>
        </div>
      )}
    </div>
  );
}
