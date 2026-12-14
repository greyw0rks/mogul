"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Building2, Dice5, Gavel, Handshake, Landmark, LockKeyhole, Trophy } from "lucide-react";
import { Board, BOARD_PIECES } from "./Board";
import { CityMusic, CityUpdateFlash, TimedHumanTurn } from "./CityMoments";
import { botProfile } from "../lib/bots";
import { cash, DISTRICTS, getCity, ROUNDS, TILES, upgradeCost } from "../lib/board";
import { propertyQuote, type MarketEvent } from "../lib/market";
import { act, PRACTICE_TURN_SECONDS, botAction, dice, newMatch, readPractice, storePractice, worth, type Action, type Match } from "../lib/practice";

export function MatchTitle({turns, label, children, city=0, unlimited=false}: {unlimited?:boolean;city?:number;turns?: number; label: string; children?: React.ReactNode}) {
  return <div className="page-heading"><div><span className="pill">{label}</span><h1>{getCity(city).name}</h1>
    {turns !== undefined && <p>Round {unlimited?Math.floor(turns/4)+1:`${Math.min(ROUNDS,Math.floor(turns/4)+1)} of ${ROUNDS}`}</p>}</div>{children}</div>;
}

export function PropertyPanel({id, owner, level, children, market=null, city=0, upgrades=[],rentBonuses=[],classed=false,rentDevelopment}: {
  id:number;owner?:string;level:number;city?:number;children?:React.ReactNode;market?:MarketEvent|null;upgrades?:readonly number[];rentBonuses?:readonly number[];classed?:boolean;rentDevelopment?:number;
}) {
  const {tiles,districts}=getCity(city,classed);
  const tile = tiles[id], district = districts[tile.district];
  const quote=propertyQuote(id,level,market,city,upgrades,rentBonuses,classed,rentDevelopment);
  return <section className="card panel property">
    <div className="eyeline"><i style={{background:district.color}}/>{tile.property ? district.name : "City tile"}</div>
    <h2>{tile.name}</h2>
    {tile.property ? <><dl className="property-data">
      {tile.classification&&<div><dt>Property class</dt><dd>{tile.classification.name}</dd></div>}
      <div><dt>Owner</dt><dd>{owner || "City"}</dd></div>
      <div><dt>{owner ? "Development" : "List price"}</dt><dd>{owner ? rentDevelopment===undefined?`Level ${level+1} of 5`:`${level} of 4 upgrades` : cash(quote.price)}</dd></div>
      {owner&&(market||quote.improved||rentDevelopment!==undefined)&&<div><dt>Market value</dt><dd>{cash(quote.value)}</dd></div>}
      <div><dt>Rent</dt><dd>{cash(quote.rent)}</dd></div>
      {quote.ownershipBonus>0&&<div><dt>District rent bonus</dt><dd>+{cash(quote.ownershipBonus)} ({(rentBonuses[tile.district]??0)/100}%)</dd></div>}
    </dl>{quote.improved&&<p className="market-property-note">District infrastructure improves value and rent.</p>}{quote.affected&&<p className="market-property-note">Current district event affects this property.</p>}{children}</>
      : <p>{id===0 ? "Collect M$ 350 each time you pass Headquarters." : tile.bonus>0 ? `Collect ${cash(tile.bonus)} when you land here.` : tile.bonus<0 ? `Pay ${cash(-tile.bonus)} when you land here.` : "Take a breather. Your turn has no payment here."}</p>}
  </section>;
}

