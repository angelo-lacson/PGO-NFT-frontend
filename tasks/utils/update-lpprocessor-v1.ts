import { BigNumber } from "ethers";
import { task } from "hardhat/config";
import {
  VaultFactory,
  VaultFactory__factory,
  VaultKey__factory,
  VaultKey,
  PaymentModuleV1,
  PaymentModuleV1__factory,
  LPTokenProcessorV1__factory,
  LPTokenProcessorV1,
  PricingModuleV1__factory,
  PricingModuleV1,
  IERC20Metadata__factory,
  IERC20Metadata,
  PriceOracleManagerV1__factory,
  ManualPriceConsumer__factory,
  ChainlinkPriceConsumer__factory,
  DiaPriceConsumer__factory,
  PythPriceConsumer__factory,
} from "../../src/types";
import { CHAINS, FEES } from "../config";

const existingPriceOracle = "0x9fb00e809d294aaf7fBa22AA08546eA710858253";
const existingManualPriceConsumer = "0x50F1b3066656a8EB61847662b587373B4b4823Fe";
const existingChainlinkPriceConsumer = "0xd5888f249D3A320fAA0dc53163F178Fa054B9d68";
const existingDiaPriceConsumer = "0xBe2e9C5E88777C263523A80669A466D8d837F925";
const existingPythPriceConsumer = "0xa834D5EEc869B5943c7Ec06D1FEEA9D22E92A84a";

// arbitrum
let existingLPProcessor = "0x1bfda32dE96A6B9fBFDC1C78CE755c6042d1DA3C";
const existingPricingModule = "0xf338960F92A303FFDAA9E868679B55677Ee082Cb";
let existingPaymentModule = "0xe3575240893678c2d3a4B64cbA8C4D5564cb9a70";
const existingVaultKey = "0x929987D33a29b5D7a137aD1A4812c8c15361D7E0";
const existingVaultFactory = "";

const gasLimit = { gasLimit: 20000000 };

task("update-lp-v1", "Deploy the full setup").setAction(async (taskArgs, hre) => {
  console.log("Starting full setup...");

  const chainId = hre.network.config.chainId;
  if (!chainId) return;

  const treasury = CHAINS[chainId].TREASURY_ADDRESS || "";
  const router = CHAINS[chainId].ROUTER_ADDRESS || "";
  const usdtAddress = CHAINS[chainId].USDT_TOKEN || "";
  const gemstoneNftContract = CHAINS[chainId].NFT_CONTRACTS || [];

  const chainlinkFeedRegistry = CHAINS[chainId].CHAINLINK_FEED_REGISTRY || hre.ethers.constants.AddressZero;
  const diaOracle = CHAINS[chainId].DIA_ORACLE || hre.ethers.constants.AddressZero;
  const pythOracle = CHAINS[chainId].PYTH_ORACLE || hre.ethers.constants.AddressZero;

  // existingPriceOracle = CHAINS[chainId].PRICE_ORACLE || "";
  existingLPProcessor = CHAINS[chainId].LP_PROCESSOR || "";
  // existingPricingModule = CHAINS[chainId].PRICING_MODULE || "";
  existingPaymentModule = CHAINS[chainId].PAYMENT_MODULE || "";
  // existingVaultKey = CHAINS[chainId].VAULT_KEY_ADDRESS || "";
  // existingVaultFactory = CHAINS[chainId].VAULT_FACTORY || "";

  const flokiAddress = CHAINS[chainId].FLOKI_ADDRESS || hre.ethers.constants.AddressZero;

  const LPTokenProcessor = <LPTokenProcessorV1__factory>await hre.ethers.getContractFactory("LPTokenProcessorV1");

  const lpTokenProcessor = LPTokenProcessor.attach(existingLPProcessor);
  // const lpTokenProcessor: LPTokenProcessorV1 = await LPTokenProcessor.deploy(
  //   flokiAddress,
  //   hre.ethers.BigNumber.from("600"),
  //   router,
  //   usdtAddress,
  //   treasury,
  // );

  await lpTokenProcessor.deployed();

  console.log(`Deployed LP Processor: ${lpTokenProcessor.address}`);

  const PaymentModule: PaymentModuleV1__factory = <PaymentModuleV1__factory>(
    await hre.ethers.getContractFactory("PaymentModuleV1")
  );

  const paymentModule: PaymentModuleV1 = PaymentModule.attach(existingPaymentModule);

  await paymentModule.deployed();

  console.log(`Deployed payment module: ${paymentModule.address}`);

  // let tx = await paymentModule.setLPTokenProcessor(lpTokenProcessor.address);
  // await tx.wait();
  // console.log(`Set LP Token Processor in Payment Module: ${lpTokenProcessor.address}`);

  const lpAdminRole = await lpTokenProcessor.LP_ADMIN_ROLE();
  let isLpAdmin = await lpTokenProcessor.hasRole(lpAdminRole, paymentModule.address);
  if (!isLpAdmin) {
    const tx = await lpTokenProcessor.grantRole(lpAdminRole, paymentModule.address, gasLimit);
    await tx.wait();
    console.log(`Granted LP_ADMIN_ROLE permission to payment module`);
  }

  const adminRole = await lpTokenProcessor.DEFAULT_ADMIN_ROLE();
  const tx = await lpTokenProcessor.grantRole(adminRole, treasury, gasLimit);
  await tx.wait();
  console.log(`Granted permission to treasury`, treasury);

  console.log(`Finished full setup`);
});
