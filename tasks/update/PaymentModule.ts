import { task } from "hardhat/config";
import { PaymentModuleV1, PaymentModuleV1__factory } from "../../src/types";

task("payment-update-processor","Update LP token processor of payment module")
  .addParam("payment", "Address of payment module contract")
  .addParam("processor", "Address of LP token processor contract")
  .setAction(async (taskArgs, hre) => {
    const PaymentModule: PaymentModuleV1__factory = <PaymentModuleV1__factory>await hre.ethers.getContractFactory("PaymentModuleV1");
    const paymentModule: PaymentModuleV1 = await PaymentModule.attach(taskArgs.payment);

    await paymentModule.setLPTokenProcessor(taskArgs.processor);

    console.log(`Updated LP token processor of payment module ${taskArgs.payment} to ${taskArgs.processor}`);
  });

task("payment-update-pricing","Update LP token processor of payment module")
  .addParam("payment", "Address of payment module contract")
  .addParam("pricing", "Address of pricing module contract")
  .setAction(async (taskArgs, hre) => {
    const PaymentModule: PaymentModuleV1__factory = <PaymentModuleV1__factory>await hre.ethers.getContractFactory("PaymentModuleV1");
    const paymentModule: PaymentModuleV1 = await PaymentModule.attach(taskArgs.payment);

    await paymentModule.setPricingModule(taskArgs.pricing);

    console.log(`Updated pricing module of payment module ${taskArgs.payment} to ${taskArgs.pricing}`);
  });

task("payment-update-treasury","Update LP token processor of payment module")
  .addParam("processor", "Address of LP token processor contract")
  .addParam("treasury", "Address of treasury")
  .setAction(async (taskArgs, hre) => {
    const PaymentModule: PaymentModuleV1__factory = <PaymentModuleV1__factory>await hre.ethers.getContractFactory("PaymentModuleV1");
    const paymentModule: PaymentModuleV1 = await PaymentModule.attach(taskArgs.payment);

    await paymentModule.setTreasury(taskArgs.treasury);

    console.log(`Updated treasury of payment module ${taskArgs.payment} to ${taskArgs.treasury}`);
  });
