import { BigNumber } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { PaymentModuleV1__factory, VaultFactory__factory, VaultKey__factory } from "../../src/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying VaultFactory...");
  const { deploy, get } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();

  const PaymentModuleV1 = await get("PaymentModuleV1");
  const VaultKey = await get("VaultKey");

  const VaultKeyFactory = <VaultKey__factory>await hre.ethers.getContractFactory("VaultKey");

  const result = await deploy("VaultFactory", {
    from: deployer,
    args: [VaultKey.address, PaymentModuleV1.address, BigNumber.from(100)],
  });

  if (result.newlyDeployed) {
    console.log("VaultFactory deployed at:", result.address);
  }

  const vaultKey = VaultKeyFactory.attach(VaultKey.address);
  const paymentModule = PaymentModuleV1__factory.connect(PaymentModuleV1.address, vaultKey.signer);
  const vaultFactory = VaultFactory__factory.connect(result.address, vaultKey.signer);

  const minterRole = await vaultKey.MINTER_ROLE();
  const isFactoryMinter = await vaultKey.hasRole(minterRole, result.address);
  if (!isFactoryMinter) {
    console.log(`Granting MINTER permission to VaultFactory`);
    const tx = await vaultKey.grantRole(minterRole, result.address);
    await tx.wait();
    console.log(`Granted MINTER permission to VaultFactory`);
  }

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
};

deploy.tags = ["Locker", "VaultFactory"];
deploy.dependencies = ["PaymentModuleV1", "VaultKey"];

export default deploy;
