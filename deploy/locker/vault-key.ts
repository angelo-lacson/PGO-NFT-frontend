import { DeployFunction } from "hardhat-deploy/dist/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying VaultKey...");
  const { deploy } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();

  const args = ["Vault Key", "VK", ""];

  const result = await deploy("VaultKey", {
    from: deployer,
    args,
  });

  if (result.newlyDeployed) {
    console.log("VaultKey deployed at:", result.address);
  }
};

deploy.tags = ["Locker", "VaultKey"];

export default deploy;
