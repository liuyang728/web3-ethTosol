# ETH / SOL Transfer Demo (React + web3-react)

一个基于 `React Hooks` 的转账页面，使用:

- `web3-react` 连接 `MetaMask`（ETH）
- `@solana/web3.js` 连接 `Phantom`（SOL）
- `Ant Design` 作为 UI 组件库

## 启动

```bash
npm install
npm run dev
```

## 页面功能

- 选择链类型: ETH / SOL
- 输入收款地址和金额
- 一键转账
- 转账结果提示（成功或失败）

## 说明

- ETH 转账依赖 MetaMask 当前网络（主网或测试网）
- SOL 转账默认使用 `mainnet-beta` RPC