export function Practice({initial, onSave, startTile}: {initial: Match | null; onSave: (game: Match) => void; startTile?: number}) {
  const [game,setGame] = useState(() => initial || readPractice() || newMatch());
  const [detail,setDetail] = useState<number | null>(startTile ?? null);
  const [amount,setAmount] = useState("");
  const [trade,setTrade] = useState(false);
  const [tradeBuyer,setTradeBuyer] = useState(1);
  const [notice,setNotice] = useState("");
  const [showCash,setShowCash] = useState(false);
  const [reset,setReset] = useState(false);
  const [rolling,setRolling] = useState(false);
  const [clockNow,setClockNow] = useState(0);
  const mine = game.turn === 0, player = game.players[game.turn];
  const id = detail ?? player.position;
  const landed = TILES[player.position];
  const auction = game.auction;
  const humanTurn=mine&&game.phase!=="complete";
  const held=humanTurn&&!game.turnDeadline;
  const seconds=game.turnDeadline?Math.max(0,Math.min(PRACTICE_TURN_SECONDS,Math.ceil((game.turnDeadline-clockNow)/1000))):PRACTICE_TURN_SECONDS;
  const canAct=humanTurn&&!held&&seconds>0;
  const cityUpdate=game.log.find(message=>/acquired|developed|auction|private deal|bankrupt|Time expired/i.test(message));
  const reserve = auction ? Math.floor(TILES[auction.tile].price / 2) : 0;

  useEffect(() => { storePractice(game); onSave(game); }, [game,onSave]);
  useEffect(()=>{
    const deadline=game.turnDeadline;
    if (!humanTurn || !deadline) return;
    const tick=()=>{
      const now=Date.now();
      setClockNow(now);
      if (now>=deadline) {
        setRolling(false);setTrade(false);setDetail(null);
        setGame(current=>act(current,{type:"timeout",now}));
      }
    };
    tick();
    const interval=window.setInterval(tick,250);
    document.addEventListener("visibilitychange",tick);
    return ()=>{clearInterval(interval);document.removeEventListener("visibilitychange",tick);};
  },[game.turnDeadline,humanTurn]);
  useEffect(() => {
    if (mine || game.phase==="complete" || game.phase==="auction") return;
    const timer = setTimeout(() => {
      setDetail(null);
      setRolling(false);
      setGame(previous => act(previous,botAction(previous)));
    }, game.phase==="roll" ? 660 : 1000);
    return () => clearTimeout(timer);
  }, [game,mine]);
  useEffect(() => {
    if (!rolling) return;
    const timer = setTimeout(() => {
      setGame(old => old.turn===0&&old.turnDeadline&&Date.now()<old.turnDeadline?act(old,{type:"roll",dice:dice()}):old);
      setDetail(null); setRolling(false);
    }, 540);
    return () => clearTimeout(timer);
  },[rolling]);

  function dispatch(action: Action) {
    if (mine&&held&&action.type!=="startTurn") return;
    const now=Date.now();
    const next = mine&&game.turnDeadline&&now>=game.turnDeadline?act(game,{type:"timeout",now}):act(game,action);
    if (next===game) { setNotice("This move is unavailable. Check your funds, the active turn, and the property rules."); return; }
    setNotice("");
    setGame(next);
  }
  return <main id="main" className="inner">
    <MatchTitle unlimited turns={game.turns} label="Local practice"><div className="actions"><CityMusic/><Link className="button secondary" href="/app/play">Back to Lobby</Link></div></MatchTitle>
    {humanTurn&&<div className={held?undefined:"match-turn-clock"}><TimedHumanTurn held={held} seconds={seconds} duration={PRACTICE_TURN_SECONDS}/></div>}
    {cityUpdate&&<CityUpdateFlash key={game.id+cityUpdate} message={cityUpdate} title="City Activity"/>}
    {game.phase === "complete" ? <section className="card panel results">
      <div className="result-art"><img src="/art/ranked.webp" alt=""/><Trophy size={52}/></div>
      <div><h2>{game.winner===0 ? "You built the biggest empire!" : game.winner===null ? "The match ended in a draw" : `${game.players[game.winner].name} wins Emerald City`}</h2>
        <p>{game.players.filter(p=>!p.out).length===1?"The last solvent player wins.":"Final net worth"}</p>
        <ol>{game.players.map((p,i) => ({p,i,value:worth(game,i)})).sort((a,b) => Number(a.p.out)-Number(b.p.out) || b.value-a.value || a.i-b.i).map(({p,value}) => <li key={p.name}><strong>{p.name}</strong><span>{p.out ? "Bankrupt" : cash(value)}</span></li>)}</ol>
        <button className="button primary" onClick={()=>{setGame(newMatch());setDetail(null);setNotice("");}}>Play Again <ArrowRight size={18}/></button>
      </div>
    </section> : <>
      <div className="player-row">{game.players.map((p,i) => <div className={`player-card card ${i===game.turn?"current":""}`} key={p.name}>
        <span className="avatar" style={{background:p.color}}>{p.name[0]}</span><div><strong>{p.name}</strong><small>{BOARD_PIECES[i]} · {p.out ? "Bankrupt" : i===game.turn ? "Taking a turn" : i===0 ? "Human" : botProfile(p.botId, i).style}</small></div>
      </div>)}</div>
      <div className="match-grid">
        <div>
          <div className="card board-card"><Board owners={game.owners} levels={game.levels} positions={game.players.map(p=>p.out ? -1 : p.position)} active={game.turn} tile={id} onSelect={tile=>{setDetail(tile);setTrade(false);setNotice("");}}/>
            <div className="legend">{DISTRICTS.map(d=><span key={d.name}><i style={{background:d.color}}/>{d.name}</span>)}</div>
          </div>
          <section className="card panel game-dock" aria-label="Turn actions">
            <div><strong>{mine ? game.phase==="roll" ? "Your turn" : game.phase==="buy" ? landed.name : game.phase==="auction" ? "Auction in progress" : "Manage your empire" : `${player.name}’s turn`}</strong>
              <small aria-live="polite">{game.log[0]}</small></div>
            {(rolling || game.dice) && <div aria-label={game.dice ? `Dice: ${game.dice.join(" and ")}` : "Rolling dice"} className={`dice ${rolling?"rolling":""}`}>{(game.dice || [1,1]).map((n,i)=><span key={i}>{n}</span>)}</div>}
            <div className="actions">
              {(held || canAct) && game.phase==="roll" && <button className="button primary" disabled={rolling} onClick={()=>{
                if (held) {
                  const now=Date.now();
                  setClockNow(now);
                  dispatch({type:"startTurn",now});
                }
                setRolling(true);
              }}><Dice5 size={19}/> {rolling ? "Rolling…" : "Roll Dice"}</button>}
              {canAct && game.phase==="buy" && <><button className="button primary" disabled={player.cash<landed.price} onClick={()=>dispatch({type:"buy"})}>Buy for {cash(landed.price)}</button><button className="button secondary" onClick={()=>{setAmount("");dispatch({type:"auction"});}}><Gavel size={17}/> Auction</button></>}
              {canAct && (game.phase==="buy" || game.phase==="manage") && <button className={`button ${game.phase==="manage"?"primary":"quiet"}`} onClick={()=>{dispatch({type:"end"});setDetail(null);setTrade(false);}}>{game.phase==="buy"?"Pass":"End Turn"} <ArrowRight size={16}/></button>}
            </div>
          </section>
        </div>
        <aside className="match-side">
          <section className="card panel vault-mini"><div className="eyeline"><Landmark size={16}/> Practice Vault</div><strong>{showCash?cash(game.players[0].cash):"••••••"}</strong>
            <button className="button soft" onClick={()=>setShowCash(v=>!v)}><LockKeyhole size={15}/> {showCash?"Hide Balance":"Show Balance"}</button>
          </section>
          {auction ? <section className="card panel"><div className="eyeline"><Gavel size={16}/> Practice auction</div><h2>{TILES[auction.tile].name}</h2><p>Reserve {cash(reserve)}. AI bids stay hidden in this view.</p>
            <form onSubmit={event=>{event.preventDefault();dispatch({type:"bid",amount:Number(amount)});}}><label htmlFor="practice-bid">Your bid (M$)</label>
              <input id="practice-bid" type="number" step="1" required min={reserve} max={game.players[0].cash} value={amount} onChange={e=>setAmount(e.target.value)}/>
              <div className="actions"><button className="button primary" disabled={(mine&&!canAct) || game.players[0].out || game.players[0].cash<reserve}>Submit Bid</button><button className="button quiet" type="button" disabled={mine&&!canAct} onClick={()=>dispatch({type:"bid",amount:0})}>Pass</button></div>
            </form>
          </section> : <PropertyPanel id={id} owner={game.players[game.owners[id]]?.name} level={game.levels[id]}>
            {canAct&&game.phase==="manage"&&game.owners[id]===0 && <>
              {game.levels[id]<4 && <button className="button primary full" disabled={player.cash<upgradeCost(id,game.levels[id])} onClick={()=>dispatch({type:"upgrade",tile:id})}><Building2 size={16}/> Develop · {cash(upgradeCost(id,game.levels[id]))}</button>}
              <button className="button secondary full" onClick={()=>{setTrade(v=>!v);setAmount("");}}><Handshake size={17}/> {trade?"Close Offer":"Offer a Trade"}</button>
              {trade && <form onSubmit={e=>{e.preventDefault();dispatch({type:"trade",tile:id,buyer:tradeBuyer,amount:Number(amount)});}}>
                <label htmlFor="trade-buyer">Buyer</label><select id="trade-buyer" value={tradeBuyer} onChange={e=>setTradeBuyer(Number(e.target.value))}>{game.players.slice(1).map((p,i)=><option key={p.name} value={i+1} disabled={p.out}>{p.name}</option>)}</select>
                <label htmlFor="trade-price">Asking price (M$)</label><input id="trade-price" type="number" min="1" required value={amount} onChange={e=>setAmount(e.target.value)}/>
                <button className="button primary full">Send Offer</button>
              </form>}
            </>}
          </PropertyPanel>}
          {notice && <p className="alert" role="status">{notice}</p>}
          <section className="card panel match-log"><h2>City Activity</h2>{cityUpdate&&<p className="city-news-highlight">{cityUpdate}</p>}<ul>{game.log.slice(0,5).map((text,i)=><li key={i}>{text}</li>)}</ul></section>
        </aside>
      </div>
    </>}
    <div className="bottom-actions">{reset ? <><span>Replace this practice match?</span><button className="button secondary" onClick={()=>{setGame(newMatch());setDetail(null);setNotice("");setShowCash(false);setRolling(false);setTrade(false);setReset(false);}}>Start Over</button><button className="button quiet" onClick={()=>setReset(false)}>Keep Match</button></> : <button className="button quiet" onClick={()=>setReset(true)}>Restart Practice</button>}</div>
  </main>;
}
