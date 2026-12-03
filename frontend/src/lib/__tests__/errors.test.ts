import { describe, expect, it } from 'vitest';
import { DEFAULT_ADMIN_ROLE, ISSUER_ROLE } from '../../types/credential';
import {
  ContractCustomError,
  getErrorMessage,
  mapError,
  MissingDeploymentError,
  WalletMissingError,
  WrongNetworkError,
} from '../errors';

describe('lib/errors', () => {
  it('maps EIP-1193 wallet, network, and ethers action errors in EN and FR with no raw hex', () => {
    const cases: Array<[unknown, string]> = [
      [{ code: 4001 }, 'USER_REJECTED'],
      [{ code: 'ACTION_REJECTED' }, 'USER_REJECTED'],
      [{ code: 4902 }, 'CHAIN_NOT_ADDED'],
      [new WrongNetworkError(1, 31337), 'WRONG_NETWORK'],
      [new WalletMissingError(), 'WALLET_MISSING'],
      [new MissingDeploymentError(), 'MISSING_DEPLOYMENT'],
      [{ code: 'NETWORK_ERROR', message: 'Failed to fetch' }, 'RPC_UNREACHABLE'],
      [new Error('connect ECONNREFUSED 127.0.0.1:8545'), 'RPC_UNREACHABLE'],
    ];

    for (const [err, expectedCode] of cases) {
      const mapped = mapError(err);
      expect(mapped.code).toBe(expectedCode);
      expect(mapped.message.en).not.toMatch(/0x[0-9a-fA-F]+/);
      expect(mapped.message.fr).not.toMatch(/0x[0-9a-fA-F]+/);
      expect(getErrorMessage(err, 'en')).toBe(mapped.message.en);
      expect(getErrorMessage(err, 'fr')).toBe(mapped.message.fr);
    }
  });

  it('maps ethers CALL_EXCEPTION revert names and AccessControl roles cleanly', () => {
    const adminRevert = {
      code: 'CALL_EXCEPTION',
      revert: {
        name: 'AccessControlUnauthorizedAccount',
        args: ['0x1000000000000000000000000000000000000001', DEFAULT_ADMIN_ROLE],
      },
    };
    expect(mapError(adminRevert).code).toBe('NOT_ADMIN');

    const issuerRevert = {
      code: 'CALL_EXCEPTION',
      revert: {
        name: 'AccessControlUnauthorizedAccount',
        args: ['0x1000000000000000000000000000000000000001', ISSUER_ROLE],
      },
    };
    expect(mapError(issuerRevert).code).toBe('NOT_ISSUER');

    const customNames: Array<[string, string]> = [
      ['NotIssuer', 'NOT_ISSUER'],
      ['NotAdmin', 'NOT_ADMIN'],
      ['NotOriginalIssuerOrAdmin', 'NOT_ORIGINAL_ISSUER'],
      ['DuplicateCredential', 'DUPLICATE_CREDENTIAL'],
      ['ZeroHash', 'ZERO_HASH'],
      ['InvalidCredentialType', 'INVALID_CRED_TYPE'],
      ['ExpiryInPast', 'EXPIRY_IN_PAST'],
      ['TitleTooLong', 'TITLE_TOO_LONG'],
      ['EmptyTitle', 'EMPTY_TITLE'],
      ['AlreadyRevoked', 'ALREADY_REVOKED'],
      ['CredentialNotFound', 'CREDENTIAL_NOT_FOUND'],
      ['BatchTooLarge', 'BATCH_TOO_LARGE'],
      ['EmptyBatch', 'EMPTY_BATCH'],
      ['ArrayLengthMismatch', 'ARRAY_LENGTH_MISMATCH'],
      ['ZeroAddress', 'ZERO_ADDRESS'],
      ['EmptyIssuerName', 'EMPTY_ISSUER_NAME'],
      ['EmptyName', 'EMPTY_ISSUER_NAME'],
      ['DuplicateHash', 'DUPLICATE_CREDENTIAL'],
      ['InvalidType', 'INVALID_CRED_TYPE'],
      ['NotAuthorizedToRevoke', 'NOT_ORIGINAL_ISSUER'],
      ['LengthMismatch', 'ARRAY_LENGTH_MISMATCH'],
      ['IssuerNotFound', 'ISSUER_NOT_FOUND'],
    ];

    for (const [customName, expectedCode] of customNames) {
      const err = new ContractCustomError(customName);
      const mapped = mapError(err);
      expect(mapped.code).toBe(expectedCode);
      expect(mapped.message.en.length).toBeGreaterThan(5);
      expect(mapped.message.fr.length).toBeGreaterThan(5);
    }
  });

  it('falls back safely on unknown reverts without exposing raw hex', () => {
    const rawHexErr = {
      code: 'CALL_EXCEPTION',
      data: '0x08c379a0deadbeef',
      message: 'execution reverted: 0xdeadbeef1234',
    };
    const mapped = mapError(rawHexErr);
    expect(mapped.code).toBe('UNKNOWN_CONTRACT_ERROR');
    expect(mapped.message.en).not.toContain('0x');
    expect(mapped.message.fr).not.toContain('0x');
  });
});
