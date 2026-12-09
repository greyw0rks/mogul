"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bot, Zap } from "lucide-react";
import { BrowserProvider } from "ethers";
import { useCallback, useEffect, useState } from "react";
import { ACTIVE_ROOM_KEY, CONTRACT, chainContract, connectedAddress, describe, wallet, write } from "../lib/chain";
import { quickIntent } from "../lib/quick-intent.mjs";

export const QUICK_PLAY = process.env.NEXT_PUBLIC_MOGUL_QUICK_PLAY==="1";
const api="/api/quick-play";
const resumeKey=(address:string)=>`mogul-quick-room-${address.toLowerCase()}`;
const sessionKey=(room:bigint,address:string)=>`mogul-quick-session-${room}-${address.toLowerCase()}`;
type BotSeat={id:string;name:string;style:string;address:string};
type Intent={address:string;room:string;expires:number;signature:string};
type WalletState={address:string;connect:()=>Promise<void>};

async function authorize(room:bigint,address:string) {
  const injected=wallet();
  if (!injected || !CONTRACT) throw new Error("Connect a Sepolia wallet to Quick Play.");
  const signer=await new BrowserProvider(injected).getSigner(address);
  const expires=Math.floor(Date.now()/1000)+7200;
  const intent={address,room:String(room),expires};
  const signature=await signer.signMessage(quickIntent({...intent,origin:location.origin,contract:CONTRACT}));
  const data={...intent,signature};
  sessionStorage.setItem(sessionKey(room,address),JSON.stringify(data));
  return data;
}

