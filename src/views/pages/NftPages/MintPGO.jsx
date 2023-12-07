import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import SiteFooter from "../../../components/footer/SiteFooter";
import SiteHeader from "../../../components/header/SiteHeader";
import pengolinMintContract from "../../../contract/pgomint.json";
import { ethers } from "ethers";

let rejected = false;

const MintPGO = (props) => {
  const [amount, setAmount] = useState("");
  const [pgoPrice, setPgoPrice] = useState("");

  const [chainId, setChainId] = useState("");
  const [status, setStatus] = useState(props.status);
  const [loading, setLoading] = useState(false);

  const getPgoPrice = () => {
    const { ethereum } = window;
    if (ethereum) {
      const provider = new ethers.providers.Web3Provider(ethereum);
      const mintContract = new ethers.Contract(
        pengolinMintContract.address,
        pengolinMintContract.abi,
        provider
      );
      mintContract
        .tokenPrice()
        .then((res) => {
          console.log(res);
          setPgoPrice(res);
        })
        .catch((err) => {
          console.log(err);
        });
    }
  };

  const connectWalllet = async () => {
    if (props.status === "notConnected") {
      if (props.connect && props.switchChain) {
        try {
          await props.connect();
          if (props.networks[props.info.chain] == "0x61") {
            await props.switchToBscTestnet();
            return;
          }
          if (props.networks[props.info.chain] == "0x38") {
            await props.switchToBscMainnet();
            return;
          }
          await props.switchChain(props.networks[props.info.chain]);
        } catch (error) {
          console.log(error);
          rejected = true;
          toast.error(
            <div>
              <span>{"Connect Wallet to Mint!"}</span>
            </div>,
            { position: toast.POSITION.TOP_RIGHT }
          );
        }
      }
    }
  };

  const mint = () => {
    const { ethereum } = window;
    try {
      if (ethereum && props.account) {
        const provider = new ethers.providers.Web3Provider(ethereum);
        const signer = provider.getSigner();
        const mintContract = new ethers.Contract(
          pengolinMintContract.address,
          pengolinMintContract.abi,
          signer
        );
        const amountValue = ethers.utils.parseEther(amount.toString(), 18);
        setLoading(true);
        mintContract
          .mint(amountValue, {
            value: ethers.utils.parseEther(
              (pgoPrice * 1e-18 * amount).toString()
            ),
          })
          .then((res) => {
            setAmount("");
            toast.success(
              <div>
                <span>{`You minted ${amount} PGO successfully!`}</span>
              </div>,
              { position: toast.POSITION.TOP_RIGHT }
            );
          })
          .catch(fetchError)
          .finally(() => {
            setLoading(false);
          });
      }
    } catch (error) {
      fetchError(error);
      setLoading(false);
    }
  };

  useEffect(() => {
    setStatus(props.status);
    setChainId(props.chainId);
    if (rejected) {
      return;
    }
    connectWalllet();
    if (props.chainId === props.networks[props.info.chain]) {
      getPgoPrice();
    }
  }, [props.status, props.chainId]);

  const fetchError = (err) => {
    let msg = "";
    if (err.message.indexOf("user rejected transaction") > -1) {
      msg = "User Rejected Transaction";
    } else if (err.data?.message) {
      if (err.data.message.indexOf("insufficient funds for gas") > -1) {
        msg = "Insufficient funds";
      } else {
        msg = err.data.message;
      }
    } else {
      msg = err.message;
    }
    console.log(err);
    toast.error(
      <div>
        <span>{msg}</span>
      </div>,
      { position: toast.POSITION.TOP_RIGHT }
    );
  };

  const isMintAvailable = () => {
    return (
      status === "connected" && chainId === props.networks[props.info.chain]
    );
  };

  return (
    <div>
      <SiteHeader {...props} />
      <div className="hero_marketplace bg_white" style={{ padding: "50px 0" }}>
        <div className="container">
          <h1 className="text-center">MintPGO</h1>
        </div>
      </div>
      <div className="d-flex justify-content-center">
        <div className="mt-5 box edit_box space-y-20 col-lg-6">
          <div className="space-y-10">
            <span className="nameInput">Amount </span>
            <div className="confirm">
              <input
                type="number"
                value={amount}
                disabled={loading}
                onChange={(e) => {
                  setAmount(e.target.value);
                }}
                className="form-control"
                placeholder="Enter Amount"
              />
            </div>
          </div>
          <button
            disabled={!isMintAvailable() || !amount || !pgoPrice || loading}
            className={
              loading
                ? "btn btn-grad w-full btn-lg btn-loading custom-btn-loading"
                : "btn btn-grad w-full btn-lg"
            }
            onClick={() => mint()}
          >
            {"Mint"}
          </button>
        </div>
      </div>

      <SiteFooter {...props} />
    </div>
  );
};

export default MintPGO;
