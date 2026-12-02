// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ICredentialRegistry} from "./ICredentialRegistry.sol";

/**
 * @title CredentialRegistry
 * @notice Stores SHA-256 hashes and non-personal metadata for academic credentials.
 * @dev Uses OpenZeppelin AccessControl with DEFAULT_ADMIN_ROLE and ISSUER_ROLE.
 */
contract CredentialRegistry is AccessControl, ICredentialRegistry {
    /// @notice Role identifier for authorized credential issuers.
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    /// @notice Maximum number of credentials accepted in a single batch transaction.
    uint8 public constant MAX_BATCH = 50;

    // Document SHA-256 hash => credential metadata.
    mapping(bytes32 => Credential) private _credentials;

    // Sequential serial number => document SHA-256 hash.
    mapping(uint32 => bytes32) private _serialToHash;

    // Off-chain salted holder reference => list of issued document hashes.
    mapping(bytes32 => bytes32[]) private _byHolderRef;

    // Issuer address => display name (retained after removal so old credentials still verify).
    mapping(address => string) private _issuerNames;

    // Next serial number to assign (starts at 1 so 0 indicates unassigned).
    uint32 private _nextSerial = 1;

    /**
     * @notice Sets the contract deployer as the default admin.
     */
    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    /**
     * @notice Grants ISSUER_ROLE to `issuer` and saves (or updates) their display `name`.
     * @param issuer Address of the issuing institution.
     * @param name Non-empty human-readable name of the issuer.
     */
    function addIssuer(address issuer, string calldata name)
        external
        override
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        if (issuer == address(0)) revert ZeroAddress();
        if (bytes(name).length == 0) revert EmptyName();

        grantRole(ISSUER_ROLE, issuer);
        _issuerNames[issuer] = name;

        emit IssuerAdded(issuer, name);
    }

    /**
     * @notice Revokes ISSUER_ROLE from `issuer` while keeping their stored display name.
     * @param issuer Address of the issuer to remove.
     */
    function removeIssuer(address issuer)
        external
        override
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        revokeRole(ISSUER_ROLE, issuer);

        emit IssuerRemoved(issuer);
    }

    /**
     * @notice Issues a single credential for `docHash` and assigns a sequential serial number.
     * @param docHash SHA-256 hash of the exact credential PDF bytes.
     * @param credType Credential category (0 course, 1 award, 2 internship, 3 project).
     * @param expiresAt Unix timestamp when the credential expires, or 0 for no expiry.
     * @param holderRef Optional off-chain holder reference hash, or 0x0 to skip indexing.
     * @param title Short public credential title (at most 64 UTF-8 bytes).
     * @return serial The assigned sequential serial number.
     */
    function issueCredential(
        bytes32 docHash,
        uint8 credType,
        uint64 expiresAt,
        bytes32 holderRef,
        string calldata title
    ) external override onlyRole(ISSUER_ROLE) returns (uint32 serial) {
        return _issue(docHash, credType, expiresAt, holderRef, title);
    }

    /**
     * @notice Atomically issues up to MAX_BATCH credentials in one transaction.
     * @param docHashes Array of SHA-256 document hashes.
     * @param credTypes Array of credential types (each 0..3).
     * @param expiresAts Array of expiry timestamps (0 for no expiry).
     * @param holderRefs Array of optional holder reference hashes.
     * @param titles Array of public titles (each at most 64 UTF-8 bytes).
     * @return firstSerial The serial number assigned to the first credential in the batch.
     */
    function issueBatch(
        bytes32[] calldata docHashes,
        uint8[] calldata credTypes,
        uint64[] calldata expiresAts,
        bytes32[] calldata holderRefs,
        string[] calldata titles
    ) external override onlyRole(ISSUER_ROLE) returns (uint32 firstSerial) {
        uint256 len = docHashes.length;
        if (
            len == 0 ||
            credTypes.length != len ||
            expiresAts.length != len ||
            holderRefs.length != len ||
            titles.length != len
        ) {
            revert LengthMismatch();
        }
        if (len > MAX_BATCH) revert BatchTooLarge();

        firstSerial = _nextSerial;
        for (uint256 i = 0; i < len; i++) {
            _issue(docHashes[i], credTypes[i], expiresAts[i], holderRefs[i], titles[i]);
        }
    }

    /**
     * @notice Revokes an existing credential and emits `reason` in an event without storing it.
     * @param docHash SHA-256 hash of the credential to revoke.
     * @param reason Human-readable revocation reason logged in the event.
     */
    function revokeCredential(bytes32 docHash, string calldata reason) external override {
        Credential storage cred = _credentials[docHash];
        if (cred.issuedAt == 0) revert CredentialNotFound();
        if (cred.revokedAt != 0) revert AlreadyRevoked();

        bool isActiveOriginalIssuer = (
            msg.sender == cred.issuer && hasRole(ISSUER_ROLE, msg.sender)
        );
        bool isAdmin = hasRole(DEFAULT_ADMIN_ROLE, msg.sender);
        if (!isActiveOriginalIssuer && !isAdmin) revert NotAuthorizedToRevoke();

        cred.revokedAt = uint64(block.timestamp);

        emit CredentialRevoked(docHash, msg.sender, reason);
    }

    /**
     * @notice Verifies a credential by its document hash and computes its current status.
     * @param docHash SHA-256 hash of the credential PDF.
     * @return status Current verification status (NotFound, Valid, Revoked, or Expired).
     * @return credential Stored credential metadata (zeroed if not found).
     * @return issuerName Display name of the issuer (empty string if not found).
     */
    function verify(bytes32 docHash)
        public
        view
        override
        returns (Status status, Credential memory credential, string memory issuerName)
    {
        credential = _credentials[docHash];
        if (credential.issuedAt == 0) {
            return (Status.NotFound, credential, "");
        }

        if (credential.revokedAt != 0) {
            status = Status.Revoked;
        } else if (credential.expiresAt != 0 && block.timestamp >= credential.expiresAt) {
            status = Status.Expired;
        } else {
            status = Status.Valid;
        }

        issuerName = _issuerNames[credential.issuer];
    }

    /**
     * @notice Verifies a credential by its sequential serial number.
     * @param serial Serial number assigned at issuance.
     * @return status Current verification status (NotFound, Valid, Revoked, or Expired).
     * @return credential Stored credential metadata (zeroed if not found).
     * @return issuerName Display name of the issuer (empty string if not found).
     */
    function verifyBySerial(uint32 serial)
        external
        view
        override
        returns (Status status, Credential memory credential, string memory issuerName)
    {
        return verify(_serialToHash[serial]);
    }

    /**
     * @notice Returns all credential hashes indexed under `holderRef`.
     * @param holderRef Off-chain salted holder reference hash.
     * @return Array of matching document hashes.
     */
    function getByHolderRef(bytes32 holderRef)
        external
        view
        override
        returns (bytes32[] memory)
    {
        return _byHolderRef[holderRef];
    }

    /**
     * @notice Returns the display name registered for `issuer`.
     * @param issuer Address of the issuer.
     * @return Stored display name (empty string if never added).
     */
    function issuerNames(address issuer)
        external
        view
        override
        returns (string memory)
    {
        return _issuerNames[issuer];
    }

    // Validates inputs in strict order and records a single credential.
    function _issue(
        bytes32 docHash,
        uint8 credType,
        uint64 expiresAt,
        bytes32 holderRef,
        string calldata title
    ) internal returns (uint32 serial) {
        if (docHash == bytes32(0)) revert ZeroHash();
        if (_credentials[docHash].issuedAt != 0) revert DuplicateHash();
        if (credType > 3) revert InvalidType();
        if (expiresAt != 0 && expiresAt <= block.timestamp) revert ExpiryInPast();
        if (bytes(title).length > 64) revert TitleTooLong();

        serial = _nextSerial++;
        _credentials[docHash] = Credential({
            issuer: msg.sender,
            issuedAt: uint64(block.timestamp),
            serial: serial,
            revokedAt: 0,
            expiresAt: expiresAt,
            credType: credType,
            holderRef: holderRef,
            title: title
        });

        _serialToHash[serial] = docHash;
        if (holderRef != bytes32(0)) {
            _byHolderRef[holderRef].push(docHash);
        }

        emit CredentialIssued(docHash, serial, msg.sender, holderRef);
    }
}
