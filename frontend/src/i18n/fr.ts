import { Translations } from './en';

export const fr: Translations = {
  form: {
    required: 'Obligatoire',
    optional: 'Optionnel',
    optionalSection: 'Optionnel',
    validField: 'Format valide',
  },
  validation: {
    institutionNameHint:
      'Nom officiel de l’institution, tel qu’il doit apparaître sur les certificats.',
    institutionNameTooShort: 'Trop court : saisissez au moins 2 caractères.',
    institutionNameTooLong: 'Trop long : utilisez 80 caractères ou moins.',
    institutionNameInvalidChars:
      'Utilisez uniquement des lettres (y compris accentuées), chiffres, espaces, traits d’union, apostrophes et points.',
    walletHint:
      'Commence par 0x, puis 40 caractères (0-9 et a-f). Copiez-la depuis MetaMask.',
    walletRequired: 'Adresse de portefeuille requise.',
    walletMustStart0x: 'Doit commencer par 0x suivi de 40 caractères (0-9 et a-f).',
    walletInvalidHex: 'Seuls les caractères 0-9 et a-f sont autorisés après 0x.',
    walletTooShort: 'Trop court : {{count}} sur 42 caractères.',
    walletTooLong: 'Trop long : {{count}} sur 42 caractères.',
    walletZeroAddress: 'L’adresse nulle ne peut pas être utilisée comme émetteur.',
    credTypeHint:
      'Sélectionnez la catégorie affichée lors de la vérification publique.',
    expiryHint:
      'Format AAAA-MM-JJ. Doit être après aujourd’hui. Cochez Sans expiration s’il n’expire jamais.',
    expiryRequired:
      'Date d’expiration requise sauf Sans expiration.',
    expiryFormat: 'Date invalide au format AAAA-MM-JJ.',
    expiryNoExpirySet: 'Sans expiration sélectionnée',
    titleHint:
      'Nom public court affiché lors de la vérification. Aucune donnée personnelle. Max 64 octets (les lettres accentuées comptent pour 2).',
    titleByteWarning: 'Proche de la limite de 64 octets ({{bytes}} / 64 octets).',
    matriculeHint:
      'Identifiant étudiant. Jamais publié ; utilisé uniquement pour calculer une empreinte privée (4 à 20 lettres ou chiffres).',
    matriculeRequired: 'Matricule requis (4 à 20 lettres ou chiffres).',
    matriculeTooShort: 'Trop court : saisissez au moins 4 lettres ou chiffres.',
    matriculeTooLong: 'Trop long : utilisez 20 lettres ou chiffres maximum.',
    matriculeInvalidChars:
      'Utilisez uniquement des lettres ou des chiffres (sans espace ni symbole).',
    newSaltHint: 'Conservez-le : il ne peut pas être récupéré.',
    existingSaltHint:
      '32 caractères (0-9 et a-f), figurant sur votre reçu. Espaces et majuscules sont nettoyés automatiquement.',
    saltRequired: 'Sel requis (32 caractères hexadécimaux).',
    saltInvalidChars: 'Seuls les caractères 0-9 et a-f sont autorisés.',
    saltTooShort: 'Trop court : {{count}} sur 32 caractères.',
    saltTooLong: 'Trop long : {{count}} sur 32 caractères.',
    serialHint:
      'Exemple : CC-2026-00419. Vous pouvez aussi saisir uniquement le numéro, par exemple 419.',
    serialRequired: 'Numéro de série requis.',
    revokeReasonHint:
      'Expliquez le motif. Il est enregistré dans le journal public, n’y mettez aucune donnée personnelle.',
    revokeReasonTooShort: 'Trop court : saisissez au moins 3 caractères.',
    revokeReasonTooLong: 'Trop long : utilisez 120 caractères ou moins.',
  },
  common: {
    brandName: 'Tawthiq',
    pageTitle: 'Tawthiq — Vérification de certificats',
    howItWorks: 'Comment ça fonctionne',
    localDemoNetwork: 'Réseau de démo local',
    close: 'Fermer',
    cancel: 'Annuler',
    confirm: 'Confirmer',
    copy: 'Copier',
    copied: 'Copié dans le presse-papiers',
    loading: 'Chargement…',
    retry: 'Réessayer',
    backToVerify: 'Retour à la vérification',
    languageLabel: 'Sélecteur de langue',
    unitMb: 'Mo',
    unitKb: 'Ko',
  },
  nav: {
    ariaLabel: 'Navigation principale',
    verify: 'Vérifier',
    issue: 'Émettre',
    holder: 'Espace étudiant',
    admin: 'Admin',
    activity: 'Journal d’audit public',
    walletRequiredTitle: 'Portefeuille MetaMask requis',
  },
  roles: {
    visitor: 'Accès public',
    issuer: 'Émetteur',
    admin: 'Administrateur',
  },
  wallet: {
    connect: 'Connecter le portefeuille',
    connectedLabel: 'Portefeuille connecté',
    mockConnectedToast: 'Portefeuille émetteur de démo connecté en mode simulé.',
  },
  network: {
    wrongNetworkTitle: 'Mauvais réseau Ethereum',
    wrongNetworkBody:
      'Veuillez basculer MetaMask vers le réseau de démonstration local (Chain ID {{chainId}}).',
    switchButton: 'Changer de réseau',
    switching: 'Basculement…',
  },
  accessRestricted: {
    adminTitle: 'Accès administrateur requis',
    adminBody:
      'Le compte connecté n’est pas autorisé à gérer les émetteurs. Basculez vers le portefeuille administrateur dans MetaMask ou revenez à la page Vérifier.',
    issuerTitle: 'Accès émetteur autorisé requis',
    issuerBody:
      'Le compte connecté ne possède pas le rôle d’institution émettrice. Connectez un portefeuille autorisé dans MetaMask ou revenez à la page Vérifier.',
    securityFootnote:
      'Le masquage dans l’interface guide la navigation ; le contrat intelligent contrôle réellement les permissions sur la blockchain.',
    noWalletInstalled:
      'MetaMask n’a pas été détecté dans ce navigateur. Installez ou déverrouillez MetaMask pour connecter un portefeuille autorisé.',
  },
  status: {
    valid: 'Valide',
    expired: 'Expiré',
    revoked: 'Révoqué',
    notFound: 'Introuvable',
    issued: 'Émis',
    authorized: 'Autorisé',
  },
  credentialTypes: {
    course: 'Cours',
    award: 'Prix / Distinction',
    internship: 'Stage',
    project: 'Projet',
  },
  details: {
    issuer: 'Institution émettrice',
    issuerAddress: 'Adresse de l’émetteur',
    type: 'Type de certificat',
    title: 'Titre public',
    issueDate: 'Date d’émission',
    expiryDate: 'Date d’expiration',
    revokeDate: 'Date de révocation',
    noExpiry: 'Sans expiration',
    serial: 'Numéro de série',
    fingerprint: 'Empreinte du document (SHA-256)',
    copyFingerprint: 'Copier l’empreinte',
  },
  dropZone: {
    prompt: 'Déposez le certificat ici, ou choisissez un fichier',
    hint: 'Format PDF uniquement · 10 Mo maximum',
    chooseButton: 'Choisir un fichier PDF',
    privacyNote:
      'Le fichier ne quitte jamais votre appareil. Seule son empreinte est vérifiée.',
    errorTitle: 'Fichier non pris en charge ou taille dépassée',
    errorUnsupportedType: 'Veuillez sélectionner un fichier PDF valide (.pdf).',
    errorTooLarge: 'Veuillez sélectionner un fichier PDF de moins de 10 Mo.',
  },
  howItWorks: {
    title: 'Comment fonctionne Tawthiq',
    intro:
      'Vérification indépendante de certificats sur un registre Ethereum local, sans exposer de données personnelles.',
    steps: [
      {
        title: '1. Empreinte SHA-256 locale',
        body: 'Votre navigateur calcule l’empreinte SHA-256 du fichier PDF localement. Modifier un seul caractère produit une empreinte totalement différente.',
      },
      {
        title: '2. Confidentialité par conception',
        body: 'Les noms, notes et fichiers PDF ne quittent jamais votre appareil. La recherche étudiant utilise un condensat salé conservé uniquement sur le reçu.',
      },
      {
        title: '3. Vérification sans portefeuille',
        body: 'N’importe qui peut vérifier un PDF ou un numéro de série auprès du registre public sans compte ni portefeuille.',
      },
      {
        title: '4. Données publiques et sécurité',
        body: 'Seuls les empreintes, adresses d’institutions, types, titres, dates et révocations sont publics. Le contrat intelligent rejette toute écriture non autorisée.',
      },
    ],
  },
  devMock: {
    ariaLabel: 'Contrôles de démonstration',
    badge: 'Mode simulé',
    roleLabel: 'Rôle de démo :',
    visitor: 'Visiteur',
    issuer: 'Émetteur',
    admin: 'Administrateur',
    verifyStateLabel: 'Aperçu Vérifier :',
    autoState: 'Auto (registre simulé)',
    serialState: 'Numéro de série',
  },
  pages: {
    verifyTitle: 'Vérifier un certificat en toute autonomie',
    verifySubtitle:
      'Vérifiez un certificat PDF ou un numéro de série sur le registre public.',
    issueTitle: 'Enregistrer un nouveau certificat',
    issueSubtitle:
      'Enregistrez des certificats PDF sur la blockchain.',
    holderTitle: 'Consulter vos certificats',
    holderSubtitle:
      'Consultez vos certificats avec un reçu JSON ou votre matricule et sel.',
    adminTitle: 'Gérer les émetteurs autorisés',
    adminSubtitle:
      'Approuvez ou retirez les institutions émettrices autorisées.',
    activityTitle: 'Journal d’audit public',
    activitySubtitle:
      'Événements publics d’émission et de révocation sur le réseau local.',
  },
  verify: {
    dividerOr: 'Ou numéro de série',
    serialLabel: 'Numéro de série du certificat',
    serialPlaceholder: 'CC-2026-00419',
    lookupButton: 'Rechercher par numéro',
    invalidSerialError:
      'Numéro de série invalide (exemple : CC-2026-00419 ou 419).',
    checkingHeading: 'Calcul de l’empreinte et vérification…',
    checkingFileBody: 'Calcul de l’empreinte SHA-256 localement dans votre navigateur.',
    checkingSerialBody: 'Interrogation du registre public pour ce numéro de série.',
    resultHeading: 'Résultat de vérification',
    validTitle: 'Ce document est authentique',
    validBody:
      'L’empreinte du fichier correspond au registre public sans aucune modification.',
    verifiedStamp: 'REGISTRE VÉRIFIÉ',
    expiredTitle: 'Authentique, mais expiré le {{date}}',
    expiredBody: 'Émis par l’institution, mais sa période de validité est terminée.',
    revokedTitle: 'Ce certificat a été révoqué le {{date}}',
    revokedBody: 'L’institution émettrice a retiré cet enregistrement.',
    notFoundTitle: 'Aucun enregistrement ne correspond à ce fichier',
    notFoundSerialTitle: 'Aucun enregistrement ne correspond à ce numéro de série',
    notFoundBody:
      'Aucune empreinte correspondante n’a été trouvée dans le registre public.',
    notFoundDetail:
      'Le fichier a été modifié, réenregistré, ou n’a jamais été émis par une institution autorisée.',
    notFoundSerialDetail:
      'Vérifiez le numéro de série ou importez le fichier PDF pour contrôler son empreinte directement.',
    checkedHashLabel: 'Empreinte vérifiée (SHA-256)',
    serialNotice:
      'Cela confirme qu’un enregistrement existe. Pour prouver l’authenticité d’un document, importez le PDF.',
    checkAnother: 'Vérifier un autre fichier',
    rpcErrorTitle: 'Impossible de joindre le registre',
    tryAgain: 'Réessayer',
    disabledLookupHint:
      'Saisissez un numéro de série valide ou des chiffres ci-dessus pour rechercher.',
    qr: {
      heading: 'Vérifier par QR code',
      hint: 'Importez une image QR ou scannez avec la caméra.',
      uploadImage: 'Importer une image QR',
      scanCamera: 'Scanner avec la caméra',
      stopCamera: 'Arrêter la caméra',
      cameraPrompt: 'Pointez votre caméra vers un QR code de vérification Tawthiq.',
      invalidImage: 'Veuillez sélectionner une image valide (.png, .jpg, .svg).',
      noQrFound: 'Aucun QR code lisible n’a été détecté dans cette image.',
      unsupportedPayload: 'Ce QR code ne contient pas de numéro de série ou d’empreinte Tawthiq valide.',
      cameraUnavailable: 'La lecture par caméra n’est pas disponible dans ce navigateur.',
      cameraDenied: 'Accès à la caméra refusé. Vérifiez les permissions ou importez une image.',
    },
  },
  receipt: {
    registeredLabel: 'Certificat enregistré',
    officialStamp: 'REÇU OFFICIEL',
    print: 'Imprimer',
    downloadJson: 'Télécharger JSON',
    matricule: 'Référence étudiant (Matricule)',
    salt: 'Sel (hors chaîne)',
    copySalt: 'Copier le sel',
    keepSaltWarning:
      'Conservez ce reçu : vous aurez besoin du sel pour consulter vos certificats.',
    qrHeading: 'Vérification rapide par QR code',
    qrHint: 'Scannez ce QR code pour consulter ce certificat sur Tawthiq. Importez le PDF pour prouver l’intégrité du fichier.',
    qrImageAlt: 'QR code de vérification pour {{serial}}',
    downloadQr: 'Télécharger QR',
    openVerifyLink: 'Ouvrir le lien',
    fileErrors: {
      invalidJson: 'Veuillez sélectionner un fichier reçu JSON valide (.json).',
      tooLarge: 'Le fichier reçu sélectionné est trop volumineux.',
      invalidStructure: 'Ce fichier n’est pas un reçu Tawthiq JSON valide.',
      missingStudentRef:
        'Ce reçu ne contient pas de matricule étudiant ni de sel.',
      invalidSalt:
        'Le sel contenu dans ce reçu est invalide (32 caractères hexadécimaux attendus).',
    },
  },
  issue: {
    stepChoosePdf: '1. Choisir le PDF du certificat',
    singleMode: 'Fichier unique',
    batchMode: 'Mode lot',
    stepDetails: '2. Détails publics du certificat',
    credTypeLabel: 'Type de certificat',
    expiryDateLabel: 'Date d’expiration',
    noExpiry: 'Sans expiration',
    titleLabel: 'Titre public court',
    titlePlaceholder: 'Introduction à la cryptographie',
    bytesLabel: 'octets',
    studentRefHeading: 'Référence étudiant',
    sameSaltHint: 'Utilisez le même sel pour chaque certificat d’un même étudiant.',
    storedAsHash: 'Enregistrée uniquement sous forme d’empreinte',
    studentModeNew: 'Nouvel étudiant',
    studentModeExisting: 'Étudiant existant',
    uploadPreviousReceipt: 'Importer un reçu précédent (.json)',
    existingReceiptLoaded:
      'Reçu précédent importé — matricule et sel existant renseignés ci-dessous.',
    matriculeLabel: 'Matricule',
    matriculePlaceholder: '202400123456',
    saltLabel: 'Sel généré',
    existingSaltLabel: 'Sel existant',
    existingSaltPlaceholder: 'a1b2c3d4e5f67890a1b2c3d4e5f67890',
    confirmAndSign: 'Confirmer et signer',
    whatBecomesPublicTitle: 'Ce qui devient public',
    whatBecomesPublicBody:
      'Seuls l’empreinte du fichier, le nom de l’institution, le type, le titre public et les dates sont enregistrés. Le nom et la note de l’étudiant restent dans le PDF.',
    waitingTitle: 'En attente de confirmation…',
    waitingBody:
      'Approuvez la demande de signature dans MetaMask, puis attendez la confirmation sur le réseau local.',
    txHashLabel: 'Hash de transaction',
    issueAnother: 'Émettre un autre certificat',
    issuedSuccessToast: 'Certificat enregistré dans le registre public.',
    defaultFilenameTitle: 'Certificat',
    errors: {
      noFile: 'Fichier PDF requis.',
      emptyTitle: 'Titre public requis.',
      titleTooLong: 'Le titre public ne doit pas dépasser 64 octets UTF-8.',
      expiryInPast: 'La date d’expiration doit être après aujourd’hui.',
      invalidExistingSalt:
        'Le sel doit contenir 32 caractères hexadécimaux.',
      matriculeRequiredWithSalt:
        'Le matricule est requis avec un sel existant.',
      batchEmpty: 'Ajoutez au moins un fichier PDF valide au lot.',
      batchLimit: 'Un lot ne peut pas dépasser 50 fichiers.',
      batchHasDuplicates:
        'Supprimez les PDF en double ou déjà enregistrés avant de signer le lot.',
      batchHasErrors:
        'Corrigez les titres invalides ou les erreurs du lot avant de signer.',
      revokeReasonRequired: 'Motif de révocation requis.',
    },
    batch: {
      hint: 'Jusqu’à 50 fichiers PDF, 10 Mo chacun.',
      noStudentRefNote:
        'Le mode lot n’associe aucune référence étudiant (référence nulle pour chaque certificat).',
      countLabel: '{{count}} / 50',
      defaultType: 'Type par défaut',
      applyDefaults: 'Appliquer à tous',
      removeFile: 'Retirer le fichier',
      statusHashing: 'Empreinte…',
      statusReady: 'Prêt',
      statusDuplicate: 'Doublon',
      statusError: 'Erreur',
      issueAllButton: 'Signer et émettre le lot ({{count}})',
      doneTitle: 'Lot enregistré ({{count}} certificats)',
      doneBody:
        'Tous les certificats du lot ont été enregistrés. Téléchargez le fichier JSON combiné ci-dessous.',
      downloadAllJson: 'Télécharger tous les reçus (JSON)',
      clearQueue: 'Nouveau lot',
    },
    table: {
      heading: 'Certificats émis par cette institution',
      serial: 'Série',
      title: 'Titre public',
      issueDate: 'Date d’émission',
      status: 'Statut',
      action: 'Action',
      revokeButton: 'Révoquer',
      revokedLabel: 'Révoqué',
      emptyTitle: 'Aucun certificat émis pour le moment',
      emptyBody: 'Les certificats émis par cette institution apparaîtront ici.',
    },
    revokeModal: {
      title: 'Confirmer la révocation',
      description:
        'Cette action marque définitivement le certificat comme révoqué dans le registre public.',
      reasonLabel: 'Motif de révocation',
      reasonPlaceholder: 'Erreur de saisie sur le certificat',
      reasonDisabledHint: '3 à 120 caractères requis.',
      confirmButton: 'Révoquer le certificat',
      successToast: 'Certificat révoqué dans le registre.',
    },
    checklistTitle: 'Avant de signer',
    checklistPdf: 'Fichier PDF du certificat sélectionné localement',
    checklistTitleItem: 'Titre public court (64 octets max, sans donnée personnelle)',
    checklistExpiry: 'Date d’expiration valide après aujourd’hui, ou Sans expiration cochée',
    submitDisabledHint:
      'Complétez les champs obligatoires ci-dessus (PDF, titre public et expiration) pour signer.',
    batchDisabledHint:
      'Ajoutez au moins un PDF et choisissez une expiration après aujourd’hui (ou Sans expiration).',
  },
  holder: {
    uploadHeading: 'Importer mon fichier reçu (.json)',
    uploadButton: 'Importer mon fichier reçu (.json)',
    uploadHint: 'Lit votre matricule et votre sel depuis un reçu Tawthiq enregistré.',
    uploadPrivacyNote:
      'Aucun fichier n’est envoyé en ligne. Votre reçu est lu localement sur votre appareil.',
    receiptLoadedNotice: 'Reçu lu localement — certificats correspondants affichés ci-dessous.',
    dividerOr: 'Ou',
    manualHeading: 'Recherche manuelle',
    matriculeLabel: 'Référence étudiant (Matricule)',
    matriculePlaceholder: '202400123456',
    saltLabel: 'Sel',
    saltPlaceholder: 'a1b2c3d4e5f67890a1b2c3d4e5f67890',
    lookupButton: 'Rechercher',
    disabledLookupHint:
      'Matricule et sel à 32 caractères requis.',
    missingFieldsError: 'Le matricule et le sel sont tous deux requis.',
    recordedCount: 'Certificats enregistrés ({{count}})',
    viewReceipt: 'Voir le reçu',
    emptyTitle: 'Aucun certificat correspondant trouvé',
    emptyBody:
      'Vérifiez attentivement votre matricule et votre sel : même un seul caractère erroné dans le sel ne renvoie aucun résultat.',
    receiptModalTitle: 'Reçu du certificat',
    receiptPrivacyNote:
      'Reconstruit depuis le registre public (votre matricule et votre sel restent hors chaîne).',
  },
  admin: {
    addIssuerHeading: 'Ajouter un émetteur',
    institutionNameLabel: 'Nom de l’institution',
    institutionNamePlaceholder: "Université d'Alger 1",
    walletAddressLabel: 'Adresse du portefeuille (MetaMask)',
    walletAddressPlaceholder: '0x…',
    approveButton: 'Approuver',
    approvingButton: 'Approbation…',
    submitDisabledHint:
      'Nom d’institution et adresse de portefeuille valides requis.',
    guideTitle: 'Comment ajouter un émetteur',
    guideSteps: [
      'L’institution fournit son adresse MetaMask (0x…).',
      'Le nom officiel apparaît sur les certificats.',
      'MetaMask confirme la signature.',
    ],
    tableHeading: 'Émetteurs autorisés',
    colInstitution: 'Institution',
    colAddress: 'Adresse du portefeuille',
    colStatus: 'Statut',
    colAction: 'Action',
    copyAddress: 'Copier l’adresse',
    removeButton: 'Retirer',
    emptyTitle: 'Aucun émetteur autorisé',
    emptyBody: 'Approuvez une institution ci-dessus pour l’autoriser à enregistrer des certificats.',
    errors: {
      nameRequired: 'Nom de l’institution requis.',
      invalidAddress: 'Adresse Ethereum non nulle invalide.',
      duplicateIssuer: 'Cette adresse de portefeuille est déjà un émetteur autorisé.',
    },
    addSuccessToast: 'Émetteur autorisé ajouté au registre.',
    removeModal: {
      title: 'Retirer l’émetteur autorisé',
      description:
        'Cette action retire à l’institution l’autorisation d’émettre ou de révoquer des certificats. Les certificats déjà émis restent vérifiables.',
      confirmButton: 'Retirer l’émetteur',
      successToast: 'Autorisation de l’émetteur retirée.',
    },
  },
  activity: {
    colDate: 'Date',
    colEvent: 'Événement',
    colInstitution: 'Institution',
    colSerial: 'Série',
    colFingerprint: 'Empreinte',
    emptyTitle: 'Aucune activité enregistrée',
    emptyBody: 'Les événements d’émission et de révocation apparaîtront ici par ordre chronologique.',
    refresh: 'Actualiser',
  },
};
