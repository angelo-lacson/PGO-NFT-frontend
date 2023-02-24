import { useState } from "react";
import { ToastContainer, toast } from "react-toastify";
import SiteFooter from "../../../components/footer/SiteFooter";
import SiteHeader from "../../../components/header/SiteHeader";
import env from "react-dotenv";

const Swap = (props) => {

    const [txHash, setTxHash] = useState("");
    const [txAmount, setTxAmount] = useState("");

    const copyToClipboard = (signature) => {
        navigator.clipboard.writeText(signature);
        setTimeout(() => {
            toast.success(
                'Copied',
                { position: toast.POSITION.TOP_RIGHT }
            );
        }, 400);
    };

    const requestSignature = () => {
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
                toast.success(
                    <div onClick={() => copyToClipboard(res.msg)}>
                        <span>{res.msg.substring(0, 8) + "..."}
                        </span>
                    </div>,
                    { position: toast.POSITION.TOP_RIGHT }
                );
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

        });
    }

    return (
        <div>
            <SiteHeader {...props} />
            <div className="hero_marketplace bg_white" style={{ paddingBottom: 0 }}>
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
                        disabled={!txHash || !txAmount}
                        onClick={requestSignature}
                        className="btn btn-grad w-full btn-lg">
                        Request Signature
                    </button>
                    <ToastContainer position="bottom-right" />
                </div>
            </div>
            <SiteFooter />
        </div>
    );
};

export default Swap;