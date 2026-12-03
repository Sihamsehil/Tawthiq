import { ZeroAddress } from 'ethers';
import type { Translations } from '../i18n/en';
import { MAX_TITLE_BYTES } from '../types/credential';
import { normalizeSalt } from './hash';
import { parseSerial } from './serial';

export const TITLE_WARNING_BYTES = 56;
export const MIN_INSTITUTION_NAME_CHARS = 2;
export const MAX_INSTITUTION_NAME_CHARS = 80;
export const ADDRESS_CHARS = 42;
export const SALT_CHARS = 32;
export const MIN_MATRICULE_CHARS = 4;
export const MAX_MATRICULE_CHARS = 20;
export const MIN_REVOKE_REASON_CHARS = 3;
export const MAX_REVOKE_REASON_CHARS = 120;

const utf8Encoder = new TextEncoder();

// Unicode letters (including accents), ASCII digits, spaces, hyphens, apostrophes, and dots.
const INSTITUTION_NAME_RE = /^[\p{L}0-9 .'\u2019-]+$/u;
const HEX_ONLY_RE = /^[0-9a-fA-F]*$/;
const LOWER_HEX_RE = /^[0-9a-f]*$/;
const MATRICULE_RE = /^[\p{L}0-9]+$/u;
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

export function getUtf8ByteLength(value: string): number {
  return utf8Encoder.encode(value).length;
}

/**
 * Strips whitespace around or inside pasted/typed wallet addresses while
 * keeping case so uppercase and lowercase inputs are both accepted.
 */
export function cleanAddressInput(raw: string): string {
  return raw.replace(/\s+/g, '');
}

/**
 * Strips spaces/newlines around or inside pasted/typed serial inputs.
 */
export function cleanSerialInput(raw: string): string {
  return raw.replace(/\s+/g, '');
}

/**
 * Cleans user-entered salt values using the shared normalizeSalt formula
 * (trim, remove whitespace, lowercase).
 */
export function cleanSaltInput(raw: string): string {
  return normalizeSalt(raw);
}

/**
 * Returns today's date in YYYY-MM-DD (UTC) so validation aligns consistently
 * with on-chain Unix timestamps across environments.
 */
export function getTodayUtcYmd(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Parses a YYYY-MM-DD string as 23:59:59 UTC on that day, or null if malformed.
 */
export function parseExpiryDateSeconds(dateStr: string): number | null {
  const cleaned = dateStr.trim();
  if (!YMD_RE.test(cleaned)) {
    return null;
  }
  const [year, month, day] = cleaned.split('-').map((p) => Number.parseInt(p, 10));
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return Math.floor(Date.UTC(year, month - 1, day, 23, 59, 59) / 1000);
}

export function validateInstitutionName(raw: string, t: Translations): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return t.admin.errors.nameRequired;
  }
  if (trimmed.length < MIN_INSTITUTION_NAME_CHARS) {
    return t.validation.institutionNameTooShort;
  }
  if (trimmed.length > MAX_INSTITUTION_NAME_CHARS) {
    return t.validation.institutionNameTooLong;
  }
  if (!INSTITUTION_NAME_RE.test(trimmed)) {
    return t.validation.institutionNameInvalidChars;
  }
  return null;
}

export function validateWalletAddress(
  raw: string,
  existingAddresses: readonly string[],
  t: Translations
): string | null {
  const cleaned = cleanAddressInput(raw);
  if (!cleaned) {
    return t.validation.walletRequired;
  }
  if (!/^0x/i.test(cleaned)) {
    return t.validation.walletMustStart0x;
  }

  const body = cleaned.slice(2);
  if (!HEX_ONLY_RE.test(body)) {
    return t.validation.walletInvalidHex;
  }
  if (cleaned.length < ADDRESS_CHARS) {
    return t.validation.walletTooShort.replace('{{count}}', String(cleaned.length));
  }
  if (cleaned.length > ADDRESS_CHARS) {
    return t.validation.walletTooLong.replace('{{count}}', String(cleaned.length));
  }
  if (cleaned.toLowerCase() === ZeroAddress.toLowerCase()) {
    return t.validation.walletZeroAddress;
  }
  if (existingAddresses.some((addr) => addr.toLowerCase() === cleaned.toLowerCase())) {
    return t.admin.errors.duplicateIssuer;
  }
  return null;
}

export function validateExpiryDate(
  dateStr: string,
  noExpiry: boolean,
  t: Translations,
  todayYmd: string = getTodayUtcYmd()
): string | null {
  if (noExpiry) {
    return null;
  }
  const cleaned = dateStr.trim();
  if (!cleaned) {
    return t.validation.expiryRequired;
  }
  if (parseExpiryDateSeconds(cleaned) === null) {
    return t.validation.expiryFormat;
  }
  if (cleaned <= todayYmd) {
    return t.issue.errors.expiryInPast;
  }
  return null;
}

export interface PublicTitleValidation {
  error: string | null;
  warning: string | null;
  bytes: number;
}

export function validatePublicTitle(
  raw: string,
  t: Translations
): PublicTitleValidation {
  const bytes = getUtf8ByteLength(raw);
  const trimmed = raw.trim();

  if (!trimmed) {
    return { error: t.issue.errors.emptyTitle, warning: null, bytes };
  }
  if (bytes > MAX_TITLE_BYTES) {
    return { error: t.issue.errors.titleTooLong, warning: null, bytes };
  }
  if (bytes >= TITLE_WARNING_BYTES) {
    return {
      error: null,
      warning: t.validation.titleByteWarning.replace('{{bytes}}', String(bytes)),
      bytes,
    };
  }
  return { error: null, warning: null, bytes };
}

export function validateMatricule(
  raw: string,
  options: { required: boolean },
  t: Translations
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return options.required ? t.validation.matriculeRequired : null;
  }
  if (!MATRICULE_RE.test(trimmed)) {
    return t.validation.matriculeInvalidChars;
  }
  if (trimmed.length < MIN_MATRICULE_CHARS) {
    return t.validation.matriculeTooShort;
  }
  if (trimmed.length > MAX_MATRICULE_CHARS) {
    return t.validation.matriculeTooLong;
  }
  return null;
}

export function validateSalt(
  raw: string,
  options: { required: boolean },
  t: Translations
): string | null {
  const cleaned = cleanSaltInput(raw);
  if (!cleaned) {
    return options.required ? t.validation.saltRequired : null;
  }
  if (!LOWER_HEX_RE.test(cleaned)) {
    return t.validation.saltInvalidChars;
  }
  if (cleaned.length < SALT_CHARS) {
    return t.validation.saltTooShort.replace('{{count}}', String(cleaned.length));
  }
  if (cleaned.length > SALT_CHARS) {
    return t.validation.saltTooLong.replace('{{count}}', String(cleaned.length));
  }
  return null;
}

export function validateSerial(raw: string, t: Translations): string | null {
  const cleaned = cleanSerialInput(raw);
  if (!cleaned) {
    return t.validation.serialRequired;
  }
  if (parseSerial(cleaned) === null) {
    return t.verify.invalidSerialError;
  }
  return null;
}

export function validateRevokeReason(raw: string, t: Translations): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return t.issue.errors.revokeReasonRequired;
  }
  if (trimmed.length < MIN_REVOKE_REASON_CHARS) {
    return t.validation.revokeReasonTooShort;
  }
  if (trimmed.length > MAX_REVOKE_REASON_CHARS) {
    return t.validation.revokeReasonTooLong;
  }
  return null;
}
