import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import SiteFooter from "../../../components/footer/SiteFooter";
import SiteHeader from "../../../components/header/SiteHeader";
import pengolinSwapContract from '../../../contract/pengolinswap.json';
import env from "react-dotenv";
import { Accordion, AccordionItem, AccordionItemButton, AccordionItemHeading, AccordionItemPanel } from "react-accessible-accordion";
import { ethers } from 'ethers';
import Popup from "reactjs-popup";
import { useRef } from "react";

let rejected = false;

const Swap = (props) => {

    const ref = useRef();
    const closeTooltip = () => ref.current.close();

    const [txHash, setTxHash] = useState("");
    const [txAddress, setTxAddress] = useState("");
    const [txAmount, setTxAmount] = useState("");
    const [msgHash, setMsgHash] = useState("");
    const [addressLoading, setAddressLoading] = useState(false);

    const [signature, setSignature] = useState("");

    const [chainId, setChainId] = useState("");
    const [status, setStatus] = useState(props.status);

    // -1: not started, 0: started, 1: in swap, 2: finish
    const [swapStatus, setSwapStatus] = useState(-1);

    const [errSignature, setErrSignature] = useState("");
    const [errSwap, setErrSwap] = useState("");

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

    const swap = () => {
        const splitted = ethers.utils.splitSignature(signature);
        const { ethereum } = window;
        if (ethereum && props.account) {
            const provider = new ethers.providers.Web3Provider(ethereum);
            const signer = provider.getSigner();
            const swapContract = new ethers.Contract(pengolinSwapContract.address, pengolinSwapContract.abi, signer);

            swapContract.swap(txHash, ethers.utils.parseEther(txAmount, 'ether'), splitted.v, splitted.r, splitted.s).then((res) => {
                console.log(res);
                setSwapStatus(2);
            }).catch(fetchError);
        }
    }

    useEffect(() => {
        setStatus(props.status);
        setChainId(props.chainId);
        if (rejected) {
            return;
        }
        connectWalllet();
    }, [props.status, props.chainId]);

    useEffect(() => {
        if (signature) {
            swap();
        }
    }, [signature]);

    const copyToClipboard = (signature) => {
        navigator.clipboard.writeText(signature);
        setTimeout(() => {
            toast.success(
                'Copied',
                { position: toast.POSITION.TOP_RIGHT }
            );
        }, 100);
    };

    const getTxAddress = (hash) => {
        setAddressLoading(true);
        fetch(env.BACKEND_ORIGIN + '/address/' + (hash),
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            }
        ).then(function (response) {
            return response.json();
        }).then((res) => {
            console.log(res);
            if (res.success) {
                setTxAddress(res.address);
            } else {
                setTxAddress('');
            }
        }).catch(err => {
            console.log(err);
            setTxAddress('');
        }).finally(() => {
            setAddressLoading(false);
        });
    }

    const requestSignature = async () => {

        setSwapStatus(0);
        setErrSignature('');
        setSignature('');
        setErrSwap('');

        try {
            const response = await fetch(env.BACKEND_ORIGIN + '/signature', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    txHash: txHash,
                    txAmount: txAmount,
                    msgHash: msgHash,
                    txAddress: txAddress
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }

            const res = await response.json();
            if (res.success) {
                setSignature(res.msg);
            } else {
                setErrSignature(res.msg);
                toast.error(
                    <div onClick={() => copyToClipboard(res.msg)}>
                        <span>{res.msg}
                        </span>
                    </div>,
                    { position: toast.POSITION.TOP_RIGHT }
                );
            }
        } catch (err) {
            console.log(err.message);
            setErrSignature(err.message);
            toast.error(
                err.message,
                { position: toast.POSITION.TOP_RIGHT }
            );
        }
        setSwapStatus(1);
    }

    const initSignature = () => {
        setSwapStatus(-1);
        setSignature('');
        setErrSignature('');
        setErrSwap('');
    }

    const fetchError = (err) => {
        setSwapStatus(2);

        let msg = "";
        if (err.message.indexOf('ALREADY_USED') > -1) {
            msg = 'ALREADY_USED';
        } else if (err.message.indexOf('WRONG_SIGNATURE') > -1) {
            msg = 'WRONG_SIGNATURE';
        }
        setErrSwap(msg);
    }

    const verifyMessage = ((message, sig) => {
        try {
            const signerAddr = ethers.utils.verifyMessage(message, sig);
        } catch (err) {
            console.log(err);
        }
    });

    const isSwapAvailable = () => {
        return status === 'connected' && chainId === props.networks[props.info.chain];
    }

    const isSwapping = () => {
        if (isSwapAvailable()) {
            if (swapStatus === -1 || swapStatus === 2 || (swapStatus === 1 && errSignature)) {
                return false;
            } else {
                return true;
            }
        } else {
            if (swapStatus == 0) {
                return true;
            } else {
                return false;
            }
        }
    }

    return (
        <div>
            <SiteHeader {...props} />
            <div
                className="hero_marketplace bg_white"
                style={{ padding: "50px 0" }}
            >
                <div className="container">
                    <h1 className="text-center">Swap</h1>
                </div>
            </div>
            <div className="d-flex justify-content-center">
                <div className="mt-5 box edit_box space-y-20 col-lg-6">
                    <div className="space-y-20 questions__page">
                        <Accordion className="ff" preExpanded={["b"]} allowZeroExpanded>
                            <AccordionItem
                                id={"description"}
                                className="accordion p-30 mb-20"
                                key={0}
                                uuid={"description"}
                            >
                                <AccordionItemHeading className="accordion-header p-0">
                                    <AccordionItemButton>
                                        <button className="accordion-button">
                                            {"User Guide: Swapping PengolinCoin (PGO) for PengolinToken BEP20"}
                                        </button>
                                    </AccordionItemButton>
                                </AccordionItemHeading>
                                {/* Accordion Heading */}
                                <AccordionItemPanel>
                                    <p className="accordion-desc">
                                        {
                                            "Welcome to the user guide for swapping your PengolinCoin (PGO) for the new PengolinToken BEP20. This guide will walk you through the steps to successfully complete the swap process. Please follow the instructions below:"
                                        }
                                    </p>
                                    <p className="accordion-desc">
                                        {
                                            "Step 1: Transfer PengolinCoin to the Admin's Wallet"
                                        }
                                        <br />
                                        <span className="indent">
                                            {
                                                "1. Locate your PengolinCoin wallet application and open it."
                                            }
                                        </span>
                                        <br />
                                        <span className="indent">
                                            {
                                                "2. Initiate a transfer of the desired amount of PengolinCoin (PGO) to the following wallet address: QGxbMhwTKTMcUr6Q6wDJiHbPRogexPRfc5."
                                            }
                                        </span>
                                        <br />
                                        <span className="indent">
                                            {
                                                "3. Make a note of the transaction ID and the amount you have transferred, as you will need this information in the later steps."
                                            }
                                        </span>
                                    </p>
                                    <p className="accordion-desc">
                                        {
                                            "Step 2: Retrieve the Transfer Address"
                                        }
                                        <br />
                                        <span className="indent">
                                            {
                                                "1. Access the PengolinCoin swap form provided by the PengolinSwap service."
                                            }
                                        </span>
                                        <br />
                                        <span className="indent">
                                            {
                                                "2. Locate the input tag on the form and enter the transaction ID you obtained in Step 1."
                                            }
                                        </span>
                                        <br />
                                        <span className="indent">
                                            {
                                                "3. The system will display one of the addresses associated with the transfer of your PengolinCoin. Copy the address to the clipboard by clicking it."
                                            }
                                        </span>
                                    </p>
                                    <p className="accordion-desc">
                                        {
                                            "Step 3: Sign `pengolinswap` Message"
                                        }
                                        <br />
                                        <span className="indent">
                                            {
                                                "1. Open your PengolinCoin wallet application again."
                                            }
                                        </span>
                                        <br />
                                        <span className="indent">
                                            {
                                                "2. Locate the address provided by the system in Step 2."
                                            }
                                        </span>
                                        <br />
                                        <span className="indent">
                                            {
                                                "3. Within your PengolinCoin wallet application, find the `signmessage` function."
                                            }
                                        </span>
                                        <br />
                                        <span className="indent">
                                            {
                                                "4. Sign the message `pengolinswap` using the aforementioned PengolinCoin address."
                                            }
                                        </span>
                                        <br />
                                        <span className="indent">
                                            {
                                                "5. Keep the signed message handy for the next step."
                                            }
                                        </span>
                                    </p>
                                    <p className="accordion-desc">
                                        {
                                            "Step 4: Complete the Swap"
                                        }
                                        <br />
                                        <span className="indent">
                                            {
                                                "1. Return to the PengolinSwap form."
                                            }
                                        </span>
                                        <br />
                                        <span className="indent">
                                            {
                                                "2. Enter the amount of PengolinCoin you previously transferred in Step 1."
                                            }
                                        </span>
                                        <br />
                                        <span className="indent">
                                            {
                                                "3. Provide the signed message generated in Step 3."
                                            }
                                        </span>
                                        <br />
                                        <span className="indent">
                                            {
                                                "4. Click the `Swap` button to initiate the swap process."
                                            }
                                        </span>
                                    </p>
                                    <p className="accordion-desc">
                                        {
                                            "The PengolinSwap contract will now process your request. In return, you will receive the new PengolinToken BEP20 tokens. Please note that the number of PengolinToken BEP20 tokens you receive will be 1/100th of the amount of PengolinCoin you originally transferred."
                                        }
                                        <br />
                                        <br />
                                        {
                                            "Congratulations! You have successfully completed the PengolinCoin to PengolinToken BEP20 swap process. The new tokens will be credited to your wallet once the swap is confirmed by the PengolinSwap contract."
                                        }
                                        <br />
                                        <br />
                                        {
                                            "If you encounter any issues or have further questions, please contact the PengolinSwap support team for assistance."
                                        }
                                    </p>
                                    <p className="accordion-desc">
                                        {
                                            "Disclaimer: Please ensure that you are using the official PengolinCoin wallet application and that you have verified the authenticity of the PengolinSwap service before proceeding with the swap process. Exercise caution while sharing personal information or making transactions."
                                        }
                                    </p>
                                </AccordionItemPanel>
                                {/* Accordion Body Content */}
                            </AccordionItem>
                        </Accordion>
                    </div>
                    <div className="space-y-10">
                        <span className="nameInput">Transaction Hash </span>
                        <div className="confirm">
                            <input
                                type="text"
                                value={txHash}
                                onChange={(e) => {
                                    setTxHash(e.target.value);
                                    getTxAddress(e.target.value);
                                }}
                                className="form-control"
                                placeholder="Enter Transaction Hash"
                            />
                            {
                                txAddress && (
                                    <div className="btn btn-green btn-sm" style={{ minWidth: 130 }} onClick={() => {
                                        copyToClipboard(txAddress);
                                    }}>
                                        <i className="ri-file-copy-line" />
                                        <span>{txAddress.substring(0, 8) + "..."}
                                        </span>
                                    </div>
                                )
                            }
                            {
                                addressLoading && (
                                    <span style={{ width: 16, height: 16 }} className="spinner-border text-primary"></span>
                                )
                            }
                        </div>
                    </div>
                    <div className="space-y-10">
                        <span className="nameInput">Transaction Amount </span>
                        <div className="confirm">
                            <input
                                type="number"
                                value={txAmount}
                                onChange={(e) => {
                                    setTxAmount(e.target.value);
                                }}
                                className="form-control"
                                placeholder="Enter Transaction Amount"
                            />
                        </div>
                    </div>
                    <div className="space-y-10">
                        <span className="nameInput">Signed Message </span>
                        <div className="confirm">
                            <input
                                type="text"
                                value={msgHash}
                                onChange={(e) => {
                                    setMsgHash(e.target.value);
                                }}
                                className="form-control"
                                placeholder="Enter Signed Message"
                            />
                        </div>
                    </div>
                    <Popup
                        onOpen={() => {
                            requestSignature();
                        }}
                        onClose={() => {
                            initSignature();
                        }}
                        className="custom"
                        ref={ref}
                        trigger={
                            <button
                                disabled={!txHash || !txAmount || isSwapping() | !msgHash || !txAddress}
                                className="btn btn-grad w-full btn-lg">
                                {isSwapAvailable() ? 'Swap' : 'Request Signature'}
                            </button>
                        }
                        position="bottom center">
                        <div>
                            <div
                                className="popup"
                                id="popup_bid"
                                tabIndex={-1}
                                role="dialog"
                                aria-hidden="true">
                                <div>
                                    <button
                                        type="button"
                                        className="button close"
                                        data-dismiss="modal"
                                        aria-label="Close"
                                        onClick={closeTooltip}>
                                        <span aria-hidden="true">×</span>
                                    </button>
                                    <div>
                                        <p className="d-flex align-items-center">
                                            <span className="pr-4">
                                                {
                                                    swapStatus === -1 && (
                                                        1
                                                    )
                                                }
                                                {
                                                    swapStatus === 0 && (
                                                        <span style={{ width: 16, height: 16 }} className="spinner-border text-primary"></span>
                                                    )
                                                }
                                                {
                                                    (swapStatus === 1 || swapStatus === 2) && signature && (
                                                        <i className="text-success ri-checkbox-circle-line"></i>
                                                    )
                                                }
                                                {
                                                    (swapStatus === 1 || swapStatus === 2) && errSignature && (
                                                        <i className="text-danger ri-error-warning-fill"></i>
                                                    )
                                                }
                                            </span>
                                            <span>Generate Signature</span>
                                        </p>
                                        <div style={{ position: 'relative', minHeight: 60 }}>
                                            {signature && (
                                                <div
                                                    className="text-success d-flex align-items-center ml-4"
                                                >
                                                    <span>
                                                        {signature.substring(0, 10) +
                                                            "..." +
                                                            signature.substring(
                                                                signature.length - 3,
                                                                signature.length
                                                            )}
                                                    </span>
                                                </div>
                                            )}
                                            {errSignature && (
                                                <div
                                                    className="text-danger d-flex align-items-center ml-4"
                                                >
                                                    <span>
                                                        {errSignature}
                                                    </span>
                                                </div>
                                            )}
                                            <div className="gradient-border" style={{ position: 'absolute', top: 5, left: 0, bottom: 5, minHeight: 50 }}></div>
                                        </div>
                                        {
                                            isSwapAvailable() && (
                                                <div className="mb-4">
                                                    <p className="d-flex align-items-center">
                                                        <span className="pr-4">
                                                            {
                                                                (swapStatus === 2) && errSwap && (
                                                                    <i className="text-danger ri-error-warning-fill"></i>
                                                                )
                                                            }
                                                            {
                                                                (swapStatus === 2) && !errSwap && (
                                                                    <i className="text-success ri-checkbox-circle-line"></i>
                                                                )
                                                            }
                                                            {
                                                                (swapStatus === 1) && (
                                                                    <span style={{ width: 16, height: 16 }} className="spinner-border text-primary"></span>
                                                                )
                                                            }
                                                            {
                                                                (swapStatus === -1 || swapStatus === 0) && (
                                                                    2
                                                                )
                                                            }
                                                        </span>
                                                        <span>Swap</span>
                                                    </p>
                                                    <div>
                                                        {errSwap && (
                                                            <div
                                                                className="text-danger d-flex align-items-center ml-4"
                                                            >
                                                                <span>
                                                                    {errSwap}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )
                                        }
                                    </div>
                                </div>
                            </div>
                        </div>
                    </Popup>

                </div>
            </div>

            <SiteFooter {...props} />
        </div>
    );
};

export default Swap;