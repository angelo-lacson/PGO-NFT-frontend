import { ethers, config } from "hardhat";
import {
  IERC20Metadata__factory,
  INonfungiblePositionManager__factory,
  ISwapRouter__factory,
  IUniswapV2Factory__factory,
  IUniswapV2Router01__factory,
  IUniswapV2Router02__factory,
  LPTokenProcessorV2__factory,
  PaymentModuleV1__factory,
  PricingModuleV1__factory,
  VaultDeployer__factory,
  VaultFactory__factory,
  VaultKey__factory,
} from "../../src/types";

import { BigNumber, Contract, ContractFactory } from "ethers";
import { CHAINS } from "../../tasks/config";
import { UNISWAP_FACTORY_V3_ABI, VELODROME_ROUTER_ABI, WETH_ABI } from "../helpers";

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
  const token3 = IERC20Metadata__factory.connect(CHAINS[chainId].TEST_ERC20_FOR_V3, ethers.provider.getSigner(0));

  const usdt = IERC20Metadata__factory.connect(CHAINS[chainId].USDT_TOKEN, ethers.provider.getSigner(0));

  const usdtDecimals = await usdt.decimals();
  const token1Decimals = await token1.decimals();
  const token2Decimals = await token2.decimals();

  const normalTokenFee = ethers.utils.parseUnits("50", usdtDecimals);
  const nftTokenFee = ethers.utils.parseUnits("100", usdtDecimals);
  const multiTokenFee = ethers.utils.parseUnits("100", usdtDecimals);
  const vestedTokenFee = ethers.utils.parseUnits("100", usdtDecimals);

  const routerAddress = CHAINS[chainId].ROUTER_ADDRESS;
  const uniswapRouterV2 = IUniswapV2Router02__factory.connect(routerAddress, ethers.provider.getSigner(0));
  const uniswapFactoryV2 = IUniswapV2Factory__factory.connect(await uniswapRouterV2.factory(), uniswapRouterV2.signer);

  const wethAddress = await uniswapRouterV2.WETH();

  console.log("wethAddress", wethAddress);

  // Setup WETH
  const weth = new Contract(wethAddress, WETH_ABI, ethers.provider.getSigner(0));

  const v3Fee = chainId === 56 ? "2500" : "3000";
  const isV3Available = CHAINS[chainId].V3_NFT_ADDRESS !== ethers.constants.AddressZero;
  const uniswapNftV3 = INonfungiblePositionManager__factory.connect(CHAINS[chainId].V3_NFT_ADDRESS, uniswapRouterV2.signer);
  const uniswapRouterV3 = ISwapRouter__factory.connect(CHAINS[chainId].V3_ROUTER_ADDRESS, uniswapRouterV2.signer);
  const v3FactoryAddress = isV3Available ? await uniswapNftV3.factory() : ethers.constants.AddressZero;
  const uniswapFactoryV3 = new Contract(v3FactoryAddress, UNISWAP_FACTORY_V3_ABI, ethers.provider.getSigner(0));

  // Deploy our contracts

  const LPTokenProcessor = <LPTokenProcessorV2__factory>await ethers.getContractFactory("LPTokenProcessorV2");
  const lpProcessor = await LPTokenProcessor.deploy(
    flokiAddress,
    BigNumber.from("0"),
    routerAddress,
    usdt.address,
    treasury,
    ethers.constants.AddressZero,
    v3Fee,
  );
  await lpProcessor.deployed();

  let tx = await lpProcessor.addRouter(uniswapRouterV3.address, false);
  await tx.wait();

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

  const paymentModule = await PaymentModule.deploy(flokiAddress, lpProcessor.address, pricingModule.address, treasury, routerAddress, usdt.address);

  await paymentModule.deployed();

  const lpAdminRole = await lpProcessor.LP_ADMIN_ROLE();
  tx = await lpProcessor.grantRole(lpAdminRole, paymentModule.address);
  await tx.wait();
  tx = await lpProcessor.grantRole(lpAdminRole, user0Address);
  await tx.wait();

  const VaultKey = <VaultKey__factory>await ethers.getContractFactory("VaultKey");

  const vaultKey = await VaultKey.deploy("Vault Key", "VK");
  await vaultKey.deployed();

  const VaultDeployer = <VaultDeployer__factory>await ethers.getContractFactory("VaultDeployer");
  const vaultDeployer = await VaultDeployer.deploy(vaultKey.address);

  await vaultDeployer.deployed();

  const VaultFactory = <VaultFactory__factory>await ethers.getContractFactory("VaultFactory");
  const vaultFactory = await VaultFactory.deploy(vaultDeployer.address, paymentModule.address, BigNumber.from("100"));

  await vaultFactory.deployed();

  tx = await vaultFactory.addWhitelisted(user0Address);
  await tx.wait();

  tx = await vaultFactory.addWhitelisted(user1Address);
  await tx.wait();

  tx = await vaultDeployer.updateVaultFactory(vaultFactory.address);
  await tx.wait();

  const minterRole = await vaultKey.MINTER_ROLE();
  tx = await vaultKey.grantRole(minterRole, vaultDeployer.address);
  await tx.wait();

  const paymentRole = await paymentModule.PAYMENT_ADMIN_ROLE();
  tx = await paymentModule.grantRole(paymentRole, vaultFactory.address);
  await tx.wait();

  const deadline = Math.floor(new Date().getTime() / 1000) + 100;

  // Swap ETH by token1
  console.log("Swap ETH by token1");
  let path = [weth.address, token1.address];
  tx = await uniswapRouterV2.swapExactETHForTokens(0, path, user0Address, deadline, {
    value: ether1,
    gasLimit: 4000000,
  });
  await tx.wait();

  // Swap ETH by token2
  console.log("Swap ETH by token2");
  path = [weth.address, token2.address];
  tx = await uniswapRouterV2.swapExactETHForTokens(0, path, user0Address, deadline, {
    value: ethers.utils.parseEther("1"),
    gasLimit: 30000000,
  });
  await tx.wait();

  // Swap ETH by token3 in V3
  if (token3.address !== ethers.constants.AddressZero) {
    console.log("Swap ETH by token3");
    path = [weth.address, token3.address];
    tx = await uniswapRouterV3.exactInputSingle(
      {
        amountIn: ethers.utils.parseEther("1"),
        amountOutMinimum: 0,
        sqrtPriceLimitX96: 0,
        deadline: deadline,
        fee: v3Fee,
        recipient: user0Address,
        tokenIn: weth.address,
        tokenOut: token3.address,
      },
      {
        value: ethers.utils.parseEther("1"),
        gasLimit: 30000000,
      },
    );
    await tx.wait();
    console.log("Swapped ETH by token3");
  }

  // Swap ETH to USDT
  console.log("Swap ETH by USDT");
  tx = await uniswapRouterV2.swapExactETHForTokens(0, [weth.address, usdt.address], user0Address, deadline, {
    value: ether100,
  });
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
    uniswapRouterV3,
    uniswapFactoryV3,
    v3Fee,
    weth,
    usdt,
    usdtDecimals,
    token1,
    token2,
    token3,
    deadline,
    token1Decimals,
    token2Decimals,
    normalTokenFee,
    nftTokenFee,
    multiTokenFee,
    vestedTokenFee,
  };
}
