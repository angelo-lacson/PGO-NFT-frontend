import { task } from "hardhat/config";
import { PricingModuleV1, PricingModuleV1__factory } from "../../src/types";

task("pricing-update-processor","Update LP token processor of payment module")
  .addParam("pricing", "Address of pricing module contract")
  .addParam("processor", "Address of LP token processor contract")
  .setAction(async (taskArgs, hre) => {
    const PricingModule: PricingModuleV1__factory = <PricingModuleV1__factory>await hre.ethers.getContractFactory("PricingModuleV1");
    const pricingModule: PricingModuleV1 = await PricingModule.attach(taskArgs.pricing);

    await pricingModule.setLPTokenProcessor(taskArgs.processor);

    console.log(`Updated LP token processor of pricing module ${taskArgs.pricing} to ${taskArgs.processor}`);
  });

task("pricing-update-normalPrice","Update LP token processor of payment module")
  .addParam("pricing", "Address of pricing module contract")
  .addParam("normalPrice", "Address of LP token processor contract")
  .setAction(async (taskArgs, hre) => {
    const PricingModule: PricingModuleV1__factory = <PricingModuleV1__factory>await hre.ethers.getContractFactory("PricingModuleV1");
    const pricingModule: PricingModuleV1 = await PricingModule.attach(taskArgs.pricing);

    await pricingModule.setTokenPrice(hre.ethers.BigNumber.from(taskArgs.normalPrice));

    console.log(`Updated token price of pricing module ${taskArgs.pricing} to ${taskArgs.normalPrice}`);
  });

task("pricing-update-vestedPrice","Update LP token processor of payment module")
  .addParam("pricing", "Address of pricing module contract")
  .addParam("vestedPrice", "Address of LP token processor contract")
  .setAction(async (taskArgs, hre) => {
    const PricingModule: PricingModuleV1__factory = <PricingModuleV1__factory>await hre.ethers.getContractFactory("PricingModuleV1");
    const pricingModule: PricingModuleV1 = await PricingModule.attach(taskArgs.pricing);

    await pricingModule.setVestedTokenPrice(hre.ethers.BigNumber.from(taskArgs.vestedPrice));

    console.log(`Updated vested token price of pricing module ${taskArgs.pricing} to ${taskArgs.vestedPrice}`);
  });

task("pricing-update-lpBips","Update LP token processor of payment module")
  .addParam("pricing", "Address of pricing module contract")
  .addParam("lpBips", "Address of LP token processor contract")
  .setAction(async (taskArgs, hre) => {
    const PricingModule: PricingModuleV1__factory = <PricingModuleV1__factory>await hre.ethers.getContractFactory("PricingModuleV1");
    const pricingModule: PricingModuleV1 = await PricingModule.attach(taskArgs.pricing);

    await pricingModule.setLPBasisPoints(hre.ethers.BigNumber.from(taskArgs.lpBips));

    console.log(`Updated LP basis points of pricing module ${taskArgs.pricing} to ${taskArgs.lpBips}`);
  });
