import { expect } from "chai";
import { ethers } from "hardhat";
import { IERC20Metadata__factory, MultiVault__factory } from "../src/types";

import { abi as V2_PAIR_ABI } from "@uniswap/v2-periphery/build/IUniswapV2Pair.json";

import { BigNumber, Contract } from "ethers";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";
import { setupLocker } from "./fixtures/setupLocker";
import { CHAINS } from "../tasks/config";
import { setupFloki } from "./fixtures/setupFloki";
import { getMaxTickOfRange, UNISWAP_POOL_V3_ABI } from "./helpers";
import { FungibleTokenDepositStruct, NonFungibleTokenDepositStruct, MultiTokenDepositStruct } from "../src/types/contracts/locker/interfaces/IPaymentModule";

describe("Locker", function () {
  it("Should be able to transfer usdt", async () => {
    const { usdt, user0Address, user1Address } = await loadFixture(setupLocker);
    const userBalance = await usdt.balanceOf(user0Address);
    const tx = await usdt.transfer(user1Address, userBalance);
    await tx.wait();
    const balance = await usdt.balanceOf(user1Address);
    expect(balance.eq(userBalance)).to.be.true;
  });

  it("Should detect non-LP ERC20 Token", async () => {
    const { usdt, lpProcessor } = await loadFixture(setupLocker);
    const isLPToken = await lpProcessor.isV2LiquidityPoolToken(usdt.address);
    expect(isLPToken).to.be.false;
  });

  it("Should detect non-LP ERC20 Token with fallback", async () => {
    const { chainId, lpProcessor } = await loadFixture(setupLocker);
    const tokenWithFallback = CHAINS[chainId].TEST_ERC20_WITH_FALLBACK;
    if (!tokenWithFallback) return;
    const isLPToken = await lpProcessor.isV2LiquidityPoolToken(tokenWithFallback);
    expect(isLPToken).to.be.false;
  });

  it("Should detect LP Token", async () => {
    const { chainId, lpProcessor } = await loadFixture(setupLocker);
    const isLPToken = await lpProcessor.isV2LiquidityPoolToken(CHAINS[chainId].TEST_V2_LP_TOKEN);
    expect(isLPToken).to.be.true;
  });

  it("Should get price for ERC20", async () => {
    const { token1, token1Decimals, pricingModule, user0Address, normalTokenFee } = await loadFixture(setupLocker);
    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: ethers.utils.parseUnits("50", token1Decimals),
        tokenAddress: token1.address,
        isLP: false,
      },
    ];

    const price = await pricingModule.getPrice(user0Address, fungibleTokens, [], [], false);
    expect(price.usdtAmount).to.eq(normalTokenFee);
  });

  it("Should get price for multiple ERC20", async () => {
    const { token2Decimals, token1Decimals, pricingModule, user0Address, normalTokenFee, token1, token2 } = await loadFixture(setupLocker);
    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: ethers.utils.parseUnits("50", token1Decimals),
        tokenAddress: token1.address,
        isLP: false,
      },
      {
        amount: ethers.utils.parseUnits("50", token2Decimals),
        tokenAddress: token2.address,
        isLP: false,
      },
    ];

    const price = await pricingModule.getPrice(user0Address, fungibleTokens, [], [], false);
    expect(price.usdtAmount).to.eq(normalTokenFee); // should be same price regardless of how many tokens
  });

  it("Should get price for ERC721", async () => {
    const { vaultKey, nftTokenFee, pricingModule, user0Address } = await loadFixture(setupLocker);
    const nonFungibleTokens: NonFungibleTokenDepositStruct[] = [
      {
        tokenAddress: vaultKey.address,
        tokenId: 0,
      },
    ];

    const price = await pricingModule.getPrice(user0Address, [], nonFungibleTokens, [], false);
    expect(price.usdtAmount).to.eq(nftTokenFee);
  });

  it("Should get price for ERC1155", async () => {
    const { multiTokenFee, pricingModule, user0Address } = await loadFixture(setupLocker);
    const multiTokens: MultiTokenDepositStruct[] = [
      {
        tokenAddress: "0x9fff0b1a6e9e9554baf3f8a39b6353fda9c30054",
        tokenId: 0,
        amount: 1,
      },
    ];

    const price = await pricingModule.getPrice(user0Address, [], [], multiTokens, false);
    expect(price.usdtAmount).to.eq(multiTokenFee);
  });

  it("Should lock ERC20 Token", async () => {
    const { vaultFactory, usdt, treasury, normalTokenFee, token1, token1Decimals, user0Address, lpProcessor } = await loadFixture(setupLocker);
    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: ethers.utils.parseUnits("50", token1Decimals),
        tokenAddress: token1.address,
        isLP: false,
      },
    ];

    const floki = await lpProcessor.FLOKI();
    const flokiToken = IERC20Metadata__factory.connect(floki, lpProcessor.signer);
    const burnAddress = await lpProcessor.BURN_ADDRESS();
    const initialFlokiBalance = await flokiToken.balanceOf(burnAddress);
    const tx = await vaultFactory.createVault(ethers.constants.AddressZero, user0Address, unlockTimestamp, fungibleTokens, [], [], false);
    await tx.wait();
    const balance = await usdt.balanceOf(treasury);
    let expectedBalance = normalTokenFee;
    if (floki !== ethers.constants.AddressZero) {
      const burnBasis = await lpProcessor.burnBasisPoints();
      const burnAmount = normalTokenFee.mul(burnBasis).div(BigNumber.from(10000));
      expectedBalance = normalTokenFee.sub(burnAmount);
      const newFlokiBalance = await flokiToken.balanceOf(burnAddress);
      expect(newFlokiBalance.gt(initialFlokiBalance)).to.be.true;
    }
    expect(balance.toString()).to.equal(expectedBalance.toString());
  });

  it("Should not lock if not whitelisted", async () => {
    const { vaultFactory, token1, token1Decimals, user0Address } = await loadFixture(setupLocker);
    // Remove whitelist
    let tx = await vaultFactory.removeWhitelisted(user0Address);
    await tx.wait();
    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: ethers.utils.parseUnits("50", token1Decimals),
        tokenAddress: token1.address,
        isLP: false,
      },
    ];

    await expect(vaultFactory.createVault(ethers.constants.AddressZero, user0Address, unlockTimestamp, fungibleTokens, [], [], false)).to.be.revertedWith(
      "Whitelist: caller is not whitelisted",
    );
  });

  it("Should lock if whitelist is disabled", async () => {
    const { vaultFactory, usdt, treasury, normalTokenFee, token1, token1Decimals, user0Address, lpProcessor } = await loadFixture(setupLocker);
    // Remove whitelist
    let tx = await vaultFactory.removeWhitelisted(user0Address);
    await tx.wait();
    tx = await vaultFactory.setWhitelistEnabled(false);
    await tx.wait();
    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: ethers.utils.parseUnits("50", token1Decimals),
        tokenAddress: token1.address,
        isLP: false,
      },
    ];

    const floki = await lpProcessor.FLOKI();
    const flokiToken = IERC20Metadata__factory.connect(floki, lpProcessor.signer);
    const burnAddress = await lpProcessor.BURN_ADDRESS();
    const initialFlokiBalance = await flokiToken.balanceOf(burnAddress);

    tx = await vaultFactory.createVault(ethers.constants.AddressZero, user0Address, unlockTimestamp, fungibleTokens, [], [], false);
    await tx.wait();
    const balance = await usdt.balanceOf(treasury);
    let expectedBalance = normalTokenFee;
    if (floki !== ethers.constants.AddressZero) {
      const burnBasis = await lpProcessor.burnBasisPoints();
      const burnAmount = normalTokenFee.mul(burnBasis).div(BigNumber.from(10000));
      expectedBalance = normalTokenFee.sub(burnAmount);
      const newFlokiBalance = await flokiToken.balanceOf(burnAddress);
      expect(newFlokiBalance.gt(initialFlokiBalance)).to.be.true;
    }
    expect(balance.toString()).to.equal(expectedBalance.toString());
  });

  it("Should lock ERC20 Token without minting key", async () => {
    const { vaultFactory, usdt, treasury, normalTokenFee, token1, token1Decimals, user0Address, lpProcessor } = await loadFixture(setupLocker);
    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: ethers.utils.parseUnits("50", token1Decimals),
        tokenAddress: token1.address,
        isLP: false,
      },
    ];

    const floki = await lpProcessor.FLOKI();
    const flokiToken = IERC20Metadata__factory.connect(floki, lpProcessor.signer);
    const burnAddress = await lpProcessor.BURN_ADDRESS();
    const initialFlokiBalance = await flokiToken.balanceOf(burnAddress);
    const tx = await vaultFactory.createVaultWithoutKey(ethers.constants.AddressZero, user0Address, unlockTimestamp, fungibleTokens, [], [], false);
    await tx.wait();
    const balance = await usdt.balanceOf(treasury);
    let expectedBalance = normalTokenFee;
    if (floki !== ethers.constants.AddressZero) {
      const burnBasis = await lpProcessor.burnBasisPoints();
      const burnAmount = normalTokenFee.mul(burnBasis).div(BigNumber.from(10000));
      expectedBalance = normalTokenFee.sub(burnAmount);
      const newFlokiBalance = await flokiToken.balanceOf(burnAddress);
      expect(newFlokiBalance.gt(initialFlokiBalance)).to.be.true;
    }
    expect(balance.toString()).to.equal(expectedBalance.toString());
  });

  it("Should unlock ERC20 Token without vault key", async () => {
    const { vaultFactory, token1, token1Decimals, user0Address, lpProcessor } = await loadFixture(setupLocker);
    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: ethers.utils.parseUnits("50", token1Decimals),
        tokenAddress: token1.address,
        isLP: false,
      },
    ];

    const initialUserBalance = await token1.balanceOf(user0Address);
    let tx = await vaultFactory.createVaultWithoutKey(ethers.constants.AddressZero, user0Address, unlockTimestamp, fungibleTokens, [], [], false);
    await tx.wait();

    const events = await vaultFactory.queryFilter(vaultFactory.filters.VaultCreated(), tx.blockNumber);
    expect(events.length).to.eq(1);
    const vaultAddress = events[0].args.vault;

    const newBalance = await token1.balanceOf(user0Address);
    const vaultBalance = await token1.balanceOf(vaultAddress);
    const userBalanceDiff = initialUserBalance.sub(newBalance);
    expect(userBalanceDiff.eq(fungibleTokens[0].amount)).to.be.true;
    expect(vaultBalance.eq(fungibleTokens[0].amount)).to.be.true;

    // Attempt unlocking
    await time.setNextBlockTimestamp(unlockTimestamp + 1);
    const vault = MultiVault__factory.connect(vaultAddress, lpProcessor.signer);
    tx = await vault.unlock([]);
    await tx.wait();

    const finalUserBalance = await token1.balanceOf(user0Address);
    expect(finalUserBalance.eq(initialUserBalance)).to.be.true;
  });

  it("Should lock ERC20 Token with fee on transfers", async () => {
    const { token1, token1Decimals, vaultFactory, user0Address, paymentModule } = await loadFixture(setupLocker);
    const deadline = Math.floor(new Date().getTime() / 1000) + 100;

    let tx = await token1.approve(paymentModule.address, ethers.constants.MaxUint256);
    await tx.wait();

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: ethers.utils.parseUnits("50", token1Decimals),
        tokenAddress: token1.address,
        isLP: false,
      },
    ];

    const initialBalance = await token1.balanceOf(user0Address);

    tx = await vaultFactory.createVault(ethers.constants.AddressZero, user0Address, deadline, fungibleTokens, [], [], false, {
      value: ethers.utils.parseEther("100"),
    });
    await tx.wait();
    const balance = await token1.balanceOf(user0Address);
    expect(balance.lte(initialBalance)).to.be.true;
  });

  it("Should lock ERC20 Token with native token payment", async () => {
    const { vaultFactory, usdt, treasury, normalTokenFee, token1, token1Decimals, user0Address, lpProcessor } = await loadFixture(setupLocker);
    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: ethers.utils.parseUnits("50", token1Decimals),
        tokenAddress: token1.address,
        isLP: false,
      },
    ];

    const tx = await vaultFactory.createVault(ethers.constants.AddressZero, user0Address, unlockTimestamp, fungibleTokens, [], [], false);
    await tx.wait();
    const balance = await usdt.balanceOf(treasury);
    const floki = await lpProcessor.FLOKI();
    let expectedBalance = normalTokenFee;
    if (floki !== ethers.constants.AddressZero) {
      const burnBasis = await lpProcessor.burnBasisPoints();
      const burnAmount = normalTokenFee.mul(burnBasis).div(BigNumber.from(10000));
      expectedBalance = normalTokenFee.sub(burnAmount);
    }
    expect(balance.toString()).to.equal(expectedBalance.toString());
  });

  it("Should lock V2 LP Token", async () => {
    const {
      vaultFactory,
      paymentModule,
      lpProcessor,
      usdt,
      treasury,
      uniswapRouterV2,
      uniswapFactoryV2,
      token1,
      token1Decimals,
      token2,
      token2Decimals,
      user0,
      user0Address,
    } = await loadFixture(setupLocker);

    let amountA = ethers.utils.parseUnits("50", token1Decimals);
    let amountB = ethers.utils.parseUnits("100", token2Decimals);
    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;
    let tx = await token1.approve(uniswapRouterV2.address, amountA);
    await tx.wait();
    tx = await token2.approve(uniswapRouterV2.address, amountB);
    await tx.wait();
    tx = await uniswapRouterV2.addLiquidity(token1.address, token2.address, amountA, amountB, 0, 0, user0Address, unlockTimestamp);
    await tx.wait();
    const lpTokenAddress = await uniswapFactoryV2.getPair(token1.address, token2.address);
    const lpToken = new Contract(lpTokenAddress, V2_PAIR_ABI, user0);
    const lpBalance = await lpToken.balanceOf(user0Address);

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: lpBalance,
        tokenAddress: lpTokenAddress,
        isLP: true,
      },
    ];

    tx = await lpToken.approve(paymentModule.address, lpBalance);
    await tx.wait();
    tx = await vaultFactory.createVault(ethers.constants.AddressZero, user0Address, unlockTimestamp, fungibleTokens, [], [], false);
    await tx.wait();
    const balance = await lpToken.balanceOf(lpProcessor.address);
    const lpFee = lpBalance.mul(50).div(10000); // 0.5%
    expect(balance.toString()).to.equal(lpFee.toString());
  });

  it("Should lock V2 LP Token and liquidate", async () => {
    const {
      vaultFactory,
      paymentModule,
      lpProcessor,
      usdt,
      treasury,
      uniswapRouterV2,
      uniswapFactoryV2,
      token1,
      token1Decimals,
      token2,
      token2Decimals,
      user0,
      user0Address,
    } = await loadFixture(setupLocker);

    let amountA = ethers.utils.parseUnits("50", token1Decimals);
    let amountB = ethers.utils.parseUnits("100", token2Decimals);
    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;
    let tx = await token1.approve(uniswapRouterV2.address, amountA);
    await tx.wait();
    tx = await token2.approve(uniswapRouterV2.address, amountB);
    await tx.wait();
    tx = await uniswapRouterV2.addLiquidity(token1.address, token2.address, amountA, amountB, 0, 0, user0Address, unlockTimestamp);
    await tx.wait();
    const lpTokenAddress = await uniswapFactoryV2.getPair(token1.address, token2.address);
    const lpToken = new Contract(lpTokenAddress, V2_PAIR_ABI, user0);
    const lpBalance = await lpToken.balanceOf(user0Address);

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: lpBalance,
        tokenAddress: lpTokenAddress,
        isLP: true,
      },
    ];

    tx = await lpToken.approve(paymentModule.address, lpBalance);
    await tx.wait();
    tx = await vaultFactory.createVault(ethers.constants.AddressZero, user0Address, unlockTimestamp, fungibleTokens, [], [], false);
    await tx.wait();
    const balance = await lpToken.balanceOf(lpProcessor.address);
    const lpFee = lpBalance.mul(50).div(10000); // 0.5%
    expect(balance.toString()).to.equal(lpFee.toString());
    // Add liquidity to TOKEN1/WETH and TOKEN2/WETH so it can be liquidated

    // Perform upkeep
    const initialTreasuryBalance = await usdt.balanceOf(treasury);
    tx = await lpProcessor.performUpkeep([]);
    await tx.wait();

    const balanceLP = await lpToken.balanceOf(lpProcessor.address);
    const balance1 = await token1.balanceOf(lpProcessor.address);
    const balance2 = await token2.balanceOf(lpProcessor.address);
    // The LP Processor no longer should have the LP Tokens nor the unpaired tokens
    expect(balanceLP.toString()).to.equal("0");
    expect(balance1.toString()).to.equal("0");
    expect(balance2.toString()).to.equal("0");
    const treasuryBalance = await usdt.balanceOf(treasury);
    expect(treasuryBalance.gte(initialTreasuryBalance)).to.be.true;
  });

  it("Should burn FLOKI when liquidating LP Token", async () => {
    const {
      vaultFactory,
      paymentModule,
      lpProcessor,
      usdt,
      treasury,
      uniswapRouterV2,
      uniswapFactoryV2,
      token1,
      token1Decimals,
      token2,
      token2Decimals,
      user0,
      user0Address,
    } = await loadFixture(setupLocker);

    const floki = await lpProcessor.FLOKI();
    const flokiToken = IERC20Metadata__factory.connect(floki, lpProcessor.signer);

    let amountA = ethers.utils.parseUnits("50", token1Decimals);
    let amountB = ethers.utils.parseUnits("100", token2Decimals);
    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;
    let tx = await token1.approve(uniswapRouterV2.address, amountA);
    await tx.wait();
    tx = await token2.approve(uniswapRouterV2.address, amountB);
    await tx.wait();
    tx = await uniswapRouterV2.addLiquidity(token1.address, token2.address, amountA, amountB, 0, 0, user0Address, unlockTimestamp);
    await tx.wait();
    const lpTokenAddress = await uniswapFactoryV2.getPair(token1.address, token2.address);
    const lpToken = new Contract(lpTokenAddress, V2_PAIR_ABI, user0);
    const lpBalance = await lpToken.balanceOf(user0Address);

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: lpBalance,
        tokenAddress: lpTokenAddress,
        isLP: true,
      },
    ];

    tx = await lpToken.approve(paymentModule.address, lpBalance);
    await tx.wait();
    tx = await vaultFactory.createVault(ethers.constants.AddressZero, user0Address, unlockTimestamp, fungibleTokens, [], [], false);
    await tx.wait();
    const balance = await lpToken.balanceOf(lpProcessor.address);
    const lpFee = lpBalance.mul(50).div(10000); // 0.5%
    expect(balance.toString()).to.equal(lpFee.toString());
    // Add liquidity to TOKEN1/WETH and TOKEN2/WETH so it can be liquidated

    // Perform upkeep
    const burnAddress = await lpProcessor.BURN_ADDRESS();
    const burnFlokiBalance = await flokiToken.balanceOf(burnAddress);
    tx = await lpProcessor.performUpkeep([]);
    await tx.wait();

    const newBurnFlokiBalance = await flokiToken.balanceOf(burnAddress);
    expect(newBurnFlokiBalance.gt(burnFlokiBalance)).to.be.true;

    const balanceLP = await lpToken.balanceOf(lpProcessor.address);
    const balance1 = await token1.balanceOf(lpProcessor.address);
    const balance2 = await token2.balanceOf(lpProcessor.address);
    // The LP Processor no longer should have the LP Tokens nor the unpaired tokens
    expect(balanceLP.toString()).to.equal("0");
    expect(balance1.toString()).to.equal("0");
    expect(balance2.toString()).to.equal("0");
  });

  it("Should liquidate V2 Position for token with tax", async () => {
    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;
    const { vaultFactory, paymentModule, lpProcessor, usdt, treasury, uniswapRouterV2, uniswapFactoryV2, token1, token1Decimals, user0, user0Address } =
      await loadFixture(setupLocker);
    const { floki, flokiDecimals } = await loadFixture(setupFloki);
    user0.getBalance();
    // Approve the PaymentModule
    let tx = await floki.approve(paymentModule.address, ethers.utils.parseUnits("1000", flokiDecimals));
    await tx.wait();

    let amountA = ethers.utils.parseUnits("50", token1Decimals);
    let amountB = ethers.utils.parseUnits("100", flokiDecimals);
    tx = await token1.approve(uniswapRouterV2.address, ethers.utils.parseUnits("200", token1Decimals));
    await tx.wait();
    tx = await floki.approve(uniswapRouterV2.address, ethers.utils.parseUnits("400", flokiDecimals));
    await tx.wait();
    tx = await uniswapRouterV2.addLiquidity(token1.address, floki.address, amountA, amountB, 0, 0, user0Address, unlockTimestamp);
    await tx.wait();
    const lpTokenAddress = await uniswapFactoryV2.getPair(token1.address, floki.address);
    const lpToken = new Contract(lpTokenAddress, V2_PAIR_ABI, user0);
    const lpBalance = await lpToken.balanceOf(user0Address);

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: lpBalance,
        tokenAddress: lpTokenAddress,
        isLP: true,
      },
    ];

    tx = await lpToken.approve(paymentModule.address, lpBalance);
    await tx.wait();
    tx = await vaultFactory.createVault(ethers.constants.AddressZero, user0Address, unlockTimestamp, fungibleTokens, [], [], false);
    await tx.wait();
    const balance = await lpToken.balanceOf(lpProcessor.address);
    const lpFee = lpBalance.mul(50).div(10000); // 0.5%

    expect(balance.toString()).to.equal(lpFee.toString());
    // Add liquidity to TOKEN1/WETH and TOKEN2/WETH so it can be liquidated

    // Perform upkeep
    tx = await lpProcessor.performUpkeep([]);
    await tx.wait();

    const balanceLP = await lpToken.balanceOf(lpProcessor.address);
    const balance1 = await token1.balanceOf(lpProcessor.address);
    const balance2 = await floki.balanceOf(lpProcessor.address);
    // The LP Processor no longer should have the LP Tokens nor the unpaired tokens
    expect(balanceLP.toString()).to.equal("0");
    expect(balance1.toString()).to.equal("0");
    expect(balance2.toString()).to.equal("0");
    const treasuryBalance = await usdt.balanceOf(treasury);
    expect(treasuryBalance.gte("900000")).to.be.true;
  });

  it("Should lock V3 LP Token and liquidate", async () => {
    const { vaultFactory, paymentModule, v3Fee, lpProcessor, usdt, treasury, weth, uniswapNftV3, token3, user0Address, uniswapFactoryV3 } = await loadFixture(
      setupLocker,
    );

    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;
    let balanceToken = await token3.balanceOf(user0Address);
    console.log("balanceToken", balanceToken.toString());
    let tx = await token3.approve(uniswapNftV3.address, balanceToken);
    await tx.wait();

    console.log("uniswapFactoryV3", uniswapFactoryV3.address);
    console.log("weth", weth.address);

    const poolAddress = await uniswapFactoryV3.getPool(token3.address, weth.address, v3Fee);
    const pool = new Contract(poolAddress, UNISWAP_POOL_V3_ABI, weth.signer);
    const tick = await pool.tickSpacing();

    const [tickLower, tickUpper] = getMaxTickOfRange(tick);

    console.log("tickLower", tickLower.toString());

    tx = await uniswapNftV3.mint(
      {
        token0: token3.address,
        token1: weth.address,
        fee: v3Fee,
        tickLower,
        tickUpper,
        amount0Desired: balanceToken,
        amount1Desired: ethers.utils.parseEther("1"),
        amount0Min: 0,
        amount1Min: 0,
        recipient: user0Address,
        deadline: unlockTimestamp,
      },
      { value: ethers.utils.parseEther("1"), gasLimit: 8000000 },
    );
    await tx.wait();

    const tokenId = await uniswapNftV3.tokenOfOwnerByIndex(user0Address, 0);

    const nonFungibleTokens: NonFungibleTokenDepositStruct[] = [
      {
        tokenAddress: uniswapNftV3.address,
        tokenId: tokenId,
      },
    ];

    const initialToken3Balance = await token3.balanceOf(lpProcessor.address);
    const initialWethBalance = await weth.balanceOf(lpProcessor.address);

    tx = await uniswapNftV3.approve(paymentModule.address, tokenId);
    await tx.wait();
    tx = await vaultFactory.createVault(ethers.constants.AddressZero, user0Address, unlockTimestamp, [], nonFungibleTokens, [], false);
    await tx.wait();
    // User no longer should own the position
    let balance = await uniswapNftV3.balanceOf(user0Address);
    expect(balance.toString()).to.equal("0");
    balance = await token3.balanceOf(lpProcessor.address);
    const earnedToken3 = balance.sub(initialToken3Balance);
    expect(earnedToken3.gte("0")).to.be.true;
    balance = await weth.balanceOf(lpProcessor.address);
    const earnedWeth = balance.sub(initialWethBalance);
    expect(earnedWeth.gte("0")).to.be.true;

    const timestamp = await time.latest();
    await time.setNextBlockTimestamp(timestamp + 60 * 60);

    const initialUsdtBalance = await usdt.balanceOf(treasury);
    tx = await lpProcessor.performUpkeep([]);
    await tx.wait();
    tx = await lpProcessor.performUpkeep([]);
    await tx.wait();

    const balance1 = await token3.balanceOf(lpProcessor.address);
    const balance2 = await weth.balanceOf(lpProcessor.address);
    // The LP Processor no longer should have the unpaired tokens
    expect(balance1.eq(initialToken3Balance)).to.be.true;
    expect(balance2.eq(initialWethBalance)).to.be.true;
    const treasuryBalance = await usdt.balanceOf(treasury);
    const earnedUsdt = treasuryBalance.sub(initialUsdtBalance);
    expect(earnedUsdt.gt(BigNumber.from(0))).to.be.true;
  });

  it("Should liquidate with V3 SwapRouter", async () => {
    const { lpProcessor, uniswapNftV3, token3, user0Address, uniswapFactoryV3 } = await loadFixture(setupLocker);
    const balance = await token3.balanceOf(user0Address);
    const decimals = await token3.decimals();
    console.log("balance", balance.toString());
    let tx = await lpProcessor.addTokenForSwapping({
      amount: ethers.utils.parseUnits("1", decimals),
      isV2: false,
      referrer: ethers.constants.AddressZero,
      routerFactory: uniswapFactoryV3.address,
      tokenAddress: token3.address,
      v3PoolFee: "3000",
      vault: user0Address,
    });
    await tx.wait();

    await time.increase(5000);

    tx = await lpProcessor.performUpkeep([]);
    await tx.wait();
  });

  it("Should burn USDT", async () => {
    const { token1, vaultFactory, treasury, user0Address, usdt, normalTokenFee, lpProcessor } = await loadFixture(setupLocker);
    const unlockTimestamp = Math.floor(new Date().getTime() / 1000) + 100;

    const fungibleTokens: FungibleTokenDepositStruct[] = [
      {
        amount: ethers.utils.parseUnits("50", 6),
        tokenAddress: token1.address,
        isLP: false,
      },
    ];

    const floki = await lpProcessor.FLOKI();
    const flokiToken = IERC20Metadata__factory.connect(floki, lpProcessor.signer);
    const burnAddress = await lpProcessor.BURN_ADDRESS();
    const initialFlokiBalance = await flokiToken.balanceOf(burnAddress);

    const tx = await vaultFactory.createVault(ethers.constants.AddressZero, user0Address, unlockTimestamp, fungibleTokens, [], [], false);
    await tx.wait();
    const balance = await usdt.balanceOf(treasury);
    let expectedBalance = normalTokenFee;
    if (floki !== ethers.constants.AddressZero) {
      const burnBasis = await lpProcessor.burnBasisPoints();
      const burnAmount = normalTokenFee.mul(burnBasis).div(BigNumber.from(10000));
      expectedBalance = normalTokenFee.sub(burnAmount);
      const newFlokiBalance = await flokiToken.balanceOf(burnAddress);
      expect(newFlokiBalance.gt(initialFlokiBalance)).to.be.true;
    }
    expect(balance.toString()).to.equal(expectedBalance.toString());
  });
});
