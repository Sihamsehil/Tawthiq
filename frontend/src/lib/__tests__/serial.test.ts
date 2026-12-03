import { describe, expect, it } from 'vitest';
import { formatSerial, parseSerial } from '../serial';

describe('lib/serial', () => {
  it('formats serial number with UTC year of issuedAt and 5-digit padding', () => {
    const may2026 = Math.floor(Date.UTC(2026, 4, 18, 0, 0, 0) / 1000);
    expect(formatSerial(419, may2026)).toBe('CC-2026-00419');

    const jan2025 = Math.floor(Date.UTC(2025, 0, 1, 0, 0, 0) / 1000);
    expect(formatSerial(1, jan2025)).toBe('CC-2025-00001');

    expect(formatSerial(123456n, BigInt(may2026))).toBe('CC-2026-123456');
  });

  it('parses formatted serials, bare numbers, and zero-padded numbers using only the final number', () => {
    expect(parseSerial('CC-2026-00419')).toBe(419);
    expect(parseSerial('  cc-2024-00419  ')).toBe(419);
    expect(parseSerial('CC-00419')).toBe(419);
    expect(parseSerial('419')).toBe(419);
    expect(parseSerial('00419')).toBe(419);
  });

  it('returns null for invalid serial text or out-of-range numbers', () => {
    expect(parseSerial('')).toBeNull();
    expect(parseSerial('   ')).toBeNull();
    expect(parseSerial('not-a-serial')).toBeNull();
    expect(parseSerial('CC-2026-abc')).toBeNull();
    expect(parseSerial('XX-2026-00419')).toBeNull();
    expect(parseSerial('-419')).toBeNull();
    expect(parseSerial('419.5')).toBeNull();
    expect(parseSerial('0')).toBeNull();
    expect(parseSerial('CC-2026-00000')).toBeNull();
    expect(parseSerial('4294967296')).toBeNull();
  });
});
