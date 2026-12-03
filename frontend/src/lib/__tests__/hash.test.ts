import { sha256, toUtf8Bytes } from 'ethers';
import { describe, expect, it } from 'vitest';
import {
  computeHolderRef,
  generateSalt,
  hashBytes,
  hashFile,
  MAX_PDF_BYTES,
  normalizeSalt,
  validatePdf,
} from '../hash';

describe('lib/hash', () => {
  it('hashes "abc" to the standard SHA-256 vector', async () => {
    const expected =
      '0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

    expect(hashBytes(toUtf8Bytes('abc'))).toBe(expected);

    const file = new File(['abc'], 'sample.pdf', { type: 'application/pdf' });
    const digest = await hashFile(file);
    expect(digest).toBe(expected);
    expect(digest).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it('changes the hash completely when a single letter changes', async () => {
    const original = new File(['CertChain Diploma A'], 'diploma.pdf', {
      type: 'application/pdf',
    });
    const tampered = new File(['CertChain Diploma B'], 'diploma.pdf', {
      type: 'application/pdf',
    });

    const hashA = await hashFile(original);
    const hashB = await hashFile(tampered);

    expect(hashA).not.toBe(hashB);
  });

  it('produces the exact same hash for identical bytes regardless of filename', async () => {
    const bytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52]);
    const fileOne = new File([bytes], 'first.pdf', { type: 'application/pdf' });
    const fileTwo = new File([bytes], 'renamed-copy.pdf', { type: 'application/pdf' });

    const hashOne = await hashFile(fileOne);
    const hashTwo = await hashFile(fileTwo);

    expect(hashOne).toBe(hashTwo);
  });

  it('rejects non-PDF files and files larger than 10 MB with typed error codes', () => {
    const textFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    expect(validatePdf(textFile)).toBe('UNSUPPORTED_TYPE');

    const imageFile = new File(['png'], 'scan.png', { type: 'image/png' });
    expect(validatePdf(imageFile)).toBe('UNSUPPORTED_TYPE');

    const oversizedPdf = {
      name: 'too-big.pdf',
      type: 'application/pdf',
      size: MAX_PDF_BYTES + 1,
    };
    expect(validatePdf(oversizedPdf)).toBe('FILE_TOO_LARGE');

    const exactLimitPdf = {
      name: 'exact.pdf',
      type: '',
      size: MAX_PDF_BYTES,
    };
    expect(validatePdf(exactLimitPdf)).toBeNull();

    const mimeOnlyPdf = {
      name: 'uploaded-blob',
      type: 'application/pdf',
      size: 1024,
    };
    expect(validatePdf(mimeOnlyPdf)).toBeNull();
  });

  it('computes deterministic holderRef and trims whitespace around matricule', () => {
    const salt = '9f4a8c21e07b112233445566778899aa';
    const expected = sha256(toUtf8Bytes(`202331048291:${salt}`)).toLowerCase();

    const refClean = computeHolderRef('202331048291', salt);
    const refPadded = computeHolderRef('  202331048291 \t', salt);

    expect(refClean).toBe(expected);
    expect(refPadded).toBe(refClean);
  });

  it('generates 32 lowercase hex characters for salt and differs across calls', () => {
    const saltOne = generateSalt();
    const saltTwo = generateSalt();

    expect(saltOne).toMatch(/^[0-9a-f]{32}$/);
    expect(saltTwo).toMatch(/^[0-9a-f]{32}$/);
    expect(saltOne).not.toBe(saltTwo);
  });

  it('normalizes salt inputs by trimming, removing spaces, and lowercasing', () => {
    const clean = '9f4a8c21e07b4d3e9a10b2c4d6e8f012';
    const dirty = '  9F4A 8C21  e07b4d3e\t9a10b2c4 d6e8f012  ';

    expect(normalizeSalt(dirty)).toBe(clean);
    expect(computeHolderRef('202331048291', normalizeSalt(dirty))).toBe(
      computeHolderRef('202331048291', clean)
    );
  });
});
