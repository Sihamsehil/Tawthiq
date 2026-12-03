import { ISSUER_ROLE } from '../types/credential';

export type SupportedLang = 'en' | 'fr';

export type AppErrorCode =
  | 'USER_REJECTED'
  | 'CHAIN_NOT_ADDED'
  | 'WRONG_NETWORK'
  | 'WALLET_MISSING'
  | 'RPC_UNREACHABLE'
  | 'MISSING_DEPLOYMENT'
  | 'NOT_ISSUER'
  | 'NOT_ADMIN'
  | 'NOT_ORIGINAL_ISSUER'
  | 'DUPLICATE_CREDENTIAL'
  | 'ZERO_HASH'
  | 'INVALID_CRED_TYPE'
  | 'EXPIRY_IN_PAST'
  | 'TITLE_TOO_LONG'
  | 'EMPTY_TITLE'
  | 'ALREADY_REVOKED'
  | 'CREDENTIAL_NOT_FOUND'
  | 'BATCH_TOO_LARGE'
  | 'EMPTY_BATCH'
  | 'ARRAY_LENGTH_MISMATCH'
  | 'ZERO_ADDRESS'
  | 'EMPTY_ISSUER_NAME'
  | 'ISSUER_NOT_FOUND'
  | 'UNKNOWN_CONTRACT_ERROR';

export interface MappedAppError {
  code: AppErrorCode;
  message: {
    en: string;
    fr: string;
  };
}

export class ContractCustomError extends Error {
  readonly errorName: string;

  constructor(errorName: string, message?: string) {
    super(message ?? errorName);
    this.name = errorName;
    this.errorName = errorName;
  }
}

export class WalletMissingError extends Error {
  readonly code = 'WALLET_MISSING';

  constructor() {
    super('MetaMask wallet not detected');
    this.name = 'WalletMissingError';
  }
}

export class WrongNetworkError extends Error {
  readonly code = 'WRONG_NETWORK';
  readonly actualChainId: number;
  readonly expectedChainId: number;

  constructor(actualChainId: number, expectedChainId: number) {
    super(`Wrong network: ${actualChainId} (expected ${expectedChainId})`);
    this.name = 'WrongNetworkError';
    this.actualChainId = actualChainId;
    this.expectedChainId = expectedChainId;
  }
}

export class MissingDeploymentError extends Error {
  readonly code = 'MISSING_DEPLOYMENT';

  constructor() {
    super('Contract address not deployed');
    this.name = 'MissingDeploymentError';
  }
}

