import { Contract, ethers } from "ethers";
import { DeployFunction } from "hardhat-deploy/dist/types";
import { IERC20Metadata__factory, INonfungiblePositionManager__factory, ISwapRouter__factory, IUniswapV2Router02__factory } from "../../src/types";
import { FeesStruct, LiquidityPoolDetailsStruct, LockLPDetailsStruct, RegisterErc20InputStruct } from "../../src/types/ITokenLauncherERC20";
import { CHAINS } from "../../tasks/config";
import { getMaxTickOfRange, UNISWAP_FACTORY_V3_ABI, UNISWAP_POOL_V3_ABI } from "../../test/helpers";

const emptyFees: FeesStruct = {
  burn: { onlyOnSwaps: false, percentage: 0 },
  buyback: { onlyOnSwaps: false, percentage: 0 },
  reflection: { onlyOnSwaps: false, percentage: 0 },
  transferFee: { onlyOnSwaps: false, percentage: 0 },
};
const emptyLpDetails: LiquidityPoolDetailsStruct = {
  amountPairedToken: 0,
  amountSourceToken: 0,
  pairedToken: ethers.constants.AddressZero,
  routerAddress: ethers.constants.AddressZero,
};
const emptyLockDetails: LockLPDetailsStruct = {
  beneficiary: ethers.constants.AddressZero,
  isVesting: false,
  lockLPTokenPercentage: 0,
  unlockTimestamp: 0,
};

const erc20Input: RegisterErc20InputStruct = {
  decimals: 18,
  initialSupply: "1000000",
  maxSupply: "10000000",
  name: "My Token",
  symbol: "MTK",
  owner: ethers.constants.AddressZero,
  referrer: ethers.constants.AddressZero,
  treasury: ethers.constants.AddressZero,
  fees: emptyFees,
  liquidityPoolDetails: emptyLpDetails,
  lockLPDetails: emptyLockDetails,
  paymentMethod: 1,
};

