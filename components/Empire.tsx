"use client";

import Link from "next/link";
import { ArrowRight, Building2, Coins, Layers3, LockKeyhole, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { cash, getCity } from "../lib/board";
import { CONTRACT, findRecentRoom, readPortfolio, roomQuery, walletRoom, type RoomMode } from "../lib/chain";
import { propertyQuote, type MarketEvent } from "../lib/market";
import type { Match } from "../lib/practice";
import { DevelopmentOptions } from "./DevelopmentOptions";
import { WalletSetup, type WalletContext } from "./WalletSetup";

type Destination = {id:bigint;mode:RoomMode};
type Snapshot = {destination:Destination;data:Awaited<ReturnType<typeof readPortfolio>>};
type Route = "live" | "practice";

function Holdings({owners,levels,seat,link,market=null,city=0,upgrades=[],rentBonuses=[],classed=false,rentDevelopments=null}: {
  owners:readonly number[];levels:readonly number[];seat:number;city?:number;link:(id:number)=>string;market?:MarketEvent|null;upgrades?:readonly number[];rentBonuses?:readonly number[];classed?:boolean;rentDevelopments?:readonly number[]|null;
}) {
  const {tiles,districts:cityDistricts}=getCity(city,classed);
  const owned=tiles.filter(tile=>tile.property&&owners[tile.id]===seat);
  const districts=cityDistricts.map((district,index)=>({
    district, tiles:owned.filter(tile=>tile.district===index), bonus:rentBonuses[index]??0,
    total:tiles.filter(tile=>tile.property&&tile.district===index).length
  })).filter(group=>group.tiles.length);
  const quote=(id:number)=>propertyQuote(id,levels[id],market,city,upgrades,rentBonuses,classed,rentDevelopments?.[id]);
  const value=owned.reduce((total,tile)=>total+quote(tile.id).value,0);
  const rent=owned.reduce((total,tile)=>total+quote(tile.id).rent,0);
  const stats=[
    {name:"Properties",value:owned.length,Icon:Building2},
    {name:"Districts represented",value:districts.length,Icon:Layers3},
    {name:"Property value",value:cash(value),Icon:Coins},
    {name:"Total rent rates",value:cash(rent),Icon:MapPin}
  ];
  return <>
    <dl className="stats portfolio-stats">{stats.map(({name,value,Icon})=><div className="stat" key={name}>
      <Icon size={21} aria-hidden="true"/><dt>{name}</dt><dd>{value}</dd>
    </div>)}</dl>
    {districts.length===0&&<section className="card panel empty play-heading">
      <Building2 aria-hidden="true"/><h2>No properties yet</h2><p>Buy a property or win a city auction to begin your portfolio.</p>
    </section>}
    {districts.map(({district,tiles,bonus,total})=><section className="play-heading" key={district.name}>
      <div className="section-header"><h2 className="portfolio-district"><span style={{background:district.color}}/>{district.name}</h2>
        {rentBonuses.length>0&&<span className={bonus?"pill district-rent-bonus":"pill"}>
          {bonus? `Complete · +${bonus/100}% rent` : `${tiles.length} of ${total} properties`}
        </span>}
      </div>
      <div className="screen-grid">{tiles.map(tile=><article className="card panel portfolio-property" key={tile.id}>
        <div><h3>{tile.name}</h3>{tile.classification&&<span className="pill">{tile.classification.name}</span>}<p>{rentDevelopments?`${levels[tile.id]} of 4 upgrades`:`Level ${levels[tile.id]+1} of 5`} · {cash(quote(tile.id).rent)} rent</p>
          {rentDevelopments&&<p>{cash(quote(tile.id).value)} market value</p>}</div>
        <Link className="button secondary" href={link(tile.id)} aria-label={`View ${tile.name} on the board`}>View Property <ArrowRight size={15}/></Link>
        {rentDevelopments&&<div className="portfolio-development"><DevelopmentOptions id={tile.id} level={levels[tile.id]}
          rentDevelopment={rentDevelopments[tile.id]} city={city} market={market} upgrades={upgrades} rentBonuses={rentBonuses}/></div>}
      </article>)}</div>
    </section>)}
  </>;
}

function LivePortfolio({address,explicit,saved}: {address:string;explicit:Destination|null;saved:Destination|null}) {
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const [status,setStatus]=useState<"loading"|"missing"|"unseated"|"ready"|"error">("loading");
  const [reload,setReload]=useState(0);
  const explicitId=explicit?.id;
  const explicitMode=explicit?.mode;
  const savedId=saved?.id;
  const savedMode=saved?.mode;
  useEffect(()=>{
    let active=true,pending=false,initialized=false;
    let destination=explicitId?{id:explicitId,mode:explicitMode??""}:walletRoom(address)??(savedId?{id:savedId,mode:savedMode??""}:null);
    const load=async()=>{
      if (pending || (initialized&&!destination) || document.hidden) return;
      pending=true;
      try {
        let data=destination?await readPortfolio(destination.id,destination.mode).catch((error:unknown)=>{
          if (!initialized&&!explicitId&&(error as {code?:string}).code==="CALL_EXCEPTION") return null;
          throw error;
        }):null;
        if (!initialized&&!explicitId&&!data?.players.some(player=>player.toLowerCase()===address.toLowerCase())) {
          destination=await findRecentRoom(address);
          data=destination?await readPortfolio(destination.id,destination.mode):null;
        }
        initialized=true;
        if (!active) return;
        if (!destination||!data) {setSnapshot(null);setStatus("missing");return;}
        if (!data.players.some(player=>player.toLowerCase()===address.toLowerCase())) {
          setSnapshot(null);setStatus("unseated");return;
        }
        setSnapshot({destination,data});
        setStatus("ready");
      } catch {
        if (active) setStatus("error");
      } finally {pending=false;}
    };
    void load();
    const interval=window.setInterval(load,6000);
    document.addEventListener("visibilitychange",load);
    return ()=>{active=false;window.clearInterval(interval);document.removeEventListener("visibilitychange",load);};
  },[address,explicitId,explicitMode,savedId,savedMode,reload]);

  const pending=status==="loading";
  const controls=<div className="actions">
    {explicit&&<Link className="button secondary" href="/app/empire">Find my latest room</Link>}
    <Link className="button secondary" href="/app/play">Start Quick Play</Link>
  </div>;
  if (!snapshot) return <section className="card panel play-heading">
    <h2>{pending?"Loading Sepolia portfolio":status==="unseated"?"This wallet hasn’t joined this room":status==="error"?"Couldn’t load the portfolio":"No recent Sepolia room found"}</h2>
    {pending?<p role="status">Checking your room and holdings on Sepolia…</p>:<>
      <p>{status==="unseated"?"Switch to a wallet that has a seat in this room.":status==="error"?"Try again when Sepolia is reachable.":"Open My Empire from an existing match to view its holdings, or start a room from Play."}</p>
      {status==="error"&&<button className="button primary" onClick={()=>{setStatus("loading");setReload(value=>value+1);}}>Retry</button>}
      {controls}
    </>}
  </section>;
  const {destination,data}=snapshot;
  const query=roomQuery(destination.id,destination.mode);
  const seat=data.players.findIndex(player=>player.toLowerCase()===address.toLowerCase());
  return <>
    <section className="card panel portfolio-overview">
      <div><div className="eyeline"><MapPin size={16}/> Sepolia · Room #{String(destination.id)}</div>
        <h2>{getCity(data.city).name}</h2><p>{data.phase===6?"Match complete":data.phase===0?"Waiting for players":`Round ${data.round} of 8`}</p></div>
      <div className="actions"><Link className="button primary" href={`/app/match?${query}`}>Open Match <ArrowRight size={16}/></Link>
        <Link className="button secondary" href={`/app/empire/deals?${query}`}>Deal Room</Link>
        <Link className="button secondary" href={`/app/bank?${query}`}><LockKeyhole size={16}/> Private Vault</Link>
      </div>
    </section>
    {status==="error"&&<p className="alert" role="status">Showing the last confirmed holdings while Sepolia reconnects.</p>}
    <Holdings owners={data.owners} levels={data.levels} seat={seat} market={data.market} city={data.city} upgrades={data.upgrades} rentBonuses={data.rentBonuses} classed={data.classed} rentDevelopments={data.rentDevelopments} link={id=>`/app/match?${query}&tile=${id}`}/>
  </>;
}

export function Empire({match,room,explicit,quick,view,walletState}: {
  match:Match|null;room:bigint|null;explicit:bigint|null;quick:RoomMode;view:Route;walletState:WalletContext;
}) {
  const {address}=walletState;
  return <main id="main" className="inner">
    <div className="page-heading"><div><h1>My Empire</h1><p>Track your properties, developments, and rent by district.</p></div></div>
    <nav className="tab-row" aria-label="Portfolio source">
      <Link href={explicit?`/app/empire?${roomQuery(explicit,quick)}`:"/app/empire"} className={view==="live"?"selected":""} aria-current={view==="live"?"page":undefined}>Live Sepolia</Link>
      <Link href={explicit?`/app/empire?${roomQuery(explicit,quick)}&view=practice`:"/app/empire?view=practice"} className={view==="practice"?"selected":""} aria-current={view==="practice"?"page":undefined}>Practice</Link>
    </nav>
    {view==="practice" ? <>
      <div className="actions play-heading"><Link className="button primary" href="/app/match">{match?"Open Practice Match":"Start Practice"} <ArrowRight size={16}/></Link></div>
      <Holdings owners={match?.owners??[]} levels={match?.levels??[]} seat={0} link={id=>`/app/match?tile=${id}`}/>
    </> : !CONTRACT ? <section className="card panel play-heading"><h2>Sepolia is unavailable in this build</h2><p>Open the Practice view to see your local holdings.</p></section>
      : address ? <LivePortfolio key={`${address.toLowerCase()}/${explicit??""}/${room??""}/${quick}`} address={address}
        explicit={explicit?{id:explicit,mode:quick}:null} saved={room?{id:room,mode:quick}:null}/>
      : <section className="card panel play-heading"><h2>Your onchain portfolio</h2><WalletSetup walletState={walletState}/></section>}
  </main>;
}
