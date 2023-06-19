import { ethers } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { PriceOracleManagerV1__factory } from "../../src/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying LPTokenProcessorV2...");
  const { deploy, get } = hre.deployments;
  const { deployer, flokiToken, treasury, routerAddress, usdToken } = await hre.getNamedAccounts();

  const priceOracleManagerV1 = await get("PriceOracleManagerV1");
  if (!priceOracleManagerV1 || priceOracleManagerV1.address === ethers.constants.AddressZero) return;

  const args = [
    flokiToken,
    hre.ethers.BigNumber.from("600"),
    routerAddress,
    usdToken,
    treasury,
    priceOracleManagerV1.address,
  ];

  const result = await deploy("LPTokenProcessorV2", {
    from: deployer,
    args,
  });

  if (result.newlyDeployed) {
    console.log("LPTokenProcessorV2 deployed at:", result.address);
  }
  const oracleManagerFactory = <PriceOracleManagerV1__factory>(
    await hre.ethers.getContractFactory("PriceOracleManagerV1")
  );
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
};

deploy.tags = ["Locker", "LPTokenProcessorV2"];
deploy.dependencies = ["PriceOracleManagerV1"];

export default deploy;
