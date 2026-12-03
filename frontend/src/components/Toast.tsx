import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useI18n } from '../i18n';
import { ICONS } from '../lib/icons';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  showToast: (kind: ToastKind, message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (kind: ToastKind, message: string) => {
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev, { id, kind, message }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4000);
    },
    [dismiss]
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  const CloseIcon = ICONS.close;
  const CheckIcon = ICONS.check_circle;
  const ErrorIcon = ICONS.error;
  const InfoIcon = ICONS.info;

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="no-print fixed bottom-gutter-lg left-gutter-md right-gutter-md sm:left-auto sm:right-gutter-lg z-50 flex flex-col gap-gutter-sm max-w-[calc(100vw-2rem)] sm:max-w-sm sm:w-full pointer-events-none"
      >
        {toasts.map((toast) => {
          const isError = toast.kind === 'error';
          const isSuccess = toast.kind === 'success';
          const toneClasses = isError
            ? 'bg-revoked-container text-on-revoked-container border-revoked'
            : isSuccess
              ? 'bg-valid-container text-on-valid-container border-valid'
              : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant';

          const Icon = isError ? ErrorIcon : isSuccess ? CheckIcon : InfoIcon;
          const iconTone = isError
            ? 'text-revoked'
            : isSuccess
              ? 'text-valid'
              : 'text-light-primary';

          return (
            <div
              key={toast.id}
              role={isError ? 'alert' : 'status'}
              className={`pointer-events-auto flex items-start gap-gutter-sm rounded-DEFAULT border p-gutter-md shadow-md ${toneClasses}`}
            >
              <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconTone}`} aria-hidden="true" />
              <p className="flex-1 min-w-0 font-body text-body-md break-words">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label={t.common.close}
                className="p-0.5 rounded-sm opacity-75 hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary"
              >
                <CloseIcon className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider.');
  }
  return ctx;
}
