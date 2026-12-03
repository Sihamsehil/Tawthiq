import { useState } from 'react';
import { useI18n } from '../i18n';
import { ICONS } from '../lib/icons';
import { useToast } from './Toast';

export function shortenHex(value: string, prefixLen = 6, suffixLen = 4): string {
  if (value.length <= prefixLen + suffixLen + 1) {
    return value;
  }
  return `${value.slice(0, prefixLen)}…${value.slice(-suffixLen)}`;
}

export interface CopyableHashProps {
  value: string;
  label?: string;
  prefixLen?: number;
  suffixLen?: number;
  className?: string;
}

export function CopyableHash({
  value,
  label,
  prefixLen = 6,
  suffixLen = 4,
  className = '',
}: CopyableHashProps) {
  const { t } = useI18n();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  const CopyIcon = ICONS.content_copy;
  const CheckIcon = ICONS.copied_check;

  async function handleCopy() {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(value);
      }
      setCopied(true);
      showToast('success', t.common.copied);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('error', t.common.copy);
    }
  }

  return (
    <span className={`inline-flex items-center gap-gutter-xs whitespace-nowrap ${className}`}>
      <code
        dir="ltr"
        title={value}
        className="font-mono text-mono-md text-light-on-surface tabular-nums"
      >
        {shortenHex(value, prefixLen, suffixLen)}
      </code>
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={label ?? t.common.copy}
        title={label ?? t.common.copy}
        className="no-print shrink-0 p-1 rounded-sm text-light-on-surface-variant hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change"
      >
        {copied ? (
          <CheckIcon className="w-4 h-4 text-valid" aria-hidden="true" />
        ) : (
          <CopyIcon className="w-4 h-4" aria-hidden="true" />
        )}
      </button>
    </span>
  );
}
