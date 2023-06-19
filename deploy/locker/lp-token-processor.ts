import { ethers } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { ISwapRouterV3__factory, LPTokenProcessorV2__factory, PriceOracleManagerV1__factory } from "../../src/types";
import { CHAINS } from "../../tasks/config";

const deploy: DeployFunction = async hre => {
  console.log("Deploying LPTokenProcessorV2...");
  const { deploy, get } = hre.deployments;
  const { deployer, flokiToken, treasury, routerAddress, usdToken } = await hre.getNamedAccounts();
  const chainId = await hre.getChainId();

  const priceOracleManagerV1 = await get("PriceOracleManagerV1");
  if (!priceOracleManagerV1 || priceOracleManagerV1.address === ethers.constants.AddressZero) return;

  const v3Fee = chainId === "56" ? "2500" : "3000";

  const args = [flokiToken, hre.ethers.BigNumber.from("600"), routerAddress, usdToken, treasury, priceOracleManagerV1.address, v3Fee];

  const result = await deploy("LPTokenProcessorV2", {
    from: deployer,
    args,
  });

  if (result.newlyDeployed) {
    console.log("LPTokenProcessorV2 deployed at:", result.address);
  }
  const oracleManagerFactory = <PriceOracleManagerV1__factory>await hre.ethers.getContractFactory("PriceOracleManagerV1");
  const oracleManager = oracleManagerFactory.attach(priceOracleManagerV1.address);
  const oracleRole = await oracleManager.ORACLE_MANAGER_ROLE();
  const hasOracleRole = await oracleManager.hasRole(oracleRole, result.address);
  if (!hasOracleRole) {
    let tx = await oracleManager.grantRole(oracleRole, result.address);
    await tx.wait();
    tx = await oracleManager.grantRole(oracleRole, treasury);
    await tx.wait();
    console.log("Granted Oracle Role to LP Processor and Treasury");
  }

  const LPTokenProcessor = LPTokenProcessorV2__factory.connect(result.address, oracleManager.signer);
  const v3RouterAddress = CHAINS[chainId].V3_ROUTER_ADDRESS;
  if (v3RouterAddress === ethers.constants.AddressZero) return;
  const v3Router = ISwapRouterV3__factory.connect(v3RouterAddress, oracleManager.signer);
  const v3Factory = await v3Router.factory();
  const currentV3Router = await LPTokenProcessor.routerByFactory(v3Factory);
  if (currentV3Router.toLowerCase() !== v3RouterAddress.toLowerCase()) {
    console.log("Adding V3 Router");
    const tx = await LPTokenProcessor.addRouter(v3RouterAddress, false);
    await tx.wait();
    console.log("Added V3 Router");
  }
};

deploy.tags = ["Locker", "LPTokenProcessorV2"];
deploy.dependencies = ["PriceOracleManagerV1"];

export default deploy;
