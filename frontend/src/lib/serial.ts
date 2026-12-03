const MAX_UINT32 = 0xffffffff;
const SERIAL_PATTERN = /^(?:cc-(?:\d{4}-)?)?(\d+)$/i;

/**
 * Formats an on-chain uint32 serial and issuedAt Unix timestamp (seconds)
 * into the human-readable display format "CC-{year}-{serial padded to 5 digits}".
 * Uses UTC year so output does not shift across user timezones.
 */
export function formatSerial(
  serial: number | bigint,
  issuedAtSeconds: number | bigint
): string {
  const serialNum = typeof serial === 'bigint' ? Number(serial) : serial;
  const timestampSec =
    typeof issuedAtSeconds === 'bigint' ? Number(issuedAtSeconds) : issuedAtSeconds;

  if (!Number.isInteger(serialNum) || serialNum < 0 || serialNum > MAX_UINT32) {
    throw new RangeError(`Invalid uint32 serial number: ${String(serial)}`);
  }

  if (!Number.isFinite(timestampSec) || timestampSec < 0) {
    throw new RangeError(`Invalid issuedAt timestamp: ${String(issuedAtSeconds)}`);
  }

  const year = new Date(timestampSec * 1000).getUTCFullYear();
  const padded = String(serialNum).padStart(5, '0');
  return `CC-${year}-${padded}`;
}

/**
 * Parses user serial input ("CC-2026-00419", "419", "00419", etc.)
 * into a positive uint32 number, or returns null when invalid.
 * Uses only the final number so the prefix/year is strictly display sugar.
 */
export function parseSerial(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  const match = SERIAL_PATTERN.exec(trimmed);
  if (!match) {
    return null;
  }

  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > MAX_UINT32) {
    return null;
  }

  return parsed;
}
