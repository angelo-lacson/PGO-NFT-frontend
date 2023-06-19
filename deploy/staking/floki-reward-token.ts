import { DeployFunction } from "hardhat-deploy/dist/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying FlokiRewardToken...");
  const { deploy } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();

  const result = await deploy("FlokiRewardToken", {
    from: deployer,
    args: [],
  });

  if (result.newlyDeployed) console.log("Deployed at:", result.address);
};

export default deploy;
