import { describe, expect, it } from 'vitest';
import { buildQrSvgPath, buildVerifyUrl, parseQrVerifyPayload } from '../qr';

describe('lib/qr', () => {
  it('builds verification URLs and generates deterministic SVG QR matrix paths', () => {
    const url = buildVerifyUrl('CC-2026-00419', 'http://localhost:5173');
    expect(url).toBe('http://localhost:5173/verify?serial=CC-2026-00419');

    const matrix = buildQrSvgPath(url, 2);
    expect(matrix.size).toBeGreaterThan(20);
    expect(matrix.path.startsWith('M')).toBe(true);
    expect(matrix.path).toContain('h1v1h-1z');
  });

  it('parses full URLs, relative URLs, raw hashes, and raw serial numbers', () => {
    const sampleHash = `0x${'a'.repeat(64)}`;

    expect(parseQrVerifyPayload(`http://localhost:5173/verify?serial=CC-2026-00419`)).toEqual({
      kind: 'serial',
      raw: 'CC-2026-00419',
      serialNum: 419,
    });

    expect(parseQrVerifyPayload(`/verify?hash=${sampleHash.toUpperCase()}`)).toEqual({
      kind: 'hash',
      docHash: sampleHash,
    });

    expect(parseQrVerifyPayload(sampleHash)).toEqual({
      kind: 'hash',
      docHash: sampleHash,
    });

    expect(parseQrVerifyPayload('419')).toEqual({
      kind: 'serial',
      raw: '419',
      serialNum: 419,
    });

    expect(parseQrVerifyPayload('https://example.com/unknown')).toBeNull();
    expect(parseQrVerifyPayload('   ')).toBeNull();
  });
});
