import { DeployFunction } from "hardhat-deploy/dist/types";
import { CHAINS } from "../tasks/config";

const deploy: DeployFunction = async hre => {
  console.log("Deploying PaymentModule...");
  const { deploy } = hre.deployments;
  const { deployer, flokiToken, treasury, routerAddress, usdToken } = await hre.getNamedAccounts();
  const chainId = await hre.getChainId();

  const lpProcessor = CHAINS[chainId]["LP_PROCESSOR"];
  const pricingModule = CHAINS[chainId]["PRICING_MODULE"];

  const args = [flokiToken, lpProcessor, pricingModule, treasury, routerAddress, usdToken];
  console.log("args:", args);

  const result = await deploy("PaymentModuleV1", {
    from: deployer,
    args,
  });

  console.log("result.newlyDeployed:", result.newlyDeployed);
  if (result.newlyDeployed) {
    console.log("PaymentModule deployed at:", result.address);
  }
};

export default deploy;
