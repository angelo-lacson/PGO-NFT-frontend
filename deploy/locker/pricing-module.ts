import { ethers } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { IERC20Metadata__factory, PricingModuleV1__factory } from "../../src/types";
import { CHAINS } from "../../tasks/config";

const normalTokenFee = "1";
const nftTokenFee = "1";
const multiTokenFee = "1";
const vestedTokenFee = "1";

const deploy: DeployFunction = async hre => {
  console.log("Deploying PricingModuleV1...");
  const { deploy, get } = hre.deployments;
  const { deployer, usdToken } = await hre.getNamedAccounts();
  let chainId = await hre.getChainId();
  if (chainId === "1337") chainId = "1";

  const lpTokenProcessorV2 = await get("LPTokenProcessorV2");

  const PricingModuleV1Factory = <PricingModuleV1__factory>await hre.ethers.getContractFactory("PricingModuleV1");
  const usdtContract = IERC20Metadata__factory.connect(usdToken, PricingModuleV1Factory.signer);
  const usdtDecimals = await usdtContract.decimals();

  const args = [
    CHAINS[chainId].EXEMPT_NFT_CONTRACTS, // gemstone NFT
    hre.ethers.BigNumber.from("50"), // LP token basis point
    lpTokenProcessorV2.address,
    hre.ethers.utils.parseUnits(normalTokenFee, usdtDecimals), // token price
    hre.ethers.utils.parseUnits(nftTokenFee, usdtDecimals), // nft price
    hre.ethers.utils.parseUnits(multiTokenFee, usdtDecimals), // multi token price
    usdToken,
    hre.ethers.utils.parseUnits(vestedTokenFee, usdtDecimals), // vested token price
  ];

  const result = await deploy("PricingModuleV1", {
    from: deployer,
    args,
  });

  if (result.newlyDeployed) {
    console.log("PricingModuleV1 deployed at:", result.address);
  }
  const pricingModule = PricingModuleV1Factory.attach(result.address);
  const currentLpProcessor = await pricingModule.lpTokenProcessor();
  if (currentLpProcessor.toLowerCase() !== lpTokenProcessorV2.address.toLowerCase()) {
    console.log("currentLpProcessor", currentLpProcessor);
    console.log("lpTokenProcessorV2.address", lpTokenProcessorV2.address);
    const tx = await pricingModule.setLPTokenProcessor(lpTokenProcessorV2.address);
    await tx.wait();
    console.log(`Set LP Token Processor in Pricing Module: ${lpTokenProcessorV2.address}`);
  }
};

deploy.tags = ["Locker", "PricingModuleV1"];
deploy.dependencies = ["LPTokenProcessorV2"];

export default deploy;
