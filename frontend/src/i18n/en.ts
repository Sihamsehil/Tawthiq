export interface Translations {
  form: {
    required: string;
    optional: string;
    optionalSection: string;
    validField: string;
  };
  validation: {
    institutionNameHint: string;
    institutionNameTooShort: string;
    institutionNameTooLong: string;
    institutionNameInvalidChars: string;
    walletHint: string;
    walletRequired: string;
    walletMustStart0x: string;
    walletInvalidHex: string;
    walletTooShort: string;
    walletTooLong: string;
    walletZeroAddress: string;
    credTypeHint: string;
    expiryHint: string;
    expiryRequired: string;
    expiryFormat: string;
    expiryNoExpirySet: string;
    titleHint: string;
    titleByteWarning: string;
    matriculeHint: string;
    matriculeRequired: string;
    matriculeTooShort: string;
    matriculeTooLong: string;
    matriculeInvalidChars: string;
    newSaltHint: string;
    existingSaltHint: string;
    saltRequired: string;
    saltInvalidChars: string;
    saltTooShort: string;
    saltTooLong: string;
    serialHint: string;
    serialRequired: string;
    revokeReasonHint: string;
    revokeReasonTooShort: string;
    revokeReasonTooLong: string;
  };
  common: {
    brandName: string;
    pageTitle: string;
    howItWorks: string;
    localDemoNetwork: string;
    close: string;
    cancel: string;
    confirm: string;
    copy: string;
    copied: string;
    loading: string;
    retry: string;
    backToVerify: string;
    languageLabel: string;
    unitMb: string;
    unitKb: string;
  };
  nav: {
    ariaLabel: string;
    verify: string;
    issue: string;
    holder: string;
    admin: string;
    activity: string;
    walletRequiredTitle: string;
  };
  roles: {
    visitor: string;
    issuer: string;
    admin: string;
  };
  wallet: {
    connect: string;
    connectedLabel: string;
    mockConnectedToast: string;
  };
  network: {
    wrongNetworkTitle: string;
    wrongNetworkBody: string;
    switchButton: string;
    switching: string;
  };
  accessRestricted: {
    adminTitle: string;
    adminBody: string;
    issuerTitle: string;
    issuerBody: string;
    securityFootnote: string;
    noWalletInstalled: string;
  };
  status: {
    valid: string;
    expired: string;
    revoked: string;
    notFound: string;
    issued: string;
    authorized: string;
  };
  credentialTypes: {
    course: string;
    award: string;
    internship: string;
    project: string;
  };
  details: {
    issuer: string;
    issuerAddress: string;
    type: string;
    title: string;
    issueDate: string;
    expiryDate: string;
    revokeDate: string;
    noExpiry: string;
    serial: string;
    fingerprint: string;
    copyFingerprint: string;
  };
  dropZone: {
    prompt: string;
    hint: string;
    chooseButton: string;
    privacyNote: string;
    errorTitle: string;
    errorUnsupportedType: string;
    errorTooLarge: string;
  };
  howItWorks: {
    title: string;
    intro: string;
    steps: Array<{ title: string; body: string }>;
  };
  devMock: {
    ariaLabel: string;
    badge: string;
    roleLabel: string;
    visitor: string;
    issuer: string;
    admin: string;
    verifyStateLabel: string;
    autoState: string;
    serialState: string;
  };
  pages: {
    verifyTitle: string;
    verifySubtitle: string;
    issueTitle: string;
    issueSubtitle: string;
    holderTitle: string;
    holderSubtitle: string;
    adminTitle: string;
    adminSubtitle: string;
    activityTitle: string;
    activitySubtitle: string;
  };
  verify: {
    dividerOr: string;
    serialLabel: string;
    serialPlaceholder: string;
    lookupButton: string;
    invalidSerialError: string;
    checkingHeading: string;
    checkingFileBody: string;
    checkingSerialBody: string;
    resultHeading: string;
    validTitle: string;
    validBody: string;
    verifiedStamp: string;
    expiredTitle: string;
    expiredBody: string;
    revokedTitle: string;
    revokedBody: string;
    notFoundTitle: string;
    notFoundSerialTitle: string;
    notFoundBody: string;
    notFoundDetail: string;
    notFoundSerialDetail: string;
    checkedHashLabel: string;
    serialNotice: string;
    checkAnother: string;
    rpcErrorTitle: string;
    tryAgain: string;
    disabledLookupHint: string;
    qr: {
      heading: string;
      hint: string;
      uploadImage: string;
      scanCamera: string;
      stopCamera: string;
      cameraPrompt: string;
      invalidImage: string;
      noQrFound: string;
      unsupportedPayload: string;
      cameraUnavailable: string;
      cameraDenied: string;
    };
  };
  receipt: {
    registeredLabel: string;
    officialStamp: string;
    print: string;
    downloadJson: string;
    matricule: string;
    salt: string;
    copySalt: string;
    keepSaltWarning: string;
    qrHeading: string;
    qrHint: string;
    qrImageAlt: string;
    downloadQr: string;
    openVerifyLink: string;
    fileErrors: {
      invalidJson: string;
      tooLarge: string;
      invalidStructure: string;
      missingStudentRef: string;
      invalidSalt: string;
    };
  };
  issue: {
    stepChoosePdf: string;
    singleMode: string;
    batchMode: string;
    stepDetails: string;
    credTypeLabel: string;
    expiryDateLabel: string;
    noExpiry: string;
    titleLabel: string;
    titlePlaceholder: string;
    bytesLabel: string;
    studentRefHeading: string;
    sameSaltHint: string;
    storedAsHash: string;
    studentModeNew: string;
    studentModeExisting: string;
    uploadPreviousReceipt: string;
    existingReceiptLoaded: string;
    matriculeLabel: string;
    matriculePlaceholder: string;
    saltLabel: string;
    existingSaltLabel: string;
    existingSaltPlaceholder: string;
    confirmAndSign: string;
    whatBecomesPublicTitle: string;
    whatBecomesPublicBody: string;
    waitingTitle: string;
    waitingBody: string;
    txHashLabel: string;
    issueAnother: string;
    issuedSuccessToast: string;
    defaultFilenameTitle: string;
    errors: {
      noFile: string;
      emptyTitle: string;
      titleTooLong: string;
      expiryInPast: string;
      invalidExistingSalt: string;
      matriculeRequiredWithSalt: string;
      batchEmpty: string;
      batchLimit: string;
      batchHasDuplicates: string;
      batchHasErrors: string;
      revokeReasonRequired: string;
    };
    batch: {
      hint: string;
      noStudentRefNote: string;
      countLabel: string;
      defaultType: string;
      applyDefaults: string;
      removeFile: string;
      statusHashing: string;
      statusReady: string;
      statusDuplicate: string;
      statusError: string;
      issueAllButton: string;
      doneTitle: string;
      doneBody: string;
      downloadAllJson: string;
      clearQueue: string;
    };
    table: {
      heading: string;
      serial: string;
      title: string;
      issueDate: string;
      status: string;
      action: string;
      revokeButton: string;
      revokedLabel: string;
      emptyTitle: string;
      emptyBody: string;
    };
    revokeModal: {
      title: string;
      description: string;
      reasonLabel: string;
      reasonPlaceholder: string;
      reasonDisabledHint: string;
      confirmButton: string;
      successToast: string;
    };
    checklistTitle: string;
    checklistPdf: string;
    checklistTitleItem: string;
    checklistExpiry: string;
    submitDisabledHint: string;
    batchDisabledHint: string;
  };
  holder: {
    uploadHeading: string;
    uploadButton: string;
    uploadHint: string;
    uploadPrivacyNote: string;
    receiptLoadedNotice: string;
    dividerOr: string;
    manualHeading: string;
    matriculeLabel: string;
    matriculePlaceholder: string;
    saltLabel: string;
    saltPlaceholder: string;
    lookupButton: string;
    disabledLookupHint: string;
    missingFieldsError: string;
    recordedCount: string;
    viewReceipt: string;
    emptyTitle: string;
    emptyBody: string;
    receiptModalTitle: string;
    receiptPrivacyNote: string;
  };
  admin: {
    addIssuerHeading: string;
    institutionNameLabel: string;
    institutionNamePlaceholder: string;
    walletAddressLabel: string;
    walletAddressPlaceholder: string;
    approveButton: string;
    approvingButton: string;
    submitDisabledHint: string;
    guideTitle: string;
    guideSteps: [string, string, string];
    tableHeading: string;
    colInstitution: string;
    colAddress: string;
    colStatus: string;
    colAction: string;
    copyAddress: string;
    removeButton: string;
    emptyTitle: string;
    emptyBody: string;
    errors: {
      nameRequired: string;
      invalidAddress: string;
      duplicateIssuer: string;
    };
    addSuccessToast: string;
    removeModal: {
      title: string;
      description: string;
      confirmButton: string;
      successToast: string;
    };
  };
  activity: {
    colDate: string;
    colEvent: string;
    colInstitution: string;
    colSerial: string;
    colFingerprint: string;
    emptyTitle: string;
    emptyBody: string;
    refresh: string;
  };
}

