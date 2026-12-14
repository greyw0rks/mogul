"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Bot, Check, Coins, Wallet, Zap } from "lucide-react";
import { BrowserProvider, Wallet as SessionWallet } from "ethers";
import { useCallback, useEffect, useState } from "react";
import { CityPicker } from "./CityPicker";
import { SURVIVAL_CONTRACT, CITY_CONTRACT, WORLD_CONTRACT, PROTECTED_CONTRACT, INFRASTRUCTURE_CONTRACT, TRADE_CONTRACT, DISTRICT_CONTRACT, CLASS_CONTRACT, DEVELOPMENT_CONTRACT, SESSION_CONTRACT, PRIVATE_SESSION_CONTRACT, LIFETIME_SESSION_CONTRACT, ENTRY_SESSION_CONTRACT, CONTRACT, authorizeMatchSession, sessionMode, privateSessionMode, entrySessionMode, lifetimeSessionMode, cityMode, timedQuickMode, roomContract, roomQuery, type QuickMode, chainContract, connectedAddress, rememberRoom, describe, wallet, writeAt } from "../lib/chain";
import { useSepoliaFunds, WalletFunding, WalletSetup, type WalletContext } from "./WalletSetup";
import { quickIntent } from "../lib/quick-intent.mjs";

export const QUICK_PLAY = process.env.NEXT_PUBLIC_MOGUL_QUICK_PLAY==="1";
const api="/api/quick-play";
const modeKey=(mode:QuickMode)=>mode==="17"?"survival-":mode==="16"?"entry-session-":mode==="15"?"lifetime-session-":mode==="14"?"private-session-":mode==="13"?"session-":mode==="12"?"development-":mode==="11"?"classes-":mode==="10"?"districts-":mode==="9"?"bundles-":mode==="8"?"infrastructure-":mode==="7"?"protected-":mode==="6"?"world-":mode==="5"?"cities-":mode==="4"?"market-":mode==="3"?"lending-":mode==="2"?"timed-":mode==="1"?"wait-":"";
const resumeKey=(address:string,mode:QuickMode="",city=0)=>`mogul-quick-${modeKey(mode)}room-${address.toLowerCase()}${cityMode(mode)?`-${city}`:""}`;
const sessionKey=(room:bigint,address:string,mode:QuickMode="")=>`mogul-quick-${modeKey(mode)}session-${room}-${address.toLowerCase()}`;
const launchSteps=[[Wallet,"Connect wallet"],[Coins,"Get test ETH"],[Bot,"Start match"]] as const;
type BotSeat={id:string;name:string;style:string;address:string};
type Intent={address:string;room:string;expires:number;signature:string;delegate?:string};
type Trigger="start"|"end"|"proof"|"auction"|"bid"|"timeout";

async function authorize(room:bigint,address:string,mode:QuickMode=""):Promise<Intent> {
  if(sessionMode(mode)) {
    const contract=roomContract(mode);
    const {grant,approval,key}=await authorizeMatchSession(contract,address,room);
    const signature=entrySessionMode(mode)
      ?await new SessionWallet(key).signMessage(quickIntent({origin:location.origin,contract,address,room:grant.room,expires:grant.expires}))
      :approval;
    const data={address,room:grant.room,expires:grant.expires,signature,delegate:grant.delegate};
    localStorage.setItem(sessionKey(room,address,mode),JSON.stringify(data));
    return data;
  }
  const injected=wallet();
  const target=roomContract(mode);
  if (!injected || !target) throw new Error("Connect a Sepolia wallet to Quick Play.");
  const signer=await new BrowserProvider(injected).getSigner(address);
  const expires=mode?0:Math.floor(Date.now()/1000)+7200;
  const intent={address,room:String(room),expires};
  const signature=await signer.signMessage(quickIntent({...intent,origin:location.origin,contract:target}));
  const data={...intent,signature};
  const store=mode?localStorage:sessionStorage;
  store.setItem(sessionKey(room,address,mode),JSON.stringify(data));
  return data;
}

