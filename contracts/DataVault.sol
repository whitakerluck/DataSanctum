// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, eaddress, euint32, externalEaddress, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title DataVault
/// @notice Stores encrypted database descriptors and encrypted numeric entries using Zama FHE.
contract DataVault is ZamaEthereumConfig {
    struct Database {
        address owner;
        string name;
        eaddress encryptedAccessAddress;
        bytes32 accessAddressHash;
        euint32[] entries;
        uint256 createdAt;
    }

    uint256 private _nextDatabaseId = 1;
    mapping(uint256 => Database) private _databases;
    mapping(address => uint256[]) private _ownedDatabases;

    event DatabaseCreated(uint256 indexed databaseId, address indexed owner, string name);
    event EncryptedValueStored(uint256 indexed databaseId, uint256 indexed entryIndex);

    modifier onlyDatabaseOwner(uint256 databaseId) {
        require(_databases[databaseId].owner == msg.sender, "Not database owner");
        _;
    }

    /// @notice Create a new encrypted database record.
    /// @param name Human friendly database name.
    /// @param accessAddress Plain address A generated in the frontend (not persisted on-chain).
    /// @param encryptedAccessAddress Encrypted version of address A.
    /// @param inputProof Zama input proof for the encrypted address.
    /// @return databaseId Newly created database identifier.
    function createDatabase(
        string calldata name,
        address accessAddress,
        externalEaddress encryptedAccessAddress,
        bytes calldata inputProof
    ) external returns (uint256 databaseId) {
        require(bytes(name).length > 0, "Name required");
        require(accessAddress != address(0), "Access address missing");

        eaddress validatedAccessAddress = FHE.fromExternal(encryptedAccessAddress, inputProof);

        databaseId = _nextDatabaseId;
        _nextDatabaseId++;

        Database storage db = _databases[databaseId];
        db.owner = msg.sender;
        db.name = name;
        db.encryptedAccessAddress = validatedAccessAddress;
        db.accessAddressHash = keccak256(abi.encode(accessAddress));
        db.createdAt = block.timestamp;

        _ownedDatabases[msg.sender].push(databaseId);

        FHE.allowThis(validatedAccessAddress);
        FHE.allow(validatedAccessAddress, msg.sender);
        FHE.allow(validatedAccessAddress, accessAddress);

        emit DatabaseCreated(databaseId, msg.sender, name);
    }

    /// @notice Store an encrypted numeric value in a database.
    /// @param databaseId Target database identifier.
    /// @param accessAddress Plain database access address A (must match the encrypted version).
    /// @param encryptedValue Encrypted numeric payload.
    /// @param inputProof Zama input proof for the encrypted value.
    function storeValue(
        uint256 databaseId,
        address accessAddress,
        externalEuint32 encryptedValue,
        bytes calldata inputProof
    ) external onlyDatabaseOwner(databaseId) {
        Database storage db = _databases[databaseId];
        require(db.accessAddressHash == keccak256(abi.encode(accessAddress)), "Invalid database key");

        euint32 value = FHE.fromExternal(encryptedValue, inputProof);

        db.entries.push(value);

        FHE.allowThis(value);
        FHE.allow(value, msg.sender);
        FHE.allow(value, accessAddress);

        emit EncryptedValueStored(databaseId, db.entries.length - 1);
    }

    /// @notice View database metadata and encrypted access address.
    /// @param databaseId Database identifier.
    /// @return name Database name.
    /// @return encryptedAccessAddress Encrypted address A.
    /// @return createdAt Timestamp of creation.
    /// @return entryCount Number of encrypted entries stored.
    function getDatabase(uint256 databaseId)
        external
        view
        returns (string memory name, eaddress encryptedAccessAddress, uint256 createdAt, uint256 entryCount)
    {
        Database storage db = _databases[databaseId];
        return (db.name, db.encryptedAccessAddress, db.createdAt, db.entries.length);
    }

    /// @notice Returns encrypted values for a database.
    /// @param databaseId Database identifier.
    /// @return entries Array of encrypted numeric entries.
    function getDatabaseValues(uint256 databaseId) external view returns (euint32[] memory entries) {
        Database storage db = _databases[databaseId];
        entries = db.entries;
    }

    /// @notice Returns a single encrypted value by index.
    /// @param databaseId Database identifier.
    /// @param index Entry index to fetch.
    /// @return entry The encrypted entry.
    function getDatabaseValue(uint256 databaseId, uint256 index) external view returns (euint32 entry) {
        Database storage db = _databases[databaseId];
        require(index < db.entries.length, "Invalid index");
        entry = db.entries[index];
    }

    /// @notice Lists database ids created by a specific owner.
    /// @param owner Owner address to query.
    /// @return databaseIds Database identifiers owned by the address.
    function getDatabasesByOwner(address owner) external view returns (uint256[] memory databaseIds) {
        databaseIds = _ownedDatabases[owner];
    }

    /// @notice Returns the hash of the database access address.
    /// @param databaseId Database identifier.
    /// @return accessHash Hash of address A used for verification.
    function getAccessHash(uint256 databaseId) external view returns (bytes32 accessHash) {
        accessHash = _databases[databaseId].accessAddressHash;
    }
}
