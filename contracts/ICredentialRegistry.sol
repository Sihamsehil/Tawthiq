// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/**
 * @title ICredentialRegistry
 * @notice Interface for verifying and managing academic credential hashes on-chain.
 */
interface ICredentialRegistry {
    /// @notice Verification status returned for a credential lookup.
    enum Status {
        NotFound,
        Valid,
        Revoked,
        Expired
    }

    /// @notice On-chain metadata stored for a registered credential PDF hash.
    struct Credential {
        address issuer;
        uint64 issuedAt;
        uint32 serial;
        uint64 revokedAt;
        uint64 expiresAt;
        uint8 credType;
        bytes32 holderRef;
        string title;
    }

    /// @notice Emitted when an issuer is added or its display name is updated.
    event IssuerAdded(address indexed issuer, string name);

    /// @notice Emitted when an issuer's role is revoked.
    event IssuerRemoved(address indexed issuer);

    /// @notice Emitted when a new credential hash is registered.
    event CredentialIssued(
        bytes32 indexed docHash,
        uint32 indexed serial,
        address indexed issuer,
        bytes32 holderRef
    );

    /// @notice Emitted when an existing credential is revoked.
    event CredentialRevoked(
        bytes32 indexed docHash,
        address indexed revokedBy,
        string reason
    );

    error ZeroAddress();
    error EmptyName();
    error LengthMismatch();
    error BatchTooLarge();
    error ZeroHash();
    error DuplicateHash();
    error InvalidType();
    error ExpiryInPast();
    error TitleTooLong();
    error CredentialNotFound();
    error AlreadyRevoked();
    error NotAuthorizedToRevoke();

    /// @notice Grants ISSUER_ROLE to an address and stores its display name.
    function addIssuer(address issuer, string calldata name) external;

    /// @notice Revokes ISSUER_ROLE from an address while preserving its historical name.
    function removeIssuer(address issuer) external;

    /// @notice Registers a single credential hash and returns its assigned serial number.
    function issueCredential(
        bytes32 docHash,
        uint8 credType,
        uint64 expiresAt,
        bytes32 holderRef,
        string calldata title
    ) external returns (uint32 serial);

    /// @notice Atomically registers up to MAX_BATCH credentials and returns the first serial.
    function issueBatch(
        bytes32[] calldata docHashes,
        uint8[] calldata credTypes,
        uint64[] calldata expiresAts,
        bytes32[] calldata holderRefs,
        string[] calldata titles
    ) external returns (uint32 firstSerial);

    /// @notice Revokes an existing credential and logs the reason in an event.
    function revokeCredential(bytes32 docHash, string calldata reason) external;

    /// @notice Looks up a credential by its SHA-256 document hash.
    function verify(bytes32 docHash)
        external
        view
        returns (Status status, Credential memory credential, string memory issuerName);

    /// @notice Looks up a credential by its sequential serial number.
    function verifyBySerial(uint32 serial)
        external
        view
        returns (Status status, Credential memory credential, string memory issuerName);

    /// @notice Returns all credential hashes indexed under a holder reference.
    function getByHolderRef(bytes32 holderRef) external view returns (bytes32[] memory);

    /// @notice Returns the stored display name for an issuer address.
    function issuerNames(address issuer) external view returns (string memory);
}
