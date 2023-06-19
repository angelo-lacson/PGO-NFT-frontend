import { task } from "hardhat/config";
import { LPTokenProcessorV1__factory, LPTokenProcessorV1, VaultFactory__factory, PaymentModuleV1__factory, PricingModuleV1__factory, VaultKey__factory } from "../../src/types";

task("renounce", "Renounce permissions").setAction(async (taskArgs, hre) => {
  const treasury = process.env.TREASURY_ADDRESS || "";
  const existingLPProcessor = process.env.LP_PROCESSOR || "";
  const existingPricingModule = process.env.PRICING_MODULE || "";
  const existingPaymentModule = process.env.PAYMENT_MODULE || "";
  const existingVaultKey = process.env.VAULT_KEY_ADDRESS || "";
  const existingVaultFactory = process.env.VAULT_FACTORY || "";

  const provider = hre.ethers.provider.getSigner();

  const signerAddress = await provider.getAddress();
  console.log("signerAddress", signerAddress);

  const vaultFactory = VaultFactory__factory.connect(existingVaultFactory, provider);

  const factoryOwner = await vaultFactory.owner();
  if (factoryOwner === signerAddress) {
    const tx = await vaultFactory.updateOwner(treasury);
    await tx.wait();
    console.log("Renounced admin role for Vault Factory");
  }

  const tokenProcessor: LPTokenProcessorV1 = LPTokenProcessorV1__factory.connect(existingLPProcessor, provider);

  const adminRole = await tokenProcessor.DEFAULT_ADMIN_ROLE();
  const lpAdminRole = await tokenProcessor.LP_ADMIN_ROLE();

  let count = await tokenProcessor.getRoleMemberCount(adminRole);
  if (count.toNumber() > 1) {
    const tx = await tokenProcessor.renounceRole(adminRole, signerAddress);
    await tx.wait();
    console.log("Renounced admin role for LP Token Processor");
  }
  count = await tokenProcessor.getRoleMemberCount(lpAdminRole);
  if (count.toNumber() > 2) {
    const tx = await tokenProcessor.renounceRole(lpAdminRole, signerAddress);
    await tx.wait();
    console.log("Renounced LP admin role for LP Token Processor");
  }

  const paymentModule = await PaymentModuleV1__factory.connect(existingPaymentModule, provider);
  count = await paymentModule.getRoleMemberCount(adminRole);
  if (count.toNumber() > 1) {
    const tx = await paymentModule.renounceRole(adminRole, signerAddress);
    await tx.wait();
    console.log("Renounced admin role for payment module");
  }

  const pricingModule = PricingModuleV1__factory.connect(existingPricingModule, provider);
  count = await pricingModule.getRoleMemberCount(adminRole);
  if (count.toNumber() > 1) {
    const tx = await pricingModule.renounceRole(adminRole, signerAddress);
    await tx.wait();
    console.log("Renounced admin role for pricing module");
  }

  const vaultKey = VaultKey__factory.connect(existingVaultKey, provider);
  count = await vaultKey.getRoleMemberCount(adminRole);
  if (count.toNumber() > 1) {
    const tx = await vaultKey.renounceRole(adminRole, signerAddress);
    await tx.wait();
    console.log("Renounced admin role for vault key");
  } else {
    const tx = await vaultKey.grantRole(adminRole, treasury);
    await tx.wait();
    console.log("Granted permission to treasury as it was not set yet");
  }

  console.log(`Renounced all`);

});