export const en: Translations = {
  form: {
    required: 'Required',
    optional: 'Optional',
    optionalSection: 'Optional',
    validField: 'Looks good',
  },
  validation: {
    institutionNameHint:
      'Official name of the institution, as it should appear on certificates.',
    institutionNameTooShort: 'Too short: enter at least 2 characters.',
    institutionNameTooLong: 'Too long: use 80 characters or fewer.',
    institutionNameInvalidChars:
      'Use only letters (including accents), digits, spaces, hyphens, apostrophes, and dots.',
    walletHint:
      'Starts with 0x, then 40 characters (0-9 and a-f). Copy it from MetaMask.',
    walletRequired: 'Enter the institution’s MetaMask wallet address.',
    walletMustStart0x: 'Must start with 0x followed by 40 characters (0-9 and a-f).',
    walletInvalidHex: 'Only 0-9 and a-f are allowed after 0x.',
    walletTooShort: 'Too short: {{count}} of 42 characters.',
    walletTooLong: 'Too long: {{count}} of 42 characters.',
    walletZeroAddress: 'The zero address cannot be used as an issuer.',
    credTypeHint: 'Select the category displayed when anyone verifies this certificate.',
    expiryHint:
      'Format YYYY-MM-DD. Must be after today. Tick No expiry if it never expires.',
    expiryRequired: 'Choose an expiry date after today, or tick No expiry.',
    expiryFormat: 'Use a valid calendar date in YYYY-MM-DD format.',
    expiryNoExpirySet: 'No expiry selected',
    titleHint:
      'Short public name shown to anyone who verifies. No personal data. Max 64 bytes (accented letters count as 2).',
    titleByteWarning: 'Approaching the 64-byte limit ({{bytes}} / 64 bytes).',
    matriculeHint:
      'Student ID. Never published; only used to build a private hash (4 to 20 letters or digits).',
    matriculeRequired: 'Enter the student matricule (4 to 20 letters or digits).',
    matriculeTooShort: 'Too short: enter at least 4 letters or digits.',
    matriculeTooLong: 'Too long: use 20 letters or digits or fewer.',
    matriculeInvalidChars: 'Use only letters or digits (no spaces or symbols).',
    newSaltHint: 'Keep it: it cannot be recovered.',
    existingSaltHint:
      '32 characters (0-9 and a-f), found on your receipt. Spaces and capital letters are cleaned automatically.',
    saltRequired: 'Enter the 32-character salt from the receipt.',
    saltInvalidChars: 'Only 0-9 and a-f are allowed.',
    saltTooShort: 'Too short: {{count}} of 32 characters.',
    saltTooLong: 'Too long: {{count}} of 32 characters.',
    serialHint:
      'Example: CC-2026-00419. You can also type just the number, for example 419.',
    serialRequired: 'Enter a serial number such as CC-2026-00419 or 419.',
    revokeReasonHint:
      'Explain why. It is recorded in the public event log, so do not include personal data.',
    revokeReasonTooShort: 'Too short: enter at least 3 characters.',
    revokeReasonTooLong: 'Too long: use 120 characters or fewer.',
  },
  common: {
    brandName: 'Tawthiq',
    pageTitle: 'Tawthiq — Credential Verification',
    howItWorks: 'How it works',
    localDemoNetwork: 'Local demo network',
    close: 'Close',
    cancel: 'Cancel',
    confirm: 'Confirm',
    copy: 'Copy',
    copied: 'Copied to clipboard',
    loading: 'Loading…',
    retry: 'Retry',
    backToVerify: 'Return to Verify',
    languageLabel: 'Language selector',
    unitMb: 'MB',
    unitKb: 'KB',
  },
  nav: {
    ariaLabel: 'Main navigation',
    verify: 'Verify',
    issue: 'Issue',
    holder: 'Student access',
    admin: 'Admin',
    activity: 'Public audit trail',
    walletRequiredTitle: 'Requires MetaMask wallet',
  },
  roles: {
    visitor: 'Public access',
    issuer: 'Issuer',
    admin: 'Admin',
  },
  wallet: {
    connect: 'Connect wallet',
    connectedLabel: 'Connected wallet',
    mockConnectedToast: 'Connected demo issuer wallet in mock mode.',
  },
  network: {
    wrongNetworkTitle: 'Wrong Ethereum network',
    wrongNetworkBody: 'Please switch MetaMask to the local demo network (Chain ID {{chainId}}).',
    switchButton: 'Switch network',
    switching: 'Switching…',
  },
  accessRestricted: {
    adminTitle: 'Administrator access required',
    adminBody:
      'The connected account is not authorized to manage issuers. Switch to the admin wallet in MetaMask or return to the Verify page.',
    issuerTitle: 'Authorized issuer access required',
    issuerBody:
      'The connected account does not hold an authorized institution role. Connect an approved issuer wallet in MetaMask or return to the Verify page.',
    securityFootnote:
      'UI access gates only guide navigation; the smart contract enforces permissions on-chain.',
    noWalletInstalled:
      'MetaMask was not detected in this browser. Install or unlock MetaMask to connect an authorized wallet.',
  },
  status: {
    valid: 'Valid',
    expired: 'Expired',
    revoked: 'Revoked',
    notFound: 'Not found',
    issued: 'Issued',
    authorized: 'Authorized',
  },
  credentialTypes: {
    course: 'Course',
    award: 'Award',
    internship: 'Internship',
    project: 'Project',
  },
  details: {
    issuer: 'Issuing Institution',
    issuerAddress: 'Issuer Address',
    type: 'Credential Type',
    title: 'Public Title',
    issueDate: 'Issue Date',
    expiryDate: 'Expiry Date',
    revokeDate: 'Revoke Date',
    noExpiry: 'No expiry',
    serial: 'Serial Number',
    fingerprint: 'Document Fingerprint (SHA-256)',
    copyFingerprint: 'Copy fingerprint',
  },
  dropZone: {
    prompt: 'Drop the certificate here, or choose a file',
    hint: 'PDF format only · 10 MB maximum',
    chooseButton: 'Choose a PDF file',
    privacyNote: 'The file never leaves your device. Only its fingerprint is checked.',
    errorTitle: 'Unsupported file or exceeds size limit',
    errorUnsupportedType: 'Please select a valid PDF file (.pdf).',
    errorTooLarge: 'Please select a PDF file under 10 MB.',
  },
  howItWorks: {
    title: 'How Tawthiq works',
    intro:
      'Independent certificate verification on a local Ethereum registry without exposing personal student documents.',
    steps: [
      {
        title: '1. Local SHA-256 fingerprinting',
        body: 'Your browser computes the cryptographic SHA-256 hash of the PDF locally. Changing a single character produces a completely different fingerprint.',
      },
      {
        title: '2. Privacy by design',
        body: 'Student names, grades, and PDFs never leave your device. Optional student lookup uses a salted hash stored only on the receipt.',
      },
      {
        title: '3. Wallet-free verification',
        body: 'Anyone can verify a PDF or serial number against the public registry with no wallet or account required.',
      },
      {
        title: '4. What is public & on-chain security',
        body: 'Only hashes, institution addresses, credential types, titles, dates, and revocation events are public. The smart contract rejects all unauthorized writes.',
      },
    ],
  },
  devMock: {
    ariaLabel: 'Developer mock controls',
    badge: 'Mock mode',
    roleLabel: 'Demo role:',
    visitor: 'Visitor',
    issuer: 'Issuer',
    admin: 'Admin',
    verifyStateLabel: 'Verify preview:',
    autoState: 'Auto (live mock)',
    serialState: 'Serial',
  },
  pages: {
    verifyTitle: 'Verify a certificate independently',
    verifySubtitle:
      'Check the fingerprint of a PDF certificate against the public registry without contacting the issuing institution.',
    issueTitle: 'Register a new certificate',
    issueSubtitle: 'Issue single or batch PDF credentials and download an official receipt.',
    holderTitle: 'Look up your credentials',
    holderSubtitle:
      'Upload your receipt file (.json) or enter your matricule and salt manually to view your credentials without a wallet.',
    adminTitle: 'Manage Authorized Issuers',
    adminSubtitle: 'Approve or remove institutions permitted to register credentials.',
    activityTitle: 'Public Audit Trail',
    activitySubtitle:
      'Chronological record of credential issuance and revocation events on the local network, with no personal data.',
  },
  verify: {
    dividerOr: 'Or enter a serial number',
    serialLabel: 'Certificate serial number',
    serialPlaceholder: 'CC-YYYY-NNNNN or N',
    lookupButton: 'Look up serial',
    invalidSerialError: 'Enter a valid serial such as CC-YYYY-NNNNN (for example 419).',
    checkingHeading: 'Computing fingerprint and checking…',
    checkingFileBody: 'Calculating the SHA-256 digest locally in your browser.',
    checkingSerialBody: 'Querying the public registry for this serial record.',
    resultHeading: 'Verification Result',
    validTitle: 'This document is authentic',
    validBody: 'The file fingerprint matches the public record with no alterations.',
    verifiedStamp: 'VERIFIED RECORD',
    expiredTitle: 'Authentic, but expired on {{date}}',
    expiredBody: 'Issued by the institution, though its validity period has ended.',
    revokedTitle: 'This credential was revoked on {{date}}',
    revokedBody: 'The issuing institution withdrew this record.',
    notFoundTitle: 'No record matches this file',
    notFoundSerialTitle: 'No record matches this serial number',
    notFoundBody: 'No matching fingerprint was found on the public registry.',
    notFoundDetail:
      'The file was altered, re-saved, or never issued by an authorized institution.',
    notFoundSerialDetail:
      'Check the serial number or upload the PDF file to verify its fingerprint directly.',
    checkedHashLabel: 'Checked Fingerprint (SHA-256)',
    serialNotice:
      'This confirms a record exists. To prove a document is genuine, upload the PDF.',
    checkAnother: 'Check another file',
    rpcErrorTitle: 'Unable to reach the registry',
    tryAgain: 'Try again',
    disabledLookupHint: 'Enter a valid serial number or digits above to look up a record.',
    qr: {
      heading: 'Verify via QR code (optional)',
      hint: 'Upload a QR image from a receipt or scan it with your camera.',
      uploadImage: 'Upload QR image',
      scanCamera: 'Scan with camera',
      stopCamera: 'Stop camera',
      cameraPrompt: 'Point your camera at a Tawthiq verification QR code.',
      invalidImage: 'Please choose a valid image file (.png, .jpg, .svg).',
      noQrFound: 'No readable QR code was found in that image.',
      unsupportedPayload: 'This QR code does not contain a valid Tawthiq serial or hash.',
      cameraUnavailable: 'Camera scanning is not available in this browser.',
      cameraDenied: 'Could not access the camera. Check browser permissions or upload an image.',
    },
  },
  receipt: {
    registeredLabel: 'Credential registered',
    officialStamp: 'OFFICIAL RECEIPT',
    print: 'Print',
    downloadJson: 'Download JSON',
    matricule: 'Student Reference (Matricule)',
    salt: 'Salt (off-chain)',
    copySalt: 'Copy salt',
    keepSaltWarning: 'Keep this receipt: you need the salt to look up your credentials.',
    qrHeading: 'Quick QR verification',
    qrHint: 'Scan this QR code to look up this record on Tawthiq. Upload the PDF to verify file integrity.',
    qrImageAlt: 'Verification QR code for {{serial}}',
    downloadQr: 'Download QR',
    openVerifyLink: 'Open verify link',
    fileErrors: {
      invalidJson: 'Please select a valid JSON receipt file (.json).',
      tooLarge: 'The selected receipt file is too large.',
      invalidStructure: 'This file is not a valid Tawthiq receipt JSON structure.',
      missingStudentRef:
        'This receipt does not contain a student matricule and salt.',
      invalidSalt:
        'The salt in this receipt is invalid (expected 32 hexadecimal characters).',
    },
  },
  issue: {
    stepChoosePdf: '1. Choose certificate PDF',
    singleMode: 'Single file',
    batchMode: 'Batch mode',
    stepDetails: '2. Public credential details',
    credTypeLabel: 'Credential type',
    expiryDateLabel: 'Expiry date',
    noExpiry: 'No expiry',
    titleLabel: 'Short public title',
    titlePlaceholder: 'Public title (max 64 bytes)',
    bytesLabel: 'bytes',
    studentRefHeading: 'Student reference',
    sameSaltHint: 'Use the same salt for every credential of the same student.',
    storedAsHash: 'Stored only as a hash',
    studentModeNew: 'New student',
    studentModeExisting: 'Existing student',
    uploadPreviousReceipt: 'Load previous receipt (.json)',
    existingReceiptLoaded:
      'Previous receipt loaded — matricule and existing salt filled below.',
    matriculeLabel: 'Matricule',
    matriculePlaceholder: 'Letters and digits (4–20)',
    saltLabel: 'Generated salt',
    existingSaltLabel: 'Existing salt',
    existingSaltPlaceholder: '32 characters (0-9, a-f)',
    confirmAndSign: 'Confirm and sign',
    whatBecomesPublicTitle: 'What becomes public',
    whatBecomesPublicBody:
      "Only the file fingerprint, institution name, credential type, public title, and dates are recorded. The student's name and grade stay inside the PDF.",
    waitingTitle: 'Waiting for confirmation…',
    waitingBody:
      'Approve the signature request in MetaMask, then wait for the record to be confirmed on the local network.',
    txHashLabel: 'Transaction Hash',
    issueAnother: 'Issue another credential',
    issuedSuccessToast: 'Credential registered on the public registry.',
    defaultFilenameTitle: 'Certificate',
    errors: {
      noFile: 'Please select a valid PDF file first.',
      emptyTitle: 'Please enter a short public title.',
      titleTooLong: 'The public title must be 64 UTF-8 bytes or fewer.',
      expiryInPast: 'The expiry date must be after today.',
      invalidExistingSalt:
        'Enter the 32-character hexadecimal salt from the student’s previous receipt.',
      matriculeRequiredWithSalt:
        'Enter the student matricule together with the existing salt.',
      batchEmpty: 'Add at least one valid PDF file to the batch.',
      batchLimit: 'A batch cannot contain more than 50 files.',
      batchHasDuplicates:
        'Remove duplicate or already-registered PDFs before signing the batch.',
      batchHasErrors: 'Fix invalid titles or errors in the batch queue before signing.',
      revokeReasonRequired: 'Please enter a reason for revocation.',
    },
    batch: {
      hint: 'Up to 50 PDF files, 10 MB each.',
      noStudentRefNote:
        'Batch mode sets no student reference (holder reference is zero for every item).',
      countLabel: '{{count}} / 50',
      defaultType: 'Default credential type',
      applyDefaults: 'Apply type to all',
      removeFile: 'Remove file',
      statusHashing: 'Hashing…',
      statusReady: 'Ready',
      statusDuplicate: 'Duplicate',
      statusError: 'Error',
      issueAllButton: 'Sign & issue batch ({{count}})',
      doneTitle: 'Batch registered ({{count}} credentials)',
      doneBody:
        'All certificates in the batch were registered on the registry. Download the combined receipts JSON below.',
      downloadAllJson: 'Download all receipts (JSON)',
      clearQueue: 'Start another batch',
    },
    table: {
      heading: 'Credentials issued by this institution',
      serial: 'Serial',
      title: 'Public Title',
      issueDate: 'Issue Date',
      status: 'Status',
      action: 'Action',
      revokeButton: 'Revoke',
      revokedLabel: 'Revoked',
      emptyTitle: 'No credentials issued yet',
      emptyBody: 'Certificates issued by this institution will appear here.',
    },
    revokeModal: {
      title: 'Confirm revocation',
      description: 'This permanently marks the credential as revoked on the public registry.',
      reasonLabel: 'Reason for revocation',
      reasonPlaceholder: 'Brief non-personal reason (3–120 characters)',
      reasonDisabledHint: 'Enter 3 to 120 characters to enable revocation.',
      confirmButton: 'Revoke credential',
      successToast: 'Credential revoked on the registry.',
    },
    checklistTitle: 'Before you sign',
    checklistPdf: 'Certificate PDF selected locally',
    checklistTitleItem: 'Short public title (64 bytes max, no personal data)',
    checklistExpiry: 'Valid expiry date after today, or No expiry ticked',
    submitDisabledHint:
      'Complete all required fields above (PDF, public title, and expiry) to sign.',
    batchDisabledHint:
      'Add at least one PDF and set a valid future expiry (or tick No expiry) to sign.',
  },
  holder: {
    uploadHeading: 'Upload my receipt file (.json)',
    uploadButton: 'Upload my receipt file (.json)',
    uploadHint: 'Reads your matricule and salt from a saved Tawthiq receipt.',
    uploadPrivacyNote:
      'Nothing is uploaded anywhere. Your receipt file is read locally on your device.',
    receiptLoadedNotice: 'Receipt read locally — matching credentials shown below.',
    dividerOr: 'Or',
    manualHeading: 'Enter manually',
    matriculeLabel: 'Student reference (Matricule)',
    matriculePlaceholder: 'Letters and digits (4–20)',
    saltLabel: 'Salt',
    saltPlaceholder: '32 characters (0-9, a-f)',
    lookupButton: 'Look up',
    disabledLookupHint:
      'Enter both your matricule and 32-character salt above to look up credentials.',
    missingFieldsError: 'Enter both your matricule and the salt from your receipt.',
    recordedCount: 'Recorded credentials ({{count}})',
    viewReceipt: 'View receipt',
    emptyTitle: 'No matching credentials found',
    emptyBody:
      'Check your matricule and salt carefully — even one wrong character in the salt gives no result.',
    receiptModalTitle: 'Certificate receipt',
    receiptPrivacyNote:
      'Rebuilt from public registry records (your matricule and salt stay off-chain).',
  },
  admin: {
    addIssuerHeading: 'Add issuer',
    institutionNameLabel: 'Institution name',
    institutionNamePlaceholder: 'Official name (2–80 characters)',
    walletAddressLabel: 'Wallet address (MetaMask)',
    walletAddressPlaceholder: '0x + 40 hex characters',
    approveButton: 'Approve',
    approvingButton: 'Approving…',
    submitDisabledHint:
      'Enter a valid institution name (2–80 characters) and 42-character wallet address to approve.',
    guideTitle: 'How to add an issuer',
    guideSteps: [
      'Ask the institution for its MetaMask wallet address (starting with 0x).',
      'Type its official name exactly as it should appear on certificates.',
      'Click Approve and confirm the signature in MetaMask.',
    ],
    tableHeading: 'Authorized Issuers',
    colInstitution: 'Institution',
    colAddress: 'Wallet Address',
    colStatus: 'Status',
    colAction: 'Action',
    copyAddress: 'Copy address',
    removeButton: 'Remove',
    emptyTitle: 'No authorized issuers',
    emptyBody: 'Approve an institution above to let it register credentials.',
    errors: {
      nameRequired: 'Please enter the institution name.',
      invalidAddress: 'Enter a valid non-zero Ethereum wallet address (0x...).',
      duplicateIssuer: 'This wallet address is already an authorized issuer.',
    },
    addSuccessToast: 'Authorized issuer added to the registry.',
    removeModal: {
      title: 'Remove authorized issuer',
      description:
        "This revokes the institution's permission to issue or revoke credentials. Previously issued certificates remain verifiable.",
      confirmButton: 'Remove issuer',
      successToast: 'Issuer permission removed.',
    },
  },
  activity: {
    colDate: 'Date',
    colEvent: 'Event',
    colInstitution: 'Institution',
    colSerial: 'Serial',
    colFingerprint: 'Fingerprint',
    emptyTitle: 'No activity recorded yet',
    emptyBody: 'Issuance and revocation events will appear here in chronological order.',
    refresh: 'Refresh',
  },
};
