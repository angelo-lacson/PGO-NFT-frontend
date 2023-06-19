import { BigNumber } from "ethers";
import { task } from "hardhat/config";
import {
  LPTokenProcessorV1__factory,
  IERC20Metadata__factory,
  IERC20Metadata,
  VaultFactory__factory,
  PricingModuleV1__factory,
  PaymentModuleV1__factory,
  Vault__factory,
  MultiVault__factory,
  FungibleVestingVault__factory,
  LPTokenProcessorV2__factory,
} from "../../src/types";
import { CHAINS, FEES } from "../config";

task("verify-contracts", "Verify Contracts").setAction(async (taskArgs, hre) => {
  console.log("Starting contract verification...");

  const chainId = hre.network.config.chainId;
  if (!chainId) return;

  const existingPriceOracle = CHAINS[chainId].PRICE_ORACLE || "";
  const existingManualPriceConsumer =
    CHAINS[chainId].ORACLE_CONSUMER_MANUAL || "0x50F1b3066656a8EB61847662b587373B4b4823Fe";
  const existingChainlinkPriceConsumer =
    CHAINS[chainId].ORACLE_CONSUMER_CHAINLINK || "0xd5888f249D3A320fAA0dc53163F178Fa054B9d68";
  const existingDiaPriceConsumer = CHAINS[chainId].ORACLE_CONSUMER_DIA || "0xBe2e9C5E88777C263523A80669A466D8d837F925";
  const existingPythPriceConsumer =
    CHAINS[chainId].ORACLE_CONSUMER_PYTH || "0xa834D5EEc869B5943c7Ec06D1FEEA9D22E92A84a";

  const existingLPProcessor = CHAINS[chainId].LP_PROCESSOR || "";
  const existingPricingModule = CHAINS[chainId].PRICING_MODULE || "";
  const existingPaymentModule = CHAINS[chainId].PAYMENT_MODULE || "";
  const existingVaultKey = CHAINS[chainId].VAULT_KEY_ADDRESS || "";
  const existingVaultFactory = CHAINS[chainId].VAULT_FACTORY || "";
  const existingMultiVault = CHAINS[chainId].MULTI_VAULT || "";

  const treasury = CHAINS[chainId].TREASURY_ADDRESS || "";
  const router = CHAINS[chainId].ROUTER_ADDRESS || "";
  const usdtAddress = CHAINS[chainId].USDT_TOKEN || "";
  const gemstoneNftContract = CHAINS[chainId].NFT_CONTRACTS || "";
  const flokiAddress = CHAINS[chainId].FLOKI_ADDRESS || hre.ethers.constants.AddressZero;

  const LPTokenProcessor = <LPTokenProcessorV2__factory>await hre.ethers.getContractFactory("LPTokenProcessorV2");
  const VaultFactory = <VaultFactory__factory>await hre.ethers.getContractFactory("VaultFactory");
  const provider = LPTokenProcessor.signer;
  const lpTokenProcessor = LPTokenProcessor.attach(existingLPProcessor);
  const vaultFactory = VaultFactory.attach(existingVaultFactory);
  const vaultKeyAddress = await vaultFactory.keyNFT();

  const usdtContract: IERC20Metadata = IERC20Metadata__factory.connect(usdtAddress, VaultFactory.signer);
  const usdtDecimals = await usdtContract.decimals();

  const normalTokenFee = hre.ethers.utils.parseUnits(FEES.ERC20 || "50", usdtDecimals);
  const nftTokenFee = hre.ethers.utils.parseUnits(FEES.ERC721 || "100", usdtDecimals);
  const multiTokenFee = hre.ethers.utils.parseUnits(FEES.ERC1155 || "100", usdtDecimals);
  const vestedTokenFee = hre.ethers.utils.parseUnits(FEES.ERC20_VESTED || "100", usdtDecimals);

  const nftsDiscount = gemstoneNftContract || [];

  const chainlinkFeedRegistry = CHAINS[chainId].CHAINLINK_FEED_REGISTRY || hre.ethers.constants.AddressZero;
  const diaOracle = CHAINS[chainId].DIA_ORACLE || hre.ethers.constants.AddressZero;
  const pythOracle = CHAINS[chainId].PYTH_ORACLE || hre.ethers.constants.AddressZero;

  // verify contracts on Etherscan

  // try {
  //   console.log(`Verifying Price Oracle`);
  //   await hre.run("verify:verify", {
  //     address: existingPriceOracle,
  //     constructorArguments: [],
  //   });
  //   console.log(`Price Oracle verified`);
  // } catch (error) {
  //   console.log("Failed to verify Price Oracle", error);
  // }

  // // VERIFY ORACLE CONSUMERS

  // try {
  //   if (existingManualPriceConsumer) {
  //     console.log(`Verifying Manual Consumer`);
  //     await hre.run("verify:verify", {
  //       address: existingManualPriceConsumer,
  //       constructorArguments: [],
  //     });
  //     console.log(`Manual Consumer verified`);
  //   }
  // } catch (error) {
  //   console.log("Failed to verify Manual Consumer", error);
  // }

  // try {
  //   if (existingChainlinkPriceConsumer) {
  //     console.log(`Verifying Chainlink Consumer`);
  //     await hre.run("verify:verify", {
  //       address: existingChainlinkPriceConsumer,
  //       constructorArguments: [chainlinkFeedRegistry],
  //     });
  //     console.log(`Chainlink Consumer verified`);
  //   }
  // } catch (error) {
  //   console.log("Failed to verify Chainlink Consumer", error);
  // }

  // try {
  //   if (existingDiaPriceConsumer) {
  //     console.log(`Verifying DIA Consumer`);
  //     await hre.run("verify:verify", {
  //       address: existingDiaPriceConsumer,
  //       constructorArguments: [diaOracle],
  //     });
  //     console.log(`DIA Consumer verified`);
  //   }
  // } catch (error) {
  //   console.log("Failed to verify DIA Consumer", error);
  // }

  // try {
  //   if (existingPythPriceConsumer) {
  //     console.log(`Verifying Pyth Consumer`);
  //     await hre.run("verify:verify", {
  //       address: existingPythPriceConsumer,
  //       constructorArguments: [pythOracle],
  //     });
  //     console.log(`Pyth Consumer verified`);
  //   }
  // } catch (error) {
  //   console.log("Failed to verify Pyth Consumer", error);
  // }

  // try {
  //   console.log(`Verifying Payment Module`);
  //   const paymentModule = PaymentModuleV1__factory.connect(existingPaymentModule, provider);
  //   const lpAddress = await paymentModule.lpTokenProcessor();
  //   const pricing = await paymentModule.pricingModule();
  //   await hre.run("verify:verify", {
  //     address: existingPaymentModule,
  //     constructorArguments: [flokiAddress, lpAddress, pricing, treasury, router, usdtAddress],
  //   });
  //   console.log(`Payment Module verified`);
  // } catch (error) {
  //   console.log("Error verifying Payment Module", error);
  // }

  // try {
  //   console.log(`Verifying LP Token Processor`);
  //   const args = [flokiAddress, hre.ethers.BigNumber.from("600"), router, usdtAddress, treasury];
  //   await hre.run("verify:verify", {
  //     address: existingLPProcessor,
  //     constructorArguments: [
  //       flokiAddress,
  //       hre.ethers.BigNumber.from("600"),
  //       router,
  //       usdtAddress,
  //       treasury,
  //       existingPriceOracle,
  //     ],
  //   });
  //   console.log(`LP Token Processor verified`);
  // } catch (error) {
  //   console.log("Failed to verify LP Token Processor", error);
  // }

  // try {
  //   console.log(`Verifying Pricing Module`);
  //   const pricing = PricingModuleV1__factory.connect(existingPricingModule, provider);
  //   const lpTokenProcessorFromPricing = await pricing.lpTokenProcessor();
  //   const constructorArguments = [
  //     nftsDiscount, // gemstone NFT
  //     hre.ethers.BigNumber.from("50"), // LP token basis point
  //     lpTokenProcessorFromPricing,
  //     normalTokenFee, // token price
  //     nftTokenFee, // nft price
  //     multiTokenFee, // multi token price
  //     usdtAddress,
  //     vestedTokenFee, // vested token price
  //   ];
  //   console.log("constructorArguments", constructorArguments);
  //   await hre.run("verify:verify", {
  //     address: existingPricingModule,
  //     constructorArguments,
  //   });
  //   console.log(`Pricing Module verified`);
  // } catch (error) {
  //   console.log("Failed to verify Pricing Module", error);
  // }

  // try {
  //   console.log(`Verifying Vault Key NFT`);
  //   await hre.run("verify:verify", {
  //     address: existingVaultKey,
  //     constructorArguments: ["Vault Key", "VK", ""],
  //   });
  //   console.log(`Vault Key verified`);
  // } catch (error) {
  //   console.log("vault Key error: ", error);
  // }

  try {
    console.log(`Verifying Vault Factory`);
    const paymentAddress = await vaultFactory.paymentModule();
    const maxTokens = await vaultFactory.maxTokensPerVault();
    await hre.run("etherscan-verify", {
      address: existingVaultFactory,
      constructorArguments: [vaultKeyAddress, paymentAddress, maxTokens],
      solcInput: true,
    });
    console.log(`Vault Factory verified`);
  } catch (error) {
    console.log("vault factory error: ", error);
  }

  // try {
  //   console.log(`Verifying Multi Vault`);
  //   const fac = <MultiVault__factory>await hre.ethers.getContractFactory("MultiVault");
  //   const unlockDate = BigNumber.from((Math.floor(new Date().getTime() / 1000) + 100).toString());
  //   const multiVault = await fac.deploy(
  //     vaultKeyAddress,
  //     BigNumber.from("1"),
  //     unlockDate,
  //     [
  //       {
  //         amount: BigNumber.from("1000000000000000000"),
  //         isLP: false,
  //         tokenAddress: CHAINS[chainId].USDT_TOKEN,
  //       },
  //     ],
  //     [],
  //     [],
  //   );
  //   await multiVault.deployed();
  //   console.log(`Deployed Multi Vault`, multiVault.address);

  //   await hre.run("verify:verify", {
  //     address: multiVault.address,
  //     constructorArguments: [
  //       vaultKeyAddress,
  //       BigNumber.from("1"),
  //       unlockDate,
  //       [
  //         {
  //           amount: BigNumber.from("1000000000000000000"),
  //           isLP: false,
  //           tokenAddress: CHAINS[chainId].USDT_TOKEN,
  //         },
  //       ],
  //       [],
  //       [],
  //     ],
  //   });
  //   console.log(`Multi Vault verified`);
  // } catch (error) {
  //   console.log("multi vault error: ", error);
  // }

  // try {
  //   console.log(`Deploying Vesting Vault`);
  //   const unlockTimestamp = Math.floor(Date.now() / 1000 + 86400).toString();
  //   const fac = <FungibleVestingVault__factory>await hre.ethers.getContractFactory("FungibleVestingVault");
  //   const vestingVault = await fac.deploy(vaultKeyAddress, BigNumber.from("0"), BigNumber.from(unlockTimestamp), [
  //     {
  //       amount: BigNumber.from("10000000"),
  //       isLP: false,
  //       tokenAddress: hre.ethers.constants.AddressZero,
  //     },
  //   ]);
  //   await vestingVault.deployed();
  //   console.log(`Deployed Vesting Vault`, vestingVault.address);
  //   console.log(`Verifying Vesting Vault`);
  //   const constructorArguments = [
  //     vaultKeyAddress,
  //     BigNumber.from("0"),
  //     BigNumber.from(unlockTimestamp),
  //     [
  //       {
  //         amount: BigNumber.from("10000000"),
  //         isLP: false,
  //         tokenAddress: hre.ethers.constants.AddressZero,
  //       },
  //     ],
  //   ];
  //   console.log("constructorArguments", constructorArguments);
  //   await hre.run("verify:verify", {
  //     address: vestingVault.address,
  //     constructorArguments,
  //   });
  //   console.log(`Vesting Vault verified`);
  // } catch (error) {
  //   console.log("Vesting vault error: ", error);
  // }

  console.log(`Finished full setup`);
});
