"use client";

import { Bell, Clock3, Volume2, VolumeX, X, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Room } from "../lib/chain";
import { getCity } from "../lib/board";
import { INFRASTRUCTURE_EFFECT, districtTimeline, districtUpdate, marketChanges, marketHeadline, worldEvent, type MarketEvent } from "../lib/market";
import { repairStatus } from "../lib/protection";
import { MarketBrief } from "./MarketOverview";

export function CityMusic() {
  const player=useRef<HTMLAudioElement|null>(null);
  const [playing,setPlaying]=useState(false);
  const [notice,setNotice]=useState("");
  useEffect(()=>()=>{player.current?.pause();},[]);
  async function toggle() {
    setNotice("");
    if (player.current&&!player.current.paused) {
      player.current.pause();
      setPlaying(false);
      return;
    }
    const audio=player.current??new Audio("/audio/market-lobby.ogg");
    audio.loop=true;
    audio.volume=.65;
    player.current=audio;
    try {await audio.play();setPlaying(true);}
    catch {setNotice("Nature sounds could not start. Try again.");}
  }
  return <div className="city-audio">
    <button className="button secondary" type="button" aria-pressed={playing} onClick={()=>void toggle()}>
      {playing?<Volume2 size={16}/>:<VolumeX size={16}/>} Nature Sounds
    </button>
    {notice&&<small role="status">{notice}</small>}
  </div>;
}

export function TurnCountdown({seconds,expired="Passing your turn…",label="Turn countdown"}: {seconds:number;expired?:string;label?:string}) {
  return <div className="turn-clock" data-low={seconds<=10} aria-label={label} role="timer">
    <Clock3 size={17} aria-hidden="true"/><strong>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</strong>
    {seconds===0&&<small>{expired}</small>}
  </div>;
}

export function TimedHumanTurn({held,seconds,duration=60,busy=false,onStart}: {held:boolean;seconds:number;duration?:number;busy?:boolean;onStart?:()=>void}) {
  if (held) return <aside className="city-pop your-turn-pop" aria-label="Your turn">
    <span className="city-pop-icon"><Zap size={19} aria-hidden="true"/></span>
    <div role="status"><strong>Your turn</strong><small>{onStart?"Play Turn starts your 60-second timer.":"Roll the dice below the board to start your two minutes."}</small></div>
    {onStart&&<button type="button" className="button primary" disabled={busy} onClick={onStart}>{busy?"Starting…":"Play Turn"}</button>}
  </aside>;
  return <TurnCountdown seconds={seconds} label={duration===120?"Two-minute turn countdown":"60-second turn countdown"}/>;
}

export function TurnReadyNotice() {
  const [dismissed,setDismissed]=useState(false);
  if (dismissed) return null;
  return <aside className="city-pop your-turn-pop" aria-label="Your turn">
    <span className="city-pop-icon"><Zap size={19} aria-hidden="true"/></span>
    <div role="status"><strong>Your turn</strong><small>Your turn is active on Sepolia.</small></div>
    <button className="icon-button" aria-label="Dismiss turn notice" onClick={()=>setDismissed(true)}><X size={16}/></button>
  </aside>;
}

export function CityUpdateFlash({message,title="City News"}:{message:string;title?:string}) {
  const [dismissed,setDismissed]=useState(false);
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>;
    const schedule=()=>{
      clearTimeout(timer);
      if (!document.hidden) timer=setTimeout(()=>setDismissed(true),12_000);
    };
    schedule();
    document.addEventListener("visibilitychange",schedule);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",schedule);};
  },[]);
  if (!message || dismissed) return null;
  return <aside className="city-pop city-news-pop" aria-label="City update">
    <span className="city-pop-icon"><Bell size={17} aria-hidden="true"/></span>
    <div role="status"><strong>{title}</strong><small>{message}</small></div>
    <button className="icon-button" aria-label="Dismiss city update" onClick={()=>setDismissed(true)}><X size={16}/></button>
  </aside>;
}

