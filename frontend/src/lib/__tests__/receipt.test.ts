import { describe, expect, it } from 'vitest';
import { MOCK_HOLDER_DEMO_RECEIPT } from '../MockRegistry';
import {
  parseStudentReceiptText,
  ReceiptParseError,
  readStudentReceiptFile,
} from '../receipt';

describe('lib/receipt', () => {
  it('parses a valid receipt JSON, normalizes salt, and ignores unknown fields', () => {
    const payload = {
      ...MOCK_HOLDER_DEMO_RECEIPT,
      salt: ' 9F4A 8C21 E07B4D3E 9A10B2C4D6E8F012 ',
      unknownExtraField: { nested: true },
      extraNumber: 42,
    };

    const parsed = parseStudentReceiptText(JSON.stringify(payload));
    expect(parsed.matricule).toBe('202331048291');
    expect(parsed.salt).toBe('9f4a8c21e07b4d3e9a10b2c4d6e8f012');
  });

  it('rejects malformed JSON, wrong types, missing student fields, and invalid salts', async () => {
    expect(() => parseStudentReceiptText('{not json')).toThrowError(ReceiptParseError);
    expect(() => parseStudentReceiptText('[]')).toThrowError('INVALID_STRUCTURE');
    expect(() => parseStudentReceiptText('{"foo":"bar"}')).toThrowError(
      'INVALID_STRUCTURE'
    );
    expect(() =>
      parseStudentReceiptText(
        JSON.stringify({
          version: '1.0',
          serial: 'CC-2026-00419',
          docHash: MOCK_HOLDER_DEMO_RECEIPT.docHash,
        })
      )
    ).toThrowError('MISSING_STUDENT_REF');

    expect(() =>
      parseStudentReceiptText(
        JSON.stringify({
          ...MOCK_HOLDER_DEMO_RECEIPT,
          salt: 'not-a-valid-32-hex-salt',
        })
      )
    ).toThrowError('INVALID_SALT');

    const badExtFile = new File(['{}'], 'receipt.txt', { type: 'text/plain' });
    await expect(readStudentReceiptFile(badExtFile)).rejects.toMatchObject({
      code: 'INVALID_JSON_FILE',
    });

    const validFile = new File([JSON.stringify(MOCK_HOLDER_DEMO_RECEIPT)], 'demo.json', {
      type: 'application/json',
    });
    await expect(readStudentReceiptFile(validFile)).resolves.toEqual({
      matricule: MOCK_HOLDER_DEMO_RECEIPT.matricule,
      salt: MOCK_HOLDER_DEMO_RECEIPT.salt,
    });
  });
});
