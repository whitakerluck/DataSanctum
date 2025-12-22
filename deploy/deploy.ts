import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  if (hre.network.name !== "hardhat" && !process.env.PRIVATE_KEY) {
    throw new Error("PRIVATE_KEY is required in environment to deploy DataVault");
  }

  const deployedVault = await deploy("DataVault", {
    from: deployer,
    log: true,
  });

  console.log(`DataVault contract: `, deployedVault.address);
};
export default func;
func.id = "deploy_dataVault"; // id required to prevent reexecution
func.tags = ["DataVault"];
