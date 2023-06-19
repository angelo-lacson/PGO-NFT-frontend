import { BigNumber } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { FlokiRewardToken__factory, FlokiStakingPool__factory } from "../../src/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying FlokiStakingPool...");
  const { deploy, get } = hre.deployments;
  const { deployer, stakingToken } = await hre.getNamedAccounts();

  const constantMultiplier = await get("ConstantMultiplier");
  const penaltyFee = await get("PenaltyFee");
  const vaultKey = await get("VaultKey");
  const flokiRewardToken = await get("FlokiRewardToken");

  const args = [
    stakingToken,
    flokiRewardToken.address,
    constantMultiplier.address,
    penaltyFee.address,
    vaultKey.address,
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
    let tx = await pool.initialize(amount, duration, startsAt);
    console.log("tx", tx.hash);
    await tx.wait();
    console.log("Initialized pool...");
    tx = await pool.startStaking();
    await tx.wait();
    console.log("Started staking...");
  }
};

export default deploy;
