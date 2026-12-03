import { ReactNode, useId } from 'react';
import { useI18n } from '../i18n';
import { ICONS } from '../lib/icons';

export interface FormFieldControlProps {
  id: string;
  describedBy: string;
  invalid: boolean;
  warning: boolean;
  valid: boolean;
}

export interface FormFieldProps {
  label: string;
  hint: string;
  requirement?: 'required' | 'optional';
  headerRight?: ReactNode;
  error?: string | null;
  warning?: string | null;
  validMessage?: string | null;
  className?: string;
  children: (control: FormFieldControlProps) => ReactNode;
}

export function getFieldBorderClasses({
  invalid,
  warning,
  valid,
  disabled = false,
}: {
  invalid?: boolean;
  warning?: boolean;
  valid?: boolean;
  disabled?: boolean;
}): string {
  if (disabled) {
    return 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant opacity-60';
  }
  if (invalid) {
    return 'bg-light-surface-container-lowest text-light-on-surface border-revoked focus:border-revoked focus:ring-1 focus:ring-revoked';
  }
  if (warning) {
    return 'bg-light-surface-container-lowest text-light-on-surface border-expired focus:border-expired focus:ring-1 focus:ring-expired';
  }
  if (valid) {
    return 'bg-light-surface-container-lowest text-light-on-surface border-valid/70 focus:border-light-primary focus:ring-1 focus:ring-light-primary';
  }
  return 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary';
}

export function FormField({
  label,
  hint,
  requirement,
  headerRight,
  error = null,
  warning = null,
  validMessage = null,
  className = '',
  children,
}: FormFieldProps) {
  const { t } = useI18n();
  const inputId = useId();
  const hintId = useId();
  const statusId = useId();

  const ErrorIcon = ICONS.error;
  const WarningIcon = ICONS.warning;
  const CheckIcon = ICONS.check_circle;

  const isInvalid = Boolean(error);
  const isWarning = !isInvalid && Boolean(warning);
  const isValid = !isInvalid && !isWarning && Boolean(validMessage);
  const hasStatus = isInvalid || isWarning || isValid;
  const describedBy = hasStatus ? `${hintId} ${statusId}` : hintId;

  return (
    <div className={`flex flex-col gap-gutter-xs ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
        <div className="flex flex-wrap items-center gap-gutter-xs">
          <label
            htmlFor={inputId}
            className="font-label text-label-md text-light-on-surface"
          >
            {label}
          </label>
          {requirement === 'required' && (
            <span className="px-1.5 py-0.5 rounded-sm bg-light-surface-container text-light-on-surface-variant font-label text-xs">
              {t.form.required}
            </span>
          )}
          {requirement === 'optional' && (
            <span className="px-1.5 py-0.5 rounded-sm border border-light-outline-variant text-light-on-surface-variant font-label text-xs">
              {t.form.optional}
            </span>
          )}
        </div>

        {headerRight && (
          <div className="flex items-center gap-gutter-xs">{headerRight}</div>
        )}
      </div>

      <p id={hintId} className="font-body text-label-md text-light-on-surface-variant">
        {hint}
      </p>

      {children({
        id: inputId,
        describedBy,
        invalid: isInvalid,
        warning: isWarning,
        valid: isValid,
      })}

      <div className="min-h-[20px]">
        {isInvalid && (
          <p
            id={statusId}
            role="alert"
            className="inline-flex items-start gap-1.5 font-body text-label-md text-revoked"
          >
            <ErrorIcon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        {isWarning && (
          <p
            id={statusId}
            className="inline-flex items-start gap-1.5 font-body text-label-md text-expired"
          >
            <WarningIcon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{warning}</span>
          </p>
        )}
        {isValid && (
          <p
            id={statusId}
            className="inline-flex items-center gap-1.5 font-body text-label-md text-valid"
          >
            <CheckIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{validMessage}</span>
          </p>
        )}
      </div>
    </div>
  );
}
