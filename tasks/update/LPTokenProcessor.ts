import { task } from "hardhat/config";
import { LPTokenProcessorV1, LPTokenProcessorV1__factory } from "../../src/types";

task("processor-update-delay","Update LP token processor sell delay period")
  .addParam("processor", "Address of LP token processor contract")
  .addParam("delay", "Number of seconds to wait before selling LP tokens")
  .setAction(async (taskArgs, hre) => {
    const LPTokenProcessor: LPTokenProcessorV1__factory = <LPTokenProcessorV1__factory>await hre.ethers.getContractFactory("LPTokenProcessorV1");
    const lpTokenProcessor: LPTokenProcessorV1 = await LPTokenProcessor.attach(taskArgs.processor);

    await lpTokenProcessor.setSellDelay(hre.ethers.BigNumber.from(taskArgs.delay));

    console.log(`Updated sell delay of LP token processor ${taskArgs.processor} to ${taskArgs.delay} seconds`);
  });
