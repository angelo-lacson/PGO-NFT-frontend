import { ethers } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying FungibleVestingVault...");
  const { deploy } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();

  const args = [ethers.constants.AddressZero, ethers.constants.AddressZero, 0, ethers.constants.AddressZero, 0, []];

  const result = await deploy("FungibleVestingVault", {
    from: deployer,
    args,
  });

  if (result.newlyDeployed) {
    console.log("FungibleVestingVault deployed at:", result.address);
  }
};

deploy.tags = ["Locker", "FungibleVestingVault"];

export default deploy;