async function availability():Promise<{available:boolean;bots:BotSeat[]}> {
  const response=await fetch(api,{cache:"no-store",signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw new Error("Quick Play is temporarily unavailable.");
  return response.json();
}

export function QuickPlayLaunch({walletState}: {walletState:WalletState}) {
  const router=useRouter();
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const [error,setError]=useState("");

  async function start() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      setStatus("Checking the bot seats.");
      const ready=await availability();
      if (!ready.available) throw new Error("One or more bots need Sepolia gas.");
      if (!walletState.address) {
        setStatus("Connect your Sepolia wallet.");
        await walletState.connect();
      }
      const address=await connectedAddress();
      if (!address) throw new Error("Switch your wallet to Sepolia.");
      if (ready.bots.some(bot=>bot.address.toLowerCase()===address.toLowerCase())) throw new Error("Use a human-controlled wallet to start Quick Play.");
      const key=resumeKey(address);
      const saved=localStorage.getItem(key);
      let id=saved&&/^[1-9]\d{0,18}$/.test(saved)?BigInt(saved):null;
      const contract=chainContract();
      if (id) {
        const room=await contract.viewMatch(id).catch(()=>null);
        const supported=room&&room.players[0].toLowerCase()===address.toLowerCase()&&
          room.players.slice(1,Number(room.seats)).every((player:string)=>ready.bots.some(bot=>bot.address.toLowerCase()===player.toLowerCase()));
        if (!supported || room.phase===6n) id=null;
      }
      if (!id) {
        setStatus("Confirm room creation in your wallet.");
        const receipt=await write("createMatch");
        for (const log of receipt.logs) {
          if (log.address.toLowerCase()!==CONTRACT.toLowerCase()) continue;
          const event=contract.interface.parseLog({topics:[...log.topics],data:log.data});
          if (event?.name==="MatchCreated") { id=event.args.gameId as bigint; break; }
        }
        if (!id) throw new Error("The room was confirmed but its ID could not be read.");
        localStorage.setItem(key,String(id));
      }
      localStorage.setItem(ACTIVE_ROOM_KEY,String(id));
      setStatus("Sign to authorize the bot runner.");
      await authorize(id,address);
      router.push(`/app/match?room=${id}`);
    } catch (failure) {
      setError(describe(failure));
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  if (!QUICK_PLAY || !CONTRACT) return null;
  return <section className="card panel">
    <div className="eyeline"><Zap size={17}/> Classic · Sepolia</div>
    <h2>Quick Play</h2>
    <p>Play a live Zama match against three Otari-profiled bots. Bring a Sepolia wallet with test ETH for your own moves.</p>
    <button className="button primary" disabled={busy} onClick={()=>void start()}><Bot size={17}/> {busy?"Starting…":"Start Quick Play"}</button>
    {status&&<p className="alert" role="status">{status}</p>}
    {error&&<p className="alert error" role="alert">{error}</p>}
  </section>;
}

export function useQuickRunner(room:bigint|null,address:string,phase:number|undefined) {
  const [team,setTeam]=useState<BotSeat[]>([]);
  const [intent,setIntent]=useState<Intent|null>(null);
  const [known,setKnown]=useState(false);
  const [message,setMessage]=useState("");
  const [problem,setProblem]=useState("");
  const [authorizing,setAuthorizing]=useState(false);
  useEffect(()=>{
    if (!QUICK_PLAY || !room) return;
    let open=true;
    availability().then(result=>{if(open)setTeam(result.bots);}).catch(()=>{});
    return ()=>{open=false;};
  },[room]);
  useEffect(()=>{
    if (!QUICK_PLAY || !room || !address) return;
    try {
      const saved=sessionStorage.getItem(sessionKey(room,address));
      const expected=localStorage.getItem(resumeKey(address))===String(room);
      if (expected||saved) setKnown(true);
      if (saved) {
        const value=JSON.parse(saved) as Intent;
        if (value.expires>Math.floor(Date.now()/1000)) setIntent(value);
      }
    } catch {}
  },[room,address]);
  useEffect(()=>{
    if (!QUICK_PLAY || !intent || !room || !address || phase===6 ||
        intent.address.toLowerCase()!==address.toLowerCase() || intent.room!==String(room)) return;
    const signal=new AbortController();
    let timer:ReturnType<typeof setTimeout>;
    const step=async()=>{
      let delay=6000;
      try {
        const response=await fetch(api,{
          method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(intent),
          signal:AbortSignal.any([signal.signal,AbortSignal.timeout(290000)])
        });
        const result=await response.json();
        if (signal.signal.aborted) return;
        if (!response.ok) {
          setProblem(result.error||"The bot runner is temporarily unavailable.");
          if (response.status===400||response.status===403||response.status===404||response.status===409) {
            setIntent(null);
            return;
          }
        } else {
          if (result.bots) setTeam(result.bots);
          setProblem("");
          setMessage(result.message||"Quick Play is active.");
          if (result.state==="complete") return;
          if (result.state==="human") delay=8500;
        }
      } catch {
        if (!signal.signal.aborted) setProblem("Waiting for Sepolia or Zama. Retrying.");
      }
      if (!signal.signal.aborted) timer=setTimeout(()=>void step(),delay);
    };
    void step();
    return ()=>{signal.abort();clearTimeout(timer);};
  },[intent,room,address,phase]);
  const resume=useCallback(async()=>{
    if (!room || !address) return;
    setAuthorizing(true);
    setProblem("");
    try { setIntent(await authorize(room,address)); }
    catch (error) {setProblem(describe(error));}
    finally {setAuthorizing(false);}
  },[room,address]);
  const active=Boolean(intent&&address&&intent.address.toLowerCase()===address.toLowerCase()&&phase!==6);
  return {team,active,known,message,problem,authorizing,resume};
}

export function QuickPlayStatus({runner}: {runner:ReturnType<typeof useQuickRunner>}) {
  if (!runner.known) return null;
  return <section aria-label="Quick Play bots" className="card panel proof">
    <div><strong><Bot size={16}/> Quick Play</strong><small aria-live="polite">{runner.problem||runner.message||"Preparing the three bot seats."}</small></div>
    {!runner.active&&<button className="button secondary" disabled={runner.authorizing} onClick={()=>void runner.resume()}>Resume Bots</button>}
    {runner.active&&<span className="pill">Sepolia</span>}
  </section>;
}
