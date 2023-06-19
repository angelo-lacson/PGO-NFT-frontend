import { ethers } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying MultiVault...");
  const { deploy } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();

  const args = [ethers.constants.AddressZero, ethers.constants.AddressZero, 0, ethers.constants.AddressZero, 0, [], [], []];

  const result = await deploy("MultiVault", {
    from: deployer,
    args,
  });

  if (result.newlyDeployed) {
    console.log("MultiVault deployed at:", result.address);
  }
};

deploy.tags = ["Locker", "MultiVault"];

export default deploy;
