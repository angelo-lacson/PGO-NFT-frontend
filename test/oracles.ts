import { expect } from "chai";
import { ethers } from "hardhat";
import { IERC20Metadata__factory, LPTokenProcessorV1__factory } from "../src/types";

import {
  abi as V3_NFT_ABI,
  bytecode as V3_NFT_BYTECODE,
} from "@uniswap/v3-periphery/artifacts/contracts/NonfungiblePositionManager.sol/NonfungiblePositionManager.json";

import { abi as V2_PAIR_ABI, bytecode as V2_PAIR_BYTECODE } from "@uniswap/v2-periphery/build/IUniswapV2Pair.json";

import {
  abi as V2_FACTORY_ABI,
  bytecode as V2_FACTORY_BYTECODE,
} from "@uniswap/v2-periphery/build/IUniswapV2Factory.json";

import { BigNumber, Contract, ContractFactory } from "ethers";
import { JsonRpcSigner } from "@ethersproject/providers";
import {
  FungibleTokenDepositStruct,
  MultiTokenDepositStruct,
  NonFungibleTokenDepositStruct,
} from "../src/types/IPaymentModule";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";
import { setupLocker } from "./fixtures/setupLocker";
import { CHAINS } from "../tasks/config";
import { setupFloki } from "./fixtures/setupFloki";
import { setupOracles } from "./fixtures/setupOracles";

describe("Locker", function () {
  it("Should fetch oracle price", async () => {
    const { chainId, token1 } = await loadFixture(setupLocker);
    const { priceOracleManager, chainlinkConsumer } = await loadFixture(setupOracles);

    const feedAddress = CHAINS[chainId].TEST_ERC20_1_CHAINLINK_FEED || "";
    let tx = await chainlinkConsumer.updateFeed(token1.address, feedAddress);
    await tx.wait();
    tx = await priceOracleManager.fetchPriceInUSD(token1.address);
    await tx.wait();

    const price = await priceOracleManager.getPriceInUSD(token1.address, 2);
    const priceFloat = parseFloat(ethers.utils.formatUnits(price, 2));

    expect(priceFloat).to.approximately(6.41, 0.01); // UNI price in Feb 10th was around 6.41
  });

  it("Should fetch use oracle when swapping tokens", async () => {
    const { chainId, token1, usdt, lpProcessor, uniswapFactoryV2 } = await loadFixture(setupLocker);
    const { priceOracleManager, chainlinkConsumer } = await loadFixture(setupOracles);

    const userAddress = await lpProcessor.signer.getAddress();

    const feedAddress = CHAINS[chainId].TEST_ERC20_1_CHAINLINK_FEED || "";

    chainlinkConsumer.updateFeed(token1.address, feedAddress);

    let tx = await lpProcessor.addTokenForSwapping(
      token1.address,
      uniswapFactoryV2.address,
      false,
      ethers.constants.AddressZero,
      0,
    );
    await tx.wait();

    const token1Balance = await token1.balanceOf(userAddress);
    tx = await token1.transfer(lpProcessor.address, token1Balance);
    await tx.wait();

    tx = await lpProcessor.setPriceOracle(priceOracleManager.address);
    await tx.wait();

    const managerRole = await priceOracleManager.ORACLE_MANAGER_ROLE();

    tx = await priceOracleManager.grantRole(managerRole, lpProcessor.address);
    await tx.wait();

    tx = await lpProcessor.performUpkeep("0x");
    await tx.wait();

    const tokenDecimals = await token1.decimals();
    const usdtDecimals = await usdt.decimals();
    const price = await priceOracleManager.getPriceInUSD(token1.address, usdtDecimals);
    const burnBasisPoints = await lpProcessor.burnBasisPoints();
    const slippageBasisPoints = await lpProcessor.slippageBasisPoints();
    const priceWithSlippage = price.sub(price.mul(slippageBasisPoints).div("10000")); // price minus slippage %

    const expectedBalanceAfterBurn = token1Balance
      .sub(token1Balance.mul(burnBasisPoints).div("10000"))
      .mul(priceWithSlippage);
    const expectedBalance = ethers.utils.formatUnits(expectedBalanceAfterBurn, tokenDecimals + usdtDecimals);

    const treasury = await lpProcessor.treasury();

    const treasuryBalance = await usdt.balanceOf(treasury);
    const treasuryBalanceFloat = parseFloat(ethers.utils.formatUnits(treasuryBalance, usdtDecimals));

    expect(treasuryBalanceFloat).to.approximately(parseFloat(expectedBalance), 5);
  });
});
