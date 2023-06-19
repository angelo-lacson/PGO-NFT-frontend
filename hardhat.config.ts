import "hardhat-deploy";
import "hardhat-deploy-ethers";
import "@nomiclabs/hardhat-etherscan";
import "@nomiclabs/hardhat-waffle";
import "@typechain/hardhat";
import "hardhat-gas-reporter";
import "solidity-coverage";

import { resolve } from "path";

import { config as dotenvConfig } from "dotenv";
import { HardhatUserConfig } from "hardhat/config";
import { ChainConfig, CHAINS } from "./tasks/config";

dotenvConfig({ path: resolve(__dirname, "./.env") });

export const chainIds = {
  // Dev
  hardhat: 31337,

  // Test
  goerli: 5,
  okcTest: 65,
  confluxTest: 71,
  bscTest: 97,
  velasTest: 111,
  hecoTest: 256,
  kucoinTest: 322,
  cronosTest: 338,
  pulseTest: 941,
  ftmTest: 4002,
  avaxTest: 43113,
  maticTest: 80001,

  // Production
  eth: 1,
  optimism: 10,
  cronos: 25,
  bsc: 56,
  okx: 66,
  velas: 106,
  heco: 128,
  matic: 137,
  ftm: 250,
  kucoin: 321,
  pulse: 369,
  conflux: 1030,
  doge: 2000,
  evmos: 9001,
  avax: 43114,
  arbitrum: 42161,
};

const getAccounts = (key: keyof ChainConfig) => {
  const ids = Object.keys(CHAINS);
  const accounts: Record<string, string> = {};
  for (let i = 0; i < ids.length; i++) {
    const chainId = ids[i];
    if (chainId in CHAINS) {
      const account = CHAINS[chainId][key];
      if (account) accounts[chainId] = account.toString();
    }
  }
  return accounts;
};

const deployerKey: string = process.env.DEPLOYER_PRIV_KEY || "";
const deployerAddress: string = process.env.DEPLOYER_ADDRESS || "";
const privateKey: string = process.env.PRIV_KEY || "";

