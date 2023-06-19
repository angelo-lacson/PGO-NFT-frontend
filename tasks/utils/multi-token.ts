import { task } from "hardhat/config";
import { GameItems__factory, GameItems } from "../../src/types";

task("deploy-multi-token", "Deploy multi token").setAction(async (taskArgs, hre) => {
  const GameItems: GameItems__factory = <GameItems__factory>(
    await hre.ethers.getContractFactory("GameItems")
  );
  const gameItems: GameItems = await GameItems.deploy();

  await gameItems.deployed();

  console.log(`GameItems: ${gameItems.address}`);
});
