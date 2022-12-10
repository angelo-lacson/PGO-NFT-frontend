import "./assets/css/plugins/bootstrap.min.css";
import 'remixicon/fonts/remixicon.css'
import "./assets/scss/style.scss";
import { useMetaMask, useConnectedMetaMask } from 'metamask-react';
import Router from "./Router/routes";
import React from "react";

function ConnectedApp(props) {
  const { account, chainId } = useConnectedMetaMask();

  return (
    <React.StrictMode>
      <div className="App overflow-hidden">
        <Router account={account} chainId={chainId} {...props} />
      </div>
    </React.StrictMode>
  );
}

function App() {

  const { status, connect } = useMetaMask();

  if (status === "initializing" || status === "unavailable" || status === "notConnected" || status === "connecting") {
    return (
      <React.StrictMode>
        <div className="App overflow-hidden">
          <Router status={status} connect={connect} />
        </div>
      </React.StrictMode>
    );
  }

  return <ConnectedApp status={status} />
}

export default App;