export function HumanTurn({ready,turn,busy}: {ready:boolean;turn:number;busy:boolean}) {
  const [started,setStarted]=useState<number|null>(null);
  const [seconds,setSeconds]=useState(60);
  const running=ready&&started===turn;
  useEffect(()=>{
    if (ready&&busy) setStarted(turn);
  },[ready,busy,turn]);
  useEffect(()=>{
    setSeconds(60);
    if (!running) return;
    let elapsed=0;
    let last=performance.now();
    const step=()=>{
      const now=performance.now();
      if (!document.hidden) elapsed+=now-last;
      last=now;
      setSeconds(Math.max(0,60-Math.floor(elapsed/1000)));
    };
    const sync=()=>{last=performance.now();};
    const timer=setInterval(step,250);
    document.addEventListener("visibilitychange",sync);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener("visibilitychange",sync);
    };
  },[running,turn]);
  if (!ready) return null;
  if (!running) return <aside className="city-pop your-turn-pop" role="status">
    <span className="city-pop-icon"><Zap size={19}/></span>
    <div><strong>Your turn</strong><small>Emerald City is waiting for your move.</small></div>
    <button type="button" className="button primary" onClick={()=>setStarted(turn)}>Play Turn</button>
  </aside>;
  return <div className="turn-clock" data-low={seconds<=10} aria-label="60-second turn countdown" role="timer">
    <Clock3 size={17}/><strong>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</strong>
    {seconds===0&&<small>Your turn is still open.</small>}
  </div>;
}

function DistrictTimeline({forecast,round,city,closed}: {forecast:MarketEvent;round:number;city:number;closed:boolean}) {
  return <div className="district-timeline">
    <strong>{marketHeadline(forecast,city,true)}</strong>
    <p>{worldEvent(forecast).detail}</p>
    <ol aria-label={`District event timeline for ${worldEvent(forecast).name}`}>
      {districtTimeline(forecast).map(step=><li key={step.round} aria-current={step.round===round?"step":undefined} data-past={step.round<round}>
        <span>{step.round===9?"Final scoring":`Round ${step.round}`}</span>
        <div><strong>{step.name}</strong><small>{closed&&step.round>round?"Match ended":
          step.market.valueBps===10_000&&step.market.rentBps===10_000?"Baseline prices and rents":marketChanges(step.market)}</small></div>
      </li>)}
    </ol>
  </div>;
}

