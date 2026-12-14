"use client";

import Link from "next/link";
import { ArrowRight, ShieldCheck, Trophy, UsersRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { describe, ACTIVE_RANKED_CONTRACT, ACTIVE_TOURNAMENT_CONTRACT, RANKED_ENTRY_CONTRACT, readRankedLeaderboard, readRankedQueue, roomQuery, shortAddress, writeAt } from "../lib/chain";
import { useSepoliaFunds, WalletFunding, WalletSetup, type WalletContext } from "./WalletSetup";

function useRankedSnapshot<T>(load:()=>Promise<T>,interval:number) {
  const [data,setData]=useState<T|null>(null);
  const [failed,setFailed]=useState(false);
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    let mounted=true,pending=false;
    const update=async()=>{
      if (pending||document.hidden) return;
      pending=true;
      try {
        const response=await load();
        if(mounted){setData(response);setFailed(false);}
      } catch {
        if(mounted) setFailed(true);
      } finally {pending=false;}
    };
    void update();
    const timer=window.setInterval(update,interval);
    document.addEventListener("visibilitychange",update);
    return ()=>{mounted=false;window.clearInterval(timer);document.removeEventListener("visibilitychange",update);};
  },[load,interval,refresh]);
  return {data,failed,refresh:()=>setRefresh(value=>value+1)};
}

function RankedQueue({address}: {address:string}) {
  const load=useCallback(()=>readRankedQueue(address),[address]);
  const {data,failed,refresh}=useRankedSnapshot(load,5000);
  const [busy,setBusy]=useState("");
  const [error,setError]=useState("");
  const funds=useSepoliaFunds(address);
  async function change(join:boolean) {
    if (busy) return;
    setBusy(join?"Joining queue…":"Leaving queue…");
    setError("");
    try {await writeAt(join?ACTIVE_RANKED_CONTRACT:(data?.target??ACTIVE_RANKED_CONTRACT),join?"joinRankedQueue":"leaveRankedQueue");}
    catch (failure) {setError(describe(failure));}
    finally {refresh();setBusy("");}
  }
  if (!data) return failed ? <><p role="status">The ranked queue is temporarily unavailable.</p><button type="button" className="button secondary" onClick={refresh}>Retry Queue</button></>
    : <p role="status">Checking your ranked seat…</p>;
  if (data.active) return <>
    <p>Your four-player match is ready. Reopen it from this wallet at any time.</p>
    <Link className="button primary" href={`/app/match?${roomQuery(data.room,data.mode)}`}>Open Ranked Match <ArrowRight size={16}/></Link>
  </>;
  return <>
    <p role="status" className="ranked-queue-count"><UsersRound size={16}/> {data.waiting} of 4 wallets waiting</p>
    <p>{data.expires ? `You’re queued until ${new Intl.DateTimeFormat(undefined,{timeStyle:"short"}).format(data.expires*1000)}. You can close this tab and return with the same wallet.` : "Confirm once to queue. The fourth wallet starts the match, and your browser key handles the rest. Your spot stays open for 15 minutes. The last player standing wins. Miss three consecutive rolls and you’re eliminated."}</p>
    {funds.balance===0n&&<WalletFunding address={address} state={funds}/>}
    <div className="actions">
      <button type="button" className={`button ${data.expires?"secondary":"primary"}`} disabled={Boolean(busy)||failed||(funds.balance===0n&&(!data.expires||data.target!==RANKED_ENTRY_CONTRACT&&data.target!==ACTIVE_RANKED_CONTRACT))} onClick={()=>void change(!data.expires)}>
        {busy || (data.expires?"Leave Ranked Queue":"Join Ranked Queue")}
      </button>
      {data.lastRoom!==0n&&<Link className="button secondary" href={`/app/match?${roomQuery(data.lastRoom,data.lastMode)}`}>Last Ranked Result</Link>}
    </div>
    {failed&&<p className="alert" role="status">Waiting for Sepolia to refresh the queue.</p>}
    {error&&<p className="alert error" role="alert">{error}</p>}
  </>;
}

