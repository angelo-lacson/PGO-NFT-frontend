import { BigNumber } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { PaymentModuleV1__factory, VaultDeployer__factory, VaultFactory__factory, VaultKey__factory } from "../../src/types";

const deploy: DeployFunction = async hre => {
  console.log("Deploying VaultDeployer...");
  const { deploy, get } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();

  const VaultKey = await get("VaultKey");

  const VaultKeyFactory = <VaultKey__factory>await hre.ethers.getContractFactory("VaultKey");

  const result = await deploy("VaultDeployer", {
    from: deployer,
    args: [VaultKey.address],
  });

  if (result.newlyDeployed) {
    console.log("VaultDeployer deployed at:", result.address);
  }

  const vaultKey = VaultKeyFactory.attach(VaultKey.address);

  const minterRole = await vaultKey.MINTER_ROLE();
  const isFactoryMinter = await vaultKey.hasRole(minterRole, result.address);
  if (!isFactoryMinter) {
    console.log(`Granting MINTER permission to VaultDeployer`);
    const tx = await vaultKey.grantRole(minterRole, result.address);
    await tx.wait();
    console.log(`Granted MINTER permission to VaultDeployer`);
  }
};

deploy.tags = ["Locker", "VaultDeployer"];
deploy.dependencies = ["VaultKey"];

export default deploy;