async function availability():Promise<{available:boolean;bots:BotSeat[];contract:string;waitingTurns?:boolean;timedTurns?:boolean;lending?:boolean;market?:boolean;cities?:boolean;world?:boolean;protection?:boolean;infrastructure?:boolean;bundles?:boolean;districtBonuses?:boolean;propertyClasses?:boolean;developmentPaths?:boolean;sessionKeys?:boolean}> {
  const response=await fetch(api,{cache:"no-store",signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw new Error("Quick Play is temporarily unavailable.");
  return response.json();
}

async function schedule(intent:Intent,trigger:Trigger,turn:number,mode:QuickMode) {
  const response=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({...intent,trigger,turn,contract:roomContract(mode)}),signal:AbortSignal.timeout(15000)});
  if (!response.ok) {
    const body=await response.json().catch(()=>null);
    throw new Error(body?.error||"Could not queue the bot turns. Try again.");
  }
}

export function QuickPlayLaunch({walletState}: {walletState:WalletContext}) {
  const router=useRouter();
  const [city,setCity]=useState(0);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const [error,setError]=useState("");
  const [gasNeeded,setGasNeeded]=useState(false);
  const [confirmedSetup,setConfirmedSetup]=useState<{address:string;city:number}|null>(null);
  const continuing=confirmedSetup?.address===walletState.address&&confirmedSetup.city===city;
  const funds=useSepoliaFunds(walletState.address);

  const readyToStart=Boolean(walletState.address&&(funds.balance!==null?funds.balance>0n:funds.failed));
  const step=!walletState.address?0:readyToStart&&!gasNeeded?2:1;

  useEffect(()=>{
    setGasNeeded(false);
    setError("");
  },[walletState.address,city]);

  async function start() {
    if (busy || !readyToStart) return;
    setBusy(true);
    setError("");
    setGasNeeded(false);
    try {
      setStatus("Checking the bot seats.");
      const ready=await availability();
      if (!ready.available) throw new Error("One or more bots need Sepolia gas.");
      const address=await connectedAddress();
      if (!address) throw new Error("Switch your wallet to Sepolia.");
      if (ready.bots.some(bot=>bot.address.toLowerCase()===address.toLowerCase())) throw new Error("Use a human-controlled wallet to start Quick Play.");
      const mode:QuickMode=ready.sessionKeys?(ready.contract.toLowerCase()===SURVIVAL_CONTRACT.toLowerCase()?"17":ready.contract.toLowerCase()===ENTRY_SESSION_CONTRACT.toLowerCase()?"16":ready.contract.toLowerCase()===LIFETIME_SESSION_CONTRACT.toLowerCase()?"15":ready.contract.toLowerCase()===PRIVATE_SESSION_CONTRACT.toLowerCase()?"14":"13"):ready.developmentPaths?"12":ready.propertyClasses?"11":ready.districtBonuses?"10":ready.bundles?"9":ready.infrastructure?"8":ready.protection?"7":ready.world?"6":ready.cities?"5":ready.market?"4":ready.lending?"3":ready.timedTurns?"2":ready.waitingTurns?"1":"";
      const target=roomContract(mode);
      if (!target || ready.contract.toLowerCase()!==target.toLowerCase()) throw new Error("Quick Play is being updated.");
      const key=resumeKey(address,mode,city);
      const saved=localStorage.getItem(key);
      let id=saved&&/^[1-9]\d{0,18}$/.test(saved)?BigInt(saved):null;
      const contract=chainContract(target);
      if (id) {
        const [room,roomCity]=await Promise.all([contract.viewMatch(id),cityMode(mode)?contract.cityOf(id):0])
          .catch(()=>{throw new Error("Couldn’t check your existing room. Try again to continue it.");});
        const supported=room&&Number(roomCity)===city&&room.players[0].toLowerCase()===address.toLowerCase()&&
          room.players.slice(1,Number(room.seats)).every((player:string)=>ready.bots.some(bot=>bot.address.toLowerCase()===player.toLowerCase()));
        if (!supported || room.phase===6n) id=null;
      }
      if (!id) {
        setStatus("Confirm room creation in your wallet.");
        const receipt=cityMode(mode)?await writeAt(target,"createCityQuickMatch",city,ready.bots.map(bot=>bot.address)):mode?await writeAt(target,"createQuickMatch",ready.bots.map(bot=>bot.address)):await writeAt(target,"createMatch");
        for (const log of receipt.logs) {
          if (log.address.toLowerCase()!==target.toLowerCase()) continue;
          const event=contract.interface.parseLog({topics:[...log.topics],data:log.data});
          if (event?.name==="MatchCreated") { id=event.args.gameId as bigint; break; }
        }
        if (!id) throw new Error("The room was confirmed but its ID could not be read.");
        localStorage.setItem(key,String(id));
      }
      rememberRoom(address,id,mode);
      setConfirmedSetup({address,city});
      setStatus(entrySessionMode(mode)?"Room confirmed. Starting Quick Play.":privateSessionMode(mode)?"Approve this match to play and open your private cash and trade prices.":"Room confirmed. Sign to let the bots play in this room.");
      const savedIntent=mode?localStorage.getItem(sessionKey(id,address,mode)):null;
      const cached=savedIntent?JSON.parse(savedIntent) as Intent:null;
      const intent=cached&&(!sessionMode(mode)||(lifetimeSessionMode(mode)?cached.expires===0:cached.expires>Math.floor(Date.now()/1000)+90))
        ?cached:await authorize(id,address,mode);
      if (mode) {
        setStatus("Starting the server bot crew.");
        await schedule(intent,"start",0,mode);
      }
      router.push(`/app/match?${roomQuery(id,mode)}`);
    } catch (failure) {
      const message=describe(failure);
      setGasNeeded(/insufficient funds|needs Sepolia ETH/i.test(message));
      setError(message);
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  if (!QUICK_PLAY || !CONTRACT) return null;
  return <section className="card panel">
    <div className="eyeline"><Zap size={17}/> Classic · Sepolia</div>
    <h2>Quick Play</h2>
    <p>Play a live match against three bots. {(ENTRY_SESSION_CONTRACT||LIFETIME_SESSION_CONTRACT||PRIVATE_SESSION_CONTRACT||SESSION_CONTRACT||DEVELOPMENT_CONTRACT)?"Pay Sepolia gas when you create the room. MOGUL sponsors moves after that.":"You’ll use Sepolia test ETH for network fees."}</p>
    <ol className="quick-setup-steps" aria-label="Quick Play setup">
      {launchSteps.map(([Icon,label],index)=>{
        return <li key={label} aria-current={index===step?"step":undefined} data-done={index<step}>
          <span>{index<step?<Check size={17} aria-hidden/>:<Icon size={17} aria-hidden/>}</span>{label}
        </li>;
      })}
    </ol>
    <div className="quick-setup-body">
      {step===0&&<WalletSetup walletState={walletState}/>}
      {walletState.address&&<>
        <WalletSetup walletState={walletState}/>
        <WalletFunding key={walletState.address} address={walletState.address} state={funds} needed={gasNeeded} guided/>
      </>}
      {readyToStart&&(step===2||gasNeeded)&&<>
        {(CITY_CONTRACT||WORLD_CONTRACT||PROTECTED_CONTRACT||INFRASTRUCTURE_CONTRACT||TRADE_CONTRACT||DISTRICT_CONTRACT||CLASS_CONTRACT||DEVELOPMENT_CONTRACT||SESSION_CONTRACT||PRIVATE_SESSION_CONTRACT||LIFETIME_SESSION_CONTRACT||ENTRY_SESSION_CONTRACT)&&<CityPicker city={city} onChange={setCity} disabled={busy}/>}
        <p className="quick-setup-note">{continuing
          ?"Your room is ready. Continue to finish setting up the bots."
          :ENTRY_SESSION_CONTRACT?"Confirm room creation once. The same transaction enables moves and private reveals until the match ends.":LIFETIME_SESSION_CONTRACT?"Confirm room creation, then approve moves and private reveals. Your approval lasts until the match ends.":PRIVATE_SESSION_CONTRACT?"Confirm room creation, then approve moves and private reveals. The free approval stays available in this browser for up to two hours.":"In your wallet, confirm room creation, then approve this match. Approving the match is free."}</p>
        <button className="button primary" disabled={busy} onClick={()=>void start()}><Bot size={17}/> {busy?"Starting…":continuing?"Continue Quick Play Setup":"Start Quick Play"}</button>
      </>}
      {status&&<p className="alert" role="status">{status}</p>}
      {error&&<p className="alert error" role="alert">{error}</p>}
    </div>
    <div className="actions"><Link className="button secondary" href="/app/match">Play without a wallet <ArrowRight size={16}/></Link></div>
  </section>;
}

export function useQuickRunner(room:bigint|null,address:string,phase:number|undefined,mode:QuickMode="") {
  const durable=Boolean(mode);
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
      const saved=(durable?localStorage:sessionStorage).getItem(sessionKey(room,address,mode));
      const expected=localStorage.getItem(resumeKey(address,mode))===String(room);
      if (expected||saved) setKnown(true);
      if (saved) {
        const value=JSON.parse(saved) as Intent;
        if (durable||value.expires>Math.floor(Date.now()/1000)) setIntent(value);
      }
    } catch {}
  },[room,address,durable,mode]);
  useEffect(()=>{
    if (durable || !QUICK_PLAY || !intent || !room || !address || phase===6 ||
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
  },[intent,room,address,phase,durable]);
  const resume=useCallback(async()=>{
    if (!room || !address) return;
    setAuthorizing(true);
    setProblem("");
    try { setIntent(await authorize(room,address)); }
    catch (error) {setProblem(describe(error));}
    finally {setAuthorizing(false);}
  },[room,address]);
  const active=Boolean(intent&&address&&intent.address.toLowerCase()===address.toLowerCase()&&phase!==6);
  const enqueue=useCallback(async(trigger:Trigger,turn:number)=>{
    if (!room || !address || !durable) return;
    const valid=intent?.room===String(room)&&intent.address.toLowerCase()===address.toLowerCase()
      &&(!sessionMode(mode)||(lifetimeSessionMode(mode)?intent.expires===0:intent.expires>Math.floor(Date.now()/1000)+90));
    const grant=valid?intent:await authorize(room,address,mode);
    if (!valid) setIntent(grant);
    await schedule(grant,trigger,turn,mode);
  },[address,durable,intent,mode,room]);
  return {team,active,known:known||durable,durable,timed:timedQuickMode(mode),combined:entrySessionMode(mode),message,problem,authorizing,resume,enqueue};
}

export function QuickPlayStatus({runner}: {runner:ReturnType<typeof useQuickRunner>}) {
  if (!runner.known) return null;
  return <section aria-label="Quick Play bots" className="card panel proof">
    <div><strong><Bot size={16}/> Quick Play</strong><small aria-live="polite">{runner.problem||runner.message||(runner.timed?(runner.combined?"Bots play on the server. Roll the dice to start your two minutes.":"Bots play on the server. Your timer starts when you confirm Play Turn."):runner.durable?"Bots play on the server. Your turn stays open when you leave.":"Preparing the three bot seats.")}</small></div>
    {!runner.durable&&!runner.active&&<button className="button secondary" disabled={runner.authorizing} onClick={()=>void runner.resume()}>Resume Bots</button>}
    {(runner.durable||runner.active)&&<span className="pill">Sepolia</span>}
  </section>;
}
