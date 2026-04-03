import { useMemo, useState } from "react";
import { Alert, Button, Card, Input, InputNumber, Select, Space, Typography } from "antd";
import { useWeb3React } from "@web3-react/core";
import { ethers } from "ethers";
import { Connection, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { metaMask } from "./web3/connectors";

const { Title, Text } = Typography;

const chainOptions = [
  { value: "ETH", label: "ETH (MetaMask)" },
  { value: "SOL", label: "SOL (Phantom)" },
];

const ethNetworkOptions = [
  { value: "sepolia", label: "Sepolia (测试网)" },
  { value: "mainnet", label: "Ethereum Mainnet (主网)" },
];

const solNetworkOptions = [
  { value: "devnet", label: "Devnet (测试网)" },
  { value: "mainnet", label: "Mainnet Beta (主网)" },
];

const ethNetworkConfig = {
  sepolia: { chainIdHex: "0xaa36a7", chainName: "Sepolia" },
  mainnet: { chainIdHex: "0x1", chainName: "Ethereum Mainnet" },
};

const solRpcCandidatesByNetwork = {
  devnet: [
    import.meta.env.VITE_SOLANA_DEVNET_RPC_URL,
    "https://api.devnet.solana.com",
    "https://rpc.ankr.com/solana_devnet",
  ].filter(Boolean),
  mainnet: [
    import.meta.env.VITE_SOLANA_MAINNET_RPC_URL,
    import.meta.env.VITE_SOLANA_RPC_URL,
    "https://solana-rpc.publicnode.com",
    "https://rpc.ankr.com/solana",
    "https://api.mainnet-beta.solana.com",
  ].filter(Boolean),
};

function App() {
  const { account, isActive, provider } = useWeb3React();
  const [chain, setChain] = useState("ETH");
  const [ethNetwork, setEthNetwork] = useState("sepolia");
  const [solNetwork, setSolNetwork] = useState("devnet");
  const [toAddress, setToAddress] = useState("");
  const [amount, setAmount] = useState(null);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });

  const isEth = chain === "ETH";

  const connectEthWallet = async () => {
    await metaMask.activate();
    if (window.ethereum) {
      const { chainIdHex } = ethNetworkConfig[ethNetwork];
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: chainIdHex }],
      });
    }
  };

  const disconnectEthWallet = () => {
    metaMask.resetState();
  };

  const connectSolWallet = async () => {
    if (!window.solana?.isPhantom) {
      throw new Error("请先安装 Phantom 钱包。");
    }
    await window.solana.connect();
  };

  const shortAddress = useMemo(() => {
    if (!account) return "-";
    return `${account.slice(0, 6)}...${account.slice(-4)}`;
  }, [account]);

  const validateInput = () => {
    const address = toAddress.trim();
    if (!address) {
      throw new Error("请填写收款地址。");
    }
    if (isEth && !ethers.isAddress(address)) {
      throw new Error("ETH 地址格式错误，请输入 0x 开头地址。");
    }
    if (!isEth) {
      try {
        new PublicKey(address);
      } catch {
        throw new Error("SOL 地址格式错误，请输入 Solana 地址。");
      }
    }
    if (!amount || Number(amount) <= 0) {
      throw new Error("请填写正确的转账金额。");
    }
  };

  const transferEth = async () => {
    if (!isActive || !provider || !account) {
      throw new Error("请先连接 MetaMask。");
    }

    if (window.ethereum) {
      const { chainIdHex, chainName } = ethNetworkConfig[ethNetwork];
      const currentChainId = await window.ethereum.request({ method: "eth_chainId" });
      if (currentChainId !== chainIdHex) {
        throw new Error(`MetaMask 当前不是 ${chainName}，请切换后重试。`);
      }
    }

    const eip1193Provider =
      provider?.request ? provider : provider?.provider?.request ? provider.provider : window.ethereum;

    if (!eip1193Provider?.request) {
      throw new Error("未找到可用的 EIP-1193 Provider，请检查 MetaMask 连接状态。");
    }

    const ethersProvider = new ethers.BrowserProvider(eip1193Provider);
    const signer = await ethersProvider.getSigner(account);
    const tx = await signer.sendTransaction({
      to: toAddress.trim(),
      value: ethers.parseEther(String(amount)),
    });
    await tx.wait();
    return tx.hash;
  };

  const transferSol = async () => {
    if (!window.solana?.isPhantom) {
      throw new Error("请先安装 Phantom 钱包。");
    }

    const wallet = window.solana;
    await wallet.connect();

    const fromPubkey = new PublicKey(wallet.publicKey.toString());
    const toPubkey = new PublicKey(toAddress.trim());
    const lamports = Math.round(Number(amount) * LAMPORTS_PER_SOL);
    const solRpcCandidates = solRpcCandidatesByNetwork[solNetwork] || [];
    let lastError = null;

    for (const rpcUrl of solRpcCandidates) {
      try {
        const connection = new Connection(rpcUrl, "confirmed");
        const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
        const tx = new Transaction({
          recentBlockhash: blockhash,
          feePayer: fromPubkey,
        }).add(
          SystemProgram.transfer({
            fromPubkey,
            toPubkey,
            lamports,
          })
        );

        const signed = await wallet.signTransaction(tx);
        const signature = await connection.sendRawTransaction(signed.serialize());
        await connection.confirmTransaction(
          {
            blockhash,
            lastValidBlockHeight,
            signature,
          },
          "confirmed"
        );

        return signature;
      } catch (err) {
        lastError = err;
      }
    }

    throw new Error(
      `SOL ${solNetwork} RPC 不可用，请稍后重试或配置对应环境变量。原始错误: ${
        lastError?.message || "未知错误"
      }`
    );
  };

  const onTransfer = async () => {
    setStatus({ type: "", message: "" });
    try {
      validateInput();
      setSending(true);
      const txHash = isEth ? await transferEth() : await transferSol();
      setStatus({ type: "success", message: `${chain} 转账已提交，交易哈希: ${txHash}` });
    } catch (err) {
      setStatus({ type: "error", message: err?.message || "转账失败，请重试。" });
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="page">
      <Card className="panel">
        <Space direction="vertical" size={16} style={{ width: "100%" }}>
          <Title level={3} style={{ margin: 0 }}>
            ETH / SOL 转账
          </Title>

          <Select value={chain} options={chainOptions} onChange={setChain} />
          {isEth ? (
            <Select value={ethNetwork} options={ethNetworkOptions} onChange={setEthNetwork} />
          ) : (
            <Select value={solNetwork} options={solNetworkOptions} onChange={setSolNetwork} />
          )}

          <Space size={8}>
            <Button onClick={connectEthWallet} type={isEth ? "primary" : "default"}>
              连接 MetaMask
            </Button>
            <Button onClick={disconnectEthWallet}>断开 MetaMask</Button>
            <Button onClick={connectSolWallet} type={!isEth ? "primary" : "default"}>
              连接 Phantom
            </Button>
          </Space>

          <Text>ETH 当前钱包: {shortAddress}</Text>
          <Text type="secondary">
            {isEth
              ? `当前 ETH 网络: ${ethNetwork === "sepolia" ? "Sepolia" : "Mainnet"}`
              : `当前 SOL 网络: ${solNetwork === "devnet" ? "Devnet" : "Mainnet"}`}
          </Text>

          <Input
            value={toAddress}
            placeholder={`请输入${chain}收款地址`}
            onChange={(e) => setToAddress(e.target.value)}
          />

          <InputNumber
            value={amount}
            min={0}
            step={0.0001}
            style={{ width: "100%" }}
            placeholder={`请输入${chain}转账金额`}
            onChange={setAmount}
          />

          <Button block size="large" type="primary" loading={sending} onClick={onTransfer}>
            {sending ? "发送中..." : `发送 ${chain}`}
          </Button>

          <Text type="secondary">
            提示: 给“同一个地址”自转是允许的，但通常只会消耗手续费，不会增加资产。
          </Text>

          {status.message ? <Alert type={status.type} message={status.message} showIcon /> : null}
        </Space>
      </Card>
    </main>
  );
}

export default App;
