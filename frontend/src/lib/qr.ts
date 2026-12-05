import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { cleanSerialInput } from './validation';
import { parseSerial } from './serial';

const BYTES32_HEX_RE = /^0x[0-9a-f]{64}$/i;

export type QrDecodeErrorCode = 'INVALID_IMAGE' | 'NO_QR_FOUND' | 'UNSUPPORTED_PAYLOAD';

export class QrDecodeError extends Error {
  readonly code: QrDecodeErrorCode;

  constructor(code: QrDecodeErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'QrDecodeError';
    this.code = code;
  }
}

export type ParsedQrTarget =
  | { kind: 'serial'; raw: string; serialNum: number }
  | { kind: 'hash'; docHash: string };

/**
 * Builds the public verification URL encoded inside Tawthiq receipt QR codes.
 */
export function buildVerifyUrl(serial: string, origin?: string): string {
  const resolvedOrigin =
    origin ??
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'http://localhost:5173');
  return `${resolvedOrigin}/verify?serial=${encodeURIComponent(serial)}`;
}

/**
 * Parses a scanned QR string (full /verify URL, relative path, SHA-256 hash, or serial).
 */
export function parseQrVerifyPayload(rawText: string): ParsedQrTarget | null {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return null;
  }

  if (BYTES32_HEX_RE.test(trimmed)) {
    return { kind: 'hash', docHash: trimmed.toLowerCase() };
  }

  try {
    const parsedUrl = new URL(trimmed, 'https://tawthiq.local');
    const hashParam = parsedUrl.searchParams.get('hash')?.trim();
    if (hashParam && BYTES32_HEX_RE.test(hashParam)) {
      return { kind: 'hash', docHash: hashParam.toLowerCase() };
    }

    const serialParam = parsedUrl.searchParams.get('serial');
    if (serialParam) {
      const cleaned = cleanSerialInput(serialParam);
      const serialNum = parseSerial(cleaned);
      if (serialNum !== null) {
        return { kind: 'serial', raw: cleaned, serialNum };
      }
    }
  } catch {
    // Fall through to plain serial parsing.
  }

  const cleaned = cleanSerialInput(trimmed);
  const serialNum = parseSerial(cleaned);
  if (serialNum !== null) {
    return { kind: 'serial', raw: cleaned, serialNum };
  }

  return null;
}

export interface QrMatrixData {
  size: number;
  path: string;
}

/**
 * Builds a deterministic SVG path for a QR code synchronously (works in browser & jsdom).
 */
export function buildQrSvgPath(text: string, margin = 2): QrMatrixData {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const parts: string[] = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (qr.modules.get(row, col)) {
        parts.push(`M${col + margin} ${row + margin}h1v1h-1z`);
      }
    }
  }

  return {
    size: size + margin * 2,
    path: parts.join(''),
  };
}

/**
 * Renders a PNG data URL for downloading a receipt QR code in browser environments.
 */
export async function generateQrPngDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#012D1D',
      light: '#FFFFFF',
    },
  });
}

/**
 * Decodes QR payload text from an uploaded image file entirely in the browser.
 */
export async function decodeQrFromImageFile(file: File): Promise<string> {
  const isImageMime = file.type.toLowerCase().startsWith('image/');
  const isImageExt = /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name.trim());
  if (!isImageMime && !isImageExt) {
    throw new QrDecodeError('INVALID_IMAGE');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new QrDecodeError('INVALID_IMAGE'));
      el.src = objectUrl;
    });

    const maxDim = 1600;
    const rawW = img.naturalWidth || img.width || 0;
    const rawH = img.naturalHeight || img.height || 0;
    if (rawW <= 0 || rawH <= 0) {
      throw new QrDecodeError('INVALID_IMAGE');
    }

    const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
    const width = Math.max(1, Math.round(rawW * scale));
    const height = Math.max(1, Math.round(rawH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new QrDecodeError('INVALID_IMAGE');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const decoded = jsQR(imageData.data, width, height, {
      inversionAttempts: 'attemptBoth',
    });

    if (!decoded || !decoded.data.trim()) {
      throw new QrDecodeError('NO_QR_FOUND');
    }

    return decoded.data.trim();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Decodes a single video frame from an active HTMLVideoElement using an offscreen canvas.
 */
export function decodeQrFromVideoFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
): string | null {
  if (video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return null;
  }

  const width = video.videoWidth;
  const height = video.videoHeight;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return null;
  }

  ctx.drawImage(video, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const decoded = jsQR(imageData.data, width, height, {
    inversionAttempts: 'dontInvert',
  });
  return decoded?.data.trim() || null;
}
