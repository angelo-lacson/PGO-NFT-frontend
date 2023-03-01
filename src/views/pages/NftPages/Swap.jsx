import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import SiteFooter from "../../../components/footer/SiteFooter";
import SiteHeader from "../../../components/header/SiteHeader";
import env from "react-dotenv";
import { Accordion, AccordionItem, AccordionItemButton, AccordionItemHeading, AccordionItemPanel } from "react-accessible-accordion";

const Swap = (props) => {

    const [loadingSignature, setLoadingSignature] = useState(false);
    const [txHash, setTxHash] = useState("");
    const [txAmount, setTxAmount] = useState("");

    const [generatedSignature, setGeneratedSignature] = useState("");

    const [signature, setSignature] = useState("");
    const [mintAmount, setMintAmount] = useState("");

    const [chainId, setChainId] = useState("");
    const [status, setStatus] = useState(props.status);
    const [rejected, setRejected] = useState(false);

    const connectWalllet = async () => {
        if (props.status === "noConnected") {
            if (props.connect && props.switchChain) {
                try {
                    await props.switchChain(props.networks[props.info.chain]);
                    await props.connect()
                } catch (error) {
                    console.log(error);
                    setRejected(true);
                    toast.error(
                        <div>
                            <span>{error.message}</span>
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
                setMintAmount(txAmount);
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

    const mint = () => {

    }

    return (
        <div>
            <SiteHeader {...props} />
            <div className="hero_marketplace bg_white" style={{ padding: '50px 0' }}>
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
                                onChange={(e) => { setTxHash(e.target.value) }}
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
                                onChange={(e) => { setTxAmount(e.target.value) }}
                                className="form-control"
                                placeholder="Enter Transaction Amount"
                            />
                        </div>
                    </div>
                    <button
                        disabled={!txHash || !txAmount || loadingSignature}
                        onClick={requestSignature}
                        className={loadingSignature ? "btn btn-grad w-full btn-lg btn-loading custom-btn-loading" : "btn btn-grad w-full btn-lg "}>
                        Request Signature
                    </button>
                    <div className="space-y-20 questions__page">
                        <Accordion
                            className="ff"
                            preExpanded={['b']}
                            allowZeroExpanded>
                            <AccordionItem
                                id={'description'}
                                className="accordion p-30 mb-20"
                                key={0}
                                uuid={'description'}>
                                <AccordionItemHeading className="accordion-header p-0">
                                    <AccordionItemButton>
                                        <button className="accordion-button">
                                            {'Description'}
                                        </button>
                                    </AccordionItemButton>
                                </AccordionItemHeading>
                                {/* Accordion Heading */}
                                <AccordionItemPanel>
                                    <p className="accordion-desc">{"Put Description here"}</p>
                                </AccordionItemPanel>
                                {/* Accordion Body Content */}
                            </AccordionItem>
                        </Accordion>
                    </div>
                    {
                        generatedSignature && (
                            <div className="space-y-10" onClick={() => { copyToClipboard(generatedSignature) }}>
                                <button className="btn btn-green w-full btn-lg" style={{
                                    padding: 0
                                }}>
                                    <i className="ri-wallet-3-line" />
                                    <span>
                                        {generatedSignature.substring(0, 10) + '...' + generatedSignature.substring(generatedSignature.length - 3, generatedSignature.length)}
                                    </span>
                                </button>
                            </div>
                        )
                    }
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
                                    />
                                </div>
                            </div>
                            <div className="space-y-10">
                                <span className="nameInput">Mint Amount </span>
                                <div className="confirm">
                                    <input
                                        type="number"
                                        value={mintAmount}
                                        onChange={(e) => { setMintAmount(e.target.value) }}
                                        className="form-control"
                                        placeholder="Enter Mint Amount"
                                    />
                                </div>
                            </div>
                            <button
                                disabled={!signature || !mintAmount}
                                onClick={mint()}
                                className="btn btn-grad w-full btn-lg">
                                Mint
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