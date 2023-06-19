import { BigNumber, Contract } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { CHAINS } from "../tasks/config";

const deploy: DeployFunction = async hre => {
  console.log("Deploying VaultFactory...");
  const { deploy, get, read, execute } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();
  const chainId = await hre.getChainId();

  const vaultKeyAddress = CHAINS[chainId]["VAULT_KEY_ADDRESS"];
  const paymentModuleAddress = CHAINS[chainId]["PAYMENT_MODULE"];

  const result = await deploy("VaultFactory", {
    from: deployer,
    args: [vaultKeyAddress, paymentModuleAddress, BigNumber.from(100)],
  });

  const paymentModule = await get("PaymentModuleV1");
  if (!result.newlyDeployed) {
    const currentPaymentModule = await read("VaultFactory", {}, "paymentModule");
    if (currentPaymentModule !== paymentModule.address) {
      console.log("Updating PaymentModule in VaultFactory...");
      const receipt = await execute("VaultFactory", { from: deployer }, "updatePaymentModule", paymentModule.address);
      console.log("tx status:", receipt.status);
      console.log("tx hash:", receipt.transactionHash);
    }
  }
};

export default deploy;
