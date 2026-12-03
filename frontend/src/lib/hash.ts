import { sha256, toUtf8Bytes, ZeroHash } from 'ethers';

export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

export type PdfValidationErrorCode = 'UNSUPPORTED_TYPE' | 'FILE_TOO_LARGE';

export const ZERO_BYTES32 = ZeroHash;

/**
 * Reads exact bytes from a File or Blob in browser and test environments.
 */
async function readExactBytes(file: Blob): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') {
    const buffer = await file.arrayBuffer();
    return new Uint8Array(buffer);
  }

  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        reject(new Error('Expected ArrayBuffer when reading file bytes.'));
      }
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('Failed to read file bytes.'));
    };
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Computes the SHA-256 hash of a raw byte array using ethers.sha256.
 * Returns "0x" + 64 lowercase hexadecimal characters.
 */
export function hashBytes(bytes: Uint8Array): string {
  return sha256(bytes).toLowerCase();
}

/**
 * Computes the SHA-256 fingerprint of a file's exact bytes ("0x" + 64 lowercase hex).
 */
export async function hashFile(file: Blob): Promise<string> {
  const bytes = await readExactBytes(file);
  return hashBytes(bytes);
}

/**
 * Validates that a file is a PDF (by .pdf extension or application/pdf MIME type)
 * and does not exceed 10 MB. Returns a typed error code or null if valid.
 */
export function validatePdf(
  file: Pick<File, 'name' | 'type' | 'size'>
): PdfValidationErrorCode | null {
  const hasPdfExtension = file.name.trim().toLowerCase().endsWith('.pdf');
  const hasPdfMime = file.type.trim().toLowerCase() === 'application/pdf';

  if (!hasPdfExtension && !hasPdfMime) {
    return 'UNSUPPORTED_TYPE';
  }

  if (file.size > MAX_PDF_BYTES) {
    return 'FILE_TOO_LARGE';
  }

  return null;
}

/**
 * Generates a 16-byte cryptographically random salt formatted as 32 lowercase hex characters.
 * Kept off-chain (stored only in the credential receipt) to protect student privacy.
 */
export function generateSalt(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Normalizes user-provided salt input (trims edges, removes spaces, and lowercases).
 */
export function normalizeSalt(salt: string): string {
  return salt.trim().replace(/\s+/g, '').toLowerCase();
}

/**
 * Shared helper for both Issue and Holder pages.
 * Computes holderRef = ethers.sha256(UTF-8("<matricule trimmed>:<salt>")).
 */
export function computeHolderRef(matricule: string, salt: string): string {
  const normalized = `${matricule.trim()}:${salt}`;
  return sha256(toUtf8Bytes(normalized)).toLowerCase();
}