const MESSAGES: Record<AppErrorCode, { en: string; fr: string }> = {
  USER_REJECTED: {
    en: 'You cancelled the signature request in MetaMask.',
    fr: 'Vous avez annulé la demande de signature dans MetaMask.',
  },
  CHAIN_NOT_ADDED: {
    en: 'The local network is not configured in MetaMask yet.',
    fr: "Le réseau local n'est pas encore configuré dans MetaMask.",
  },
  WRONG_NETWORK: {
    en: 'Please switch MetaMask to the local demo network.',
    fr: 'Veuillez basculer MetaMask vers le réseau de démonstration local.',
  },
  WALLET_MISSING: {
    en: 'MetaMask is required for this action. Install or unlock your wallet.',
    fr: 'MetaMask est requis pour cette action. Installez ou déverrouillez votre portefeuille.',
  },
  RPC_UNREACHABLE: {
    en: 'Cannot reach the local blockchain node. Check that it is running.',
    fr: 'Impossible de joindre le nœud blockchain local. Vérifiez qu’il est démarré.',
  },
  MISSING_DEPLOYMENT: {
    en: 'Registry contract address is not configured yet.',
    fr: "L'adresse du contrat de registre n'est pas encore configurée.",
  },
  NOT_ISSUER: {
    en: 'Only an authorized issuing institution can perform this action.',
    fr: 'Seule une institution émettrice autorisée peut effectuer cette action.',
  },
  NOT_ADMIN: {
    en: 'Administrator permissions are required for this action.',
    fr: 'Les droits d’administrateur sont requis pour cette action.',
  },
  NOT_ORIGINAL_ISSUER: {
    en: 'Only the original issuing institution or an administrator can revoke this credential.',
    fr: "Seul l'émetteur d'origine ou un administrateur peut révoquer ce diplôme.",
  },
  DUPLICATE_CREDENTIAL: {
    en: 'This certificate fingerprint is already registered.',
    fr: 'Cette empreinte de certificat est déjà enregistrée.',
  },
  ZERO_HASH: {
    en: 'Invalid empty document fingerprint.',
    fr: 'Empreinte de document vide ou invalide.',
  },
  INVALID_CRED_TYPE: {
    en: 'Invalid credential type selected.',
    fr: 'Type de certificat sélectionné invalide.',
  },
  EXPIRY_IN_PAST: {
    en: 'The expiry date must be in the future.',
    fr: "La date d'expiration doit être dans le futur.",
  },
  TITLE_TOO_LONG: {
    en: 'The public title must be 64 UTF-8 bytes or fewer.',
    fr: 'Le titre public ne doit pas dépasser 64 octets UTF-8.',
  },
  EMPTY_TITLE: {
    en: 'Please enter a short public title.',
    fr: 'Veuillez saisir un titre public court.',
  },
  ALREADY_REVOKED: {
    en: 'This credential has already been revoked.',
    fr: 'Ce certificat a déjà été révoqué.',
  },
  CREDENTIAL_NOT_FOUND: {
    en: 'No credential matches that fingerprint.',
    fr: 'Aucun certificat ne correspond à cette empreinte.',
  },
  BATCH_TOO_LARGE: {
    en: 'A batch cannot contain more than 50 credentials.',
    fr: 'Un lot ne peut pas dépasser 50 certificats.',
  },
  EMPTY_BATCH: {
    en: 'Please add at least one certificate to the batch.',
    fr: 'Veuillez ajouter au moins un certificat au lot.',
  },
  ARRAY_LENGTH_MISMATCH: {
    en: 'Batch item fields are incomplete or mismatched.',
    fr: 'Les champs du lot sont incomplets ou incohérents.',
  },
  ZERO_ADDRESS: {
    en: 'Please enter a valid non-zero wallet address.',
    fr: 'Veuillez saisir une adresse de portefeuille valide non nulle.',
  },
  EMPTY_ISSUER_NAME: {
    en: 'Please enter the institution name.',
    fr: "Veuillez saisir le nom de l'institution.",
  },
  ISSUER_NOT_FOUND: {
    en: 'This address is not currently an authorized issuer.',
    fr: "Cette adresse n'est pas actuellement un émetteur autorisé.",
  },
  UNKNOWN_CONTRACT_ERROR: {
    en: 'The transaction could not be completed. Please verify your inputs and permissions.',
    fr: "La transaction n'a pas pu aboutir. Vérifiez vos saisies et vos permissions.",
  },
};

const ERROR_NAME_MAP: Record<string, AppErrorCode> = {
  notissuer: 'NOT_ISSUER',
  unauthorizedissuer: 'NOT_ISSUER',
  notadmin: 'NOT_ADMIN',
  unauthorizedadmin: 'NOT_ADMIN',
  notoriginalissuer: 'NOT_ORIGINAL_ISSUER',
  notoriginalissueroradmin: 'NOT_ORIGINAL_ISSUER',
  unauthorizedrevoker: 'NOT_ORIGINAL_ISSUER',
  notauthorizedtorevoke: 'NOT_ORIGINAL_ISSUER',
  duplicatecredential: 'DUPLICATE_CREDENTIAL',
  duplicatehash: 'DUPLICATE_CREDENTIAL',
  credentialalreadyexists: 'DUPLICATE_CREDENTIAL',
  alreadyissued: 'DUPLICATE_CREDENTIAL',
  zerohash: 'ZERO_HASH',
  invaliddochash: 'ZERO_HASH',
  invalidcredentialtype: 'INVALID_CRED_TYPE',
  invalidcredtype: 'INVALID_CRED_TYPE',
  invalidtype: 'INVALID_CRED_TYPE',
  expiryinpast: 'EXPIRY_IN_PAST',
  invalidexpiry: 'EXPIRY_IN_PAST',
  titletoolong: 'TITLE_TOO_LONG',
  emptytitle: 'EMPTY_TITLE',
  alreadyrevoked: 'ALREADY_REVOKED',
  credentialalreadyrevoked: 'ALREADY_REVOKED',
  credentialnotfound: 'CREDENTIAL_NOT_FOUND',
  notfound: 'CREDENTIAL_NOT_FOUND',
  batchtoolarge: 'BATCH_TOO_LARGE',
  emptybatch: 'EMPTY_BATCH',
  arraylengthmismatch: 'ARRAY_LENGTH_MISMATCH',
  lengthmismatch: 'ARRAY_LENGTH_MISMATCH',
  zeroaddress: 'ZERO_ADDRESS',
  invalidaddress: 'ZERO_ADDRESS',
  emptyissuername: 'EMPTY_ISSUER_NAME',
  emptyname: 'EMPTY_ISSUER_NAME',
  issuernotfound: 'ISSUER_NOT_FOUND',
  notanissuer: 'ISSUER_NOT_FOUND',
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === 'object' && value !== null) {
    return value as Record<string, unknown>;
  }
  return null;
}

