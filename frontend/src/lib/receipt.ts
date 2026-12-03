import type { Translations } from '../i18n/en';
import { normalizeSalt } from './hash';

export const MAX_RECEIPT_FILE_BYTES = 1024 * 1024; // 1 MB

export type ReceiptParseErrorCode =
  | 'INVALID_JSON_FILE'
  | 'FILE_TOO_LARGE'
  | 'INVALID_STRUCTURE'
  | 'MISSING_STUDENT_REF'
  | 'INVALID_SALT';

export class ReceiptParseError extends Error {
  readonly code: ReceiptParseErrorCode;

  constructor(code: ReceiptParseErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'ReceiptParseError';
    this.code = code;
  }
}

export interface ParsedStudentReceipt {
  matricule: string;
  salt: string;
}

const HEX_SALT_RE = /^[0-9a-f]{32}$/;
const HEX_BYTES32_RE = /^0x[0-9a-fA-F]{64}$/;

export function isValidHexSalt(normalizedSalt: string): boolean {
  return HEX_SALT_RE.test(normalizedSalt);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function validateKnownReceiptFields(obj: Record<string, unknown>): void {
  if ('version' in obj && obj.version !== '1.0') {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('serial' in obj && (typeof obj.serial !== 'string' || !obj.serial.trim())) {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('rawSerial' in obj && (!isFiniteNumber(obj.rawSerial) || obj.rawSerial < 0)) {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('docHash' in obj && (typeof obj.docHash !== 'string' || !HEX_BYTES32_RE.test(obj.docHash))) {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('issuerAddress' in obj && typeof obj.issuerAddress !== 'string') {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('issuerName' in obj && typeof obj.issuerName !== 'string') {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if (
    'credType' in obj &&
    (!isFiniteNumber(obj.credType) || !Number.isInteger(obj.credType) || obj.credType < 0 || obj.credType > 3)
  ) {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('title' in obj && typeof obj.title !== 'string') {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('issuedAt' in obj && !isFiniteNumber(obj.issuedAt)) {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('issuedDate' in obj && typeof obj.issuedDate !== 'string') {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('expiresAt' in obj && !isFiniteNumber(obj.expiresAt)) {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('expiryDate' in obj && obj.expiryDate !== null && typeof obj.expiryDate !== 'string') {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('transactionHash' in obj && typeof obj.transactionHash !== 'string') {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
  if ('note' in obj && typeof obj.note !== 'string') {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }
}

/**
 * Parses and validates a saved CertChain receipt JSON string locally.
 * Validates structure of known fields, ignores unknown fields, and extracts
 * trimmed matricule + normalized 32-hex salt.
 */
export function parseStudentReceiptText(rawText: string): ParsedStudentReceipt {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new ReceiptParseError('INVALID_JSON_FILE');
  }

  if (!isPlainObject(parsed)) {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }

  validateKnownReceiptFields(parsed);

  const hasReceiptEnvelope =
    'version' in parsed || 'serial' in parsed || 'docHash' in parsed;
  const hasMatriculeKey = 'matricule' in parsed;
  const hasSaltKey = 'salt' in parsed;

  if (!hasMatriculeKey && !hasSaltKey) {
    throw new ReceiptParseError(hasReceiptEnvelope ? 'MISSING_STUDENT_REF' : 'INVALID_STRUCTURE');
  }

  if (!hasMatriculeKey || !hasSaltKey) {
    if (hasMatriculeKey && typeof parsed.matricule !== 'string') {
      throw new ReceiptParseError('INVALID_STRUCTURE');
    }
    if (hasSaltKey && typeof parsed.salt !== 'string') {
      throw new ReceiptParseError('INVALID_STRUCTURE');
    }
    throw new ReceiptParseError('MISSING_STUDENT_REF');
  }

  if (typeof parsed.matricule !== 'string' || typeof parsed.salt !== 'string') {
    throw new ReceiptParseError('INVALID_STRUCTURE');
  }

  const matricule = parsed.matricule.trim();
  const salt = normalizeSalt(parsed.salt);

  if (!matricule || !salt) {
    throw new ReceiptParseError('MISSING_STUDENT_REF');
  }

  if (!isValidHexSalt(salt)) {
    throw new ReceiptParseError('INVALID_SALT');
  }

  return { matricule, salt };
}

async function readTextFromFile(file: Blob): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new ReceiptParseError('INVALID_JSON_FILE'));
      }
    };
    reader.onerror = () => {
      reject(new ReceiptParseError('INVALID_JSON_FILE'));
    };
    reader.readAsText(file);
  });
}

/**
 * Validates and reads a local .json receipt file entirely in the browser.
 * Nothing is uploaded over the network.
 */
export async function readStudentReceiptFile(file: File): Promise<ParsedStudentReceipt> {
  const hasJsonExt = file.name.trim().toLowerCase().endsWith('.json');
  const hasJsonMime = file.type.trim().toLowerCase() === 'application/json';

  if (!hasJsonExt && !hasJsonMime) {
    throw new ReceiptParseError('INVALID_JSON_FILE');
  }

  if (file.size > MAX_RECEIPT_FILE_BYTES) {
    throw new ReceiptParseError('FILE_TOO_LARGE');
  }

  const rawText = await readTextFromFile(file);
  return parseStudentReceiptText(rawText);
}

/**
 * Translates ReceiptParseError instances into user-facing localized error text.
 */
export function getReceiptParseErrorMessage(err: unknown, t: Translations): string {
  if (err instanceof ReceiptParseError) {
    switch (err.code) {
      case 'FILE_TOO_LARGE':
        return t.receipt.fileErrors.tooLarge;
      case 'INVALID_STRUCTURE':
        return t.receipt.fileErrors.invalidStructure;
      case 'MISSING_STUDENT_REF':
        return t.receipt.fileErrors.missingStudentRef;
      case 'INVALID_SALT':
        return t.receipt.fileErrors.invalidSalt;
      case 'INVALID_JSON_FILE':
      default:
        return t.receipt.fileErrors.invalidJson;
    }
  }
  return t.receipt.fileErrors.invalidJson;
}
