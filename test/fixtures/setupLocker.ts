import { ethers, config } from "hardhat";
import {
  IERC20Metadata__factory,
  IUniswapV2Router01__factory,
  LPTokenProcessorV2__factory,
  PaymentModuleV1__factory,
  PricingModuleV1__factory,
  SwapRouterV2Facade__factory,
  VaultFactory__factory,
  VaultKey__factory,
} from "../../src/types";

import {
  abi as V3_NFT_ABI,
  bytecode as V3_NFT_BYTECODE,
} from "@uniswap/v3-periphery/artifacts/contracts/NonfungiblePositionManager.sol/NonfungiblePositionManager.json";

import {
  abi as V2_FACTORY_ABI,
  bytecode as V2_FACTORY_BYTECODE,
} from "@uniswap/v2-periphery/build/IUniswapV2Factory.json";

import { BigNumber, Contract, ContractFactory } from "ethers";
import { CHAINS } from "../../tasks/config";
import { VELODROME_ROUTER_ABI } from "../helpers";

const ether1 = ethers.utils.parseEther("1");
const ether100 = ethers.utils.parseEther("100");

export async function getForkedChainId() {
  const forkedProvider = ethers.getDefaultProvider(config.networks.hardhat.forking?.url);
  const network = await forkedProvider.getNetwork();
  return network.chainId;
}

