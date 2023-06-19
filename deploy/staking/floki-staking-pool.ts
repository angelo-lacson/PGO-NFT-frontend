import { BigNumber } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { FlokiRewardToken__factory, FlokiStakingPool__factory, StakingVaultKey__factory } from "../../src/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying FlokiStakingPool...");
  const { deploy, get } = hre.deployments;
  const { deployer, stakingToken } = await hre.getNamedAccounts();

  const constantMultiplier = await get("ConstantMultiplier");
  const penaltyFee = await get("PenaltyFee");
  const StakingVaultKey = await get("StakingVaultKey");
  const flokiRewardToken = await get("FlokiRewardToken");

  const args = [
    stakingToken,
    flokiRewardToken.address,
    constantMultiplier.address,
    penaltyFee.address,
    StakingVaultKey.address,
  ];

  const result = await deploy("FlokiStakingPool", {
    from: deployer,
    args,
  });

  const rewardTokenFactory = <FlokiRewardToken__factory>await hre.ethers.getContractFactory("FlokiRewardToken");
  const signer = rewardTokenFactory.signer;
  const amount = hre.ethers.utils.parseUnits("800000000000", 18);

  const pool = FlokiStakingPool__factory.connect(result.address, signer);
  if (result.newlyDeployed) {
    console.log("Deployed at:", result.address);

    const rewardsToken = rewardTokenFactory.attach(flokiRewardToken.address);
    const balance = await rewardsToken.balanceOf(deployer);
    if (balance.lt(amount)) {
      console.log("Minting rewards token...");
      const tx = await rewardsToken.mint(amount);
      await tx.wait();
    }
    let tx = await rewardsToken.approve(result.address, amount);
    await tx.wait();
    console.log("Approved rewards token...");

    tx = await pool.setStakingDuration(60 * 60 * 24 * 365 * 4); // 4 years
    await tx.wait();
    console.log("Set staking duration...");
  }
  const startsAt = Math.floor(Date.now() / 1000) + 60;
  const duration = BigNumber.from(60 * 60 * 24 * 365 * 4);
  console.log("startsAt", startsAt);
  console.log("duration", duration);
  console.log("amount", amount);
  const inProgress = await pool.isInProgress();
  if (!inProgress) {
    try {
      console.log("Initializing pool...");
      let tx = await pool.initialize(amount, duration, startsAt);
      console.log("tx", tx.hash);
      await tx.wait();
      console.log("Initialized pool...");
      tx = await pool.startStaking();
      await tx.wait();
      console.log("Started staking...");
    } catch (error) {
      console.log("Error initializing pool", error.message);
    }
  }

  try {
    const VaultKeyFactory = <StakingVaultKey__factory>await hre.ethers.getContractFactory("StakingVaultKey");
    const vaultKey = VaultKeyFactory.attach(StakingVaultKey.address);
    const minterRole = await vaultKey.MINTER_ROLE();
    const isMinter = await vaultKey.hasRole(minterRole, result.address);
    if (!isMinter) {
      console.log(`Granting MINTER permission to FlokiStakingPool`);
      const tx = await vaultKey.grantRole(minterRole, result.address);
      await tx.wait();
      console.log(`Granted MINTER permission to FlokiStakingPool`);
    }
  } catch (error) {
    console.log("Error granting MINTER permission to FlokiStakingPool", error.message);
  }
};

deploy.tags = ["Staking", "FlokiStakingPool"];
deploy.dependencies = ["ConstantMultiplier", "PenaltyFee", "StakingVaultKey", "FlokiRewardToken"];

export default deploy;
