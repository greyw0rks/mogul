import Link from "next/link";
import { ArrowRight, BookOpen, Building2, Dice5, Gavel, Handshake, ShieldCheck } from "lucide-react";
import { Board } from "../components/Board";

export default function Landing() {
  return <div className="landing">
    <header className="landing-nav">
      <Link className="wordmark" href="/"><img src="/mark.svg" alt="" /> MOGUL</Link>
      <nav aria-label="Landing navigation"><a href="#game">Game</a><a href="#how">How to Play</a><Link href="/app/play">Game Modes</Link><Link href="/app/competitive">Leaderboard</Link><Link href="/app/community">Community</Link></nav>
      <Link className="button primary" href="/app">Play Now <ArrowRight size={17}/></Link>
    </header>
    <main>
      <section className="landing-hero">
        <div>
          <h1>Everyone sees your empire. <span>Nobody knows your wealth.</span></h1>
          <p>Build properties, negotiate secret deals and outsmart your rivals in a confidential multiplayer economy.</p>
          <div className="actions"><Link href="/app" className="button primary">Play MOGUL <ArrowRight size={18}/></Link><a href="#game" className="button secondary"><BookOpen size={18}/> Explore the Board</a></div>
          <Link href="/app/privacy" className="landing-zama"><ShieldCheck size={19}/> Built with Zama</Link>
        </div>
        <img className="landing-city" src="/art/hero.webp" alt="An isometric city with a crowned headquarters, colorful board tiles and floating dice"/>
      </section>
      <section className="landing-board" id="game">
        <div><h2>Meet Emerald City</h2><p>From Willow Row to Crown Terminal, every stop is a chance to grow your empire.</p><Link className="button primary" href="/app/match">Try a practice match <ArrowRight size={17}/></Link></div>
        <Board compact/>
      </section>
      <section className="landing-how" id="how">
        <h2>How to play</h2>
        <div className="steps">
          {[[Dice5,"Roll","Move through four districts and collect salary as you pass Headquarters."],[Building2,"Build","Acquire properties, develop them and collect rent when rivals arrive."],[Gavel,"Bid","Set your own price in a sealed auction. The winning player is published."],[Handshake,"Deal","Negotiate a sale with another mogul and keep the agreed amount between you."]].map(([Icon,title,copy]) => {
            const StepIcon = Icon as typeof Dice5;
            return <article className="card" key={String(title)}><StepIcon/><h3>{String(title)}</h3><p>{String(copy)}</p></article>;
          })}
        </div>
      </section>
      <section className="landing-faq"><h2>Questions about MOGUL</h2>
        <details><summary>Do I need a wallet?</summary><p>Play a local practice match with three AI rivals from any browser. The four-player Sepolia game requires four wallets and a configured MOGUL contract.</p></details>
        <details><summary>What can my rivals see?</summary><p>In a Zama match, rivals see board positions, ownership, auction participation and the winner. Balances, bid amounts and agreed trade amounts remain encrypted. Gameplay outcomes can reveal clues about affordability.</p></details>
        <details><summary>Does Mogul Cash have real value?</summary><p>Mogul Cash is match currency. Each match starts with a fresh balance.</p></details>
      </section>
    </main>
    <footer className="landing-footer"><Link href="/" className="wordmark"><img src="/mark.svg" alt=""/> MOGUL</Link><Link href="/app/privacy">Privacy Center</Link><Link href="/app" className="button primary">Enter MOGUL <ArrowRight size={16}/></Link></footer>
  </div>;
}
