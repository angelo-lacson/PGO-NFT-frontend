import { task } from "hardhat/config";
import { LPTokenProcessorV1__factory, PaymentModuleV1__factory, PricingModuleV1__factory, VaultFactory__factory } from "../../src/types";
import { ethers } from "ethers";

task("details", "Show details").setAction(async (taskArgs, hre) => {
  const vaultFactoryAddress = process.env.VAULT_FACTORY || "";
  const jsonProviderUrl = process.env.JSON_RPC_URL || "";

  const provider = new ethers.providers.JsonRpcProvider(jsonProviderUrl);
  const vaultFactory = VaultFactory__factory.connect(vaultFactoryAddress, provider);

  const keyNftAddress = await vaultFactory.keyNFT();
  const paymentModuleAddress = await vaultFactory.paymentModule();

  const paymentModule = PaymentModuleV1__factory.connect(paymentModuleAddress, provider);

  const pricingModuleAddress = await paymentModule.pricingModule();
  const lpTokenProcessorAddress = await paymentModule.lpTokenProcessor();

  const lpTokenProcessor = LPTokenProcessorV1__factory.connect(lpTokenProcessorAddress, provider);
  const pricingModule = PricingModuleV1__factory.connect(pricingModuleAddress, provider);

  console.log("Vault Factory: ", "`" + vaultFactoryAddress + "`");
  console.log("Payment Module: ", "`" + paymentModuleAddress + "`");
  console.log("Pricing Module: ", "`" + pricingModuleAddress + "`");
  console.log("LP Token Processor: ", "`" + lpTokenProcessorAddress + "`");
  console.log("Vault Key NFT: ", "`" + keyNftAddress + "`");

  const adminRole = await paymentModule.DEFAULT_ADMIN_ROLE();
  const lpAdminRole = await lpTokenProcessor.LP_ADMIN_ROLE();

  console.log("Vault Factory Owner", await vaultFactory.owner());
  console.log("payment admin count", await paymentModule.getRoleMemberCount(adminRole));
  console.log("pricing admin count", await pricingModule.getRoleMemberCount(adminRole));
  console.log("LP Token admin count", await lpTokenProcessor.getRoleMemberCount(adminRole));
  console.log("LP Token LP admin count", await lpTokenProcessor.getRoleMemberCount(lpAdminRole));

  console.log("Payment Module DEFAULT_ADMIN:", await paymentModule.getRoleMember(adminRole, 0));
  console.log("Pricing Module DEFAULT_ADMIN:", await pricingModule.getRoleMember(adminRole, 0));
  console.log("LP Token Processor DEFAULT_ADMIN:", await lpTokenProcessor.getRoleMember(adminRole, 0));
  console.log("LP Token Processor LP_ADMIN 1:", await lpTokenProcessor.getRoleMember(lpAdminRole, 0));
  console.log("LP Token LP_ADMIN 2:", await lpTokenProcessor.getRoleMember(lpAdminRole, 1));

});
