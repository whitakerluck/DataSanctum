// DataVault contract on Sepolia (update address after deployment)
export const CONTRACT_ADDRESS = "0xbbcEF7E34e51B0d2E934F4C89eF44c6B6da2a6f5";

// ABI copied from deployments/sepolia/DataVault.json
export const CONTRACT_ABI = [
  {
    "inputs": [],
    "name": "ZamaProtocolUnsupported",
    "type": "error"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "databaseId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "name",
        "type": "string"
      }
    ],
    "name": "DatabaseCreated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "databaseId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "entryIndex",
        "type": "uint256"
      }
    ],
    "name": "EncryptedValueStored",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "confidentialProtocolId",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "internalType": "address",
        "name": "accessAddress",
        "type": "address"
      },
      {
        "internalType": "externalEaddress",
        "name": "encryptedAccessAddress",
        "type": "bytes32"
      },
      {
        "internalType": "bytes",
        "name": "inputProof",
        "type": "bytes"
      }
    ],
    "name": "createDatabase",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "databaseId",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "databaseId",
        "type": "uint256"
      }
    ],
    "name": "getAccessHash",
    "outputs": [
      {
        "internalType": "bytes32",
        "name": "accessHash",
        "type": "bytes32"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "databaseId",
        "type": "uint256"
      }
    ],
    "name": "getDatabase",
    "outputs": [
      {
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "internalType": "eaddress",
        "name": "encryptedAccessAddress",
        "type": "bytes32"
      },
      {
        "internalType": "uint256",
        "name": "createdAt",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "entryCount",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "databaseId",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "index",
        "type": "uint256"
      }
    ],
    "name": "getDatabaseValue",
    "outputs": [
      {
        "internalType": "euint32",
        "name": "entry",
        "type": "bytes32"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "databaseId",
        "type": "uint256"
      }
    ],
    "name": "getDatabaseValues",
    "outputs": [
      {
        "internalType": "euint32[]",
        "name": "entries",
        "type": "bytes32[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      }
    ],
    "name": "getDatabasesByOwner",
    "outputs": [
      {
        "internalType": "uint256[]",
        "name": "databaseIds",
        "type": "uint256[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "databaseId",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "accessAddress",
        "type": "address"
      },
      {
        "internalType": "externalEuint32",
        "name": "encryptedValue",
        "type": "bytes32"
      },
      {
        "internalType": "bytes",
        "name": "inputProof",
        "type": "bytes"
      }
    ],
    "name": "storeValue",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
] as const;
