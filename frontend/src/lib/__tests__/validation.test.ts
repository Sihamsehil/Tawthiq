import { ZeroAddress } from 'ethers';
import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { fr } from '../../i18n/fr';
import {
  cleanAddressInput,
  cleanSaltInput,
  cleanSerialInput,
  getUtf8ByteLength,
  validateExpiryDate,
  validateInstitutionName,
  validateMatricule,
  validatePublicTitle,
  validateRevokeReason,
  validateSalt,
  validateSerial,
  validateWalletAddress,
} from '../validation';

describe('lib/validation (EN & FR rules)', () => {
  it('validates institution names (2 to 80 trimmed chars, accents, allowed punctuation)', () => {
    expect(validateInstitutionName('Université d’Oran 1 - ESI.', en)).toBeNull();
    expect(validateInstitutionName('  AB  ', en)).toBeNull();
    expect(validateInstitutionName('A'.repeat(80), en)).toBeNull();

    expect(validateInstitutionName('   ', en)).toBe(en.admin.errors.nameRequired);
    expect(validateInstitutionName(' A ', en)).toBe(en.validation.institutionNameTooShort);
    expect(validateInstitutionName(' A ', fr)).toBe(fr.validation.institutionNameTooShort);
    expect(validateInstitutionName('A'.repeat(81), en)).toBe(en.validation.institutionNameTooLong);
    expect(validateInstitutionName('Uni @ <script>', en)).toBe(
      en.validation.institutionNameInvalidChars
    );
  });

  it('validates wallet addresses with specific counts, hex check, case insensitivity, zero address, and duplicates', () => {
    const existing = ['0x1111111111111111111111111111111111111111'];
    const validLower = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    const validUpper = '0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

    expect(cleanAddressInput('  0xaa AA  bb  ')).toBe('0xaaAAbb');
    expect(validateWalletAddress(validLower, existing, en)).toBeNull();
    expect(validateWalletAddress(validUpper, existing, en)).toBeNull();

    expect(validateWalletAddress('', existing, en)).toBe(en.validation.walletRequired);
    expect(validateWalletAddress('1234', existing, en)).toBe(en.validation.walletMustStart0x);
    expect(validateWalletAddress('0x123g', existing, en)).toBe('Only 0-9 and a-f are allowed after 0x.');
    expect(validateWalletAddress('0x123g', existing, fr)).toBe(fr.validation.walletInvalidHex);

    // 38 chars = "0x" + 36 hex chars
    const short38 = '0x' + 'a'.repeat(36);
    expect(validateWalletAddress(short38, existing, en)).toBe('Too short: 38 of 42 characters.');
    expect(validateWalletAddress('0x' + 'a'.repeat(42), existing, en)).toBe(
      'Too long: 44 of 42 characters.'
    );
    expect(validateWalletAddress(ZeroAddress, existing, en)).toBe(
      en.validation.walletZeroAddress
    );
    expect(validateWalletAddress(existing[0].toUpperCase(), existing, en)).toBe(
      en.admin.errors.duplicateIssuer
    );
  });

  it('validates expiry dates by rejecting today and past dates unless No expiry is ticked', () => {
    const today = '2026-12-03';
    expect(validateExpiryDate('', true, en, today)).toBeNull();
    expect(validateExpiryDate('', false, en, today)).toBe(en.validation.expiryRequired);
    expect(validateExpiryDate('2026-12-03', false, en, today)).toBe(en.issue.errors.expiryInPast);
    expect(validateExpiryDate('2026-12-02', false, en, today)).toBe(en.issue.errors.expiryInPast);
    expect(validateExpiryDate('2026-02-30', false, en, today)).toBe(en.validation.expiryFormat);
    expect(validateExpiryDate('2026-12-04', false, en, today)).toBeNull();
  });

  it('validates public title using UTF-8 byte counts with 56-byte warning and 64-byte cap', () => {
    expect(getUtf8ByteLength('é')).toBe(2);
    expect(validatePublicTitle('', en).error).toBe(en.issue.errors.emptyTitle);

    const safe = validatePublicTitle('Introduction to Cryptography', en);
    expect(safe.error).toBeNull();
    expect(safe.warning).toBeNull();

    // 28 accented 'é' chars = 56 bytes -> warning without error
    const warn56 = validatePublicTitle('é'.repeat(28), en);
    expect(warn56.bytes).toBe(56);
    expect(warn56.error).toBeNull();
    expect(warn56.warning).toBe('Approaching the 64-byte limit (56 / 64 bytes).');

    // 32 accented 'é' chars = 64 bytes -> still allowed (with warning)
    const max64 = validatePublicTitle('é'.repeat(32), fr);
    expect(max64.bytes).toBe(64);
    expect(max64.error).toBeNull();
    expect(max64.warning).toBe('Proche de la limite de 64 octets (64 / 64 octets).');

    // 33 accented 'é' chars = 66 bytes -> error
    const over66 = validatePublicTitle('é'.repeat(33), en);
    expect(over66.bytes).toBe(66);
    expect(over66.error).toBe(en.issue.errors.titleTooLong);
    expect(over66.warning).toBeNull();
  });

  it('validates matricule (4 to 20 letters or digits) and salt cleaning', () => {
    expect(validateMatricule('', { required: false }, en)).toBeNull();
    expect(validateMatricule('', { required: true }, en)).toBe(en.validation.matriculeRequired);
    expect(validateMatricule('ABC', { required: false }, en)).toBe(en.validation.matriculeTooShort);
    expect(validateMatricule('A'.repeat(21), { required: false }, en)).toBe(
      en.validation.matriculeTooLong
    );
    expect(validateMatricule('2023-456', { required: false }, en)).toBe(
      en.validation.matriculeInvalidChars
    );
    expect(validateMatricule('  ABCD  ', { required: true }, en)).toBeNull();
    expect(validateMatricule('202331048291', { required: true }, en)).toBeNull();

    expect(cleanSaltInput('  9F4A 8C21 E07B4D3E 9A10B2C4 D6E8F012 ')).toBe(
      '9f4a8c21e07b4d3e9a10b2c4d6e8f012'
    );
    expect(validateSalt('', { required: false }, en)).toBeNull();
    expect(validateSalt('', { required: true }, en)).toBe(en.validation.saltRequired);
    expect(validateSalt('9f4a8c21xyz', { required: true }, en)).toBe(en.validation.saltInvalidChars);
    expect(validateSalt('9f4a8c21', { required: true }, en)).toBe('Too short: 8 of 32 characters.');
    expect(
      validateSalt(' 9F4A 8C21 E07B 4D3E 9A10 B2C4 D6E8 F012 ', { required: true }, en)
    ).toBeNull();
  });

  it('validates serial paste cleaning and revoke reasons (3 to 120 chars)', () => {
    expect(cleanSerialInput('  CC - 2026 - 00419  ')).toBe('CC-2026-00419');
    expect(validateSerial('  CC - 2026 - 00419  ', en)).toBeNull();
    expect(validateSerial('419', en)).toBeNull();
    expect(validateSerial('', en)).toBe(en.validation.serialRequired);
    expect(validateSerial('not-a-serial', en)).toBe(en.verify.invalidSerialError);

    expect(validateRevokeReason('', en)).toBe(en.issue.errors.revokeReasonRequired);
    expect(validateRevokeReason('ab', en)).toBe(en.validation.revokeReasonTooShort);
    expect(validateRevokeReason('abc', en)).toBeNull();
    expect(validateRevokeReason('x'.repeat(120), en)).toBeNull();
    expect(validateRevokeReason('x'.repeat(121), fr)).toBe(fr.validation.revokeReasonTooLong);
  });
});
