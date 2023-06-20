import { ethers, config } from "hardhat";
import {
  ConstantMultiplier__factory,
  FlokiRewardToken__factory,
  FlokiStakingPool__factory,
  PenaltyFee__factory,
  StakingVaultKey__factory,
  VaultKey__factory,
} from "../../src/types";

import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";
import { setupFloki } from "./setupFloki";
import { BigNumber } from "ethers";

const ether1 = ethers.utils.parseEther("1");
const ether100 = ethers.utils.parseEther("100");

export async function getForkedChainId() {
  const forkedProvider = ethers.getDefaultProvider(config.networks.hardhat.forking?.url);
  const network = await forkedProvider.getNetwork();
  return network.chainId;
}

export async function setupStaking() {
  const chainId = await getForkedChainId();
  const user0 = ethers.provider.getSigner(0);
  const user0Address = await user0.getAddress();
  const { floki, flokiDecimals } = await loadFixture(setupFloki);
  // Deploy our contracts
  const ConstantMultiplier = <ConstantMultiplier__factory>await ethers.getContractFactory("ConstantMultiplier");
  const constantMultiplier = await ConstantMultiplier.deploy();
  await constantMultiplier.deployed();

  const StakingVaultKey = <StakingVaultKey__factory>await ethers.getContractFactory("StakingVaultKey");
  const stakingVaultKey = await StakingVaultKey.deploy("Staking Vault Key", "VK");
  await stakingVaultKey.deployed();

  const PenaltyFee = <PenaltyFee__factory>await ethers.getContractFactory("PenaltyFee");
  const penaltyFee = await PenaltyFee.deploy("1000");
  await penaltyFee.deployed();

  const FlokiRewardToken = <FlokiRewardToken__factory>await ethers.getContractFactory("FlokiRewardToken");
  const flokiRewardToken = await FlokiRewardToken.deploy();
  await flokiRewardToken.deployed();

  const FlokiStakingPool = <FlokiStakingPool__factory>await ethers.getContractFactory("FlokiStakingPool");
  const flokiStakingPool = await FlokiStakingPool.deploy(
    floki.address,
    flokiRewardToken.address,
    constantMultiplier.address,
    penaltyFee.address,
    stakingVaultKey.address,
  );
  await flokiStakingPool.deployed();

  const minterRole = await stakingVaultKey.MINTER_ROLE();
  let tx = await stakingVaultKey.grantRole(minterRole, flokiStakingPool.address);
  await tx.wait();

  // Transfer reward tokens to staking pool
  const xFlokiSupply = await flokiRewardToken.balanceOf(user0Address);
  const totalRewards = xFlokiSupply.mul(80).div(100);
  tx = await flokiRewardToken.approve(flokiStakingPool.address, totalRewards);
  await tx.wait();

  const amountGroups = [
    { multiplier: 10000, threshold: ethers.utils.parseUnits("200", flokiDecimals) },
    { multiplier: 20000, threshold: ethers.utils.parseUnits("500", flokiDecimals) }, // 2x
    { multiplier: 30000, threshold: ethers.utils.parseUnits("1000", flokiDecimals) }, // 3x
    { multiplier: 40000, threshold: ethers.utils.parseUnits("10000", flokiDecimals) }, // 4x
    { multiplier: 50000, threshold: ethers.utils.parseUnits("100000", flokiDecimals) }, // 5x
  ];

  const durationGroups = [
    { multiplier: 12500, threshold: BigNumber.from(60 * 60 * 24 * 7) }, // 1 week
    { multiplier: 15000, threshold: BigNumber.from(60 * 60 * 24 * 30) }, // 30 days
    { multiplier: 20000, threshold: BigNumber.from(60 * 60 * 24 * 180) }, // 6 months
    { multiplier: 40000, threshold: BigNumber.from(60 * 60 * 24 * 365) }, // 1 year
  ];

  // Initialize pool
  const _48monthsInSecs = 60 * 60 * 24 * 30 * 48;
  const startsAt = (await time.latest()) + 60;
  tx = await flokiStakingPool.initialize(totalRewards, _48monthsInSecs, startsAt);
  await tx.wait();
  tx = await constantMultiplier.setAmountGroups(amountGroups);
  await tx.wait();
  tx = await constantMultiplier.setDurationGroups(durationGroups);
  await tx.wait();
  tx = await flokiStakingPool.startStaking();
  await tx.wait();

  return {
    floki,
    flokiDecimals,
    startsAt,
    flokiRewardToken,
    flokiStakingPool,
    constantMultiplier,
    stakingVaultKey,
    chainId,
    amountGroups,
    durationGroups,
  };
}
