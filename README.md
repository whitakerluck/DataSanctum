# DataSanctum

DataSanctum is a privacy-first, on-chain data vault built on Ethereum Sepolia using Zama FHEVM. It lets users create
encrypted "databases" that store an encrypted access address and encrypted numeric entries. The chain only sees
ciphertexts; decryption happens off-chain through Zama's Relayer SDK with user signatures and access control.

This repository includes:
- A Solidity smart contract (`DataVault`) that stores encrypted metadata and values.
- Hardhat tasks and tests for local and Sepolia workflows.
- A React + Vite frontend that creates encrypted inputs, decrypts data on demand, and never uses mock data.

## What it solves

Most on-chain storage is transparent. DataSanctum solves the problem of persisting structured data on-chain while keeping
contents private, without relying on a centralized backend or off-chain database. It also provides a consistent user flow
to create, encrypt, decrypt, and update encrypted data using standard wallets.

## Key advantages

- End-to-end privacy: encrypted inputs and encrypted storage using Zama FHEVM.
- Deterministic access control: only the database owner (and access address A) can decrypt.
- On-chain auditability: encrypted metadata and activity are still observable and timestamped.
- Simple UX: a single UI for database creation, decryption, and encrypted writes.
- No backend: all state lives on-chain; encryption and decryption happen client-side via the relayer.

## End-to-end flow

1. Create a database:
   - The frontend generates a random EVM address A.
   - Address A is encrypted with Zama and stored on-chain together with the database name.
2. Decrypt a database:
   - The user requests decryption of the encrypted address A using their wallet signature.
3. Store data:
   - The user enters a number.
   - The frontend encrypts the number using address A and stores it on-chain.
4. Read data:
   - The encrypted address A is decrypted again.
   - All stored encrypted values are decrypted client-side.

## Architecture

### Smart contract: DataVault

The contract stores the following fields per database:
- Owner address
- Database name
- Encrypted access address (eaddress)
- Hash of the access address (for verification)
- Encrypted numeric entries (euint32[])
- Creation timestamp

Core functions:
- `createDatabase(name, accessAddress, encryptedAccessAddress, inputProof)`
- `storeValue(databaseId, accessAddress, encryptedValue, inputProof)`
- `getDatabase(databaseId)`
- `getDatabaseValues(databaseId)`
- `getDatabasesByOwner(owner)`

Access control:
- Only the database owner can append entries.
- The plaintext access address is verified against a stored hash.
- FHE permissions grant decryption rights to the owner and the access address.

### Frontend dapp

- React + Vite app in `src/`
- Wallet connectivity via RainbowKit + wagmi
- Read calls with viem, write calls with ethers v6
- Zama Relayer SDK for encrypted input generation and user decryption
- No environment variables in the frontend; contract data is set via a static config file

### Zama FHE and Relayer

- Encrypted input validation happens through Zama FHEVM proof verification.
- Decryption uses `userDecrypt` with EIP-712 signatures.
- The relayer handles gateway interactions; the user only signs and decrypts locally.

## Tech stack

- Solidity 0.8.27
- Hardhat + hardhat-deploy + typechain
- Zama FHEVM Solidity library and Relayer SDK
- Ethers v6 for writes, viem for reads
- React 19 + Vite + TypeScript
- RainbowKit + wagmi for wallet UX

## Repository structure

- `contracts/` Solidity contracts (`DataVault.sol`)
- `deploy/` Hardhat deploy scripts
- `tasks/` Hardhat tasks for creation, storage, and decryption
- `test/` Local and Sepolia test suites
- `deployments/` Deployment artifacts and ABI output
- `src/` Frontend app (separate npm package)
- `docs/` Zama FHE reference notes

## Setup and configuration

### Prerequisites

- Node.js 20+
- npm 7+
- A funded Sepolia wallet for deployment and usage

### Install dependencies

Root (Hardhat):
```bash
npm install
```

Frontend:
```bash
cd src
npm install
```

### Environment configuration (Hardhat only)

Create a `.env` file in the repo root with:
```
INFURA_API_KEY=your_infura_api_key
PRIVATE_KEY=your_deployer_private_key
ETHERSCAN_API_KEY=optional_for_verification
```

Notes:
- The deployment flow requires `PRIVATE_KEY` (no mnemonic support).
- The frontend does not use any environment variables.

## Build, test, and deploy

### Compile contracts
```bash
npm run compile
```

### Run tests (local mock)
```bash
npm run test
```

### Run tests on Sepolia
```bash
npm run test:sepolia
```

### Local node deployment (required before Sepolia)

Start a local node:
```bash
npm run chain
```

Deploy to local node:
```bash
npm run deploy:localhost
```

### Sepolia deployment

Deploy:
```bash
npm run deploy:sepolia
```

Verify (optional):
```bash
npm run verify:sepolia -- <CONTRACT_ADDRESS>
```

## Frontend configuration and run

1. Deploy the contract to Sepolia.
2. Copy the ABI from `deployments/sepolia/DataVault.json` into `src/src/config/contracts.ts`.
3. Update `CONTRACT_ADDRESS` in `src/src/config/contracts.ts`.
4. Start the frontend:
   ```bash
   cd src
   npm run dev
   ```

Frontend notes:
- The UI targets Sepolia only. Do not use localhost networks in the frontend.
- The app stores no data in local storage.

## Usage guide (UI)

1. Connect your wallet on Sepolia.
2. Generate a new access address A and save the private key securely.
3. Enter a database name and seal it on-chain.
4. Select a database and click "Decrypt database" to reveal address A.
5. Enter a number and store it as encrypted data.
6. Decrypt again to view all stored numbers in clear form.

## CLI tasks

Print deployed contract address:
```bash
npx hardhat task:vault-address --network sepolia
```

Create a database:
```bash
npx hardhat task:vault-create --name "my-db" --network sepolia
```

Store a value:
```bash
npx hardhat task:vault-store --id 1 --access 0xAccessAddress --value 42 --network sepolia
```

Decrypt a database:
```bash
npx hardhat task:vault-decrypt --id 1 --network sepolia
```

## Security and privacy model

- All sensitive values are stored as FHE ciphertexts on-chain.
- The access address A is never stored in plaintext; only its hash is stored for verification.
- Decryption requires a valid user signature and on-chain ACL permissions.
- The contract never decrypts data on-chain.

## Limitations and considerations

- Numeric entries are stored as `euint32` (range 0 to 4,294,967,295).
- If you lose the access address A, you cannot store new values without decrypting it again.
- Decryption depends on the Zama relayer being available.
- The frontend currently targets a single network (Sepolia).

## Future roadmap

- Support additional encrypted types (euint64, euint128, euint256).
- Batch insert and pagination for large datasets.
- Share database access with additional addresses.
- Import and export encrypted datasets for analytics pipelines.
- Improved UX for access address management and recovery.
- Optional on-chain metadata for tagging and indexing.

## License

BSD-3-Clause-Clear. See `LICENSE`.
