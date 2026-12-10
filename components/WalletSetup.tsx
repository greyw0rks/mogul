"use client";

import { formatEther } from "ethers";
import { Check, Copy, ExternalLink, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { describe, readSepoliaFunds, shortAddress, type WalletStatus } from "../lib/chain";

export type WalletContext = {address:string;status:WalletStatus;connect:()=>Promise<void>};
const download = "https://metamask.com/download";
const faucet = "https://cloud.google.com/application/web3/faucet/ethereum/sepolia";
const alternatives = "https://ethereum.org/developers/docs/networks/#sepolia";
const workFaucet = "https://sepolia-faucet.pk910.de/";

function CopyButton({value,label}: {value:()=>string;label:string}) {
  const [message,setMessage] = useState("");
  return <>
    <button type="button" className="button secondary" onClick={async()=>{
      try {await navigator.clipboard.writeText(value());setMessage("Copied.");}
      catch {setMessage("Clipboard unavailable.");}
    }}><Copy size={16}/>{label}</button>
    {message&&<small role="status">{message}</small>}
  </>;
}

export function WalletSetup({walletState,guided=false}: {walletState:WalletContext;guided?:boolean}) {
  const {address,status,connect} = walletState;
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [mobileLink,setMobileLink] = useState("");
  useEffect(()=>{
    if (guided&&location.protocol==="https:") {
      setMobileLink(`https://link.metamask.io/dapp/${location.host}/app/play/`);
    }
  },[guided]);
  if (status==="loading") return <p role="status">Checking for a wallet…</p>;
  if (status==="connected") return <div className="wallet-account"><Check size={17}/><span>Sepolia wallet <strong title={address}>{shortAddress(address)}</strong></span></div>;
  if (status==="missing") return <div className="wallet-step">
    <strong>Open MOGUL in a wallet browser</strong>
    <p>Use a desktop browser with an Ethereum wallet extension, or open this page inside your mobile wallet’s browser.</p>
    <div className="actions">
      {mobileLink&&<a className="button primary" href={mobileLink}>Open in MetaMask Mobile <ExternalLink size={15}/></a>}
      <a className="button secondary" href={download} target="_blank" rel="noreferrer">Get MetaMask <ExternalLink size={15}/></a>
      <CopyButton value={()=>window.location.href} label="Copy page link"/>
    </div>
  </div>;
  return <div className="wallet-step">
    <p>{status==="wrong-network"?"Switch your wallet to Ethereum Sepolia to continue.":"Connect your Ethereum wallet to play on Sepolia."}</p>
    <button type="button" className="button primary" disabled={busy} onClick={async()=>{
      setBusy(true);setError("");
      try {await connect();}
      catch (failure) {setError(describe(failure));}
      finally {setBusy(false);}
    }}><Wallet size={17}/>{busy?"Check your wallet…":status==="wrong-network"?"Switch to Sepolia":"Connect Wallet"}</button>
    {error&&<p className="alert error" role="alert">{error}</p>}
  </div>;
}

export function useSepoliaFunds(address:string) {
  const [snapshot,setSnapshot] = useState<{address:string;balance:bigint|null;failed:boolean}|null>(null);
  const [request,setRequest] = useState(0);
  const refresh=()=>{setSnapshot(null);setRequest(value=>value+1);};
  useEffect(()=>{
    if (!address) return;
    let active=true,pending=false;
    const load=async()=>{
      if (pending) return;
      pending=true;
      try {
        const balance=await readSepoliaFunds(address);
        if (active) setSnapshot({address,balance,failed:false});
      } catch {
        if (active) setSnapshot(current=>current?.address===address&&current.balance!==null?current:{address,balance:null,failed:true});
      } finally {pending=false;}
    };
    void load();
    const interval=window.setInterval(load,15000);
    const checkVisible=()=>{if (!document.hidden) void load();};
    document.addEventListener("visibilitychange",checkVisible);
    window.addEventListener("focus",checkVisible);
    return ()=>{
      active=false;window.clearInterval(interval);
      document.removeEventListener("visibilitychange",checkVisible);
      window.removeEventListener("focus",checkVisible);
    };
  },[address,request]);
  return {balance:snapshot?.address===address?snapshot.balance:null,failed:snapshot?.address===address&&snapshot.failed,refresh};
}

export function WalletFunding({address,state,needed=false,guided=false}: {address:string;state:ReturnType<typeof useSepoliaFunds>;needed?:boolean;guided?:boolean}) {
  const {balance,failed,refresh}=state;
  const showFunding=balance===0n||failed||needed;
  return <div className="wallet-step">
    <p role="status">{balance===null ? (failed?"Couldn’t check Sepolia ETH.":"Checking Sepolia ETH…") :
      balance===0n ? "This wallet needs Sepolia ETH for transaction fees." : `${formatEther(balance)} Sepolia ETH available`}</p>
    {guided&&showFunding&&<>
      <p>Copy your public wallet address and paste it into a faucet. Return here after the funds arrive.</p>
      <code className="funding-address" aria-label="Public wallet address">{address}</code>
    </>}
    {showFunding&&<div className="actions">
      <CopyButton value={()=>address} label="Copy wallet address"/>
      <a className="button secondary" href={faucet} target="_blank" rel="noreferrer">Open Sepolia Faucet <ExternalLink size={15}/></a>
      <button type="button" className="button secondary" onClick={refresh}>Recheck Balance</button>
    </div>}
    {guided&&showFunding&&<small>Google Cloud may ask you to sign in. You can also try the{" "}
      <a href={workFaucet} target="_blank" rel="noreferrer">Sepolia PoW Faucet</a> or choose from{" "}
      <a href={alternatives} target="_blank" rel="noreferrer">other Sepolia faucets</a>.
    </small>}
    {!guided&&(balance===0n||needed)&&<small>Use your public address at the faucet. <a href={alternatives} target="_blank" rel="noreferrer">Other Sepolia faucets</a></small>}
  </div>;
}
