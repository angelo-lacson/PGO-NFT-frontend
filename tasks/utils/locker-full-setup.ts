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
  LPTokenProcessorV2__factory,
  LPTokenProcessorV2,
} from "../../src/types";
import { CHAINS, FEES } from "../config";

const existingPriceOracle = "0xb3D96D0650c58b0f89250163DDf6F918a7c7F63f";
const existingManualPriceConsumer = "";
const existingChainlinkPriceConsumer = "0xDCF69e0B0468c30B770D78b05C46adCaafD29983";
const existingDiaPriceConsumer = "";
const existingPythPriceConsumer = "";

// arbitrum
const existingLPProcessor = "0x0fCc580B5c2eE3B1f933767D1FB3ab787CF1E323";
const existingPricingModule = "0x9fb00e809d294aaf7fBa22AA08546eA710858253";
const existingPaymentModule = "0x878465143cBbD3A047B344a6eeA4fBa798567714";
const existingVaultKey = "";
const existingVaultFactory = "";

const gasLimit = { gasLimit: undefined };

task("full-setup", "Deploy the full setup").setAction(async (taskArgs, hre) => {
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
  // existingLPProcessor = CHAINS[chainId].LP_PROCESSOR || "";
  // existingPricingModule = CHAINS[chainId].PRICING_MODULE || "";
  // existingPaymentModule = CHAINS[chainId].PAYMENT_MODULE || "";
  // existingVaultKey = CHAINS[chainId].VAULT_KEY_ADDRESS || "";
  // existingVaultFactory = CHAINS[chainId].VAULT_FACTORY || "";

  const flokiAddress = CHAINS[chainId].FLOKI_ADDRESS || hre.ethers.constants.AddressZero;

  const normalTokenFee = FEES.ERC20 || "50";
  const nftTokenFee = FEES.ERC721 || "100";
  const multiTokenFee = FEES.ERC1155 || "100";
  const vestedTokenFee = FEES.ERC20_VESTED || "100";

  // // Deploy Price Oracle Manager
  const priceOracleManager = <PriceOracleManagerV1__factory>await hre.ethers.getContractFactory("PriceOracleManagerV1");
  const oracleManager = existingPriceOracle
    ? priceOracleManager.attach(existingPriceOracle)
    : await priceOracleManager.deploy();
  await oracleManager.deployed();
  console.log(`Deployed Price Oracle: ${oracleManager.address}`);

  // // Deploy the Price Oracle Consumers
  // const ManualPriceConsumer = <ManualPriceConsumer__factory>(await hre.ethers.getContractFactory("ManualPriceConsumer"));
  // const manualPriceConsumer = existingManualPriceConsumer ? ManualPriceConsumer.attach(existingManualPriceConsumer) : await ManualPriceConsumer.deploy();
  // await manualPriceConsumer.deployed();
  // console.log("Deployed Manual Price Consumer: ", manualPriceConsumer.address);

  const ChainlinkPriceConsumer = <ChainlinkPriceConsumer__factory>(
    await hre.ethers.getContractFactory("ChainlinkPriceConsumer")
  );
  const chainlinkPriceConsumer = existingChainlinkPriceConsumer
    ? ChainlinkPriceConsumer.attach(existingChainlinkPriceConsumer)
    : await ChainlinkPriceConsumer.deploy(chainlinkFeedRegistry);
  await chainlinkPriceConsumer.deployed();
  console.log("Deployed Chainlink Price Consumer: ", chainlinkPriceConsumer.address);

  // const DiaPriceConsumer = <DiaPriceConsumer__factory>(await hre.ethers.getContractFactory("DiaPriceConsumer"));
  // const diaPriceConsumer = existingDiaPriceConsumer ? DiaPriceConsumer.attach(existingDiaPriceConsumer) : await DiaPriceConsumer.deploy(diaOracle);
  // await diaPriceConsumer.deployed();
  // console.log("Deployed DIA Price Consumer: ", diaPriceConsumer.address);

  // const PythPriceConsumer = <PythPriceConsumer__factory>(await hre.ethers.getContractFactory("PythPriceConsumer"));
  // const pythPriceConsumer = existingPythPriceConsumer ? PythPriceConsumer.attach(existingPythPriceConsumer) : await PythPriceConsumer.deploy(pythOracle);
  // await pythPriceConsumer.deployed();
  // console.log("Deployed Pyth Price Consumer: ", pythPriceConsumer.address);

  // // Update the Price Manager
  const oracles = await oracleManager.getOracles();
  // if (!oracles.includes(manualPriceConsumer.address)) {
  //   const tx = await oracleManager.addOracle(manualPriceConsumer.address);
  //   await tx.wait();
  // }
  if (!oracles.includes(chainlinkPriceConsumer.address)) {
    const tx = await oracleManager.addOracle(chainlinkPriceConsumer.address);
    await tx.wait();
  }
  // if (!oracles.includes(diaPriceConsumer.address)) {
  //   const tx = await oracleManager.addOracle(diaPriceConsumer.address);
  //   await tx.wait();
  // }
  // if (!oracles.includes(pythPriceConsumer.address)) {
  //   const tx = await oracleManager.addOracle(pythPriceConsumer.address);
  //   await tx.wait();
  // }

  // console.log("Added Price Oracle Consumers to Price Oracle Manager");

  const LPTokenProcessor = <LPTokenProcessorV2__factory>await hre.ethers.getContractFactory("LPTokenProcessorV2");

  const lpTokenProcessor: LPTokenProcessorV2 = existingLPProcessor
    ? LPTokenProcessor.attach(existingLPProcessor)
    : await LPTokenProcessor.deploy(
        flokiAddress,
        hre.ethers.BigNumber.from("600"),
        router,
        usdtAddress,
        treasury,
        oracleManager.address,
      );

  await lpTokenProcessor.deployed();

  console.log(`Deployed LP Processor: ${lpTokenProcessor.address}`);

  const oracleRole = await oracleManager.ORACLE_MANAGER_ROLE();
  const hasOracleRole = await oracleManager.hasRole(oracleRole, lpTokenProcessor.address);
  if (!hasOracleRole) {
    let tx = await oracleManager.grantRole(oracleRole, lpTokenProcessor.address);
    await tx.wait();
    tx = await oracleManager.grantRole(oracleRole, treasury);
    await tx.wait();
    console.log("Granted Oracle Role to LP Processor and Treasury");
  }

  const usdtContract: IERC20Metadata = IERC20Metadata__factory.connect(usdtAddress, lpTokenProcessor.signer);
  const usdtDecimals = await usdtContract.decimals();

  const PricingModule = <PricingModuleV1__factory>await hre.ethers.getContractFactory("PricingModuleV1");
  const pricingModule: PricingModuleV1 = existingPricingModule
    ? PricingModule.attach(existingPricingModule)
    : await PricingModule.deploy(
        gemstoneNftContract, // gemstone NFT
        hre.ethers.BigNumber.from("50"), // LP token basis point
        lpTokenProcessor.address,
        hre.ethers.utils.parseUnits(normalTokenFee, usdtDecimals), // token price
        hre.ethers.utils.parseUnits(nftTokenFee, usdtDecimals), // nft price
        hre.ethers.utils.parseUnits(multiTokenFee, usdtDecimals), // multi token price
        usdtAddress,
        hre.ethers.utils.parseUnits(vestedTokenFee, usdtDecimals), // vested token price
      );

  await pricingModule.deployed();

  console.log(`Deployed Pricing Module: ${pricingModule.address}`);

  let currentLpProcessor = await pricingModule.lpTokenProcessor();
  if (currentLpProcessor !== lpTokenProcessor.address) {
    const tx = await pricingModule.setLPTokenProcessor(lpTokenProcessor.address);
    await tx.wait();
    console.log(`Set LP Token Processor in Pricing Module: ${lpTokenProcessor.address}`);
  }

  const PaymentModule: PaymentModuleV1__factory = <PaymentModuleV1__factory>(
    await hre.ethers.getContractFactory("PaymentModuleV1")
  );

  const paymentModule: PaymentModuleV1 = existingPaymentModule
    ? PaymentModule.attach(existingPaymentModule)
    : await PaymentModule.deploy(
        flokiAddress,
        lpTokenProcessor.address,
        pricingModule.address,
        treasury,
        router,
        usdtAddress,
      );

  await paymentModule.deployed();

  console.log(`Deployed payment module: ${paymentModule.address}`);

  currentLpProcessor = await paymentModule.lpTokenProcessor();
  if (currentLpProcessor !== lpTokenProcessor.address) {
    const tx = await paymentModule.setLPTokenProcessor(lpTokenProcessor.address);
    await tx.wait();
    console.log(`Set LP Token Processor in Payment Module: ${lpTokenProcessor.address}`);
  }

  let adminRole = await paymentModule.DEFAULT_ADMIN_ROLE();
  let isAdmin = await paymentModule.hasRole(adminRole, treasury);
  if (!isAdmin) {
    console.log("Granting permission to treasury", treasury);
    const tx = await paymentModule.grantRole(adminRole, treasury, gasLimit);
    await tx.wait();
    console.log(`Granted permission on payment to treasury`, treasury);
  }

  isAdmin = await oracleManager.hasRole(adminRole, treasury);
  if (!adminRole) {
    const tx = await oracleManager.grantRole(adminRole, treasury);
    await tx.wait();
    console.log(`Granted admin permission on oracle to treasury`, treasury);
  }

  const lpAdminRole = await lpTokenProcessor.LP_ADMIN_ROLE();
  let isLpAdmin = await lpTokenProcessor.hasRole(lpAdminRole, paymentModule.address);
  if (!isLpAdmin) {
    const tx = await lpTokenProcessor.grantRole(lpAdminRole, paymentModule.address, gasLimit);
    await tx.wait();
    console.log(`Granted LP_ADMIN_ROLE permission to payment module`);
  }

  adminRole = await lpTokenProcessor.DEFAULT_ADMIN_ROLE();
  isAdmin = await lpTokenProcessor.hasRole(adminRole, treasury);
  if (!isAdmin) {
    const tx = await lpTokenProcessor.grantRole(adminRole, treasury, gasLimit);
    await tx.wait();
    console.log(`Granted permission to treasury`, treasury);
  }

  const VaultKey: VaultKey__factory = <VaultKey__factory>await hre.ethers.getContractFactory("VaultKey");

  const vaultKey: VaultKey = existingVaultKey
    ? VaultKey.attach(existingVaultKey)
    : await VaultKey.deploy("Vault Key", "VK", "", gasLimit);
  await vaultKey.deployed();

  console.log(`Deployed vault key contract: ${vaultKey.address}`);

  isAdmin = await vaultKey.hasRole(adminRole, treasury);
  if (!isAdmin) {
    const tx = await vaultKey.grantRole(adminRole, treasury, gasLimit);
    await tx.wait();
    console.log(`Granted ADMIN permission in VK to treasury`);
  }

  const VaultFactory: VaultFactory__factory = <VaultFactory__factory>(
    await hre.ethers.getContractFactory("VaultFactory")
  );
  const vaultFactory: VaultFactory = existingVaultFactory
    ? VaultFactory.attach(existingVaultFactory)
    : await VaultFactory.deploy(vaultKey.address, paymentModule.address, BigNumber.from("100"));

  await vaultFactory.deployed();

  console.log(`Deployed vault factory contract: ${vaultFactory.address}`);

  const currentPaymentModule = await vaultFactory.paymentModule();
  if (currentPaymentModule !== paymentModule.address) {
    const tx = await vaultFactory.updatePaymentModule(paymentModule.address);
    await tx.wait();
    console.log(`Set payment module to ${paymentModule.address} in factory`);
  }

  const minterRole = await vaultKey.MINTER_ROLE();
  const isFactoryMinter = await vaultKey.hasRole(minterRole, vaultFactory.address);
  if (!isFactoryMinter) {
    const tx = await vaultKey.grantRole(minterRole, vaultFactory.address, gasLimit);
    await tx.wait();
    console.log(`Granted MINTER permission to vault factory`);
  }

  // const factoryOwner = await vaultFactory.owner();
  // if (factoryOwner !== treasury) {
  //   const tx = await vaultFactory.updateOwner(treasury);
  //   await tx.wait();
  //   console.log(`Granted permission to treasury`, treasury);
  // }

  const paymentRole = await paymentModule.PAYMENT_ADMIN_ROLE();
  isAdmin = await paymentModule.hasRole(paymentRole, vaultFactory.address);
  if (!isAdmin) {
    const tx = await paymentModule.grantRole(paymentRole, vaultFactory.address, gasLimit);
    await tx.wait();
    console.log(`Granted payment permission to factory`, vaultFactory.address);
  }

  console.log(`Finished full setup`);
});
