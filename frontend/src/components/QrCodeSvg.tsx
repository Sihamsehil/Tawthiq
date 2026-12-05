import { useMemo } from 'react';
import { buildQrSvgPath } from '../lib/qr';

export interface QrCodeSvgProps {
  value: string;
  size?: number;
  label: string;
  className?: string;
}

/**
 * Renders a crisp, 100% offline vector QR code with zero external requests.
 */
export function QrCodeSvg({ value, size = 128, label, className = '' }: QrCodeSvgProps) {
  const matrix = useMemo(() => buildQrSvgPath(value, 2), [value]);

  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${matrix.size} ${matrix.size}`}
      shapeRendering="crispEdges"
      className={`rounded-sm border border-light-outline-variant bg-white ${className}`}
    >
      <rect width={matrix.size} height={matrix.size} fill="#FFFFFF" />
      <path d={matrix.path} fill="#012D1D" />
    </svg>
  );
}
