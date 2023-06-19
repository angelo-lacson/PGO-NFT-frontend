import { task } from "hardhat/config";
import { PricingModuleV1, IERC20Metadata, PricingModuleV1__factory, IERC20Metadata__factory } from "../../src/types";
import { ethers } from "ethers";

task("update-price", "Get price from Pricing Module").setAction(async (taskArgs, hre) => {
  const privateKey = process.env.DEPLOYER_PRIV_KEY || "";
  const pricingModuleAddress = process.env.PRICING_MODULE || "";
  const rpcUrl = process.env.JSON_RPC_URL || "";
  const usdtAddress = process.env.USDT_TOKEN || "";

  const normalTokenFee = 0.0005;
  const vestedTokenFee = 0.001;

  console.log("pricingModuleAddress", pricingModuleAddress);

  const provider = new ethers.providers.JsonRpcProvider(rpcUrl);
  const wallet = new hre.ethers.Wallet(privateKey, provider);

  const usdtContract: IERC20Metadata = IERC20Metadata__factory.connect(usdtAddress, provider);
  const usdtDecimals = await usdtContract.decimals();

  const PricingModuleV1: PricingModuleV1__factory = <PricingModuleV1__factory>(
    await hre.ethers.getContractFactory("PricingModuleV1")
  );
  const pricingModule: PricingModuleV1 = PricingModuleV1.attach(pricingModuleAddress).connect(wallet);

  const tokenPrice = hre.ethers.BigNumber.from((normalTokenFee * 10 ** usdtDecimals).toString());
  let tx = await pricingModule.setTokenPrice(tokenPrice);
  await tx.wait();

  console.log("Updated token price");

  const vestedTokenPrice = hre.ethers.BigNumber.from((vestedTokenFee * 10 ** usdtDecimals).toString());
  tx = await pricingModule.setVestedTokenPrice(vestedTokenPrice);
  await tx.wait();

  console.log("Updated vested token price");
});
