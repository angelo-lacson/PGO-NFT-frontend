import { task } from "hardhat/config";
import { VaultFactory__factory, IERC20Metadata__factory, ERC721Enumerable__factory } from "../../src/types";
import { BigNumber, ethers } from "ethers";
import { FungibleTokenDepositStruct, NonFungibleTokenDepositStruct } from "../../src/types/IPaymentModule";

task("create-vault", "Create a vault").setAction(async (taskArgs, hre) => {
  const privateKey = process.env.DEPLOYER_PRIV_KEY || "";
  const userAddress = process.env.TREASURY_ADDRESS || "";
  const usdt = process.env.USDT_TOKEN || "";
  const randomErc20Token = process.env.RANDOM_ERC20_TOKEN || "";
  // const nftContractAddress = process.env.NFT_CONTRACT || "";
  const paymentModuleAddress = process.env.PAYMENT_MODULE || "";
  const vaultFactoryAddress = process.env.VAULT_FACTORY || "";
  const jsonProviderUrl = process.env.JSON_RPC_URL || "";

  const VaultFactory: VaultFactory__factory = <VaultFactory__factory>(
    await hre.ethers.getContractFactory("VaultFactory")
  );
  const vaultFactory = VaultFactory.attach(vaultFactoryAddress);

  const provider = new ethers.providers.JsonRpcProvider(jsonProviderUrl);
  const wallet = new hre.ethers.Wallet(privateKey, provider);
  // const nftContract = ERC721Enumerable__factory.connect(nftContractAddress, wallet);
  const linkContract = IERC20Metadata__factory.connect(randomErc20Token, wallet);
  const usdtContract = IERC20Metadata__factory.connect(usdt, wallet);

  const linkToLock = 0.01;
  const linkDecimals = await linkContract.decimals();
  console.log("linkDecimals", linkDecimals);
  const linkAmount = BigNumber.from((linkToLock * 10 ** linkDecimals).toString());

  // approve nft
  // console.log("Approving nfts...");
  // const tokenId =  BigNumber.from(0);
  // const approvedFor = await nftContract.getApproved(tokenId);
  // if (approvedFor !== paymentModuleAddress) {
  //   const tx = await nftContract.approve(paymentModuleAddress, tokenId);
  //   await tx.wait();
  // }

  // approve link
  console.log("Approving TOKEN...");
  let allowed = await linkContract.allowance(userAddress, paymentModuleAddress);
  if (allowed.lt(linkAmount)) {
    const tx = await linkContract.approve(paymentModuleAddress, linkAmount);
    await tx.wait();
  }

  // approve usdt
  const usdtFee = 0.15;
  const usdtDecimals = await usdtContract.decimals();
  const usdtAmount = BigNumber.from((usdtFee * 10 ** usdtDecimals).toString());

  console.log("Approving USDT...");
  allowed = await usdtContract.allowance(userAddress, paymentModuleAddress);
  if (allowed.lt(usdtAmount)) {
    const tx = await usdtContract.approve(paymentModuleAddress, usdtAmount);
    await tx.wait();
  }

  console.log("Tokens Approved");
  const now = new Date();
  const fiveMinutesFromNow = new Date(now.getTime() + 5 * 60 * 1000);
  const referrer = hre.ethers.constants.AddressZero;
  const beneficiary = userAddress;
  const unlockTimestamp = Math.floor(fiveMinutesFromNow.getTime() / 1000);
  console.log("unlockTimestamp", unlockTimestamp);
  const fungibleTokens: FungibleTokenDepositStruct[] = [
    {
      amount: linkAmount,
      tokenAddress: randomErc20Token,
      isLP: false,
    },
  ];
  const nfts: NonFungibleTokenDepositStruct[] = [];
  const tx = await vaultFactory.createVault(referrer, beneficiary, unlockTimestamp, fungibleTokens, nfts, [], false, {
    gasLimit: 10000000,
  });
  await tx.wait();

  console.log(`Created a Vault`);
});
