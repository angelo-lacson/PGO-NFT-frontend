import { DeployFunction } from "hardhat-deploy/dist/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying StakingVault...");
  const { deploy, get } = hre.deployments;
  const { deployer, stakingToken } = await hre.getNamedAccounts();

  const constantMultiplier = await get("ConstantMultiplier");
  const penaltyFee = await get("PenaltyFee");
  const vaultKey = await get("StakingVaultKey");

  const unstakeTimestamp = Math.floor(Date.now() / 1000) + 60;

  const args = [
    stakingToken,
    vaultKey.address,
    constantMultiplier.address,
    penaltyFee.address,
    deployer,
    unstakeTimestamp,
  ];

  const result = await deploy("StakingVault", {
    from: deployer,
    args,
  });

  if (result.newlyDeployed) {
    console.log("Deployed at:", result.address);
  }
};

deploy.tags = ["Staking", "StakingVault"];
deploy.dependencies = ["ConstantMultiplier", "PenaltyFee", "StakingVaultKey"];

export default deploy;
