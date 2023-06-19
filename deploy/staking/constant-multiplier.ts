import { BigNumber } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { ConstantMultiplier__factory, IERC20Metadata__factory } from "../../src/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying ConstantMultiplier...");
  const { deploy } = hre.deployments;
  const { deployer, stakingToken } = await hre.getNamedAccounts();

  console.log("deployer", deployer);

  const result = await deploy("ConstantMultiplier", {
    from: deployer,
    args: [],
  });

  if (result.newlyDeployed) {
    console.log("Deployed at:", result.address);

    const multiplierFactory = <ConstantMultiplier__factory>await hre.ethers.getContractFactory("ConstantMultiplier");

    const signer = multiplierFactory.signer;

    const stakingTokenContract = IERC20Metadata__factory.connect(stakingToken, signer);

    const decimals = await stakingTokenContract.decimals();

    const multiplier = multiplierFactory.attach(result.address);

    const amountGroups = [
      { multiplier: 10000, threshold: hre.ethers.utils.parseUnits("200", decimals) },
      { multiplier: 20000, threshold: hre.ethers.utils.parseUnits("500", decimals) }, // 2x
      { multiplier: 30000, threshold: hre.ethers.utils.parseUnits("1000", decimals) }, // 3x
      { multiplier: 40000, threshold: hre.ethers.utils.parseUnits("10000", decimals) }, // 4x
      { multiplier: 50000, threshold: hre.ethers.utils.parseUnits("100000", decimals) }, // 5x
    ];

    const durationGroups = [
      { multiplier: 12500, threshold: BigNumber.from(60 * 60 * 24 * 7) }, // 1 week
      { multiplier: 15000, threshold: BigNumber.from(60 * 60 * 24 * 30) }, // 30 days
      { multiplier: 20000, threshold: BigNumber.from(60 * 60 * 24 * 180) }, // 6 months
      { multiplier: 40000, threshold: BigNumber.from(60 * 60 * 24 * 365) }, // 1 year
    ];

    let tx = await multiplier.setAmountGroups(amountGroups);
    await tx.wait();
    console.log("Amount groups updated...");

    tx = await multiplier.setDurationGroups(durationGroups);
    await tx.wait();
    console.log("Duration groups updated...");
  }
};

deploy.tags = ["Staking", "ConstantMultiplier"];

export default deploy;
