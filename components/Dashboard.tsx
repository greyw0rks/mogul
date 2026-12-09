"use client";

import Link from "next/link";
import { ArrowRight, Bell, BookOpen, Building2, ChevronRight, CircleDollarSign, Clock3, Crown, Dice5, Gavel, Layers3, Play, ShieldCheck, Trophy, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { cash, ROUNDS } from "../lib/board";
import { RANKED_CONTRACT } from "../lib/chain";
import { emptyProgress, readProgress, type Match } from "../lib/practice";

export const modes = [
  { name: "Classic", detail: "Property domination", icon: Dice5, art: "classic", supported: true },
  { name: "Ranked", detail: "Competitive matches", icon: Trophy, art: "ranked", supported: Boolean(RANKED_CONTRACT) },
  { name: "Corporate Wars", detail: "Acquisitions and warfare", icon: Building2, art: "corporate", supported: false },
  { name: "Auction Wars", detail: "Confidential bidding", icon: Gavel, art: "auction", supported: false }
];

export function Dashboard({match}: {match: Match | null}) {
  const [selected, setSelected] = useState(0);
  const mode = modes[selected];
  const ranked=mode.name==="Ranked"&&mode.supported;
  const [progress,setProgress] = useState(emptyProgress);
  useEffect(()=>{setProgress(readProgress());},[match]);
  const stats = [
    [Building2, "Properties", progress.acquired],
    [Layers3, "Districts", progress.districts],
    [CircleDollarSign, "Lifetime rent", cash(progress.rent)],
    [Gavel, "Auctions won", progress.auctions],
    [Crown, "Rank", "Unranked"]
  ] as const;
  const news = [
    { art:"classic", title:"Welcome to Emerald City", detail:"Take your first practice turn.", action:"Play", url:"/app/match" },
    { art:"auction", title:"Confidential Auctions", detail:"Learn how sealed bidding works.", action:"Explore", url:"/app/auctions" },
    { art:"corporate", title:"The Private Vault", detail:"Get to know your match finances.", action:"View", url:"/app/bank" }
  ];
  return <div className="dashboard">
    <main className="dash-main" id="main">
      <section className="hero">
        <img className="hero-art" src="/art/hero.webp" alt=""/>
        <div className="hero-copy">
          <div className="hero-label"><strong>MOGUL</strong><Link href="/app/privacy"><ShieldCheck size={15}/> Confidential Game on Zama</Link></div>
          <h1>Build your empire.<br/>Conceal your wealth.<br/>Control the city.</h1>
          <p>A confidential economic strategy game<br className="hero-br"/> of property, deals and power.</p>
          <div className="actions">
            <Link className="button hero-primary" href="/app/play">Play Now <span><Play size={15} fill="currentColor"/></span></Link>
            <Link className="button hero-secondary" href="/app/guide"><BookOpen size={18}/> How It Works</Link>
          </div>
        </div>
      </section>
      <section>
        <div className="section-header"><h2>Game Modes</h2><Link href="/app/play">See All Modes <ArrowRight size={16}/></Link></div>
        <div className="mode-grid">
          {modes.map(({name,detail,icon:Icon,art},i) => <button key={name} type="button" className="mode-card" aria-pressed={selected===i} onClick={() => setSelected(i)}>
            <img src={`/art/${art}.webp`} alt=""/>
            <div><Icon size={21}/><span><strong>{name}</strong><small>{detail}</small></span></div>
          </button>)}
        </div>
      </section>
      <section>
        <div className="section-header"><h2>Your Empire</h2>{match && <Link href="/app/empire?view=practice">Practice stats <ChevronRight size={15}/></Link>}</div>
        <div className="stats">{stats.map(([Icon,label,value]) => <div className="stat" key={label}><Icon size={23}/><span>{label}</span><strong>{value}</strong></div>)}</div>
      </section>
      <section>
        <div className="section-header"><h2>{match?.phase === "complete" ? "Last Match" : match ? "Continue Playing" : "Start Here"}</h2></div>
        <div className="continue card">
          <img src="/art/city.webp" alt=""/>
          <div><strong>{match ? "Emerald City — Practice" : "Your first match"}</strong><small>{match?.phase === "complete" ? match.winner === 0 ? "You won" : "Match complete" : match ? `Round ${Math.floor(match.turns/4)+1} of ${ROUNDS}` : "Learn the rules with three AI rivals"}</small></div>
          <Link className="button soft" href={match ? "/app/match" : "/app/guide"}>{match?.phase === "complete" ? "Match Details" : match ? "Resume" : "How to Play"} <ArrowRight size={16}/></Link>
        </div>
      </section>
    </main>
    <aside className="dash-side" aria-label="News and featured city">
      <section className="news">
        <div className="section-header"><h2><span className="city-pop-icon"><Bell size={17}/></span>City News</h2></div>
        {news.map(item => <article key={item.title}><img src={`/art/${item.art}.webp`} alt=""/><div><strong>{item.title}</strong><small>{item.detail}</small></div><Link href={item.url}>{item.action}</Link></article>)}
      </section>
      <section className="feature card">
        <Link href="/app/guide" className="city-media" aria-label="Explore Emerald City and learn how to play"><img src="/art/city.webp" alt="The Emerald City bank district"/><span><Play size={21} fill="currentColor"/></span></Link>
        <h2>Emerald City</h2>
        <span className="pill">{mode.name}</span>
        <p>{ranked ? "Compete in four-wallet Sepolia matches and climb the leaderboard with verified wins." : mode.supported ? "Acquire properties, negotiate private deals and control key districts to build the most valuable empire." : `${mode.detail}. This mode is planned for a future release.`}</p>
        <div className="city-facts"><div><UsersRound/><strong>4</strong><small>Players</small></div><div><Clock3/><strong>8</strong><small>Rounds</small></div><div><Layers3/><strong>24</strong><small>Tiles</small></div></div>
        <Link className="button primary full" href={ranked?"/app/competitive":"/app/play"}>{ranked?"Join Ranked":mode.supported ? "Enter the City" : "Browse Playable Modes"} <ArrowRight size={19}/></Link>
      </section>
    </aside>
  </div>;
}
