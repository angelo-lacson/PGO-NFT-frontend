import { task } from "hardhat/config";
import {VaultKey, VaultKey__factory} from "../../src/types";

task("key-add-minter", "Assign minter role to address")
  .addParam("key", "Address of vault key contract")
  .addParam("assignee", "Address of assignee to receive role")
  .setAction(async (taskArgs, hre) => {
    const VaultKey: VaultKey__factory = <VaultKey__factory>await hre.ethers.getContractFactory("VaultKey");
    const vaultKey: VaultKey = await VaultKey.attach(taskArgs.key);

    const MINTER_ROLE: string = await vaultKey.MINTER_ROLE();

    await vaultKey.grantRole(MINTER_ROLE, taskArgs.assignee);

    console.log(`Assigned minter role to ${taskArgs.assignee} on key contract ${taskArgs.key}`);
  });
