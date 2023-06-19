import { DeployFunction } from "hardhat-deploy/dist/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying PenaltyFee...");
  const { deploy } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();

  const result = await deploy("PenaltyFee", {
    from: deployer,
    args: ["1000"],
  });

  if (result.newlyDeployed) {
    console.log("Deployed at:", result.address);
  }
};

deploy.tags = ["Staking", "PenaltyFee"];

export default deploy;
