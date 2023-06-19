import { task } from "hardhat/config";
import { BurnBot__factory } from "../../src/types";
import { CHAINS } from "../config";

task("deploy:burnbot", "Deploy the Floki Burner").setAction(async (taskArgs, hre) => {
  console.log("Starting full setup...");

  const chainId = hre.network.config.chainId || 0;

  // const FlokiBurner = <BurnBot__factory>await hre.ethers.getContractFactory("BurnBot");
  // const flokiBurner = await FlokiBurner.deploy(CHAINS[chainId].ROUTER_ADDRESS, CHAINS[chainId].FLOKI_ADDRESS);
  // await flokiBurner.deployed();

  // console.log("Floki Burner deployed to:", flokiBurner.address);

  try {
    console.log(`Verifying BurnBot...`);
    await hre.run("verify:verify", {
      address: "0xF748b53A510bF36EaCfF4103F4AC6959A0f75C8f",
      constructorArguments: [CHAINS[chainId].ROUTER_ADDRESS, CHAINS[chainId].FLOKI_ADDRESS],
    });
    console.log(`BurnBot verified`);
  } catch (error) {
    console.log("Failed to verify BurnBot", error);
  }
});
