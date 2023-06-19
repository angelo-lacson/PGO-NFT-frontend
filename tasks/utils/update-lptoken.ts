import { BigNumber, ethers } from "ethers";
import Safe, { ContractNetworksConfig } from "@gnosis.pm/safe-core-sdk";
import EthersAdapter from "@gnosis.pm/safe-ethers-lib";
import SafeServiceClient from "@gnosis.pm/safe-service-client";
import { task } from "hardhat/config";
import { LPTokenProcessorV1__factory } from "../../src/types";

task("update-lptoken", "Update the Pricing Module").setAction(async (taskArgs, hre) => {
  const privateKey = process.env.DEPLOYER_PRIV_KEY || "";
  if (!privateKey) return;
  const url = process.env.JSON_RPC_URL || "";
  const safeOwnerKey = process.env.OWNER_DEPLOYER_PRIV_KEY || "";
  const safeAddress = ethers.utils.getAddress(process.env.TREASURY_ADDRESS || "");
  const lpTokenProcessorAddress = ethers.utils.getAddress(process.env.LP_PROCESSOR || "");
  const paymentModuleAddress = process.env.PAYMENT_MODULE || "";
  const pricingModuleAddress = process.env.PRICING_MODULE || "";
  const txServiceUrl = process.env.GNOSIS_SERVICE_URL || "";

  const safeMultiSendAddress = process.env.SAFE_MULTI_SEND_ADDRESS || "0xA238CBeb142c10Ef7Ad8442C6D1f9E89e07e7761";
  const safeProxyFactoryAddress =
    process.env.SAFE_PROXY_FACTORY_ADDRESS || "0xa6b71e26c5e0845f74c812102ca7114b6a896ab2";
  const safeMasterCopyAddress = process.env.SAFE_MASTER_COPY_ADDRESS || "0x3e5c63644e683549055b9be8653de26e0b4cd36e";
  const safeMultiSendCallOnlyAddress =
    process.env.SAFE_MULTI_SEND_CALL_ONLY_ADDRESS || "0x40A2aCCbd92BCA938b02010E17A5b8929b49130D";

  const provider = new ethers.providers.JsonRpcProvider(url);
  const wallet = new hre.ethers.Wallet(privateKey, provider);
  const safeOwnerWallet = new hre.ethers.Wallet(safeOwnerKey, provider);

  const senderAddress = ethers.utils.getAddress(await safeOwnerWallet.getAddress());
  console.log("safe owner", senderAddress);

  // DEPLOYING NEW PRICING MODULE

  const lpProcessor = LPTokenProcessorV1__factory.connect(lpTokenProcessorAddress, wallet);

  console.log("Updating Permissions");
  const adminRole = await lpProcessor.DEFAULT_ADMIN_ROLE();
  let tx = await lpProcessor.grantRole(adminRole, safeAddress);
  await tx.wait();

  const lpRole = await lpProcessor.LP_ADMIN_ROLE();
  tx = await lpProcessor.grantRole(lpRole, paymentModuleAddress);
  await tx.wait();

  console.log("Renouncing Permissions");
  tx = await lpProcessor.renounceRole(adminRole, wallet.address);
  await tx.wait();

  const ethAdapter = new EthersAdapter({
    ethers,
    signer: safeOwnerWallet,
  });

  const id = await ethAdapter.getChainId();
  let safeSdk: Safe;
  if ([25, 66, 250, 321, 2000].includes(id)) {
    const contractNetworks: ContractNetworksConfig = {
      [id]: {
        multiSendAddress: safeMultiSendAddress,
        multiSendCallOnlyAddress: safeMultiSendCallOnlyAddress,
        safeMasterCopyAddress: safeMasterCopyAddress,
        safeProxyFactoryAddress: safeProxyFactoryAddress,
      },
    };
    safeSdk = await Safe.create({ ethAdapter, safeAddress, contractNetworks });
  } else {
    safeSdk = await Safe.create({ ethAdapter, safeAddress });
  }

  const safeService = new SafeServiceClient({ txServiceUrl, ethAdapter });

  // UPDATING IN PRICING MODULE

  console.log("Updating In Pricing Module");

  const iface = new ethers.utils.Interface(["function setLPTokenProcessor(address newProcessor) external"]);
  const data = iface.encodeFunctionData("setLPTokenProcessor", [lpTokenProcessorAddress]);

  let safeTransactionData = {
    to: ethers.utils.getAddress(pricingModuleAddress),
    data,
    value: BigNumber.from("0").toHexString(),
  };

  let safeTransaction = await safeSdk.createTransaction({ safeTransactionData });
  let safeTxHash = await safeSdk.getTransactionHash(safeTransaction);
  let senderSignature = await safeSdk.signTransactionHash(safeTxHash);

  const threshold = await safeSdk.getThreshold();
  console.log("Safe Threshold", threshold);

  if (threshold > 1) {
    // const pData = { safeAddress, safeTxHash, safeTransactionData: safeTransaction.data, senderAddress, senderSignature: senderSignature.data };
    // console.log(pData);
    // await safeService.proposeTransaction(pData);
    console.log("Safe Threshold is greater than 1, please sign the transaction in the Gnosis Safe");
  } else {
    safeTransaction.addSignature(senderSignature);
    const executeTxResponse = await safeSdk.executeTransaction(safeTransaction);
    const receipt = executeTxResponse.transactionResponse && (await executeTxResponse.transactionResponse.wait());
    if (receipt) {
      console.log("tx hash", receipt.transactionHash);
    }
  }

  console.log(`LP Token updated in Pricing Module`);

  // UPDATING IN PAYMENT MODULE

  console.log("Updating In Payment Module");

  safeTransactionData = {
    to: ethers.utils.getAddress(paymentModuleAddress),
    data,
    value: BigNumber.from("0").toHexString(),
  };

  safeTransaction = await safeSdk.createTransaction({ safeTransactionData });
  safeTxHash = await safeSdk.getTransactionHash(safeTransaction);
  senderSignature = await safeSdk.signTransactionHash(safeTxHash);

  if (threshold > 1) {
    // const pData = { safeAddress, safeTxHash, safeTransactionData: safeTransaction.data, senderAddress, senderSignature: senderSignature.data };
    // console.log("pData", pData);
    // await safeService.proposeTransaction(pData);
    // await safeService.confirmTransaction(safeTxHash, senderSignature.data);
    console.log("Safe Threshold is greater than 1, please sign the transaction in the Gnosis Safe");
  } else {
    safeTransaction.addSignature(senderSignature);
    const executeTxResponse = await safeSdk.executeTransaction(safeTransaction);
    const receipt = executeTxResponse.transactionResponse && (await executeTxResponse.transactionResponse.wait());
    if (receipt) {
      console.log("tx hash", receipt.transactionHash);
    }
  }

  console.log(`LP Token updated in Pricing Module`);
});
