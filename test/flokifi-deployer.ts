import { expect } from "chai";
import { loadFixture } from "ethereum-waffle";
import { BigNumber } from "ethers";
import { ethers } from "hardhat";
import { FlokiFiDeployer__factory, IERC20Metadata__factory } from "../src/types";
import { CHAINS } from "../tasks/config";
import { setupBurnBot } from "./fixtures/setupBurnBot";
import { getForkedChainId } from "./fixtures/setupLocker";

describe("FlokiFi Deployer", function () {
  it("Should deploy contracts", async () => {
    const FlokiFiDeployer = <FlokiFiDeployer__factory>await ethers.getContractFactory("FlokiFiDeployer");
    let flokifiDeployer = await FlokiFiDeployer.deploy({ gasLimit: 8000000 });
    await flokifiDeployer.deployed();

    console.log("Deployed FlokiFi Deployer at: ", flokifiDeployer.address);

    const chainId = await getForkedChainId();
    const usdt = IERC20Metadata__factory.connect(CHAINS[chainId].USDT_TOKEN, ethers.provider.getSigner(0));
    const usdtDecimals = await usdt.decimals();
    const flokiAddress = CHAINS[chainId].FLOKI_ADDRESS || "";
    const tokenPrice = ethers.utils.parseUnits("50", usdtDecimals);
    const nftTokenPrice = ethers.utils.parseUnits("100", usdtDecimals);
    const multiTokenPrice = ethers.utils.parseUnits("100", usdtDecimals);
    const vestedTokenPrice = ethers.utils.parseUnits("100", usdtDecimals);

    const treasury = await ethers.provider.getSigner(5).getAddress();

    const salt = 100;

    const bytecode = await flokifiDeployer.getPriceOracleManagerBytecode({ gasLimit: 8000000 });
    const expectedAddress = await flokifiDeployer.getAddress(bytecode, salt);

    console.log("expectedAddress", expectedAddress);

    expect(flokifiDeployer.deployPriceOracleManager(salt))
      .to.emit(flokifiDeployer, "PriceOracleManagerDeployed")
      .withArgs(expectedAddress);
    // const txa = await flokifiDeployer.deploy(bytecode, salt);
    // const receipt = await txa.wait();

    // console.log(receipt);

    // const tx = await flokifiDeployer.deployPriceOracleManager(salt);

    // const tx = await flokifiDeployer.deployEntireSetup({
    //   flokiAddress,
    //   discountNFTAddresses: [],
    //   lpTokenBasisPoints: ethers.BigNumber.from("50"), // LP token basis point
    //   tokenPrice,
    //   nftTokenPrice,
    //   multiTokenPrice,
    //   vestedTokenPrice,
    //   routerAddressForFloki: CHAINS[chainId].ROUTER_ADDRESS,
    //   usdtAddress: CHAINS[chainId].USDT_TOKEN,
    //   treasuryAddress: treasury,
    //   name: "Vault Key",
    //   symbol: "VK",
    //   tokenURI: "",
    //   maxTokens: BigNumber.from("100"),
    //   sellDelay: BigNumber.from("0"),
    //   salt: BigNumber.from("100"),
    // });

    // const receipt = await tx.wait();
    // console.log(receipt);
  });
});
