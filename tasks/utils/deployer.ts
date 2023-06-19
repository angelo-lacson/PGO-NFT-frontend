import { task } from "hardhat/config";
import { BurnBot__factory, FlokiFiDeployer__factory } from "../../src/types";
import { CHAINS } from "../config";

task("deployer:oracle-price-manager", "Deploy the Locker via deployer").setAction(async (taskArgs, hre) => {
  console.log("Starting full setup...");

  const chainId = hre.network.config.chainId || 0;

  const privateKey = process.env.OWNER_DEPLOYER_PRIV_KEY || "";
  if (!privateKey) return;
  const wallet = new hre.ethers.Wallet(privateKey, hre.ethers.provider);

  const FlokiFiDeployer = <FlokiFiDeployer__factory>await hre.ethers.getContractFactory("FlokiFiDeployer", wallet);
  //   let flokifiDeployer = await FlokiFiDeployer.deploy({ gasLimit: 8000000 });
  let flokifiDeployer = FlokiFiDeployer__factory.connect("0xf01e16966065324f7dac6bbf419a2dd9a263f7fb", wallet);
  await flokifiDeployer.deployed();

  const salt = 100;

  const bytecode = await flokifiDeployer.getPriceOracleManagerBytecode({ gasLimit: 8000000 });
  const expectedAddress = await flokifiDeployer.getAddress(bytecode, salt);

  console.log("Deployed at expectedAddress: ", expectedAddress);

  const tx = await flokifiDeployer.deployPriceOracleManager(salt, { gasLimit: 8000000 });
  await tx.wait();

  //   try {
  //     console.log(`Verifying Price Oracle Manager...`);
  //     await hre.run("verify:verify", {
  //       address: "0xf01e16966065324f7dac6bbf419a2dd9a263f7fb",
  //       constructorArguments: [],
  //     });
  //     console.log(`Price Oracle Manager verified`);
  //   } catch (error) {
  //     console.log("Failed to verify Price Oracle Manager", error);
  //   }
});