function makeMappedError(code: AppErrorCode): MappedAppError {
  return { code, message: MESSAGES[code] };
}

function mapCustomErrorName(rawName: string, revertArgs?: unknown[]): AppErrorCode | null {
  const normalized = rawName.trim().toLowerCase();
  if (normalized === 'accesscontrolunauthorizedaccount') {
    const neededRole = typeof revertArgs?.[1] === 'string' ? revertArgs[1].toLowerCase() : '';
    if (neededRole === ISSUER_ROLE.toLowerCase()) {
      return 'NOT_ISSUER';
    }
    return 'NOT_ADMIN';
  }
  return ERROR_NAME_MAP[normalized] ?? null;
}

function collectCandidateErrors(err: unknown): Record<string, unknown>[] {
  const list: Record<string, unknown>[] = [];
  const queue: unknown[] = [err];
  const seen = new Set<unknown>();

  while (queue.length > 0) {
    const current = queue.shift();
    const record = asRecord(current);
    if (!record || seen.has(record)) continue;
    seen.add(record);
    list.push(record);
    if ('error' in record) queue.push(record.error);
    if ('info' in record) queue.push(record.info);
    if ('cause' in record) queue.push(record.cause);
  }
  return list;
}

/**
 * Translates EIP-1193 wallet errors, RPC connectivity errors, ethers v6 errors,
 * and smart-contract custom errors into safe, human-readable EN/FR messages.
 * Never returns raw hexadecimal revert payloads.
 */
export function mapError(err: unknown): MappedAppError {
  if (err instanceof WalletMissingError) return makeMappedError('WALLET_MISSING');
  if (err instanceof WrongNetworkError) return makeMappedError('WRONG_NETWORK');
  if (err instanceof MissingDeploymentError) return makeMappedError('MISSING_DEPLOYMENT');

  if (err instanceof ContractCustomError) {
    const mapped = mapCustomErrorName(err.errorName);
    return makeMappedError(mapped ?? 'UNKNOWN_CONTRACT_ERROR');
  }

  const records = collectCandidateErrors(err);

  for (const record of records) {
    const code = record.code;
    if (code === 4001 || code === 'ACTION_REJECTED') {
      return makeMappedError('USER_REJECTED');
    }
    if (code === 4902) {
      return makeMappedError('CHAIN_NOT_ADDED');
    }
    if (code === 'WRONG_NETWORK') {
      return makeMappedError('WRONG_NETWORK');
    }
    if (code === 'WALLET_MISSING') {
      return makeMappedError('WALLET_MISSING');
    }
    if (code === 'MISSING_DEPLOYMENT') {
      return makeMappedError('MISSING_DEPLOYMENT');
    }
  }

  for (const record of records) {
    const revert = asRecord(record.revert);
    if (revert && typeof revert.name === 'string') {
      const args = Array.isArray(revert.args) ? revert.args : undefined;
      const mapped = mapCustomErrorName(revert.name, args);
      if (mapped) return makeMappedError(mapped);
    }

    if (typeof record.errorName === 'string') {
      const mapped = mapCustomErrorName(record.errorName);
      if (mapped) return makeMappedError(mapped);
    }

    if (typeof record.name === 'string') {
      const mapped = mapCustomErrorName(record.name);
      if (mapped) return makeMappedError(mapped);
    }

    if (typeof record.reason === 'string') {
      const cleanReason = record.reason.replace(/^execution reverted:\s*/i, '').trim();
      const mapped = mapCustomErrorName(cleanReason);
      if (mapped) return makeMappedError(mapped);
    }
  }

  for (const record of records) {
    const code = record.code;
    if (code === 'NETWORK_ERROR' || code === 'TIMEOUT' || code === 'SERVER_ERROR') {
      return makeMappedError('RPC_UNREACHABLE');
    }
    const msg = typeof record.message === 'string' ? record.message.toLowerCase() : '';
    const shortMsg =
      typeof record.shortMessage === 'string' ? record.shortMessage.toLowerCase() : '';
    const combined = `${msg} ${shortMsg}`;
    if (
      combined.includes('failed to fetch') ||
      combined.includes('econnrefused') ||
      combined.includes('network error') ||
      combined.includes('could not detect network') ||
      combined.includes('missing response')
    ) {
      return makeMappedError('RPC_UNREACHABLE');
    }
  }

  return makeMappedError('UNKNOWN_CONTRACT_ERROR');
}

export function getErrorMessage(err: unknown, lang: SupportedLang): string {
  return mapError(err).message[lang];
}
