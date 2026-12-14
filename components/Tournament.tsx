"use client";

import Link from "next/link";
import { ArrowRight, ChevronLeft, ShieldCheck, Trophy, UsersRound } from "lucide-react";
import { ZeroAddress } from "ethers";
import { useEffect, useState } from "react";
import { STANDING_TOURNAMENT, describe, readTournament, roomQuery, shortAddress, TOURNAMENT_CONTRACT, TOURNAMENT_ENTRY_CONTRACT, writeAt } from "../lib/chain";
import { useSepoliaFunds, WalletFunding, WalletSetup, type WalletContext } from "./WalletSetup";

type Bracket = Awaited<ReturnType<typeof readTournament>>;
const bracketUrl = (id:bigint,entry:0|1|2) => `/app/tournaments?bracket=${id}${entry?`&entry=${entry}`:""}`;

function Entrants({players,address,winner,awaiting}:{
  players:string[];address:string;winner:string;awaiting:string;
}) {
  return <ul className="tournament-entrants">
    {players.length===0&&<li className="tournament-placeholder">{awaiting}</li>}
    {players.map((player,index)=>player===ZeroAddress ?
      <li key={`open-${index}`} className="tournament-placeholder">Awaiting semifinal {index===0?"A":"B"} winner</li> :
      <li key={player} data-winner={player===winner}>
        <a href={`https://sepolia.etherscan.io/address/${player}`} target="_blank" rel="noreferrer" title={player}>{shortAddress(player)}</a>
        {player.toLowerCase()===address.toLowerCase()&&<span className="pill">You</span>}
        {player===winner&&<span className="tournament-result"><Trophy size={14}/> Winner</span>}
      </li>)}
  </ul>;
}

function BracketMatch({title,players,address,winner,room,waiting,entry}:{
  title:string;players:string[];address:string;winner:string;room:bigint;waiting:string;entry:0|1|2;
}) {
  const state=winner!==ZeroAddress?"Complete":room!==0n?"Ready to play":waiting;
  const member=players.some(player=>player.toLowerCase()===address.toLowerCase());
  return <article className="card panel tournament-match">
    <header><h3>{title}</h3><span className="pill">{state}</span></header>
    <Entrants players={players} address={address} winner={winner} awaiting="Waiting for sign-ups"/>
    {room!==0n&&<Link className={`button ${member&&winner===ZeroAddress?"primary":"secondary"}`}
      href={`/app/match?${roomQuery(room,entry===2?"tournament-standing":entry?"tournament-entry":"tournament")}`} aria-label={`${winner!==ZeroAddress?"View result":member?"Open match":"Watch match"} for ${title}`}>
      {winner!==ZeroAddress?"View Result":member?"Open Match":"Watch Match"} <ArrowRight size={16}/>
    </Link>}
  </article>;
}

function Signup({bracket,walletState,onChange,target}:{bracket:Bracket;walletState:WalletContext;onChange:()=>void;target:string}) {
  const {address}=walletState;
  const member=bracket.entrants.some(player=>player.toLowerCase()===address.toLowerCase());
  const funds=useSepoliaFunds(address);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function change() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {await writeAt(target,member?"withdrawTournament":"signUpTournament",bracket.id);}
    catch (failure) {setError(describe(failure));}
    finally {onChange();setBusy(false);}
  }
  return <>
    <p role="status" className="ranked-queue-count"><UsersRound size={17}/> {bracket.signedUp} of 8 wallets signed up</p>
    <p>{member?"You’re signed up. Return with the same wallet to find your match when the bracket fills.":(target===TOURNAMENT_ENTRY_CONTRACT||target===STANDING_TOURNAMENT)?"Confirm once to enter. The same browser key covers your semifinal and final.":"Sign up with your Sepolia wallet. Semifinals start when all eight seats are filled."}</p>
    {!address?<WalletSetup walletState={walletState}/>:<>
      {funds.balance===0n&&<WalletFunding state={funds} address={address}/>}
      <button type="button" className={`button ${member?"secondary":"primary"}`} disabled={busy||(funds.balance===0n&&(!member||target!==TOURNAMENT_ENTRY_CONTRACT&&target!==STANDING_TOURNAMENT))} onClick={()=>void change()}>
        {busy?(member&&(target===TOURNAMENT_ENTRY_CONTRACT||target===STANDING_TOURNAMENT)?"Withdrawing…":"Confirm in your wallet…"):member?"Withdraw Sign-up":"Sign Up"}
      </button>
    </>}
    {error&&<p className="alert error" role="alert">{error}</p>}
  </>;
}