const config: HardhatUserConfig = {
  defaultNetwork: "hardhat",
  gasReporter: {
    currency: "USD",
    enabled: true,
    excludeContracts: [],
    src: "./contracts",
  },
  namedAccounts: {
    deployer: {
      default: deployerAddress,
      5: 0,
    },
    treasury: getAccounts("TREASURY_ADDRESS"),
    routerAddress: getAccounts("ROUTER_ADDRESS"),
    flokiToken: getAccounts("FLOKI_ADDRESS"),
    stakingToken: getAccounts("STAKING_TOKEN"),
    usdToken: getAccounts("USDT_TOKEN"),
  },
  networks: {
    hardhat: {
      chainId: chainIds.hardhat,
      allowBlocksWithSameTimestamp: false,
      gas: 8000000,
      forking: {
        url: "https://rpc.ankr.com/eth",
        blockNumber: 16596744,
      },
      mining: {
        auto: true,
        interval: 0,
      },
    },
    eth: {
      accounts: [deployerKey],
      chainId: chainIds["eth"],
      url: `https://eth.public-rpc.com`,
      verify: {
        etherscan: {
          apiKey: process.env.ETH_API_KEY || "",
        },
      },
    },
    goerli: {
      accounts: [privateKey],
      chainId: chainIds["goerli"],
      url: `https://rpc.ankr.com/eth_goerli`,
      verify: {
        etherscan: {
          apiKey: process.env.ETH_API_KEY || "",
        },
      },
    },
    bsc: {
      accounts: [deployerKey],
      chainId: chainIds["bsc"],
      url: "https://bsc-dataseed.binance.org/",
      verify: {
        etherscan: {
          apiKey: process.env.BSCSCAN_API_KEY || "",
        },
      },
    },
    polygon: {
      accounts: [deployerKey],
      chainId: chainIds["matic"],
      url: "https://polygon-rpc.com/",
      verify: {
        etherscan: {
          apiKey: process.env.POLYGON_API_KEY || "",
        },
      },
    },
    avax: {
      accounts: [deployerKey],
      chainId: chainIds["avax"],
      url: "https://avalanche.public-rpc.com",
      verify: {
        etherscan: {
          apiKey: process.env.AVAX_API_KEY || "",
        },
      },
    },
    kcc: {
      accounts: [deployerKey],
      chainId: chainIds["kucoin"],
      url: `https://rpc-mainnet.kcc.network`,
      verify: {
        etherscan: {
          apiUrl: "https://scan.kcc.io",
        },
      },
    },
    kccTest: {
      accounts: [deployerKey],
      chainId: chainIds["kucoinTest"],
      url: `https://rpc-testnet.kcc.network`,
    },
    okc: {
      accounts: [deployerKey],
      chainId: chainIds["okx"],
      url: `https://exchainrpc.okex.org`,
      // OKC DOESN'T HAVE A STANDARD EXPLORER, NEED TO VERIFY MANUALLY
    },
    okcTest: {
      accounts: [deployerKey],
      chainId: chainIds["okcTest"],
      url: `https://exchaintestrpc.okex.org`,
    },
    ftm: {
      accounts: [deployerKey],
      chainId: chainIds["ftm"],
      url: `https://rpc.ftm.tools/`,
      verify: {
        etherscan: {
          apiKey: process.env.FTM_API_KEY || "",
          apiUrl: "https://api.ftmscan.com",
        },
      },
    },
    doge: {
      accounts: [deployerKey],
      chainId: chainIds["doge"],
      url: `https://rpc01.dogechain.dog`,
      verify: {
        etherscan: {
          apiUrl: "https://explorer.dogechain.dog",
        },
      },
    },
    arbitrum: {
      accounts: [deployerKey],
      chainId: chainIds["arbitrum"],
      url: `https://arb1.arbitrum.io/rpc`,
      verify: {
        etherscan: {
          apiKey: process.env.ARBITRUM_API_KEY || "",
          apiUrl: "https://api.arbiscan.io",
        },
      },
    },
    optimism: {
      accounts: [deployerKey],
      chainId: chainIds["optimism"],
      url: `https://rpc.ankr.com/optimism`,
      verify: {
        etherscan: {
          apiKey: process.env.OPTIMISM_API_KEY || "",
          apiUrl: "https://api-optimistic.etherscan.io",
        },
      },
    },
    cronos: {
      accounts: [deployerKey],
      chainId: chainIds["cronos"],
      url: `https://evm.cronos.org`,
      verify: {
        etherscan: {
          apiKey: process.env.CRONOS_API_KEY || "",
          apiUrl: "https://api.cronoscan.com",
        },
      },
    },
    evmos: {
      accounts: [deployerKey],
      chainId: chainIds["evmos"],
      url: `https://eth.bd.evmos.org:8545`,
      verify: {
        etherscan: {
          // apiKey: process.env.EVMOS_API_KEY || "", // NEW EXPLORER UNDER DEVELOPMENT
          apiUrl: "https://blockscout.evmos.org",
        },
      },
    },
  },
  paths: {
    artifacts: "./artifacts",
    cache: "./cache",
    sources: "./contracts",
    tests: "./test",
  },
  solidity: {
    version: "0.8.4",
    settings: {
      metadata: {
        // Not including the metadata hash
        // https://github.com/paulrberg/solidity-template/issues/31
        bytecodeHash: "none",
      },
      // Disable the optimizer when debugging
      // https://hardhat.org/hardhat-network/#solidity-optimizer-support
      optimizer: {
        enabled: true,
        runs: 800,
      },
    },
  },
  typechain: {
    outDir: "src/types",
    target: "ethers-v5",
  },
  etherscan: {
    apiKey: {
      eth: process.env.ETH_API_KEY || "",
      optimism: process.env.OPTIMISM_API_KEY || "",
      bsc: process.env.BSCSCAN_API_KEY || "",
      arbitrum: process.env.ARBITRUM_API_KEY || "",
      avax: process.env.AVAX_API_KEY || "",
      ftm: process.env.FTM_API_KEY || "",
      goerli: process.env.ETH_API_KEY || "",
    },
    customChains: [
      {
        chainId: chainIds["arbitrum"],
        network: "arbitrum",
        urls: {
          apiURL: "https://api.arbiscan.io/api",
          browserURL: "https://arbiscan.io",
        },
      },
      {
        chainId: chainIds["optimism"],
        network: "optimism",
        urls: {
          apiURL: "https://api-optimistic.etherscan.io/api",
          browserURL: "https://optimistic.etherscan.io",
        },
      },
      {
        chainId: chainIds["bsc"],
        network: "bsc",
        urls: {
          apiURL: "https://api.bscscan.com/api",
          browserURL: "https://bscscan.com",
        },
      },
      {
        chainId: chainIds["matic"],
        network: "polygon",
        urls: {
          apiURL: "https://api.polygonscan.com/api",
          browserURL: "https://polygonscan.com",
        },
      },
      {
        chainId: chainIds["avax"],
        network: "avax",
        urls: {
          apiURL: "https://api.snowtrace.io/api",
          browserURL: "https://snowtrace.io",
        },
      },
      {
        chainId: chainIds["cronos"],
        network: "cronos",
        urls: {
          apiURL: "https://api.cronoscan.com/api",
          browserURL: "https://cronoscan.com",
        },
      },
      {
        chainId: chainIds["ftm"],
        network: "ftm",
        urls: {
          apiURL: "https://api.ftmscan.com/api",
          browserURL: "https://ftmscan.com",
        },
      },
      {
        chainId: chainIds["kucoin"],
        network: "kcc",
        urls: {
          apiURL: "https://scan.kcc.io/api",
          browserURL: "https://scan.kcc.io",
          // apiURL: "https://api.explorer.kcc.io/vipapi/kcs/contract/submitContractCode?apikey=InBtDcypoCVSNwITVohM",
          // browserURL: "https://explorer.kcc.io"
        },
      },
      // blockscout based
      {
        chainId: chainIds["evmos"],
        network: "evmos",
        urls: {
          apiURL: "https://evm.evmos.org/api",
          browserURL: "https://evm.evmos.org",
        },
      },
      {
        chainId: chainIds["doge"],
        network: "doge",
        urls: {
          apiURL: "https://explorer.dogmoney.money/api",
          browserURL: "https://explorer.dogmoney.money",
        },
      },
      {
        chainId: chainIds["goerli"],
        network: "goerli",
        urls: {
          apiURL: "https://api-goerli.etherscan.io/api",
          browserURL: "https://goerli.etherscan.io",
        },
      },
    ],
  },
};

export default config;
