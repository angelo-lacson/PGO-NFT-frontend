import { BigNumber, ethers } from "ethers";
import Safe, { ContractNetworksConfig } from "@gnosis.pm/safe-core-sdk";
import EthersAdapter from "@gnosis.pm/safe-ethers-lib";
import { task } from "hardhat/config";
import {
  PricingModuleV1__factory,
  IERC20Metadata,
  IERC20Metadata__factory,
  PaymentModuleV1__factory,
  VaultFactory__factory,
} from "../../src/types";
import { SafeTransactionDataPartial } from "@gnosis.pm/safe-core-sdk-types";

const existingPricingModule = "";

task("update-pricing", "Update the Pricing Module").setAction(async (taskArgs, hre) => {
  const privateKey = process.env.OWNER_DEPLOYER_PRIV_KEY || "";
  if (!privateKey) return;
  const url = process.env.JSON_RPC_URL || "";
  const treasury = process.env.TREASURY_ADDRESS || "";
  const vaultFactoryAddress = process.env.VAULT_FACTORY || "";
  const lpTokenProcessorAddress = process.env.LP_PROCESSOR || "";
  const paymentModuleAddress = process.env.PAYMENT_MODULE || "";
  const usdtAddress = process.env.USDT_TOKEN || "";
  const nftContracts = process.env.NFT_CONTRACT || "";
  const safeMultiSendAddress = process.env.SAFE_MULTI_SEND_ADDRESS || "0xA238CBeb142c10Ef7Ad8442C6D1f9E89e07e7761";
  const safeProxyFactoryAddress =
    process.env.SAFE_PROXY_FACTORY_ADDRESS || "0xa6b71e26c5e0845f74c812102ca7114b6a896ab2";
  const safeMasterCopyAddress = process.env.SAFE_MASTER_COPY_ADDRESS || "0x3e5c63644e683549055b9be8653de26e0b4cd36e";
  const safeMultiSendCallOnlyAddress =
    process.env.SAFE_MULTI_SEND_CALL_ONLY_ADDRESS || "0x40A2aCCbd92BCA938b02010E17A5b8929b49130D";

  const provider = new ethers.providers.JsonRpcProvider(url);
  const wallet = new hre.ethers.Wallet(privateKey, provider);

  // DEPLOYING NEW PRICING MODULE

  const usdtContract: IERC20Metadata = IERC20Metadata__factory.connect(usdtAddress, provider);

  const usdtDecimals = await usdtContract.decimals();
  const PricingModule: PricingModuleV1__factory = <PricingModuleV1__factory>(
    await hre.ethers.getContractFactory("PricingModuleV1")
  );
  const normalTokenFee = 0.0005;
  const nftTokenFee = 0.001;
  const multiTokenFee = 0.001;
  const vestedTokenFee = 0.001;
  console.log("nftContracts", nftContracts);
  const nftsDiscount = nftContracts ? nftContracts.split(",") : [];
  const pricingModule = existingPricingModule
    ? PricingModule.attach(existingPricingModule)
    : await PricingModule.deploy(
        nftsDiscount, // gemstone NFT
        hre.ethers.BigNumber.from("50"), // LP token basis point
        lpTokenProcessorAddress,
        hre.ethers.BigNumber.from((normalTokenFee * 10 ** usdtDecimals).toString()), // token price
        hre.ethers.BigNumber.from((nftTokenFee * 10 ** usdtDecimals).toString()), // nft price
        hre.ethers.BigNumber.from((multiTokenFee * 10 ** usdtDecimals).toString()), // multi token price
        usdtAddress,
        hre.ethers.BigNumber.from((vestedTokenFee * 10 ** usdtDecimals).toString()), // vested token price
      );

  await pricingModule.deployed();

  console.log(`Deployed Pricing Module: ${pricingModule.address}`);

  const ethAdapter = new EthersAdapter({
    ethers,
    signer: wallet,
  });

  const id = await ethAdapter.getChainId();
  let safeSdk: Safe;
  if ([25, 66, 321].includes(id)) {
    const contractNetworks: ContractNetworksConfig = {
      [id]: {
        multiSendAddress: safeMultiSendAddress,
        multiSendCallOnlyAddress: safeMultiSendCallOnlyAddress,
        safeMasterCopyAddress: safeMasterCopyAddress,
        safeProxyFactoryAddress: safeProxyFactoryAddress,
      },
    };
    safeSdk = await Safe.create({ ethAdapter, safeAddress: treasury, contractNetworks });
  } else {
    safeSdk = await Safe.create({ ethAdapter, safeAddress: treasury });
  }

  console.log("contractNetworks", safeSdk.getContractManager().contractNetworks);

  // UPDATING IN VAULT FACTORY
  console.log("Updating in Vault Factory");

  let iface = new ethers.utils.Interface(["function updatePricingModule(address newModule) external"]);
  let data = iface.encodeFunctionData("updatePricingModule", [pricingModule.address]);

  let safeTransactionData: SafeTransactionDataPartial = {
    to: ethers.utils.getAddress(vaultFactoryAddress),
    data,
    value: BigNumber.from("0").toHexString(),
  };

  let safeTransaction = await safeSdk.createTransaction({ safeTransactionData });
  let safeTxHash = await safeSdk.getTransactionHash(safeTransaction);
  let senderSignature = await safeSdk.signTransactionHash(safeTxHash);
  safeTransaction.addSignature(senderSignature);

  let executeTxResponse = await safeSdk.executeTransaction(safeTransaction);
  // let executeTxResponse = await safeSdk.executeTransaction(safeTransaction, {
  //   maxFeePerGas: ethers.utils.parseUnits("37", "gwei").toString(),
  //   maxPriorityFeePerGas: ethers.utils.parseUnits("37", "gwei").toString(),
  // });
  let receipt = executeTxResponse.transactionResponse && (await executeTxResponse.transactionResponse.wait());
  if (receipt) {
    console.log("tx hash", receipt.transactionHash);
  }

  // UPDATING IN PAYMENT MODULE

  console.log("Updating Payment Module");

  iface = new ethers.utils.Interface(["function setPricingModule(address newModule) external"]);
  data = iface.encodeFunctionData("setPricingModule", [pricingModule.address]);

  safeTransactionData = {
    to: ethers.utils.getAddress(paymentModuleAddress),
    data,
    value: BigNumber.from("0").toHexString(),
  };

  safeTransaction = await safeSdk.createTransaction({ safeTransactionData });
  safeTxHash = await safeSdk.getTransactionHash(safeTransaction);
  senderSignature = await safeSdk.signTransactionHash(safeTxHash);
  safeTransaction.addSignature(senderSignature);

  executeTxResponse = await safeSdk.executeTransaction(safeTransaction);
  receipt = executeTxResponse.transactionResponse && (await executeTxResponse.transactionResponse.wait());
  if (receipt) {
    console.log("tx hash", receipt.transactionHash);
  }

  console.log(`Pricing updated in Payment Module`);

  // CHECKING PRICING MODULE

  const PaymentModule = <PaymentModuleV1__factory>await hre.ethers.getContractFactory("PaymentModuleV1");

  const paymentModule = PaymentModule.attach(paymentModuleAddress);
  console.log("pricing module in payment", await paymentModule.pricingModule());
});