export function Tournament({requested,walletState,entry}:{requested:bigint|null;walletState:WalletContext;entry:0|1|2}) {
  const target=entry===2?STANDING_TOURNAMENT:entry?TOURNAMENT_ENTRY_CONTRACT:TOURNAMENT_CONTRACT;
  const [bracket,setBracket]=useState<Bracket|null>(null);
  const [failed,setFailed]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const visibleId=bracket?.id??requested;
  const address=walletState.address;
  useEffect(()=>{
    if (!target) return;
    let active=true,pending=false;
    let pinned=visibleId;
    const load=async()=>{
      if (pending||document.hidden) return;
      pending=true;
      try {
        const next=await readTournament(pinned,target);
        if (active) {pinned=next.id;setBracket(next);setFailed(false);}
      } catch {if (active) setFailed(true);}
      finally {pending=false;}
    };
    void load();
    const interval=window.setInterval(load,8000);
    document.addEventListener("visibilitychange",load);
    return ()=>{active=false;window.clearInterval(interval);document.removeEventListener("visibilitychange",load);};
  },[visibleId,refresh,target]);
  const reload=()=>setRefresh(value=>value+1);
  const status=bracket?.winners[2]!==undefined&&bracket.winners[2]!==ZeroAddress?"complete":bracket?.signedUp===8?"playing":"registration";
  return <main className="inner" id="main">
    <div className="page-heading"><div><h1>Tournaments</h1><p>Eight wallets compete in two semifinals and a head-to-head final on Sepolia. {entry===2&&"The last player standing wins. Three consecutive missed rolls eliminate you."}</p></div>
      <div className="actions">
        {entry===2&&<Link className="button quiet" href="/app/tournaments?entry=1">Previous season</Link>}
        {entry===1&&TOURNAMENT_CONTRACT&&<Link className="button quiet" href="/app/tournaments?archive=1">Earlier Brackets</Link>}
        {entry!==2&&STANDING_TOURNAMENT&&<Link className="button quiet" href="/app/tournaments">Current Tournament</Link>}
        <Link className="button secondary" href="/app/competitive"><ChevronLeft size={17}/> Competitive Arena</Link>
      </div>
    </div>
    {!target?<section className="card panel"><h2>Tournament contracts are unavailable in this build</h2></section>:
      !bracket?<section className="card panel">
        <p role="status">{failed?"Couldn’t load the Sepolia bracket.":"Loading the Sepolia bracket…"}</p>
        {failed&&<button className="button secondary" type="button" onClick={reload}>Retry Bracket</button>}
      </section>:<>
      <section className="card panel ranked-queue tournament-hero">
        <div>
          <div className="eyeline"><ShieldCheck size={17}/> Tournament · Sepolia</div>
          <h2>Emerald City Cup #{String(bracket.id)}</h2>
          {status==="registration"&&STANDING_TOURNAMENT&&entry!==2?<Link href="/app/tournaments">Join current tournament</Link>:status==="registration"?<Signup key={`${bracket.id}/${address.toLowerCase()}`} bracket={bracket} walletState={walletState} onChange={reload} target={target}/>:
            status==="complete"?<p className="tournament-champion"><Trophy size={20}/> Champion <strong title={bracket.winners[2]}>{shortAddress(bracket.winners[2])}</strong></p>:
              <p>Verified semifinal winners advance directly to the final.</p>}
          {bracket.current>bracket.id&&<Link className="button secondary" href={bracketUrl(bracket.current,entry)}>Current Tournament <ArrowRight size={16}/></Link>}
        </div>
        <img src="/art/ranked.webp" alt="" width={255} height={152}/>
      </section>
      <section className="play-heading" aria-label="Tournament bracket">
        <div className="section-header tournament-bracket-header"><h2>Bracket</h2><div className="actions">
          {bracket.id>1n&&<Link className="button quiet" href={bracketUrl(bracket.id-1n,entry)}><ChevronLeft size={16}/> Previous Tournament</Link>}
          <button className="button quiet" type="button" onClick={reload}>Refresh Bracket</button>
        </div></div>
        {failed&&<p role="status" className="alert">Showing the last confirmed bracket while Sepolia reconnects.</p>}
        <div className="screen-grid tournament-semifinals">
          {[0,1].map(stage=><BracketMatch key={stage} title={stage===0?"Semifinal A":"Semifinal B"}
            players={bracket.entrants.slice(stage*4,stage*4+4).filter(player=>player!==ZeroAddress)} address={address}
            winner={bracket.winners[stage]} room={bracket.rooms[stage]} waiting="Awaiting sign-ups" entry={entry}/>)}
        </div>
        <div className="tournament-connector" aria-hidden="true"/>
        <div className="tournament-final">
          <BracketMatch title="Final" players={bracket.winners.slice(0,2)} address={address}
            room={bracket.rooms[2]} winner={bracket.winners[2]} waiting="Awaiting semifinal winners" entry={entry}/>
        </div>
      </section>
      </>}
  </main>;
}
