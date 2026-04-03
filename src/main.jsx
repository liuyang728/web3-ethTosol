import React from "react";
import ReactDOM from "react-dom/client";
import { ConfigProvider } from "antd";
import { Web3ReactProvider } from "@web3-react/core";
import App from "./App";
import { connectors } from "./web3/connectors";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#1565c0",
          borderRadius: 12,
        },
      }}
    >
      <Web3ReactProvider connectors={connectors}>
        <App />
      </Web3ReactProvider>
    </ConfigProvider>
  </React.StrictMode>
);