export function LiveCityNews({room,label,living=false}: {room:Room;label:(index:number)=>string;living?:boolean}) {
  const previous=useRef(room);
  const [items,setItems]=useState<string[]>([]);
  const [expanded,setExpanded]=useState(false);
  const seeded=useRef(false);
  const round=Math.floor(room.turns/4)+1;
  const forecast=room.world?.at(-1);
  const forecastMessage=round>5||room.phase>=5
    ? "The forecast window has closed."
    : room.protections
      ? round===1?"Preparation round. Buy and insure properties before district warnings begin in round 2."
        :"An eligible verified roll publishes a warning for a district with owned properties."
      : "The first verified roll publishes the district forecast. Prices and rents are at baseline.";
  useEffect(()=>{
    const old=previous.current;
    previous.current=room;
    const initial=!seeded.current;
    seeded.current=true;
    if (old===room&&!initial) return;
    const {tiles,districts}=getCity(room.city);
    const marketNotice=forecast
      ? initial||old.world?.at(-1)?.round!==forecast.round||Math.floor(old.turns/4)+1!==round
        ? districtUpdate(forecast,round,room.city) : ""
      : room.market&&(initial||old.market?.round!==room.market.round)
        ? `${marketHeadline(room.market,room.city,living)}. ${marketChanges(room.market)}.`:"";
    let announcement="";
    const acquisition=room.owners.findIndex((owner,id)=>owner>=0&&owner!==old.owners[id]);
    const development=room.levels.findIndex((level,id)=>level>old.levels[id]);
    if (acquisition>=0) announcement=`${label(room.owners[acquisition])} acquired ${tiles[acquisition].name}.`;
    else if (development>=0) announcement=`${tiles[development].name} was developed.`;
    else if (old.phase!==4&&room.phase===4) announcement=`An auction opened for ${tiles[room.auction.tile].name}.`;
    else if (room.phase===4&&room.auction.resolved&&!old.auction.resolved) announcement=room.auction.winner>=0
      ? `${label(room.auction.winner)} won the sealed auction.`:"The city auction closed without a sale.";
    const repairs=(room.protections??[]).flatMap((asset,id)=>{
      const latest=repairStatus(asset,round);
      const previousAsset=old.protections?.[id];
      return latest&&(!previousAsset||latest!==repairStatus(previousAsset,Math.floor(old.turns/4)+1))
        ? [`${tiles[id].name}. ${latest}.`] : [];
    });
    const projects=(room.projects??[]).flatMap((project,id)=>{
      const opens=project.opensRound;
      if(!opens) return [];
      const prior=old.projects?.[id];
      if ((prior?.opensRound??0)!==opens && opens>round)
        return [`${districts[id].name} infrastructure funded. Opens in round ${opens}.`];
      const oldRound=Math.floor(old.turns/4)+1;
      return opens<=round&&(!prior?.opensRound||opens>oldRound)
        ? [`${districts[id].name} infrastructure opened. ${INFRASTRUCTURE_EFFECT}.`] : [];
    });
    const updates=[...projects,...repairs,marketNotice,announcement].filter(Boolean);
    if (updates.length) {
      setItems(current=>[...updates,...current].slice(0,6));
    }
  },[room,label,living,forecast,round]);
  return <>
    <section className="card panel city-news-live">
      <button type="button" className="news-expand" aria-expanded={expanded} onClick={()=>setExpanded(open=>!open)}>
        <span className="city-pop-icon"><Bell size={18}/></span><span><strong>{living?"MOGUL Live · City News":"City News"}</strong><small>{room.world?"District forecasts and property updates":room.market?"Market and property updates":items[0]||"Property and auction updates appear here."}</small></span>
        {items.length>0&&<span className="pill">{items.length}</span>}
      </button>
      {items[0]&&<p className="city-news-highlight">{items[0]}</p>}
      {forecast&&<DistrictTimeline forecast={forecast} round={round} city={room.city} closed={room.phase>=5}/>}
      {room.world&&expanded&&room.world.slice(0,-1).reverse().map(earlier=><DistrictTimeline key={earlier.round} forecast={earlier} round={round} city={room.city} closed={room.phase>=5}/>)}
      {room.world&&!forecast&&<p className="district-forecast-empty">{forecastMessage}</p>}
      {room.projects?.some(project=>project.opensRound>0)&&<div className="district-repairs" aria-label="District infrastructure updates">
        <strong>District infrastructure</strong><ul>{room.projects.flatMap((project,id)=>project.opensRound>0
          ? [<li key={id}><strong>{getCity(room.city).districts[id].name}</strong>
              <small>{round>=project.opensRound?`Open since round ${project.opensRound} · ${INFRASTRUCTURE_EFFECT}`
                :`Funded by ${label(project.sponsor)} · opens in round ${project.opensRound}`}</small></li>] : [])}</ul>
        {room.market&&room.upgrades.includes(room.market.district)&&<small>District events and infrastructure both affect the rates shown in City Economy.</small>}
      </div>}
      {room.protections?.some(asset=>asset.readyRound>0)&&<div className="district-repairs">
        <strong>Property repairs</strong><ul>{room.protections.flatMap((asset,id)=>asset.readyRound>0
          ? [<li key={id}><strong>{getCity(room.city).tiles[id].name}</strong><small>{repairStatus(asset,round)}</small></li>] : [])}</ul>
      </div>}
      {!room.world&&room.market&&<MarketBrief city={room.city} event={room.market} living={living}/>}
      {expanded&&items.length>0&&<ol className="city-news-list">{items.map((item,index)=><li key={index}>{item}</li>)}</ol>}
    </section>
    {items[0]&&<CityUpdateFlash key={items[0]} message={items[0]} title={living?"MOGUL Live · City News":"City News"}/>}
  </>;
}
