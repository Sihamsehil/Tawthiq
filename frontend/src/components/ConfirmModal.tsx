import { ReactNode, useId, useRef } from 'react';
import { useI18n } from '../i18n';
import { ICONS } from '../lib/icons';
import { useModalFocusTrap } from '../lib/useModalFocusTrap';

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  onConfirm?: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmTone?: 'primary' | 'danger';
  confirmDisabled?: boolean;
  role?: 'dialog' | 'alertdialog';
  children: ReactNode;
}

export function ConfirmModal({
  open,
  title,
  onClose,
  onConfirm,
  confirmLabel,
  cancelLabel,
  confirmTone = 'primary',
  confirmDisabled = false,
  role = 'dialog',
  children,
}: ConfirmModalProps) {
  const { t } = useI18n();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);
  const CloseIcon = ICONS.close;

  useModalFocusTrap({
    open,
    panelRef,
    onClose,
    fallbackFocusRef: cancelButtonRef,
    preferFirstInput: true,
  });

  if (!open) {
    return null;
  }

  const confirmClasses =
    confirmTone === 'danger'
      ? 'bg-revoked text-on-revoked hover:opacity-95'
      : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-light-on-surface/40 p-gutter-md sm:py-gutter-xl overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="my-auto rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg max-w-md w-full shadow-lg flex flex-col gap-gutter-md focus:outline-none"
      >
        <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
          <h3 id={titleId} className="font-headline text-headline-md text-light-on-surface">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1 rounded-sm text-light-on-surface-variant hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            <CloseIcon className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <div className="flex flex-col gap-gutter-md">{children}</div>

        <footer className="flex justify-end gap-gutter-sm pt-gutter-sm">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-gutter-md py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            {cancelLabel ?? (onConfirm ? t.common.cancel : t.common.close)}
          </button>

          {onConfirm && (
            <button
              type="button"
              disabled={confirmDisabled}
              onClick={onConfirm}
              className={`min-h-[44px] px-gutter-md py-gutter-xs rounded-sm font-label text-label-md disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${confirmClasses}`}
            >
              {confirmLabel ?? t.common.confirm}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
