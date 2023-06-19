import { task } from "hardhat/config";
import { PricingModuleV1, IERC20Metadata, PricingModuleV1__factory } from "../../src/types";
import { BigNumber, ethers } from "ethers";
import ERC20Json from "../../artifacts/@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol/IERC20Metadata.json";
import { FungibleTokenDepositStruct } from "../../src/types/IPaymentModule";

task("get-price", "Get price from Pricing Module").setAction(async (taskArgs, hre) => {
  const privateKey = process.env.DEPLOYER_PRIV_KEY || "";
  const userAddress = process.env.TREASURY_ADDRESS || "";
  const randomErc20Token = process.env.RANDOM_ERC20_TOKEN || "";
  const pricingModuleAddress = process.env.PRICING_MODULE || "";
  const rpcUrl = process.env.JSON_RPC_URL || "";

  console.log("pricingModuleAddress", pricingModuleAddress);

  const provider = new ethers.providers.JsonRpcProvider(rpcUrl);
  const wallet = new hre.ethers.Wallet(privateKey, provider);

  const PricingModuleV1: PricingModuleV1__factory = <PricingModuleV1__factory>(
    await hre.ethers.getContractFactory("PricingModuleV1")
  );
  const pricingModule: PricingModuleV1 = PricingModuleV1.attach(pricingModuleAddress).connect(wallet);

  const linkContract: IERC20Metadata = new ethers.Contract(randomErc20Token, ERC20Json.abi, wallet) as any;

  const linkToLock = 0;
  const linkDecimals = await linkContract.decimals();
  console.log("linkDecimals", linkDecimals);
  const linkAmount = BigNumber.from((linkToLock * 10 ** linkDecimals).toString());

  const fungibleTokens: FungibleTokenDepositStruct[] = [
    {
      amount: linkAmount,
      tokenAddress: randomErc20Token,
      isLP: false,
    },
  ];

  const [lpTokens, lpAmounts, usdtAmount] = await pricingModule.getPrice(
    hre.ethers.constants.AddressZero,
    userAddress,
    hre.ethers.constants.AddressZero,
    fungibleTokens,
    [],
    [],
    false,
  );
  console.log("lpTokens", lpTokens);
  console.log("lpAmounts", lpAmounts);
  console.log("usdtAmount", usdtAmount);
});
