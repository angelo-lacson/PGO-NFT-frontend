import { BigNumber } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { PaymentModuleV1__factory, VaultDeployer__factory, VaultFactory__factory, VaultKey__factory } from "../../src/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying VaultFactory...");
  const { deploy, get } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();
  const chainId = await hre.getChainId();

  const PaymentModuleV1 = await get("PaymentModuleV1");
  const VaultDeployer = await get("VaultDeployer");

  const signer = await hre.ethers.getSigner(deployer);
  const VaultDeployerFactory = VaultDeployer__factory.connect(VaultDeployer.address, signer);

  const result = await deploy("VaultFactory", {
    from: deployer,
    args: [VaultDeployer.address, PaymentModuleV1.address, BigNumber.from(100)],
  });

  if (result.newlyDeployed) {
    console.log("VaultFactory deployed at:", result.address);
  }

  const currentFactory = await VaultDeployerFactory.vaultFactory();
  if (currentFactory !== result.address) {
    const tx = await VaultDeployerFactory.updateVaultFactory(result.address);
    await tx.wait();
    console.log(`Updated VaultFactory in VaultDeployer to ${result.address}`);
  }

  const paymentModule = PaymentModuleV1__factory.connect(PaymentModuleV1.address, signer);
  const vaultFactory = VaultFactory__factory.connect(result.address, signer);

  const paymentRole = await paymentModule.PAYMENT_ADMIN_ROLE();
  const isAdmin = await paymentModule.hasRole(paymentRole, result.address);
  if (!isAdmin) {
    console.log(`Granting payment permission to VaultFactory`);
    const tx = await paymentModule.grantRole(paymentRole, result.address);
    await tx.wait();
    console.log(`Granted payment permission to VaultFactory`, result.address);
  }

  const currentPaymentModule = await vaultFactory.paymentModule();
  if (currentPaymentModule !== paymentModule.address) {
    console.log("Updating payment module in VaultFactory");
    const tx = await vaultFactory.updatePaymentModule(paymentModule.address);
    await tx.wait();
    console.log(`Set payment module to ${paymentModule.address} in VaultFactory`);
  }

  const noWhitelist = ["1337", "42161"].includes(chainId);
  if (noWhitelist) {
    // Disable whitelist in Forkfy
    const isEnabled = await vaultFactory.isWhitelistEnabled();
    if (isEnabled) {
      const tx = await vaultFactory.setWhitelistEnabled(false);
      await tx.wait();
      console.log(`Disabled whitelist in VaultFactory`);
    }
  } else {
    // Otherwise we whitelist internal team wallets
    const walletsToWhitelist = [
      "0x78C4f5CEF16333804394fE736fC5868351968Fd7", // FlowKey
      "0x5BA9e392Baf5D082d968E1BFA945F99e54BF8123", // Eagle
      "0xa1198aA72Fbc54441585425c7bEb8b266ddFB951", // B
      "0x555485B0E0fE511A40D5D02CB39CD383219016f1", // Matheus
      "0x2cc848EA4C5313Fe5a264D12c7c2181f14f0A5E7", // Andrey
      "0xdeb9E55E0F20bC59029271372ECea50E67182A3A", // Alisson
      deployer,
    ];
    for (let i = 0; i < walletsToWhitelist.length; i++) {
      const wallet = walletsToWhitelist[i];
      const isWhitelisted = await vaultFactory.whitelist(wallet);
      if (!isWhitelisted) {
        const tx = await vaultFactory.addWhitelisted(wallet);
        await tx.wait();
        console.log(`Whitelisted ${wallet} in VaultFactory`);
      }
    }
  }
};

deploy.tags = ["Locker", "VaultFactory"];
deploy.dependencies = ["PaymentModuleV1", "VaultDeployer"];

export default deploy;