const deploy: DeployFunction = async hre => {
  console.log("Acquiring Faucets...");
  const { deployer } = await hre.getNamedAccounts();
  const chainId = await hre.getChainId();

  const signer = await hre.ethers.getSigner(deployer);
  if (chainId !== "1337") return;
  // Purchase USDT and send to everyone

  const addresses = [
    "0x555485B0E0fE511A40D5D02CB39CD383219016f1", // Matheus
    "0x78C4f5CEF16333804394fE736fC5868351968Fd7", // FlowKey
    "0xa1198aA72Fbc54441585425c7bEb8b266ddFB951", // B
    "0x2cc848EA4C5313Fe5a264D12c7c2181f14f0A5E7", // Andrey
    "0x5BA9e392Baf5D082d968E1BFA945F99e54BF8123", // Eagle
    "0xdeb9E55E0F20bC59029271372ECea50E67182A3A", // Alisson
    "0x8d836A3D42E1A5B770F1A3F91ad78f33650a1a72", // Nikone
    "0x18757C4Cd0d5DabAF86bC979Bac238cBEcBE964c", // Nikone
    deployer,
  ];

  const depEthBalance = await signer.getBalance();
  console.log("depEthBalance", depEthBalance);

  // Send ETH
  const minEth = ethers.utils.parseEther("100");
  for (let i = 0; i < addresses.length; i++) {
    const balance = await hre.ethers.provider.getBalance(addresses[i]);
    console.log("Balance", balance.toString());
    if (balance.lt(minEth)) {
      console.log(addresses[i], "Sending ETH to", addresses[i]);
      const tx = await signer.sendTransaction({
        to: addresses[i],
        value: ethers.utils.parseEther("100"),
      });
      await tx.wait();
      console.log("Sent ETH to", addresses[i]);
    }
  }

  const uniswapRouterV2 = IUniswapV2Router02__factory.connect(CHAINS[chainId].ROUTER_ADDRESS, signer);
  const uniswapRouterV3 = ISwapRouter__factory.connect(CHAINS[chainId].V3_ROUTER_ADDRESS, uniswapRouterV2.signer);
  const uniswapNftV3 = INonfungiblePositionManager__factory.connect("0xC36442b4a4522E871399CD717aBDD847Ab11FE88", uniswapRouterV2.signer);
  const uniswapFactoryV3 = new Contract("0x1F98431c8aD98523631AE4a59f267346ea31F984", UNISWAP_FACTORY_V3_ABI, uniswapRouterV2.signer);
  const wethAddress = await uniswapRouterV2.WETH();

  const tokensForFaucet = [
    {
      address: CHAINS[chainId].USDT_TOKEN,
      minAmount: 500,
      slippage: 3, // 0,3%
      isV3: false,
    },
    {
      address: CHAINS[chainId].FLOKI_ADDRESS,
      minAmount: 1000000,
      slippage: 40, // 4%
      isV3: false,
    },
    {
      address: CHAINS[chainId].TEST_ERC20_FOR_V3,
      minAmount: 10,
      slippage: 3, // 4%
      isV3: true,
    },
  ];

  for (let i = 0; i < tokensForFaucet.length; i++) {
    const token = tokensForFaucet[i];
    const tokenContract = IERC20Metadata__factory.connect(token.address, signer);
    const decimals = await tokenContract.decimals();
    const minAmount = ethers.utils.parseUnits(token.minAmount.toString(), decimals);
    const amount = ethers.utils.parseUnits((token.minAmount * 100).toString(), decimals);
    const depBalance = await tokenContract.balanceOf(deployer);
    const requiredAmount = amount
      .mul(addresses.length)
      .mul(1000 + token.slippage)
      .div(1000);

    // Buy Tokens for "disperse" wallet if needed
    if (token.isV3) {
      if (depBalance.lt(requiredAmount)) {
        console.log("Buying Token with V3 Router");
        const deadline = Math.floor(new Date().getTime() / 1000) + 100;
        let tx = await uniswapRouterV3.exactInputSingle(
          {
            amountIn: ethers.utils.parseEther("10"),
            amountOutMinimum: 0,
            sqrtPriceLimitX96: 0,
            deadline: deadline,
            fee: 3000,
            recipient: deployer,
            tokenIn: wethAddress,
            tokenOut: token.address,
          },
          {
            value: ethers.utils.parseEther("10"),
          },
        );
        await tx.wait();
      }

      console.log("Minting V3 Position");
      const fee = "3000";
      const poolAddress = await uniswapFactoryV3.getPool(token.address, wethAddress, fee);
      console.log("poolAddress", poolAddress);
      const pool = new Contract(poolAddress, UNISWAP_POOL_V3_ABI, uniswapFactoryV3.signer);
      const tick = await pool.tickSpacing();
      console.log("tick", tick);
      const [tickLower, tickUpper] = getMaxTickOfRange(tick);

      const tx = await tokenContract.approve(uniswapNftV3.address, ethers.utils.parseUnits("100000", decimals));
      await tx.wait();
      console.log("Approved V3 Manager");

      // Mint V3 Positions if required
      const positionsWanted = 2;
      for (let j = 0; j < addresses.length; j++) {
        const balance = await uniswapNftV3.balanceOf(addresses[j]);
        const positionRequired = positionsWanted - balance.toNumber();
        for (let k = 0; k < positionRequired; k++) {
          const tx = await uniswapNftV3.mint(
            {
              token0: token.address,
              token1: wethAddress,
              fee,
              tickLower,
              tickUpper,
              amount0Desired: minAmount,
              amount1Desired: ethers.utils.parseEther("0.001"),
              amount0Min: 0,
              amount1Min: 0,
              recipient: addresses[j],
              deadline: Math.floor(new Date().getTime() / 1000) + 100,
            },
            { value: ethers.utils.parseEther("0.001"), gasLimit: 8000000 },
          );
          await tx.wait();
          console.log(`Minted V3 LP Token ${k} for ${addresses[j]}`);
        }
        const nftBalance = await uniswapNftV3.balanceOf(addresses[j]);
        for (let index = 0; index < nftBalance.toNumber(); index++) {
          const tokenId = await uniswapNftV3.tokenOfOwnerByIndex(addresses[j], index);
          console.log("tokenId", tokenId.toString());
        }
      }
    } else {
      if (depBalance.lt(requiredAmount)) {
        console.log("Buying Token with V2 Router");

        const path = [wethAddress, token.address];
        const amounts = await uniswapRouterV2.getAmountsIn(requiredAmount, path);
        const value = amounts[0].mul(1000 + token.slippage).div(1000);
        const deadline = Math.floor(new Date().getTime() / 1000) + 100;
        let tx = await uniswapRouterV2.swapExactETHForTokens(0, path, deployer, deadline, {
          value,
        });
        await tx.wait();
      }
      for (let j = 0; j < addresses.length; j++) {
        const balance = await tokenContract.balanceOf(addresses[j]);
        if (balance.lt(minAmount)) {
          console.log("Sending tokens to", addresses[j]);
          const tx = await tokenContract.transfer(addresses[j], amount);
          await tx.wait();
          console.log("Sent tokens to", addresses[j]);
        }
      }
    }
  }
};

deploy.tags = ["Faucet"];

export default deploy;
