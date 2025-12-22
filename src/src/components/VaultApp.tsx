import { useCallback, useEffect, useMemo, useState } from 'react';
import { Contract, HDNodeWallet, Wallet } from 'ethers';
import { useAccount, usePublicClient } from 'wagmi';
import { useZamaInstance } from '../hooks/useZamaInstance';
import { useEthersSigner } from '../hooks/useEthersSigner';
import { CONTRACT_ABI, CONTRACT_ADDRESS } from '../config/contracts';
import '../styles/VaultApp.css';
import { Header } from './Header';

type DatabaseMeta = {
  id: bigint;
  name: string;
  encryptedAccess: string;
  createdAt: bigint;
  entryCount: bigint;
};

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

const formatDate = (timestamp: bigint) => {
  if (!timestamp || timestamp === 0n) return 'Not created yet';
  return new Date(Number(timestamp) * 1000).toLocaleString();
};

export function VaultApp() {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { instance, isLoading: zamaLoading, error: zamaError } = useZamaInstance();
  const signer = useEthersSigner();

  const [databases, setDatabases] = useState<DatabaseMeta[]>([]);
  const [selectedId, setSelectedId] = useState<bigint | null>(null);
  const [accessWallet, setAccessWallet] = useState<HDNodeWallet>(() => Wallet.createRandom());
  const [dbName, setDbName] = useState('');
  const [creating, setCreating] = useState(false);
  const [decrypting, setDecrypting] = useState(false);
  const [valueInput, setValueInput] = useState('');
  const [encryptingValue, setEncryptingValue] = useState(false);
  const [decryptedAccess, setDecryptedAccess] = useState<string | null>(null);
  const [encryptedValues, setEncryptedValues] = useState<string[]>([]);
  const [clearValues, setClearValues] = useState<number[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const contractUnavailable = useMemo(
    () => CONTRACT_ADDRESS.toLowerCase() === ZERO_ADDRESS.toLowerCase(),
    []
  );

  const refreshAccessWallet = () => {
    setAccessWallet(Wallet.createRandom());
    setStatusNote('Generated a fresh vault address. Save the private key before creating a database.');
  };

  const loadDatabases = useCallback(async () => {
    if (!address || !publicClient || contractUnavailable) {
      setDatabases([]);
      return;
    }

    setLoadingList(true);
    try {
      const ids = (await publicClient.readContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: CONTRACT_ABI,
        functionName: 'getDatabasesByOwner',
        args: [address],
      })) as bigint[];

      const metadata = await Promise.all(
        ids.map(async (id) => {
          const [name, encryptedAccess, createdAt, entryCount] = (await publicClient.readContract({
            address: CONTRACT_ADDRESS as `0x${string}`,
            abi: CONTRACT_ABI,
            functionName: 'getDatabase',
            args: [id],
          })) as [string, string, bigint, bigint];

          return {
            id,
            name,
            encryptedAccess,
            createdAt,
            entryCount,
          };
        })
      );

      setDatabases(metadata);

      if (metadata.length && !selectedId) {
        setSelectedId(metadata[0].id);
      } else if (selectedId && !metadata.find((db) => db.id === selectedId)) {
        setSelectedId(metadata.length ? metadata[0].id : null);
      }
    } catch (err) {
      console.error('Failed to load databases', err);
      setStatusNote('Could not load databases. Please retry after reconnecting your wallet.');
    } finally {
      setLoadingList(false);
    }
  }, [address, publicClient, selectedId, contractUnavailable]);

  useEffect(() => {
    loadDatabases();
  }, [loadDatabases]);

  const decryptHandles = useCallback(
    async (handles: string[]) => {
      if (!instance || !address) {
        throw new Error('Encryption service or wallet not available');
      }

      const keypair = instance.generateKeypair();
      const startTimeStamp = Math.floor(Date.now() / 1000).toString();
      const durationDays = '10';
      const contractAddresses = [CONTRACT_ADDRESS];
      const eip712 = instance.createEIP712(keypair.publicKey, contractAddresses, startTimeStamp, durationDays);

      const resolvedSigner = await signer;
      if (!resolvedSigner) {
        throw new Error('Wallet not connected for signing');
      }

      const signature = await resolvedSigner.signTypedData(
        eip712.domain,
        { UserDecryptRequestVerification: eip712.types.UserDecryptRequestVerification },
        eip712.message
      );

      const handlePairs = handles.map((handle) => ({
        handle,
        contractAddress: CONTRACT_ADDRESS,
      }));

      const result = await instance.userDecrypt(
        handlePairs,
        keypair.privateKey,
        keypair.publicKey,
        signature.replace('0x', ''),
        contractAddresses,
        address,
        startTimeStamp,
        durationDays
      );

      return result as Record<string, string>;
    },
    [address, instance, signer]
  );

  const handleCreateDatabase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address || !instance) {
      setStatusNote('Connect your wallet and wait for the Zama SDK to finish loading.');
      return;
    }
    if (contractUnavailable) {
      setStatusNote('Deploy DataVault to Sepolia and update CONTRACT_ADDRESS to continue.');
      return;
    }
    if (!dbName.trim()) {
      setStatusNote('Name your database before creating it.');
      return;
    }

    try {
      setCreating(true);
      const resolvedSigner = await signer;
      if (!resolvedSigner) {
        throw new Error('Wallet not ready');
      }

      const encryptedAccessBuilder = instance.createEncryptedInput(CONTRACT_ADDRESS, address);
      encryptedAccessBuilder.addAddress(accessWallet.address);
      const encryptedAccess = await encryptedAccessBuilder.encrypt();

      const contract = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, resolvedSigner);
      const tx = await contract.createDatabase(
        dbName.trim(),
        accessWallet.address,
        encryptedAccess.handles[0],
        encryptedAccess.inputProof
      );
      await tx.wait();

      setStatusNote('Database created and sealed with your vault address.');
      setDbName('');
      setDecryptedAccess(null);
      setClearValues([]);
      refreshAccessWallet();
      await loadDatabases();
    } catch (err) {
      console.error('Failed to create database', err);
      setStatusNote('Failed to create database. Ensure you are on Sepolia and try again.');
    } finally {
      setCreating(false);
    }
  };

  const handleDecryptDatabase = async () => {
    if (!selectedId || !instance || !publicClient) {
      return;
    }
    if (contractUnavailable) {
      setStatusNote('Contract address is missing. Deploy first.');
      return;
    }

    try {
      setDecrypting(true);
      const [, encryptedAccess] = (await publicClient.readContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: CONTRACT_ABI,
        functionName: 'getDatabase',
        args: [selectedId],
      })) as [string, string, bigint, bigint];

      const values = (await publicClient.readContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: CONTRACT_ABI,
        functionName: 'getDatabaseValues',
        args: [selectedId],
      })) as string[];

      const handles = [encryptedAccess, ...values];
      if (!handles.length) {
        setStatusNote('No encrypted data found for this database yet.');
        return;
      }

      const decrypted = await decryptHandles(handles);
      const clearAccess = decrypted[encryptedAccess];
      setDecryptedAccess(clearAccess);
      setEncryptedValues(values);
      setClearValues(handles.slice(1).map((handle) => Number(decrypted[handle] || 0)));
      setStatusNote('Decrypted database access address and stored numbers.');
    } catch (err) {
      console.error('Failed to decrypt database', err);
      setStatusNote('Decryption failed. Confirm you are allowed to decrypt this vault.');
    } finally {
      setDecrypting(false);
    }
  };

  const handleStoreValue = async () => {
    if (!selectedId || !instance || !address || !decryptedAccess) {
      setStatusNote('Decrypt the database key before storing numbers.');
      return;
    }
    if (contractUnavailable) {
      setStatusNote('Contract address is missing. Deploy first.');
      return;
    }

    const numericValue = Number(valueInput);
    if (!Number.isInteger(numericValue) || numericValue < 0 || numericValue > 4294967295) {
      setStatusNote('Enter a valid integer between 0 and 4,294,967,295.');
      return;
    }

    try {
      setEncryptingValue(true);
      const resolvedSigner = await signer;
      if (!resolvedSigner) {
        throw new Error('Wallet not ready');
      }

      const encryptedInputBuilder = instance.createEncryptedInput(CONTRACT_ADDRESS, address);
      encryptedInputBuilder.add32(numericValue);
      const encryptedValue = await encryptedInputBuilder.encrypt();

      const contract = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, resolvedSigner);
      const tx = await contract.storeValue(
        selectedId,
        decryptedAccess,
        encryptedValue.handles[0],
        encryptedValue.inputProof
      );
      await tx.wait();

      setStatusNote('Encrypted value stored. Refreshing data...');
      setValueInput('');
      await handleDecryptDatabase();
      await loadDatabases();
    } catch (err) {
      console.error('Failed to store value', err);
      setStatusNote('Failed to store value. Check your balance and access address.');
    } finally {
      setEncryptingValue(false);
    }
  };

  const selectedDatabase = databases.find((db) => db.id === selectedId) || null;

  return (
    <div className="app-shell">
      <Header />

      <div className="vault-wrapper">
        <div className="banner">
          <div>
            <p className="eyebrow">Encrypted workspace</p>
            <h2>Manage FHE databases without ever exposing your data.</h2>
            <p className="muted">
              Generate a fresh access address, seal it on-chain with Zama FHE, decrypt on demand, and push encrypted
              numbers into your vaults.
            </p>
          </div>
          <div className="banner-chip">
            <span className="chip-label">Contract</span>
            <span className="chip-value">
              { CONTRACT_ADDRESS}
            </span>
          </div>
        </div>

        {zamaError ? (
          <div className="warning-box">Failed to initialize Zama SDK: {zamaError}</div>
        ) : null}

        {!address ? (
          <div className="panel-card highlight">
            <p className="panel-title">Connect to start</p>
            <p className="muted">Use the wallet button above to connect on Sepolia and manage your vaults.</p>
          </div>
        ) : (
          <div className="panel-grid">
            <section className="panel-card">
              <div className="panel-header">
                <div>
                  <p className="panel-kicker">Step 1</p>
                  <h3 className="panel-title">Create a database</h3>
                </div>
                <button className="ghost-button" onClick={refreshAccessWallet} type="button">
                  New access address
                </button>
              </div>

              <div className="vault-key">
                <div>
                  <p className="muted">Access address A</p>
                  <p className="value-mono">{accessWallet.address}</p>
                </div>
                <div>
                  <p className="muted">Private key (keep it safe)</p>
                  <p className="value-mono">{accessWallet.privateKey}</p>
                </div>
              </div>

              <form className="form-grid" onSubmit={handleCreateDatabase}>
                <label className="field">
                  <span>Database name</span>
                  <input
                    className="text-input"
                    value={dbName}
                    onChange={(e) => setDbName(e.target.value)}
                    placeholder="e.g., sensor-feed, treasury, analytics"
                    required
                  />
                </label>
                <button className="accent-button" type="submit" disabled={creating || zamaLoading}>
                  {creating ? 'Sealing...' : zamaLoading ? 'Preparing Zama...' : 'Seal database on-chain'}
                </button>
              </form>
            </section>

            <section className="panel-card">
              <div className="panel-header">
                <div>
                  <p className="panel-kicker">Step 2 & 3</p>
                  <h3 className="panel-title">Use and decrypt databases</h3>
                </div>
                <div className="badge">{loadingList ? 'Refreshing...' : `${databases.length} vaults`}</div>
              </div>

              {databases.length === 0 ? (
                <p className="muted">Create a database to see it here.</p>
              ) : (
                <div className="database-list">
                  {databases.map((db) => (
                    <button
                      key={db.id.toString()}
                      className={`database-item ${selectedId === db.id ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedId(db.id);
                        setDecryptedAccess(null);
                        setClearValues([]);
                        setEncryptedValues([]);
                      }}
                      type="button"
                    >
                      <div className="database-name">{db.name}</div>
                      <div className="database-meta">
                        <span>ID #{db.id.toString()}</span>
                        <span>{formatDate(db.createdAt)}</span>
                        <span>{db.entryCount.toString()} values</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {selectedDatabase ? (
                <div className="database-actions">
                  <div className="detail-grid">
                    <div>
                      <p className="muted">Encrypted access address</p>
                      <p className="value-mono small">{selectedDatabase.encryptedAccess}</p>
                    </div>
                    <div>
                      <p className="muted">Created</p>
                      <p className="value-mono small">{formatDate(selectedDatabase.createdAt)}</p>
                    </div>
                  </div>

                  <div className="action-row">
                    <button className="accent-button" onClick={handleDecryptDatabase} disabled={decrypting || zamaLoading}>
                      {decrypting ? 'Decrypting...' : 'Decrypt database'}
                    </button>
                    <p className="muted small">
                      Decrypt to reveal address A and unlock encrypted entries.
                    </p>
                  </div>

                  {decryptedAccess ? (
                    <div className="decrypted-box">
                      <div className="pill success">Access address decrypted</div>
                      <p className="value-mono">{decryptedAccess}</p>
                    </div>
                  ) : null}

                  <div className="action-row">
                    <label className="field">
                      <span>Encrypted number</span>
                      <input
                        className="text-input"
                        type="number"
                        min="0"
                        value={valueInput}
                        onChange={(e) => setValueInput(e.target.value)}
                        placeholder="Enter a number to encrypt with address A"
                      />
                    </label>
                    <button
                      className="outline-button"
                      type="button"
                      onClick={handleStoreValue}
                      disabled={encryptingValue || !decryptedAccess}
                    >
                      {encryptingValue ? 'Encrypting...' : 'Encrypt & store'}
                    </button>
                  </div>

                  {clearValues.length > 0 ? (
                    <div className="values-grid">
                      {clearValues.map((val, idx) => (
                        <div key={idx} className="value-card">
                          <p className="muted">Entry {idx + 1}</p>
                          <p className="value-large">{val}</p>
                          <p className="value-mono small">{encryptedValues[idx]}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="muted small">Decrypt the vault to view stored numbers.</p>
                  )}
                </div>
              ) : null}
            </section>
          </div>
        )}

        {statusNote ? <div className="status-note">{statusNote}</div> : null}
      </div>
    </div>
  );
}
