import { DragEvent, KeyboardEvent, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { PdfValidationErrorCode, validatePdf } from '../lib/hash';
import { ICONS } from '../lib/icons';
import { AlertBanner } from './AlertBanner';

export interface FileDropZoneProps {
  onFilesAccepted: (files: File[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  compact?: boolean;
  selectedSummary?: string | null;
  externalError?: PdfValidationErrorCode | null;
  onValidationError?: (code: PdfValidationErrorCode) => void;
}

export function FileDropZone({
  onFilesAccepted,
  multiple = false,
  disabled = false,
  compact = false,
  selectedSummary = null,
  externalError = null,
  onValidationError,
}: FileDropZoneProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<PdfValidationErrorCode | null>(null);

  const activeError = externalError ?? localError;
  const UploadIcon = compact ? ICONS.description : ICONS.upload_file;
  const LockIcon = ICONS.lock;

  function processFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || disabled) {
      return;
    }

    const candidates = multiple ? Array.from(fileList) : [fileList[0]];
    const valid: File[] = [];

    for (const file of candidates) {
      const code = validatePdf(file);
      if (code !== null) {
        setLocalError(code);
        onValidationError?.(code);
        return;
      }
      valid.push(file);
    }

    setLocalError(null);
    onFilesAccepted(valid);
  }

  function openPicker() {
    if (disabled) return;
    inputRef.current?.click();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPicker();
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!disabled) {
      setDragging(true);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    processFiles(event.dataTransfer.files);
  }

  const errorDetail =
    activeError === 'FILE_TOO_LARGE'
      ? t.dropZone.errorTooLarge
      : t.dropZone.errorUnsupportedType;

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-label={t.dropZone.prompt}
        onClick={openPicker}
        onKeyDown={handleKeyDown}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`w-full rounded-DEFAULT border-2 border-dashed text-center transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary ${
          compact
            ? 'p-gutter-lg bg-light-surface-container-lowest'
            : 'p-gutter-xl bg-light-surface-container-lowest'
        } ${
          dragging
            ? 'border-light-primary bg-light-secondary-container/30'
            : 'border-light-outline hover:border-light-primary hover:bg-light-surface-container-low'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          multiple={multiple}
          disabled={disabled}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            processFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {!compact && (
          <div className="mx-auto mb-gutter-md w-14 h-14 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary">
            <UploadIcon className="w-[30px] h-[30px]" aria-hidden="true" />
          </div>
        )}

        {compact && (
          <div className="mx-auto mb-gutter-xs flex justify-center text-light-primary">
            <UploadIcon className="w-7 h-7" aria-hidden="true" />
          </div>
        )}

        <p
          className={
            compact
              ? 'font-body text-body-md text-light-on-surface font-semibold'
              : 'font-title text-title-lg text-light-on-surface mb-gutter-xs'
          }
        >
          {t.dropZone.prompt}
        </p>

        <p className="font-body text-body-md text-light-on-surface-variant mb-gutter-md">
          {t.dropZone.hint}
        </p>

        {selectedSummary ? (
          <p
            dir="ltr"
            className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums"
          >
            {selectedSummary}
          </p>
        ) : (
          !compact && (
            <span className="inline-flex items-center justify-center min-h-[44px] px-gutter-xl py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg">
              {t.dropZone.chooseButton}
            </span>
          )
        )}
      </div>

      {!compact && (
        <div className="flex items-center justify-center gap-gutter-sm text-light-on-surface-variant">
          <LockIcon className="w-[18px] h-[18px] text-light-primary shrink-0" aria-hidden="true" />
          <p className="font-body text-body-md">{t.dropZone.privacyNote}</p>
        </div>
      )}

      {activeError && (
        <AlertBanner title={t.dropZone.errorTitle} message={errorDetail} />
      )}
    </div>
  );
}
