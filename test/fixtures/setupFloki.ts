import { ethers, config } from "hardhat";
import { IERC20Metadata__factory, IUniswapV2Router01__factory } from "../../src/types";

import { CHAINS } from "../../tasks/config";

const ether100 = ethers.utils.parseEther("100");

export async function getForkedChainId() {
  const forkedProvider = ethers.getDefaultProvider(config.networks.hardhat.forking?.url);
  const network = await forkedProvider.getNetwork();
  return network.chainId;
}

export const setupFloki = async () => {
  const chainId = await getForkedChainId();
  // Swap ETH by FLOKI
  const user0 = ethers.provider.getSigner(0);
  const user0Address = await user0.getAddress();
  const deadline = Math.floor(new Date().getTime() / 1000) + 100;
  const uniswapRouterV2 = IUniswapV2Router01__factory.connect(CHAINS[chainId].ROUTER_ADDRESS, user0);
  const wethAddress = await uniswapRouterV2.WETH();
  const path = [wethAddress, CHAINS[chainId].FLOKI_ADDRESS];
  let tx = await uniswapRouterV2.swapExactETHForTokens(0, path, user0Address, deadline, {
    value: ether100,
  });
  await tx.wait();

  const floki = IERC20Metadata__factory.connect(CHAINS[chainId].FLOKI_ADDRESS, user0);

  const flokiDecimals = await floki.decimals();
  return { floki, flokiDecimals };
};

export const setupFlokiForMultiple = async () => {
  const chainId = await getForkedChainId();
  // Swap ETH by FLOKI
  const deadline = Math.floor(new Date().getTime() / 1000) + 100;
  let wethAddress = "";
  const flokiAddress = CHAINS[chainId].FLOKI_ADDRESS;
  for (let i = 0; i < 15; i++) {
    const user = ethers.provider.getSigner(i);
    const userAddress = await user.getAddress();
    const uniswapRouterV2 = IUniswapV2Router01__factory.connect(CHAINS[chainId].ROUTER_ADDRESS, user);
    if (!wethAddress) wethAddress = await uniswapRouterV2.WETH();
    const path = [wethAddress, flokiAddress];
    let tx = await uniswapRouterV2.swapExactETHForTokens(0, path, userAddress, deadline, {
      value: ether100,
    });
    await tx.wait();
  }

  const floki = IERC20Metadata__factory.connect(CHAINS[chainId].FLOKI_ADDRESS, ethers.provider.getSigner(0));

  const flokiDecimals = await floki.decimals();
  return { floki, flokiDecimals };
};
