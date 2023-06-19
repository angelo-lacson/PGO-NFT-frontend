import { BigNumber } from "ethers";
import { task } from "hardhat/config";
import { GameItems__factory, GameItems } from "../../src/types";

task("mint-multi-token", "Mint multi token").setAction(async (taskArgs, hre) => {
  const GameItems: GameItems__factory = <GameItems__factory>await hre.ethers.getContractFactory("GameItems");
  const gameItems: GameItems = await GameItems.attach("0xa3D367223561296eC0A06aC2D3b216543A9ddC1E");

  // const eligibleWallets = [
  //     "0x6f38c3F0c0f15E6f7395Bf9F739BfF841a097cb6", "0x78C4f5CEF16333804394fE736fC5868351968Fd7","0xbB616B0b809b4D0718E4ed35b1793436dcB6f9CD","0xcD99dAe2faE877aE1de01a04D3f5eD53Ff25ed4F","0xBEf8370ca1f3a93CCD6D7ffdC1d93fcF84E2732b","0x308da792a0b9c332d5254bb2afb78640d363e2d1","0xdd6162df509A6f5788915BA92CA80Bd9E1587fF7","0xd13183dCA8DD268e076a1D64E50704f271339aB0","0xbb6B109F3B79B82aAFa9e2808770C957faDb0934","0x5BA9e392Baf5D082d968E1BFA945F99e54BF8123","0x987F665Dc69e1670D6a800147Fb9DC93fcE342a5","0xa1198aA72Fbc54441585425c7bEb8b266ddFB951"
  // ];

  const eligibleWallets = [
    "0xa1198aA72Fbc54441585425c7bEb8b266ddFB951",
    "0x78C4f5CEF16333804394fE736fC5868351968Fd7",
    "0x308DA792A0b9c332D5254bB2afB78640d363e2d1",
    "0x5BA9e392Baf5D082d968E1BFA945F99e54BF8123",
  ];

  const baseNonce = gameItems.provider.getTransactionCount(gameItems.signer.getAddress());
  let nonceOffset = 0;
  const getNonce = () => {
    return baseNonce.then(nonce => nonce + nonceOffset++);
  };

  let balance = await gameItems.balanceOf(eligibleWallets[3], 1);
  console.log("balance", balance.toString());
  balance = await gameItems.balanceOf(eligibleWallets[3], 2);
  console.log("balance", balance.toString());
  balance = await gameItems.balanceOf(eligibleWallets[3], 3);
  console.log("balance", balance.toString());

  for (let i = 0; i < eligibleWallets.length; i++) {
    const wallet = eligibleWallets[i];
    try {
      const tx1 = await gameItems.mint(wallet, 1, 10000, [], { nonce: getNonce() });
      await tx1.wait();
      const tx2 = await gameItems.mint(wallet, 2, 10000, [], { nonce: getNonce() });
      await tx2.wait();
      const tx3 = await gameItems.mint(wallet, 3, 10000, [], { nonce: getNonce() });
      await tx3.wait();
      const tx4 = await gameItems.mint(
        wallet,
        BigNumber.from("9574517451473547351413511483514384735147351438447385147315146854"),
        10000,
        [],
        { nonce: getNonce() },
      );
      await tx4.wait();
    } catch (error) {
      console.log("Failed for", wallet);
      console.log(error);
    }
  }

  console.log(`GameItems: ${gameItems.address}`);
});
