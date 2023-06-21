import { loadFixture, time, mine } from "@nomicfoundation/hardhat-network-helpers";
import "@nomicfoundation/hardhat-chai-matchers";
import { expect } from "chai";
import { ethers, network } from "hardhat";
import { setupStaking } from "./fixtures/setupStaking";
import { setupFlokiForMultiple } from "./fixtures/setupFloki";
import { BigNumber, ContractTransaction } from "ethers";
import { PenaltyFee__factory, StakingVault__factory } from "../src/types";

describe("Staking", () => {
  it("should stake alone and get full rewards after 48 months", async () => {
    const { floki, flokiDecimals, flokiRewardToken, flokiStakingPool, startsAt } = await loadFixture(setupStaking);
    const user0 = ethers.provider.getSigner(0);
    const user0Address = await user0.getAddress();
    const amount = ethers.utils.parseUnits("200", flokiDecimals);
    const endsAt = await flokiStakingPool.endsAt();
    let tx = await floki.approve(flokiStakingPool.address, amount);
    await tx.wait();
    await time.setNextBlockTimestamp(startsAt);
    tx = await flokiStakingPool.stake(amount, endsAt, false);
    await tx.wait();
    console.log("Staked");
    await time.increaseTo(endsAt);
    const [vault] = await flokiStakingPool.getVaultsByUser(user0Address);
    const rewards = await flokiStakingPool.getUserRewards(vault);
    let expected = ethers.utils.formatUnits(rewards, 18);
    expect(parseInt(expected)).to.approximately(800000000000, 15000); // can't perfectly round to 800B
    console.log("Claiming rewards");
    expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user0, rewards);
  });

  it("should stake alone and get 1 month of rewards", async () => {
    const { floki, flokiDecimals, flokiRewardToken, flokiStakingPool, startsAt } = await loadFixture(setupStaking);
    const user0 = ethers.provider.getSigner(0);
    const user0Address = await user0.getAddress();
    const amount = ethers.utils.parseUnits("200", flokiDecimals);
    const oneMonth = 60 * 60 * 24 * 30;
    const upToTimestamp = BigNumber.from(startsAt).add(oneMonth);
    let tx = await floki.approve(flokiStakingPool.address, amount);
    await tx.wait();
    await time.setNextBlockTimestamp(startsAt);
    tx = await flokiStakingPool.stake(amount, upToTimestamp, false);
    await tx.wait();
    await time.increase(oneMonth);
    const [vault] = await flokiStakingPool.getVaultsByUser(user0Address);
    const rewards = await flokiStakingPool.getUserRewards(vault);
    let expected = ethers.utils.formatUnits(rewards, 18);
    expect(parseInt(expected)).to.approximately(16666666667, 100); // can't perfectly round
    expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user0, rewards);
  });

  it("should not get rewards after upToTimestamp", async () => {
    const { floki, flokiDecimals, flokiRewardToken, flokiStakingPool, startsAt } = await loadFixture(setupStaking);
    const user0 = ethers.provider.getSigner(0);
    const user0Address = await user0.getAddress();
    const amount = ethers.utils.parseUnits("200", flokiDecimals);
    const upToTimestamp = BigNumber.from(startsAt).add(60 * 60 * 24 * 7); // 1 week
    let tx = await floki.approve(flokiStakingPool.address, amount);
    await tx.wait();
    await time.setNextBlockTimestamp(startsAt);
    tx = await flokiStakingPool.stake(amount, upToTimestamp, false);
    await tx.wait();
    const oneMonth = 60 * 60 * 24 * 30;
    await time.increase(oneMonth); // one month later
    const [vault] = await flokiStakingPool.getVaultsByUser(user0Address);
    const rewards = await flokiStakingPool.getUserRewards(vault);
    let expected = ethers.utils.formatUnits(rewards, 18);
    expect(parseInt(expected)).to.approximately(3888888888, 100);
    expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user0, rewards);
  });

  it("should stake with mintKey option", async () => {
    const { floki, flokiDecimals, flokiRewardToken, flokiStakingPool, stakingVaultKey, startsAt } = await loadFixture(setupStaking);
    const user0 = ethers.provider.getSigner(0);
    const user0Address = await user0.getAddress();
    const amount = ethers.utils.parseUnits("200", flokiDecimals);
    const oneMonth = 60 * 60 * 24 * 30;
    const upToTimestamp = BigNumber.from(startsAt).add(oneMonth);
    let tx = await floki.approve(flokiStakingPool.address, amount);
    await tx.wait();
    await time.setNextBlockTimestamp(startsAt);
    tx = await flokiStakingPool.stake(amount, upToTimestamp, true);
    await tx.wait();
    const tokenId = await stakingVaultKey.tokenOfOwnerByIndex(user0Address, 0);
    const owner = await stakingVaultKey.ownerOf(tokenId);
    expect(owner).to.equal(user0Address);
    await time.increase(oneMonth);
    const [vault] = await flokiStakingPool.getVaultsByUser(user0Address);
    const rewards = await flokiStakingPool.getUserRewards(vault);
    let expected = ethers.utils.formatUnits(rewards, 18);
    expect(parseInt(expected)).to.approximately(16666666667, 100); // can't perfectly round
    expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user0, rewards);
  });

  it("should be able to mintKey after stake", async () => {
    const { floki, flokiDecimals, flokiRewardToken, flokiStakingPool, stakingVaultKey, startsAt } = await loadFixture(setupStaking);
    const user0 = ethers.provider.getSigner(0);
    const user0Address = await user0.getAddress();
    const amount = ethers.utils.parseUnits("200", flokiDecimals);
    const oneMonth = 60 * 60 * 24 * 30;
    const upToTimestamp = BigNumber.from(startsAt).add(oneMonth);
    let tx = await floki.approve(flokiStakingPool.address, amount);
    await tx.wait();
    await time.setNextBlockTimestamp(startsAt);
    tx = await flokiStakingPool.stake(amount, upToTimestamp, false);
    await tx.wait();

    const [vault] = await flokiStakingPool.getVaultsByUser(user0Address);

    // Mint Key
    tx = await flokiStakingPool.mintKey(vault);
    await tx.wait();

    const tokenId = await stakingVaultKey.tokenOfOwnerByIndex(user0Address, 0);
    const owner = await stakingVaultKey.ownerOf(tokenId);
    expect(owner).to.equal(user0Address);

    await time.increase(oneMonth);
    const rewards = await flokiStakingPool.getUserRewards(vault);
    let expected = ethers.utils.formatUnits(rewards, 18);
    expect(parseInt(expected)).to.approximately(16666666667, 100); // can't perfectly round
    expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user0, rewards);
  });

  it("should be able to unstake", async () => {
    const { floki, flokiDecimals, flokiRewardToken, flokiStakingPool, stakingVaultKey, startsAt } = await loadFixture(setupStaking);
    const user0 = ethers.provider.getSigner(0);
    const user0Address = await user0.getAddress();
    const amount = ethers.utils.parseUnits("200", flokiDecimals);
    const oneMonth = 60 * 60 * 24 * 30;
    const upToTimestamp = BigNumber.from(startsAt).add(oneMonth);
    let tx = await floki.approve(flokiStakingPool.address, amount);
    await tx.wait();
    await time.setNextBlockTimestamp(startsAt);
    tx = await flokiStakingPool.stake(amount, upToTimestamp, false);
    await tx.wait();

    const [vault] = await flokiStakingPool.getVaultsByUser(user0Address);
    await time.setNextBlockTimestamp(upToTimestamp);

    // Unstake
    const userInitialBalance = await floki.balanceOf(user0Address);
    tx = await flokiStakingPool.unstake(vault, amount);
    await tx.wait();

    const balance = await flokiStakingPool.balanceOf(vault);
    expect(balance).to.equal(0);
    const userBalance = await floki.balanceOf(user0Address);
    expect(userBalance.sub(userInitialBalance)).to.equal(amount);

    // Should still be able to claim rewards
    console.log("Getting User Rewards");
    const rewards = await flokiStakingPool.getUserRewards(vault);
    let expected = ethers.utils.formatUnits(rewards, 18);
    expect(parseInt(expected)).to.approximately(16666666667, 100); // can't perfectly round
    expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user0, rewards);
  });

  it("should be able to claim multiple times", async () => {
    const { floki, flokiDecimals, flokiRewardToken, flokiStakingPool, stakingVaultKey, startsAt } = await loadFixture(setupStaking);
    const user0 = ethers.provider.getSigner(0);
    const user0Address = await user0.getAddress();
    const amount = ethers.utils.parseUnits("200", flokiDecimals);
    const oneMonth = 60 * 60 * 24 * 30;
    const halfwayTimestamp = BigNumber.from(startsAt).add(oneMonth / 2);
    const upToTimestamp = BigNumber.from(startsAt).add(oneMonth);
    let tx = await floki.approve(flokiStakingPool.address, amount);
    await tx.wait();
    await time.setNextBlockTimestamp(startsAt);
    tx = await flokiStakingPool.stake(amount, upToTimestamp, false);
    await tx.wait();

    const [vault] = await flokiStakingPool.getVaultsByUser(user0Address);
    await time.increaseTo(halfwayTimestamp);
    await time.setNextBlockTimestamp(halfwayTimestamp.add(1));

    // Claim Rewards
    let rewards = await flokiStakingPool.getUserRewards(vault);
    let expected = ethers.utils.formatUnits(rewards, 18);
    expect(parseInt(expected)).to.approximately(16666666667 / 2, 100); // can't perfectly round
    expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user0, rewards);
    await ethers.provider.send("evm_mine", []);

    // Claim Rewards Again
    await time.increaseTo(upToTimestamp);
    // await time.setNextBlockTimestamp(upToTimestamp);
    console.log("Getting User Rewards Again");
    rewards = await flokiStakingPool.getUserRewards(vault);
    expected = ethers.utils.formatUnits(rewards, 18);
    expect(parseInt(expected)).to.approximately(16666666667 / 2, 100); // can't perfectly round
    expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user0, rewards);
  });

  // it("should be able to extend unstake timestamp", async () => {
  //   const { floki, flokiDecimals, flokiRewardToken, flokiStakingPool, stakingVaultKey, startsAt } = await loadFixture(setupStaking);
  //   const user0 = ethers.provider.getSigner(0);
  //   const user0Address = await user0.getAddress();
  //   const amount = ethers.utils.parseUnits("200", flokiDecimals);
  //   const oneMonth = 60 * 60 * 24 * 30;
  //   const threeMonths = 60 * 60 * 24 * 90;
  //   const upToTimestamp = BigNumber.from(startsAt).add(oneMonth);
  //   const newUpToTimestamp = BigNumber.from(startsAt).add(threeMonths);
  //   let tx = await floki.approve(flokiStakingPool.address, amount);
  //   await tx.wait();
  //   await time.setNextBlockTimestamp(startsAt);
  //   tx = await flokiStakingPool.stake(amount, upToTimestamp, true);
  //   await tx.wait();
  //   await time.increase(oneMonth);
  //   const [vault] = await flokiStakingPool.getVaultsByUser(user0Address);
  //   // Update stake to three months
  //   tx = await flokiStakingPool.updateDuration(vault, newUpToTimestamp);
  //   await tx.wait();
  //   // The first month should apply old multiplier, so 16666666667
  //   //                                                 16666673096
  //   // Following two months should be new multiplier, so 33333333333
  //   await time.increaseTo(newUpToTimestamp);

  //   const rewards = await flokiStakingPool.getUserRewards(vault);
  //   let expected = ethers.utils.formatUnits(rewards, 18);
  //   expect(parseInt(expected)).to.approximately(50000000000, 100); // can't perfectly round
  //   expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user0, rewards);
  // });

  // it("should be able to upgrade rewards multiplier", async () => {
  //   const { floki, flokiDecimals, flokiStakingPool, amountGroups, durationGroups, startsAt } = await loadFixture(setupStaking);
  //   const user0 = ethers.provider.getSigner(0);
  //   const user0Address = await user0.getAddress();
  //   const amount = ethers.utils.parseUnits("200", flokiDecimals);
  //   const oneMonth = 60 * 60 * 24 * 30;
  //   const upToTimestamp = BigNumber.from(startsAt).add(oneMonth);
  //   let tx = await floki.approve(flokiStakingPool.address, amount);
  //   await tx.wait();
  //   await time.setNextBlockTimestamp(startsAt);
  //   tx = await flokiStakingPool.stake(amount, upToTimestamp, true);
  //   await tx.wait();

  //   // await network.provider.send("evm_setAutomine", [false]); // disable automine, we want both stakes in the same block
  //   // Update to a new Constant Multiplier
  //   const ConstantMultiplier = await ethers.getContractFactory("ConstantMultiplier");
  //   const newConstantMultiplier = await ConstantMultiplier.deploy();
  //   await newConstantMultiplier.deployed();
  //   tx = await newConstantMultiplier.setAmountGroups(amountGroups);
  //   await tx.wait();
  //   tx = await newConstantMultiplier.setDurationGroups(durationGroups);
  //   await tx.wait();

  //   tx = await flokiStakingPool.updateMultiplier(newConstantMultiplier.address);
  //   await tx.wait();

  //   const [vault] = await flokiStakingPool.getVaultsByUser(user0Address);
  //   tx = await flokiStakingPool.upgradeRewardsMultiplier(vault);
  //   await tx.wait();

  //   const vaultContract = StakingVault__factory.connect(vault, user0);
  //   const vaultRewardsCalculator = await vaultContract.rewardsMultiplier();
  //   expect(vaultRewardsCalculator).to.equal(newConstantMultiplier.address);
  // });

  // it("should be able to upgrade penalty fee calculator", async () => {
  //   const { floki, flokiDecimals, flokiStakingPool, startsAt } = await loadFixture(setupStaking);
  //   const user0 = ethers.provider.getSigner(0);
  //   const user0Address = await user0.getAddress();
  //   const amount = ethers.utils.parseUnits("200", flokiDecimals);
  //   const oneMonth = 60 * 60 * 24 * 30;
  //   const upToTimestamp = BigNumber.from(startsAt).add(oneMonth);
  //   let tx = await floki.approve(flokiStakingPool.address, amount);
  //   await tx.wait();
  //   await time.setNextBlockTimestamp(startsAt);
  //   tx = await flokiStakingPool.stake(amount, upToTimestamp, true);
  //   await tx.wait();

  //   // await network.provider.send("evm_setAutomine", [false]); // disable automine, we want both stakes in the same block
  //   // Update to a new Penalty Fee Calculator
  //   const PenaltyFee = <PenaltyFee__factory>await ethers.getContractFactory("PenaltyFee");
  //   const newPenaltyFee = await PenaltyFee.deploy("1000");
  //   await newPenaltyFee.deployed();

  //   tx = await flokiStakingPool.updatePenaltyFeeCalculator(newPenaltyFee.address);
  //   await tx.wait();

  //   const [vault] = await flokiStakingPool.getVaultsByUser(user0Address);
  //   tx = await flokiStakingPool.upgradePenaltyFeeCalculator(vault);
  //   await tx.wait();

  //   const vaultContract = StakingVault__factory.connect(vault, user0);
  //   const vaultPenaltyFee = await vaultContract.penaltyFeeCalculator();
  //   expect(vaultPenaltyFee).to.equal(newPenaltyFee.address);
  // });

  // it("should earn rewards proportional to group", async () => {
  //   const { floki, flokiDecimals, flokiRewardToken, flokiStakingPool, startsAt } = await loadFixture(setupStaking);
  //   await loadFixture(setupFlokiForMultiple);
  //   // user 0
  //   const user0 = ethers.provider.getSigner(0);
  //   const user0Address = await user0.getAddress();
  //   const amount0 = ethers.utils.parseUnits("200", flokiDecimals);

  //   const user1 = ethers.provider.getSigner(1);
  //   const user1Address = await user1.getAddress();
  //   const amount1 = ethers.utils.parseUnits("500", flokiDecimals);

  //   // Approve
  //   let tx = await floki.approve(flokiStakingPool.address, amount0);
  //   await tx.wait();
  //   tx = await floki.connect(user1).approve(flokiStakingPool.address, amount1);
  //   await tx.wait();

  //   // Stake
  //   await network.provider.send("evm_setAutomine", [false]); // disable automine, we want both stakes in the same block
  //   const oneMonth = 60 * 60 * 24 * 30;
  //   const upToTimestamp0 = BigNumber.from(startsAt).add(oneMonth);
  //   await time.setNextBlockTimestamp(startsAt);
  //   tx = await flokiStakingPool.stake(amount0, upToTimestamp0, false);
  //   tx = await flokiStakingPool.connect(user1).stake(amount1, upToTimestamp0, false);
  //   await mine();
  //   await tx.wait();
  //   await network.provider.send("evm_setAutomine", [true]); // re-enable automine

  //   // Travel 1 month to future
  //   await time.increase(oneMonth);
  //   // Check user0 rewards
  //   const [vault0] = await flokiStakingPool.getVaultsByUser(user0Address);
  //   const rewards0 = await flokiStakingPool.connect(user0).getUserRewards(vault0);
  //   let expected0 = ethers.utils.formatUnits(rewards0, 18);
  //   // Check user1 rewards
  //   const [vault1] = await flokiStakingPool.getVaultsByUser(user1Address);
  //   const rewards1 = await flokiStakingPool.connect(user1).getUserRewards(vault1);
  //   let expected1 = ethers.utils.formatUnits(rewards1, 18);

  //   expect(parseInt(expected0)).to.approximately(2777777777, 10);
  //   expect(flokiStakingPool.connect(user0).claimRewards(vault0)).to.changeTokenBalance(flokiRewardToken, user0, rewards0);
  //   expect(parseInt(expected1)).to.approximately(13888888888, 10);
  //   expect(flokiStakingPool.connect(user1).claimRewards(vault1)).to.changeTokenBalance(flokiRewardToken, user1, rewards1);
  // });

  // it("should stake with 5 people and get same rewards", async () => {
  //   const { floki, flokiDecimals, flokiRewardToken, flokiStakingPool, startsAt } = await loadFixture(setupStaking);
  //   await loadFixture(setupFlokiForMultiple);
  //   const amount = ethers.utils.parseUnits("200", flokiDecimals);
  //   // approve all amounts
  //   for (let i = 0; i < 5; i++) {
  //     const user = ethers.provider.getSigner(i);
  //     const tx = await floki.connect(user).approve(flokiStakingPool.address, amount);
  //     await tx.wait();
  //   }
  //   await time.setNextBlockTimestamp(startsAt);
  //   const oneMonth = 60 * 60 * 24 * 30;
  //   const upToTimestamp = BigNumber.from(startsAt).add(oneMonth);
  //   await network.provider.send("evm_setAutomine", [false]); // disable automine, we want all stakes in the same block
  //   const txs = [];
  //   for (let i = 0; i < 5; i++) {
  //     const user = ethers.provider.getSigner(i);
  //     txs.push(await flokiStakingPool.connect(user).stake(amount, upToTimestamp, false));
  //   }
  //   await mine();
  //   await Promise.all(txs.map(tx => tx.wait()));
  //   await network.provider.send("evm_setAutomine", [true]); // re-enable automine
  //   const now = await time.latest();
  //   await time.increaseTo(now + oneMonth);
  //   for (let i = 0; i < 5; i++) {
  //     const user = ethers.provider.getSigner(i);
  //     const userAddress = await user.getAddress();
  //     const [vault] = await flokiStakingPool.getVaultsByUser(userAddress);
  //     const rewards = await flokiStakingPool.getUserRewards(vault);
  //     let expected = ethers.utils.formatUnits(rewards, 18);
  //     expect(parseInt(expected)).to.approximately(3333333333, 2000); // 3333333333 * 5 = aprox. 16.7B = 1 month of rewards
  //     expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user, rewards);
  //   }
  // });

  // it("should give correct rewards for one user per group", async () => {
  //   const { floki, startsAt, amountGroups, flokiRewardToken, flokiStakingPool } = await loadFixture(setupStaking);
  //   await loadFixture(setupFlokiForMultiple);
  //   await time.setNextBlockTimestamp(startsAt);
  //   const twoDays = BigNumber.from(60 * 60 * 24 * 2); // 2 days
  //   const upToTimestamp = BigNumber.from(startsAt).add(twoDays);
  //   await network.provider.send("evm_setAutomine", [false]); // disable automine, we want all stakes in the same block
  //   for (let i = 0; i < 5; i++) {
  //     const user = ethers.provider.getSigner(i);
  //     const amountToStake = amountGroups[i].threshold;
  //     await floki.connect(user).approve(flokiStakingPool.address, amountToStake);
  //     await flokiStakingPool.connect(user).stake(amountToStake, upToTimestamp, true);
  //   }
  //   await mine();
  //   await network.provider.send("evm_setAutomine", [true]); // re-enable automine
  //   const oneMonth = 60 * 60 * 24 * 30;
  //   await time.increase(oneMonth);
  //   const expectedValues = [6140873, 30704371, 92113144, 1228175720, 15352202397];
  //   for (let i = 0; i < 5; i++) {
  //     const user = ethers.provider.getSigner(i);
  //     const userAddress = await user.getAddress();
  //     const [vault] = await flokiStakingPool.getVaultsByUser(userAddress);
  //     const rewards = await flokiStakingPool.getUserRewards(vault);
  //     let expected = ethers.utils.formatUnits(rewards, 18);
  //     expected = (+expected).toFixed(0);
  //     expect(parseInt(expected)).to.approximately(expectedValues[i], 1000);
  //     expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user, rewards);
  //   }
  // });

  // it("should give correct rewards for multiple people across multiple groups", async () => {
  //   const { floki, flokiDecimals, flokiRewardToken, flokiStakingPool } = await loadFixture(setupStaking);
  //   await loadFixture(setupFlokiForMultiple);
  //   const upToTimestamp = BigNumber.from(60 * 60 * 24 * 35); // 35 days
  //   const groupAmounts = {
  //     A: { staked: ethers.utils.parseUnits("200", flokiDecimals), rewards: 5645151 },
  //     B: { staked: ethers.utils.parseUnits("500", flokiDecimals), rewards: 28058361 },
  //     C: { staked: ethers.utils.parseUnits("1000", flokiDecimals), rewards: 84175084 },
  //     D: { staked: ethers.utils.parseUnits("10000", flokiDecimals), rewards: 1122334456 },
  //     E: { staked: ethers.utils.parseUnits("100000", flokiDecimals), rewards: 14029180695 },
  //   };
  //   const amounts = [];
  //   for (let i = 0; i < 5; i++) amounts.push({ multiplier: 1, group: groupAmounts.A });
  //   for (let i = 0; i < 4; i++) amounts.push({ multiplier: 2, group: groupAmounts.B });
  //   for (let i = 0; i < 3; i++) amounts.push({ multiplier: 3, group: groupAmounts.C });
  //   for (let i = 0; i < 2; i++) amounts.push({ multiplier: 4, group: groupAmounts.D });
  //   for (let i = 0; i < 1; i++) amounts.push({ multiplier: 5, group: groupAmounts.E });
  //   // users staking different amounts across all groups
  //   for (let i = 0; i < amounts.length; i++) {
  //     const amount = amounts[i];
  //     const user = ethers.provider.getSigner(i);
  //     let tx = await floki.connect(user).approve(flokiStakingPool.address, amount.group.staked);
  //     await tx.wait();
  //     tx = await flokiStakingPool.connect(user).stake(amount.group.staked, upToTimestamp, false);
  //     await tx.wait();
  //   }
  //   const oneMonth = 60 * 60 * 24 * 30;
  //   await time.increase(oneMonth);
  //   for (let i = 0; i < amounts.length; i++) {
  //     const amount = amounts[i];
  //     const user = ethers.provider.getSigner(i);
  //     const userAddress = await user.getAddress();
  //     const [vault] = await flokiStakingPool.getVaultsByUser(userAddress);
  //     const rewards = await flokiStakingPool.getUserRewards(vault);
  //     let expected = ethers.utils.formatUnits(rewards, 18);
  //     expected = (+expected).toFixed(0);
  //     const delta = 10 ** (expected.length - 1);
  //     expect(parseInt(expected)).to.approximately(amount.group.rewards, delta);
  //     expect(flokiStakingPool.claimRewards(vault)).to.changeTokenBalance(flokiRewardToken, user, rewards);
  //   }
  // });
});
