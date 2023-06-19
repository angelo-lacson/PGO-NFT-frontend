import { task } from "hardhat/config";
import { LPTokenProcessorV1__factory, LPTokenProcessorV1, IUniswapV2Router01__factory } from "../../src/types";
import { ethers } from "ethers";

task("add-router", "Add a router to LP Processor").setAction(async (taskArgs, hre) => {
  const privateKey = process.env.DEPLOYER_PRIV_KEY || "";
  const lpProcessorAddress = process.env.LP_PROCESSOR || "";
  const rpcUrl = process.env.JSON_RPC_URL || "";

  const routerAddress = taskArgs.router;

  console.log("lpProcessorAddress", lpProcessorAddress);

  const router = IUniswapV2Router01__factory.connect(routerAddress, hre.ethers.provider.getSigner(0));
  const factory = await router.factory();
  console.log("Router factory", factory);

  const LPTokenProcessor: LPTokenProcessorV1__factory = <LPTokenProcessorV1__factory>(
    await hre.ethers.getContractFactory("LPTokenProcessorV1")
  );
  const lpProcessor: LPTokenProcessorV1 = LPTokenProcessor.attach(lpProcessorAddress).connect(
    hre.ethers.provider.getSigner(0),
  );

  const tx = await lpProcessor.addRouter(routerAddress, { gasLimit: 1000000 });
  await tx.wait();
  console.log("Added Router", routerAddress);

  const routerByFactory = await lpProcessor.routerByFactory(factory);
  console.log("Added router to LP Processor", routerByFactory);
});