function Leaderboard({address}: {address:string}) {
  const {data,failed,refresh}=useRankedSnapshot(readRankedLeaderboard,15000);
  const [visible,setVisible]=useState(25);
  const myRank=address?data?.findIndex(row=>row.player.toLowerCase()===address.toLowerCase()):-1;
  const players=data??[];
  const rows=players.slice(0,visible);
  return <section className="card panel play-heading">
    <div className="section-header">
      <h2>Sepolia Leaderboard</h2>
      <button type="button" className="button quiet" onClick={refresh}>Refresh Standings</button>
    </div>
    <p>Three points per verified ranked win. Ties use win rate, then wallet address.</p>
    {failed&&<p className="alert" role="status">{data?"Showing the last confirmed standings.":"Couldn’t load standings."}</p>}
    {!data&&!failed&&<p role="status">Loading ranked results…</p>}
    {data?.length===0&&<p>No ranked matches have finished yet.</p>}
    {players.length>0&&<>
      {myRank!==undefined&&myRank>=visible&&<p>Your position is #{myRank+1}.</p>}
      <div className="table-scroll">
        <table className="ranked-table" aria-label="Sepolia ranked standings">
          <thead><tr>{["Rank","Wallet","Points","Played","Wins","Losses","Win rate"].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{rows.map((row,i)=>{
            const mine=row.player.toLowerCase()===address.toLowerCase();
            return <tr key={row.player} className={mine?"ranked-self":undefined}>
              <td>{i+1}</td>
              <th scope="row"><a href={`https://sepolia.etherscan.io/address/${row.player}`} title={row.player} target="_blank" rel="noreferrer">{shortAddress(row.player)}</a>{mine&&<span className="pill">You</span>}</th>
              <td><strong>{row.points}</strong></td><td>{row.matches}</td><td>{row.wins}</td><td>{row.losses}</td><td>{row.rate}%</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      {rows.length<players.length&&<button type="button" className="button secondary" onClick={()=>setVisible(value=>value+25)}>Show more</button>}
    </>}
  </section>;
}

export function Ranked({walletState}: {walletState:WalletContext}) {
  return <main id="main" className="inner">
    <div className="page-heading"><div><h1>Competitive Arena</h1><p>Join a four-wallet ranked match on Sepolia.</p></div>
      {ACTIVE_TOURNAMENT_CONTRACT&&<Link href="/app/tournaments" className="button secondary"><Trophy size={17}/> Tournaments <ArrowRight size={16}/></Link>}
    </div>
    <section className="card panel ranked-queue">
      <div>
        <div className="eyeline"><ShieldCheck size={17}/> Ranked · Sepolia</div>
        <h2>Ranked Matchmaking</h2>
        {!ACTIVE_RANKED_CONTRACT ? <p>Ranked matchmaking is unavailable in this build.</p> : !walletState.address ?
          <WalletSetup walletState={walletState}/> : <RankedQueue key={walletState.address.toLowerCase()} address={walletState.address}/>}
      </div>
      <img src="/art/ranked.webp" alt="" width={255} height={152}/>
    </section>
    {ACTIVE_RANKED_CONTRACT&&<Leaderboard address={walletState.address}/>}
  </main>;
}

export function RankedEntry() {
  if (!ACTIVE_RANKED_CONTRACT) return null;
  return <article className="card play-card">
    <img src="/art/ranked.webp" alt=""/>
    <div><span className="pill"><Trophy size={15}/> Ranked · Sepolia</span><h2>Ranked Matchmaking</h2>
      <p>Queue with three other wallets and earn points from verified match results.</p>
      <Link className="button primary" href="/app/competitive">Open Competitive Arena <ArrowRight size={16}/></Link>
    </div>
  </article>;
}
