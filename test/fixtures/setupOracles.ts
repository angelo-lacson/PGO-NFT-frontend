import { ethers } from "hardhat";
import { ChainlinkPriceConsumer__factory, PriceOracleManagerV1__factory } from "../../src/types";

const ether100 = ethers.utils.parseEther("100");

export const setupOracles = async () => {
  const ChainlinkPriceConsumer = <ChainlinkPriceConsumer__factory>(
    await ethers.getContractFactory("ChainlinkPriceConsumer")
  );
  const chainlinkConsumer = await ChainlinkPriceConsumer.deploy(ethers.constants.AddressZero);
  await chainlinkConsumer.deployed();

  const PriceOracleManagerV1 = <PriceOracleManagerV1__factory>await ethers.getContractFactory("PriceOracleManagerV1");
  const priceOracleManager = await PriceOracleManagerV1.deploy();
  await priceOracleManager.deployed();

  const userAddress = await priceOracleManager.signer.getAddress();

  const managerRole = await chainlinkConsumer.ORACLE_MANAGER_ROLE();
  let tx = await chainlinkConsumer.grantRole(managerRole, priceOracleManager.address);
  await tx.wait();

  tx = await priceOracleManager.addOracle(chainlinkConsumer.address);
  await tx.wait();

  tx = await priceOracleManager.grantRole(managerRole, userAddress);
  await tx.wait();

  return { priceOracleManager, chainlinkConsumer };
};
