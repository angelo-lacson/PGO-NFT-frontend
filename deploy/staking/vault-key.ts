import { BigNumber } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying VaultKey...");
  const { deploy } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();

  const result = await deploy("VaultKey", {
    from: deployer,
    args: ["Staking Vault Key", "SVK", ""],
  });

  if (result.newlyDeployed) {
    console.log("Deployed at:", result.address);
  }
};

export default deploy;
