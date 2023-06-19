import { ethers } from "ethers";
import { task } from "hardhat/config";
import {
  LPTokenProcessorV1__factory,
  LPTokenProcessorV1,
  VaultFactory__factory,
  PaymentModuleV1__factory,
  PricingModuleV1__factory,
  VaultKey__factory,
} from "../../src/types";

task("permission", "Setup permission").setAction(async (taskArgs, hre) => {
  const privateKey = process.env.DEPLOYER_PRIV_KEY || "";
  const url = process.env.JSON_RPC_URL || "";
  const treasury = process.env.TREASURY_ADDRESS || "";
  const vaultFactoryAddress = process.env.VAULT_FACTORY || "";

  const provider = new ethers.providers.JsonRpcProvider(url);
  const wallet = new hre.ethers.Wallet(privateKey, provider);

  const VaultFactory: VaultFactory__factory = <VaultFactory__factory>(
    await hre.ethers.getContractFactory("VaultFactory")
  );
  const vaultFactory = VaultFactory.attach(vaultFactoryAddress);

  const paymentModuleAddress = await vaultFactory.paymentModule();

  console.log("paymentModuleAddress", paymentModuleAddress);

  const PaymentModule: PaymentModuleV1__factory = <PaymentModuleV1__factory>(
    await hre.ethers.getContractFactory("PaymentModuleV1")
  );

  const paymentModule = await PaymentModule.attach(paymentModuleAddress);

  const lpTokenProcessorAddress = await paymentModule.lpTokenProcessor();

  const pricingModuleAddress = await paymentModule.pricingModule();

  console.log("lpTokenProcessorAddress", lpTokenProcessorAddress);

  const LPTokenProcessorV1__f: LPTokenProcessorV1__factory = <LPTokenProcessorV1__factory>(
    await hre.ethers.getContractFactory("LPTokenProcessorV1")
  );
  const lpTokenProcessor: LPTokenProcessorV1 = LPTokenProcessorV1__f.attach(lpTokenProcessorAddress).connect(wallet);

  const pricingModule = PricingModuleV1__factory.connect(pricingModuleAddress, wallet);

  const vaultKey = VaultKey__factory.connect(await vaultFactory.keyNFT(), wallet);

  const lpAdminRole = await lpTokenProcessor.LP_ADMIN_ROLE();

  const adminRole = await lpTokenProcessor.DEFAULT_ADMIN_ROLE();

  let isAdmin = await pricingModule.hasRole(adminRole, treasury);
  if (!isAdmin) {
    console.log("Treasury not admin...");
    const tx = await pricingModule.grantRole(adminRole, treasury);
    await tx.wait();
    console.log(`Granted ADMIN permission in Pricing to treasury`, treasury);
  }

  isAdmin = await paymentModule.hasRole(adminRole, treasury);
  if (!isAdmin) {
    const tx = await paymentModule.grantRole(adminRole, treasury);
    await tx.wait();
    console.log(`Granted ADMIN permission in Payment to treasury`, treasury);
  }

  isAdmin = await lpTokenProcessor.hasRole(adminRole, treasury);
  if (!isAdmin) {
    const tx = await lpTokenProcessor.grantRole(adminRole, treasury);
    await tx.wait();
    console.log(`Granted ADMIN permission in LP to treasury`, treasury);
  }

  let isLpAdmin = await lpTokenProcessor.hasRole(lpAdminRole, paymentModule.address);
  if (!isLpAdmin) {
    const tx = await lpTokenProcessor.grantRole(lpAdminRole, paymentModule.address);
    await tx.wait();
    console.log(`Granted LP_ADMIN permission to payment module`);
  }
  isLpAdmin = await lpTokenProcessor.hasRole(lpAdminRole, treasury);
  if (!isLpAdmin) {
    const tx = await lpTokenProcessor.grantRole(lpAdminRole, treasury);
    await tx.wait();
    console.log(`Granted LP_ADMIN permission to treasury`, treasury);
  }

  isAdmin = await vaultKey.hasRole(adminRole, treasury);
  if (!isAdmin) {
    const tx = await vaultKey.grantRole(adminRole, treasury);
    await tx.wait();
    console.log(`Granted ADMIN permission in VK to treasury`);
  }

  const minterRole = await vaultKey.MINTER_ROLE();
  const isFactoryMinter = await vaultKey.hasRole(minterRole, vaultFactory.address);
  if (!isFactoryMinter) {
    const tx = await vaultKey.grantRole(minterRole, vaultFactory.address);
    await tx.wait();
    console.log(`Granted MINTER permission to vault factory`);
  }

  const factoryOwner = await vaultFactory.owner();
  if (factoryOwner !== treasury) {
    const tx = await vaultFactory.updateOwner(treasury);
    await tx.wait();
    console.log(`Granted ownership in Factory to treasury`, treasury);
  }
});
