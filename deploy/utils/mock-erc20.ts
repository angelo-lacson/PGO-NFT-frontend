import { BigNumber } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying MockERC20...");
  const { deploy } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();

  const result = await deploy("MockERC20", {
    from: deployer,
    args: ["Floki", "FLOKI"],
  });

  if (result.newlyDeployed) {
    console.log("Deployed at:", result.address);
  }
};

export default deploy;
