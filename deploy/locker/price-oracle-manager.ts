import { DeployFunction } from "hardhat-deploy/dist/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying PriceOracleManagerV1...");
  const { deploy } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();

  const args = [];

  const result = await deploy("PriceOracleManagerV1", {
    from: deployer,
    args,
  });

  if (result.newlyDeployed) {
    console.log("PriceOracleManagerV1 deployed at:", result.address);
  }
};

deploy.tags = ["Locker", "PriceOracleManagerV1"];

export default deploy;
