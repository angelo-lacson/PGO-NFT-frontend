import { DeployFunction } from "hardhat-deploy/dist/types";
import { LPTokenProcessorV2__factory, PaymentModuleV1__factory, PricingModuleV1__factory } from "../../src/types";
import { CHAINS } from "../../tasks/config";

const deploy: DeployFunction = async hre => {
  console.log("Deploying PaymentModuleV1...");
  const { deploy, get } = hre.deployments;
  const { deployer, flokiToken, treasury, routerAddress, usdToken } = await hre.getNamedAccounts();

  const lpTokenProcessorV2 = await get("LPTokenProcessorV2");
  const pricingModuleV1 = await get("PricingModuleV1");

  const LPTokenProcessorV2Factory = <LPTokenProcessorV2__factory>await hre.ethers.getContractFactory("LPTokenProcessorV2");

  const args = [flokiToken, lpTokenProcessorV2.address, pricingModuleV1.address, treasury, routerAddress, usdToken];

  const result = await deploy("PaymentModuleV1", {
    from: deployer,
    args,
  });

  if (result.newlyDeployed) {
    console.log("PaymentModuleV1 deployed at:", result.address);
  }

  const lpTokenProcessor = LPTokenProcessorV2Factory.attach(lpTokenProcessorV2.address);

  const lpAdminRole = await lpTokenProcessor.LP_ADMIN_ROLE();
  let isLpAdmin = await lpTokenProcessor.hasRole(lpAdminRole, result.address);
  if (!isLpAdmin) {
    console.log("Granting LP_ADMIN_ROLE permission to payment module");
    const tx = await lpTokenProcessor.grantRole(lpAdminRole, result.address);
    await tx.wait();
    console.log(`Granted LP_ADMIN_ROLE permission to payment module`);
  }
  isLpAdmin = await lpTokenProcessor.hasRole(lpAdminRole, deployer);
  if (!isLpAdmin) {
    console.log("Granting LP_ADMIN_ROLE permission to deployer");
    const tx = await lpTokenProcessor.grantRole(lpAdminRole, deployer);
    await tx.wait();
    console.log(`Granted LP_ADMIN_ROLE permission to deployer`);
  }

  const paymentModule = PaymentModuleV1__factory.connect(result.address, lpTokenProcessor.signer);
  const currentLpProcessor = await paymentModule.lpTokenProcessor();
  if (currentLpProcessor.toLowerCase() !== lpTokenProcessorV2.address.toLowerCase()) {
    console.log("Updating LP Token Processor in PaymentModuleV1");
    const tx = await paymentModule.setLPTokenProcessor(lpTokenProcessorV2.address);
    await tx.wait();
    console.log(`Set LP Token Processor in PaymentModuleV1: ${lpTokenProcessorV2.address}`);
  }

  const currentPricingModule = await paymentModule.pricingModule();
  if (currentPricingModule !== pricingModuleV1.address) {
    console.log("Updating PricingModuleV1 in PaymentModuleV1");
    const tx = await paymentModule.setPricingModule(pricingModuleV1.address);
    await tx.wait();
    console.log(`Set PricingModuleV1 in PaymentModuleV1: ${lpTokenProcessorV2.address}`);
  }
};

deploy.tags = ["Locker", "PaymentModuleV1"];
deploy.dependencies = ["PricingModuleV1"];

export default deploy;
