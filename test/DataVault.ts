import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { DataVault, DataVault__factory } from "../types";

type Signers = {
  owner: HardhatEthersSigner;
  access: HardhatEthersSigner;
  stranger: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("DataVault")) as DataVault__factory;
  const vault = (await factory.deploy()) as DataVault;
  const vaultAddress = await vault.getAddress();

  return { vault, vaultAddress };
}

describe("DataVault", function () {
  let signers: Signers;
  let vault: DataVault;
  let vaultAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { owner: ethSigners[0], access: ethSigners[1], stranger: ethSigners[2] };
  });

  beforeEach(async function () {
    if (!fhevm.isMock) {
      this.skip();
    }

    ({ vault, vaultAddress } = await deployFixture());
  });

  it("creates a database and lets the owner decrypt the access address", async function () {
    await fhevm.initializeCLIApi();

    const encryptedAccess = await fhevm.createEncryptedInput(vaultAddress, signers.owner.address);
    encryptedAccess.addAddress(signers.access.address);
    const encryptedAccessInput = await encryptedAccess.encrypt();

    const tx = await vault
      .connect(signers.owner)
      .createDatabase(
        "storage-one",
        signers.access.address,
        encryptedAccessInput.handles[0],
        encryptedAccessInput.inputProof
      );
    await tx.wait();

    const [name, encryptedAddress, createdAt, entryCount] = await vault.getDatabase(1n);

    expect(name).to.eq("storage-one");
    expect(createdAt).to.be.gt(0n);
    expect(entryCount).to.eq(0n);

    const clearAccess = await fhevm.userDecryptEaddress(encryptedAddress, vaultAddress, signers.owner);
    expect(clearAccess.toLowerCase()).to.eq(signers.access.address.toLowerCase());
  });

  it("stores encrypted values and enforces the access address hash", async function () {
    await fhevm.initializeCLIApi();

    const accessInput = await fhevm.createEncryptedInput(vaultAddress, signers.owner.address);
    accessInput.addAddress(signers.access.address);
    const encryptedAccess = await accessInput.encrypt();

    const createTx = await vault
      .connect(signers.owner)
      .createDatabase("storage-two", signers.access.address, encryptedAccess.handles[0], encryptedAccess.inputProof);
    await createTx.wait();

    const valueInput = await fhevm.createEncryptedInput(vaultAddress, signers.owner.address);
    valueInput.add32(42);
    const encryptedValue = await valueInput.encrypt();

    const storeTx = await vault
      .connect(signers.owner)
      .storeValue(1n, signers.access.address, encryptedValue.handles[0], encryptedValue.inputProof);
    await storeTx.wait();

    const entries = await vault.getDatabaseValues(1n);
    expect(entries.length).to.eq(1);

    const clearValue = await fhevm.userDecryptEuint(FhevmType.euint32, entries[0], vaultAddress, signers.owner);
    expect(clearValue).to.eq(42);

    const badInput = await fhevm.createEncryptedInput(vaultAddress, signers.owner.address);
    badInput.add32(7);
    const badValue = await badInput.encrypt();

    await expect(
      vault
        .connect(signers.owner)
        .storeValue(1n, signers.stranger.address, badValue.handles[0], badValue.inputProof)
    ).to.be.revertedWith("Invalid database key");
  });
});
