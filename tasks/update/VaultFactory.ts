import { task } from "hardhat/config";
import { VaultFactory, VaultFactory__factory } from "../../src/types";

task("factory-update-payment","Update factory payment module contract address")
  .addParam("factory", "Address of the vault factory contract")
  .addParam("payment", "Address of payment module contract")
  .setAction(async (taskArgs, hre) => {
    const VaultFactory: VaultFactory__factory = <VaultFactory__factory>await hre.ethers.getContractFactory("VaultFactory");
    const vaultFactory: VaultFactory = await VaultFactory.attach(taskArgs.factory);

    await vaultFactory.updatePaymentModule(taskArgs.payment);

    console.log(`Updated payment module of factory ${taskArgs.factory} to ${taskArgs.payment}`);
  });
