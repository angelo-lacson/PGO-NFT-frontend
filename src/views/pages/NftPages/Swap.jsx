import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import SiteFooter from "../../../components/footer/SiteFooter";
import SiteHeader from "../../../components/header/SiteHeader";
import pengolinSwapContract from '../../../contract/pengolinswap.json';
import env from "react-dotenv";
import { Accordion, AccordionItem, AccordionItemButton, AccordionItemHeading, AccordionItemPanel } from "react-accessible-accordion";
import { ethers } from 'ethers';

let rejected = false;

const Swap = (props) => {

    const [loadingSignature, setLoadingSignature] = useState(false);
    const [txHash, setTxHash] = useState("");
    const [txAmount, setTxAmount] = useState("");

    const [generatedSignature, setGeneratedSignature] = useState("");

    const [signature, setSignature] = useState("");
    const [swapAmount, setSwapAmount] = useState("");

    const [chainId, setChainId] = useState("");
    const [status, setStatus] = useState(props.status);

    const connectWalllet = async () => {
        if (props.status === "notConnected") {
            if (props.connect && props.switchChain) {
                try {
                    await props.switchChain(props.networks[props.info.chain]);
                    await props.connect()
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

    useEffect(() => {
        setStatus(props.status);
        setChainId(props.chainId);
        if (rejected) {
            return;
        }
        connectWalllet();
    }, [props.status, props.chainId]);

    const copyToClipboard = (signature) => {
        navigator.clipboard.writeText(signature);
        setTimeout(() => {
            toast.success(
                'Copied',
                { position: toast.POSITION.TOP_RIGHT }
            );
        }, 100);
    };

    const requestSignature = () => {
        setLoadingSignature(true);
        fetch(env.BACKEND_ORIGIN + '/signature/' + (txHash) + '/' + (txAmount),
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            }
        ).then(function (response) {
            return response.json();
        }).then((res) => {
            if (res.success) {
                setGeneratedSignature(res.msg);
                setSignature(res.msg);
                setSwapAmount(txAmount);
            } else {
                toast.error(
                    <div onClick={() => copyToClipboard(res.msg)}>
                        <span>{res.msg}
                        </span>
                    </div>,
                    { position: toast.POSITION.TOP_RIGHT }
                );
            }
        }).catch((err) => {
            console.log(err);
            toast.error(
                err,
                { position: toast.POSITION.TOP_RIGHT }
            );
        }).finally(() => {
            setLoadingSignature(false);
        });
    }

    const fetchError = (err) => {
        let msg = "";
        if (err.message.indexOf('ALREADY_USED') > -1) {
            msg = 'ALREADY_USED';
        } else if (err.message.indexOf('WRONG_SIGNATURE') > -1) {
            msg = 'WRONG_SIGNATURE';
        }
        toast.error(
            <div>
                <span>{msg}</span>
            </div>,
            { position: toast.POSITION.TOP_RIGHT }
        );
    }

    const swap = () => {
        const r = signature.slice(0, 66);
        const s = "0x" + signature.slice(66, 130);
        const v = parseInt(signature.slice(130, 132), 16);

        const { ethereum } = window;
        if (ethereum && props.account) {
            const provider = new ethers.providers.Web3Provider(ethereum);
            const signer = provider.getSigner();
            const swapContract = new ethers.Contract(pengolinSwapContract.address, pengolinSwapContract.abi, signer);

            swapContract.swap(txHash, ethers.utils.parseEther(swapAmount, 'ether'), v, r, s).then((res) => {
                console.log(res);
            }).catch(fetchError);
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
                    <div className="space-y-10">
                        <span className="nameInput">Transaction Hash </span>
                        <div className="confirm">
                            <input
                                type="text"
                                value={txHash}
                                onChange={(e) => {
                                    setTxHash(e.target.value);
                                }}
                                className="form-control"
                                placeholder="Enter Transaction Hash"
                            />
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
                    <button
                        disabled={!txHash || !txAmount || loadingSignature}
                        onClick={requestSignature}
                        className={
                            loadingSignature
                                ? "btn btn-grad w-full btn-lg btn-loading custom-btn-loading"
                                : "btn btn-grad w-full btn-lg "
                        }
                    >
                        Request Signature
                    </button>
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
                                            {"Description"}
                                        </button>
                                    </AccordionItemButton>
                                </AccordionItemHeading>
                                {/* Accordion Heading */}
                                <AccordionItemPanel>
                                    <p className="accordion-desc">
                                        {
                                            "The signature is used as a parameter to verify the PGO transaction in the swap smart contract, which mints new PGO ERC20 tokens at a 1/100 ratio of the amount of old PGO to the caller`s address."
                                        }
                                    </p>
                                    <p className="accordion-desc">
                                        {
                                            "There are two important pieces of information regarding transactions:"
                                        }
                                    </p>
                                    <p className="accordion-desc">
                                        {
                                            "1. Transaction Hash: This is the hash of the transaction sent to the developer`s address."
                                        }
                                    </p>
                                    <p className="accordion-desc">
                                        {
                                            "2. Transaction Amount: This is the amount sent to the developer's address."
                                        }
                                    </p>
                                </AccordionItemPanel>
                                {/* Accordion Body Content */}
                            </AccordionItem>
                        </Accordion>
                    </div>
                    {generatedSignature && (
                        <div
                            className="space-y-10"
                            onClick={() => {
                                copyToClipboard(generatedSignature);
                            }}
                        >
                            <button
                                className="btn btn-green w-full btn-lg"
                                style={{
                                    padding: 0,
                                }}
                            >
                                <i className="ri-wallet-3-line" />
                                <span>
                                    {generatedSignature.substring(0, 10) +
                                        "..." +
                                        generatedSignature.substring(
                                            generatedSignature.length - 3,
                                            generatedSignature.length
                                        )}
                                </span>
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {
                status === 'connected' && chainId === props.networks[props.info.chain] && (
                    <div className="d-flex justify-content-center">
                        <div className="mt-5 box edit_box space-y-20 col-lg-6">
                            <div className="space-y-10">
                                <span className="nameInput">Signature </span>
                                <div className="confirm">
                                    <input
                                        type="text"
                                        value={signature}
                                        onChange={(e) => { setSignature(e.target.value) }}
                                        className="form-control"
                                        placeholder="Enter Signature"
                                        disabled={true}
                                    />
                                </div>
                            </div>
                            <div className="space-y-10">
                                <span className="nameInput">Swap Amount </span>
                                <div className="confirm">
                                    <input
                                        type="number"
                                        value={swapAmount}
                                        onChange={(e) => { setSwapAmount(e.target.value) }}
                                        className="form-control"
                                        placeholder="Enter Swap Amount"
                                        disabled={true}
                                    />
                                </div>
                            </div>
                            <button
                                disabled={!signature || !swapAmount}
                                onClick={swap}
                                className="btn btn-grad w-full btn-lg">
                                Swap
                            </button>
                        </div>
                    </div>
                )
            }

            <SiteFooter {...props} />
        </div>
    );
};

export default Swap;