"use client";

import Link from "next/link";
import { ArrowRight, Building2, CircleUserRound, Copy, ExternalLink, Gavel, ShieldCheck, Star, Trophy, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { ACHIEVEMENTS } from "../lib/achievements";
import { shortAddress, SOCIAL_CONTRACT } from "../lib/chain";
import { profileAddress, profilesAvailable, profileUrl, readProfile } from "../lib/profile-chain";
import { COMPLETION_XP, WIN_XP, XP_PER_LEVEL } from "../lib/progression";
import { WalletSetup, type WalletContext } from "./WalletSetup";

const number = new Intl.NumberFormat("en-US");
const explorer = "https://sepolia.etherscan.io";
const historyPageSize = 10;
const achievementIcons = {purchase:Building2,auction:Gavel,match:Trophy};

function WalletProfile({address,own}: {address:string;own:boolean}) {
  const [data,setData] = useState<Awaited<ReturnType<typeof readProfile>>|null>(null);
  const [failed,setFailed] = useState(false);
  const [check,setCheck] = useState(0);
  const [shown,setShown] = useState(historyPageSize);
  const [copyStatus,setCopyStatus] = useState("");
  useEffect(() => {
    let active = true, loading = false;
    async function load() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const snapshot = await readProfile(address);
        if (active) { setData(snapshot); setFailed(false); }
      } catch {
        if (active) setFailed(true);
      } finally { loading = false; }
    }
    void load();
    const timer = window.setInterval(load,20000);
    document.addEventListener("visibilitychange",load);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange",load);
    };
  },[address,check]);

  async function copyProfile() {
    try {
      await navigator.clipboard.writeText(new URL(profileUrl(address),location.origin).href);
      setCopyStatus("Profile link copied.");
    } catch {
      setCopyStatus("Clipboard unavailable.");
    }
  }

  return <>
    <section className="card panel player-profile">
      <div className="player-profile-header">
        <div className="player-profile-identity">
          <span className="avatar"><CircleUserRound aria-hidden size={26}/></span>
          <div><div className="eyeline"><ShieldCheck size={15}/> Ethereum Sepolia</div>
            <h2>{own?"Your wallet":shortAddress(address)}</h2>
            <a href={`${explorer}/address/${address}`} target="_blank" rel="noreferrer" className="player-profile-address">{address}<ExternalLink size={13}/></a>
          </div>
        </div>
        <div className="actions">
          {!own&&<Link className="button secondary" href="/app/profile">My Profile</Link>}
          {!own&&SOCIAL_CONTRACT&&<Link className="button secondary" href={`/app/community?friend=${address}`}><UserPlus size={16}/> Add Friend</Link>}
          <button className="button secondary" type="button" onClick={copyProfile}><Copy size={16}/> Copy Profile Link</button>
          {copyStatus&&<small role="status">{copyStatus}</small>}
        </div>
      </div>
      {failed&&<div className="actions">
        <p role="status">{data?"Showing the last confirmed profile while Sepolia reconnects.":"Couldn’t read Sepolia results."}</p>
        <button className="button secondary" onClick={()=>setCheck(previous=>previous+1)}>Retry</button>
      </div>}
      {!data&&!failed&&<p role="status">Checking verified Sepolia results…</p>}
      {data&&<div className="player-progression">
        <div className="player-level">
          <div><h3><Star size={20}/> Level {number.format(data.level)}</h3><strong>{number.format(data.xp)} total XP</strong></div>
          <progress aria-label="XP toward next level" value={data.levelXp} max={XP_PER_LEVEL}/>
          <p>{number.format(XP_PER_LEVEL-data.levelXp)} XP to Level {number.format(data.level+1)}</p>
        </div>
        <dl className="player-stats">
          <div><dt>Matches</dt><dd>{number.format(data.history.length)}</dd></div>
          <div><dt>Wins</dt><dd>{number.format(data.wins)}</dd></div>
          <div><dt>Losses</dt><dd>{number.format(data.losses)}</dd></div>
          {data.draws>0&&<div><dt>Draws</dt><dd>{number.format(data.draws)}</dd></div>}
        </dl>
      </div>}
      <p className="player-profile-rule">Earn {COMPLETION_XP} XP for a completed Sepolia match and {WIN_XP} bonus XP for a win. Each level takes {XP_PER_LEVEL} XP.</p>
    </section>

    {data&&<section className="card panel play-heading" aria-labelledby="achievements-title">
      <div className="achievement-heading"><h2 id="achievements-title">Achievements</h2>
        <span className="pill">{Object.keys(data.achievements).length} of {ACHIEVEMENTS.length} earned</span></div>
      <ul className="achievement-grid">{ACHIEVEMENTS.map(({id,name,description})=>{
        const proof = data.achievements[id];
        const Icon = achievementIcons[id];
        return <li key={id} className="achievement-badge" data-earned={Boolean(proof)}>
          <div className="achievement-badge-top"><span className="achievement-badge-icon"><Icon aria-hidden size={20}/></span>
            <span className="pill">{proof?"Earned":"Locked"}</span></div>
          <h3>{name}</h3><p>{description}</p>
          {proof&&<a href={`${explorer}/tx/${proof.transaction}`} target="_blank" rel="noreferrer"
            aria-label={`View Sepolia receipt for ${name}`}>View receipt <ExternalLink aria-hidden size={13}/></a>}
        </li>;
      })}</ul>
    </section>}

    {data&&<section className="card panel play-heading">
      <h2>Verified Match History</h2>
      {data.history.length===0?<><p>No confirmed Sepolia results for this wallet yet.</p>
        {own&&<Link className="button primary" href="/app/play">Play on Sepolia <ArrowRight size={16}/></Link>}</>:
        <ul className="player-history">{data.history.slice(0,shown).map(result=><li key={`${result.contract}/${result.room}`}>
          <Link href={result.href}><strong>{result.label} · Room #{String(result.room)}</strong><small>View match result</small></Link>
          <span className="pill" data-outcome={result.outcome}>{result.outcome}</span>
          <strong>+{result.earned} XP</strong>
          <a aria-label={`Sepolia receipt for ${result.label} room ${result.room}`} href={`${explorer}/tx/${result.transaction}`} target="_blank" rel="noreferrer"><ExternalLink size={15}/></a>
        </li>)}</ul>}
      {data.history.length>shown&&<button className="button secondary" onClick={()=>setShown(count=>count+historyPageSize)}>Show Older Matches</button>}
    </section>}
  </>;
}

export function Profile({requested,walletState}: {requested:string|null;walletState:WalletContext}) {
  const address = requested===null ? walletState.address : profileAddress(requested);
  return <main className="inner" id="main">
    <div className="page-heading"><div><span className="pill">Progression</span><h1>Player Profile</h1><p>XP and match history tied to a Sepolia wallet.</p></div></div>
    {!profilesAvailable ? <section className="card panel"><p>Connect this build to a MOGUL Sepolia deployment to view progression.</p></section> :
      requested!==null&&!address ? <section className="card panel"><p>This profile link needs a valid Ethereum address.</p><Link className="button primary" href="/app/profile">Open My Profile</Link></section> :
      address ? <WalletProfile key={address} address={address} own={address.toLowerCase()===walletState.address.toLowerCase()}/> :
      <section className="card panel"><h2>Connect your wallet</h2><WalletSetup walletState={walletState}/></section>}
  </main>;
}