export async function setupLocker() {
  const user0 = ethers.provider.getSigner(0);
  const user0Address = await user0.getAddress();
  const user1 = ethers.provider.getSigner(1);
  const user1Address = await user1.getAddress();

  const treasury = await ethers.provider.getSigner(5).getAddress();

  const chainId = await getForkedChainId();

  console.log("Chain ID: ", chainId);

  const flokiAddress = CHAINS[chainId].FLOKI_ADDRESS;

  const token1 = IERC20Metadata__factory.connect(CHAINS[chainId].TEST_ERC20_1, ethers.provider.getSigner(0));
  const token2 = IERC20Metadata__factory.connect(CHAINS[chainId].TEST_ERC20_2, ethers.provider.getSigner(0));

  const usdt = IERC20Metadata__factory.connect(CHAINS[chainId].USDT_TOKEN, ethers.provider.getSigner(0));

  const usdtDecimals = await usdt.decimals();
  const token1Decimals = await token1.decimals();
  const token2Decimals = await token2.decimals();

  const normalTokenFee = ethers.utils.parseUnits("50", usdtDecimals);
  const nftTokenFee = ethers.utils.parseUnits("100", usdtDecimals);
  const multiTokenFee = ethers.utils.parseUnits("100", usdtDecimals);
  const vestedTokenFee = ethers.utils.parseUnits("100", usdtDecimals);

  const routerAddress = CHAINS[chainId].ROUTER_ADDRESS;
  const uniswapRouterV2 = IUniswapV2Router01__factory.connect(routerAddress, ethers.provider.getSigner(0));

  const uniswapFactoryV2 = new ContractFactory(
    V2_FACTORY_ABI,
    V2_FACTORY_BYTECODE,
    ethers.provider.getSigner(0),
  ).attach(await uniswapRouterV2.factory());

  const SwapRouterV2Facade = <SwapRouterV2Facade__factory>await ethers.getContractFactory("SwapRouterV2Facade");
  const swapRouterV2Facade = await SwapRouterV2Facade.deploy();
  await swapRouterV2Facade.deployed();

  const wethAddress = await swapRouterV2Facade.WETH(routerAddress);

  console.log("wethAddress", wethAddress);

  // Setup WETH
  const weth = IERC20Metadata__factory.connect(wethAddress, ethers.provider.getSigner(0));

  const uniswapV3NFTDeployer = new ContractFactory(V3_NFT_ABI, V3_NFT_BYTECODE, ethers.provider.getSigner(0));
  const uniswapNftV3 = await uniswapV3NFTDeployer.attach("0xC36442b4a4522E871399CD717aBDD847Ab11FE88");

  // Deploy our contracts

  const LPTokenProcessor = <LPTokenProcessorV2__factory>await ethers.getContractFactory("LPTokenProcessorV2");
  const lpProcessor = await LPTokenProcessor.deploy(
    flokiAddress,
    BigNumber.from("0"),
    routerAddress,
    usdt.address,
    treasury,
    ethers.constants.AddressZero,
  );
  await lpProcessor.deployed();

  const PricingModule = <PricingModuleV1__factory>await ethers.getContractFactory("PricingModuleV1");
  const pricingModule = await PricingModule.deploy(
    [], // gemstone NFT
    ethers.BigNumber.from("50"), // LP token basis point
    lpProcessor.address,
    normalTokenFee, // token price
    nftTokenFee, // nft price
    multiTokenFee, // multi token price
    usdt.address,
    vestedTokenFee, // vested token price
  );

  await pricingModule.deployed();

  const PaymentModule = <PaymentModuleV1__factory>await ethers.getContractFactory("PaymentModuleV1");

  const paymentModule = await PaymentModule.deploy(
    flokiAddress,
    lpProcessor.address,
    pricingModule.address,
    treasury,
    routerAddress,
    usdt.address,
  );

  await paymentModule.deployed();

  const lpAdminRole = await lpProcessor.LP_ADMIN_ROLE();
  let tx = await lpProcessor.grantRole(lpAdminRole, paymentModule.address);
  await tx.wait();
  tx = await lpProcessor.grantRole(lpAdminRole, user0Address);
  await tx.wait();

  const VaultKey = <VaultKey__factory>await ethers.getContractFactory("VaultKey");

  const vaultKey = await VaultKey.deploy("Vault Key", "VK", "");
  await vaultKey.deployed();

  const VaultFactory = <VaultFactory__factory>await ethers.getContractFactory("VaultFactory");
  const vaultFactory = await VaultFactory.deploy(vaultKey.address, paymentModule.address, BigNumber.from("100"));

  await vaultFactory.deployed();

  const minterRole = await vaultKey.MINTER_ROLE();
  tx = await vaultKey.grantRole(minterRole, vaultFactory.address);
  await tx.wait();

  const paymentRole = await paymentModule.PAYMENT_ADMIN_ROLE();
  tx = await paymentModule.grantRole(paymentRole, vaultFactory.address);
  await tx.wait();

  const deadline = Math.floor(new Date().getTime() / 1000) + 100;

  // Swap ETH by token1
  console.log("Swap ETH by token1");
  let path = [weth.address, token1.address];
  console.log("path", path);
  tx = await swapRouterV2Facade.swapExactETHForTokens(routerAddress, 0, path, user0Address, deadline, {
    value: ether1,
    gasLimit: 4000000,
  });
  await tx.wait();

  // Swap ETH by token2
  console.log("Swap ETH by token2");
  path = [weth.address, token2.address];
  tx = await swapRouterV2Facade.swapExactETHForTokens(routerAddress, 0, path, user0Address, deadline, {
    value: ethers.utils.parseEther("1"),
    gasLimit: 30000000,
  });
  await tx.wait();

  // Swap ETH to USDT
  console.log("Swap ETH by USDT");
  tx = await swapRouterV2Facade.swapExactETHForTokens(
    routerAddress,
    0,
    [weth.address, usdt.address],
    user0Address,
    deadline,
    {
      value: ether100,
    },
  );
  await tx.wait();
  const userBalance = await usdt.balanceOf(user0Address);

  tx = await token1.approve(paymentModule.address, ethers.utils.parseUnits("1000", token1Decimals));
  await tx.wait();
  tx = await token2.approve(paymentModule.address, ethers.utils.parseUnits("1000", token2Decimals));
  await tx.wait();
  tx = await usdt.approve(paymentModule.address, ethers.utils.parseUnits("500", usdtDecimals)); // 500 usdt
  await tx.wait();
  let allowance = await usdt.allowance(user0Address, routerAddress);
  if (allowance.isZero()) {
    tx = await usdt.approve(routerAddress, ethers.utils.parseUnits("100000", usdtDecimals));
    await tx.wait();
  }
  allowance = await usdt.allowance(user0Address, paymentModule.address);
  if (allowance.isZero()) {
    tx = await weth.approve(paymentModule.address, ethers.utils.parseUnits("1000", await weth.decimals())); // 1000 weth
    await tx.wait();
  }
  return {
    chainId,
    user0,
    user0Address,
    user1,
    user1Address,
    userBalance,
    treasury,
    paymentModule,
    vaultFactory,
    vaultKey,
    lpProcessor,
    pricingModule,
    uniswapRouterV2,
    uniswapFactoryV2,
    uniswapNftV3,
    swapRouterV2Facade,
    weth,
    usdt,
    usdtDecimals,
    token1,
    token2,
    deadline,
    token1Decimals,
    token2Decimals,
    normalTokenFee,
    nftTokenFee,
    multiTokenFee,
    vestedTokenFee,
  };
}
