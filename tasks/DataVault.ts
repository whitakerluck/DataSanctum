import { FhevmType } from "@fhevm/hardhat-plugin";
import { task } from "hardhat/config";
import type { TaskArguments } from "hardhat/types";
import { Wallet, ethers } from "ethers";

task("task:vault-address", "Prints the DataVault address").setAction(async function (_taskArguments: TaskArguments, hre) {
  const { deployments } = hre;

  const vaultDeployment = await deployments.get("DataVault");

  console.log("DataVault address is " + vaultDeployment.address);
});

task("task:vault-create", "Creates a new encrypted database")
  .addParam("name", "Human readable database name")
  .addOptionalParam("access", "Access address A used for encryption/decryption")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { deployments, ethers, fhevm } = hre;

    await fhevm.initializeCLIApi();

    const [signer] = await ethers.getSigners();
    const vaultDeployment = await deployments.get("DataVault");
    const vault = await ethers.getContractAt("DataVault", vaultDeployment.address);

    const generatedWallet = Wallet.createRandom();
    const accessAddress: string = taskArguments.access ?? generatedWallet.address;

    const encryptedAccessBuilder = await fhevm.createEncryptedInput(vaultDeployment.address, signer.address);
    encryptedAccessBuilder.addAddress(accessAddress);
    const encryptedAccess = await encryptedAccessBuilder.encrypt();

    console.log(`Creating database '${taskArguments.name}' with access address ${accessAddress}...`);

    const tx = await vault
      .connect(signer)
      .createDatabase(taskArguments.name, accessAddress, encryptedAccess.handles[0], encryptedAccess.inputProof);
    await tx.wait();

    const ownerDatabases = await vault.getDatabasesByOwner(signer.address);
    const newDatabaseId = ownerDatabases.length ? ownerDatabases[ownerDatabases.length - 1] : "unknown";

    console.log(`Database created with id ${newDatabaseId}`);
    if (!taskArguments.access) {
      console.log(`Generated access wallet: address=${accessAddress} privateKey=${generatedWallet.privateKey}`);
    }
  });

task("task:vault-store", "Stores an encrypted value in a database")
  .addParam("id", "Database id")
  .addParam("access", "Access address A used when encrypting data")
  .addParam("value", "Numeric value to encrypt and store")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { deployments, ethers, fhevm } = hre;

    await fhevm.initializeCLIApi();

    const vaultDeployment = await deployments.get("DataVault");
    const vault = await ethers.getContractAt("DataVault", vaultDeployment.address);
    const [signer] = await ethers.getSigners();

    const value = parseInt(taskArguments.value);
    if (!Number.isInteger(value)) {
      throw new Error(`Argument --value is not an integer`);
    }

    const encryptedValueBuilder = await fhevm.createEncryptedInput(vaultDeployment.address, signer.address);
    encryptedValueBuilder.add32(value);
    const encryptedValue = await encryptedValueBuilder.encrypt();

    const tx = await vault
      .connect(signer)
      .storeValue(
        BigInt(taskArguments.id),
        taskArguments.access,
        encryptedValue.handles[0],
        encryptedValue.inputProof
      );
    await tx.wait();

    console.log(`Stored encrypted value ${value} in database ${taskArguments.id}`);
  });

task("task:vault-decrypt", "Decrypts access address and values for a database")
  .addParam("id", "Database id to inspect")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { deployments, ethers, fhevm } = hre;

    await fhevm.initializeCLIApi();

    const vaultDeployment = await deployments.get("DataVault");
    const vault = await ethers.getContractAt("DataVault", vaultDeployment.address);
    const [signer] = await ethers.getSigners();

    const [name, encryptedAccess, createdAt, entryCount] = await vault.getDatabase(BigInt(taskArguments.id));
    console.log(`Database ${taskArguments.id} (${name}) created at ${new Date(Number(createdAt) * 1000).toISOString()}`);

    if (encryptedAccess === ethers.ZeroHash) {
      console.log("Encrypted access address is not initialized.");
      return;
    }

    const clearAccess = await fhevm.userDecryptEaddress(encryptedAccess, vaultDeployment.address, signer);
    console.log(`Decrypted access address: ${clearAccess}`);

    if (entryCount === 0n) {
      console.log("No entries stored yet.");
      return;
    }

    const encryptedValues = await vault.getDatabaseValues(BigInt(taskArguments.id));
    for (let i = 0; i < encryptedValues.length; i++) {
      const clearValue = await fhevm.userDecryptEuint(
        FhevmType.euint32,
        encryptedValues[i],
        vaultDeployment.address,
        signer
      );
      console.log(`Entry ${i}: ${clearValue}`);
    }
  });
