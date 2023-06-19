import { ethers } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { FlokiRewardToken__factory, IERC20Metadata__factory, IUniswapV2Router01__factory } from "../../src/types";
import { CHAINS } from "../../tasks/config";

const deploy: DeployFunction = async hre => {
  console.log("Deploying FlokiRewardToken...");
  const { deploy } = hre.deployments;
  const { deployer } = await hre.getNamedAccounts();
  const chainId = await hre.getChainId();

  const result = await deploy("FlokiRewardToken", {
    from: deployer,
    args: [],
  });

  if (result.newlyDeployed) console.log("Deployed at:", result.address);

  if (chainId === "1337") {
    // Purchase FLOKI and send to everyone

    const deadline = Math.floor(new Date().getTime() / 1000) + 100;
    const FlokiRewardToken = <FlokiRewardToken__factory>await hre.ethers.getContractFactory("FlokiRewardToken");
    const uniswapRouterV2 = IUniswapV2Router01__factory.connect(
      CHAINS[chainId].ROUTER_ADDRESS,
      FlokiRewardToken.signer,
    );
    const wethAddress = await uniswapRouterV2.WETH();
    const path = [wethAddress, CHAINS[chainId].FLOKI_ADDRESS];

    console.log("Buying FLOKI...");

    let tx = await uniswapRouterV2.swapExactETHForTokens(0, path, deployer, deadline, {
      value: ethers.utils.parseEther("10"),
    });
    await tx.wait();

    const flokiToken = IERC20Metadata__factory.connect(CHAINS[chainId].FLOKI_ADDRESS, FlokiRewardToken.signer);
    const flokiDecimals = await flokiToken.decimals();
    const flokiAmount = ethers.utils.parseUnits("10000000", flokiDecimals);
    console.log("Sending FLOKI to everyone...");
    tx = await flokiToken.transfer("0x78C4f5CEF16333804394fE736fC5868351968Fd7", flokiAmount);
    await tx.wait();
  }
};

deploy.tags = ["Staking", "FlokiRewardToken", "SendFloki"];

export default deploy;
