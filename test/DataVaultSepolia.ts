import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { expect } from "chai";
import { deployments, ethers, fhevm } from "hardhat";
import { DataVault } from "../types";

type Signers = {
  owner: HardhatEthersSigner;
  access: HardhatEthersSigner;
};

describe("DataVaultSepolia", function () {
  let signers: Signers;
  let vault: DataVault;
  let vaultAddress: string;

  before(async function () {
    if (fhevm.isMock) {
      this.skip();
    }

    try {
      const deployment = await deployments.get("DataVault");
      vaultAddress = deployment.address;
      vault = await ethers.getContractAt("DataVault", deployment.address);
    } catch (e) {
      (e as Error).message += ". Call 'npx hardhat deploy --network sepolia'";
      throw e;
    }

    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { owner: ethSigners[0], access: ethSigners[1] };
  });

  it("creates a database and stores a value on Sepolia", async function () {
    this.timeout(4 * 40000);

    await fhevm.initializeCLIApi();

    const accessInput = await fhevm.createEncryptedInput(vaultAddress, signers.owner.address);
    accessInput.addAddress(signers.access.address);
    const encryptedAccess = await accessInput.encrypt();

    const createTx = await vault
      .connect(signers.owner)
      .createDatabase("sepolia-db", signers.access.address, encryptedAccess.handles[0], encryptedAccess.inputProof);
    await createTx.wait();

    const valueInput = await fhevm.createEncryptedInput(vaultAddress, signers.owner.address);
    valueInput.add32(5);
    const encryptedValue = await valueInput.encrypt();

    const storeTx = await vault
      .connect(signers.owner)
      .storeValue(1n, signers.access.address, encryptedValue.handles[0], encryptedValue.inputProof);
    await storeTx.wait();

    const [, storedEncryptedAccess] = await vault.getDatabase(1n);
    const entries = await vault.getDatabaseValues(1n);
    expect(entries.length).to.be.greaterThan(0);

    const clearAccess = await fhevm.userDecryptEaddress(storedEncryptedAccess, vaultAddress, signers.owner);
    const clearValue = await fhevm.userDecryptEuint(FhevmType.euint32, entries[0], vaultAddress, signers.owner);

    expect(clearAccess.toLowerCase()).to.eq(signers.access.address.toLowerCase());
    expect(clearValue).to.eq(5);
  });
});
