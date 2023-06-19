import { resolve } from "path";

import { config as dotenvConfig } from "dotenv";
import hardhatConfig, { chainIds } from "./hardhat.config";

dotenvConfig({ path: resolve(__dirname, "./.env") });

if (hardhatConfig.networks?.hardhat) {
  hardhatConfig.networks.hardhat = {
    chainId: chainIds.hardhat,
    forking: {
      url: `https://bsc-dataseed.binance.org/`,
      blockNumber: 29039845,
    },
  };
}

export default hardhatConfig;
