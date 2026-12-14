"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Building2, ChevronDown, Dice5, Gamepad2, Gavel, Handshake, House, Landmark, LockKeyhole, LogOut, Search, Settings, ShieldCheck, TrendingUp, Trophy, UsersRound, X } from "lucide-react";
import { LendingEntry } from "./LoanPanel";
import { Tournament } from "./Tournament";
import { Ranked, RankedEntry } from "./Ranked";
import { Empire } from "./Empire";
import { WalletSetup } from "./WalletSetup";
import { Dashboard, modes } from "./Dashboard";
import { Online, useWallet } from "./Online";
import { QuickPlayLaunch } from "./QuickPlay";
import { Community } from "./Social";
import { Profile } from "./Profile";
import { Practice } from "./Practice";
import { cash, TILES } from "../lib/board";
import { SURVIVAL_CONTRACT, STANDING_TOURNAMENT, ACTIVE_ROOM_KEY, ACTIVE_ROOM_MODE_KEY, CITY_CONTRACT, WORLD_CONTRACT, PROTECTED_CONTRACT, INFRASTRUCTURE_CONTRACT, TRADE_CONTRACT, DISTRICT_CONTRACT, CLASS_CONTRACT, DEVELOPMENT_CONTRACT, SESSION_CONTRACT, PRIVATE_SESSION_CONTRACT, LIFETIME_SESSION_CONTRACT, ENTRY_SESSION_CONTRACT, TOURNAMENT_ENTRY_CONTRACT, CONTRACT, LENDING_CONTRACT, MARKET_CONTRACT, marketMode, queryRoomMode, readRoomMode, readRoom, roomQuery, type RoomMode } from "../lib/chain";
import { readPractice, type Match } from "../lib/practice";

const destinations = [
  ["home","Home",House],["play","Play",Gamepad2],["empire","My Empire",Building2],
  ["community","Community",UsersRound],["competitive","Competitive Arena",Trophy],["economy","Economy",TrendingUp],
  ["auctions","Auction House",Gavel],["bank","Private Banking",Landmark],["settings","Settings",Settings]
] as const;
const page = (path: string) => path==="home" ? "/app" : "/app/"+path;
const navigation = [...destinations.map(([path,label])=>({path,label})),
  {path:"profile",label:"Player Profile"},{path:"privacy",label:"Privacy Center"},{path:"empire/deals",label:"Deal Room"},{path:"guide",label:"How to Play"},
  {path:"tournaments",label:"Tournaments"},{path:"lobby",label:"Sepolia Rooms"},{path:"match",label:"Emerald City"},...modes.map(mode=>({path:"play",label:mode.name})),
  ...TILES.map(t=>({path:`match?tile=${t.id}`,label:t.name}))];

function Header({address,section}: {address: string; section:string}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [search,setSearch] = useState("");
  const choices = search.trim() ? navigation.filter(n=>n.label.toLowerCase().includes(search.trim().toLowerCase())).slice(0,8) : navigation.slice(0,6);
  useEffect(()=>{
    const show = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==="k") {
        event.preventDefault();
        if (!dialog.current?.open) dialog.current?.showModal();
      }
    };
    window.addEventListener("keydown",show);
    return ()=>window.removeEventListener("keydown",show);
  },[]);
  return <header className="top-header">
    <button className="search-button" onClick={()=>{setSearch("");dialog.current?.showModal();}}><Search size={19}/><span>Search games, players or cities</span><kbd>Ctrl K</kbd></button>
    <div className="header-profile">
      <Link className="privacy-badge" href="/app/privacy"><span><ShieldCheck size={23}/></span><div><strong>Built with Zama</strong><small>{section==="match"&&!address ? "Privacy info" : CONTRACT&&address?"Sepolia connected":CONTRACT?"Sepolia available":"Practice available"}</small></div></Link>
      <Link className="profile-link" href="/app/profile" aria-label="Player Profile"><div><small>Play as</small><strong>{address?"Wallet player":"Guest player"}</strong></div><span className="avatar">{address?"W":"G"}</span><ChevronDown size={15}/></Link>
    </div>
    <dialog ref={dialog} className="search-dialog" onClick={event=>{if (event.target===dialog.current) dialog.current.close();}}>
      <div className="search-dialog-bar"><Search size={20}/><input autoFocus aria-label="Search MOGUL" placeholder="Search MOGUL" value={search} onChange={e=>setSearch(e.target.value)}/><button type="button" aria-label="Close search" className="icon-button" onClick={()=>dialog.current?.close()}><X size={19}/></button></div>
      <ul>{choices.map(({path,label})=><li key={label}><Link href={page(path)} onClick={()=>dialog.current?.close()}>{label}<ArrowRight size={15}/></Link></li>)}</ul>
      {!choices.length && <p>No matches for that search.</p>}
    </dialog>
  </header>;
}

function Rail({section}: {section:string}) {
  const active = section==="tournaments"?"competitive":section.startsWith("empire/")?"empire":section==="match"||section==="lobby"?"play":section;
  return <nav className="rail" aria-label="Main navigation">
    <Link href="/app" className="mark" aria-label="MOGUL dashboard"><img src="/mark.svg" alt=""/></Link>
    <div className="rail-items">{destinations.map(([path,label,Icon])=><Link key={path} href={page(path)} title={label} aria-label={label} aria-current={path===active?"page":undefined} className={path===active?"active":""}><Icon size={23}/><span>{path==="settings"?"More":label}</span></Link>)}</div>
    <Link href="/" className="rail-exit" aria-label="Back to public site" title="Back to public site"><LogOut size={21}/></Link>
  </nav>;
}

function Heading({title,description}: {title:string;description:string}) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div></div>;
}

const newCityLobby = SURVIVAL_CONTRACT ? "/app/lobby?survival=1" : ENTRY_SESSION_CONTRACT ? "/app/lobby?entry-session=1" : LIFETIME_SESSION_CONTRACT ? "/app/lobby?lifetime-session=1" : PRIVATE_SESSION_CONTRACT ? "/app/lobby?private-session=1" : SESSION_CONTRACT ? "/app/lobby?session=1" : DEVELOPMENT_CONTRACT ? "/app/lobby?development=1" : CLASS_CONTRACT ? "/app/lobby?classes=1" : DISTRICT_CONTRACT ? "/app/lobby?districts=1" : TRADE_CONTRACT ? "/app/lobby?bundles=1" : CITY_CONTRACT ? "/app/lobby?cities=1" : "/app/lobby";

function Play({match,room,quick,walletState}: {match:Match|null;room:bigint|null;quick:RoomMode;walletState:ReturnType<typeof useWallet>}) {
  return <main id="main" className="inner"><Heading title="Play MOGUL" description="Choose how to play."/>
    <QuickPlayLaunch walletState={walletState}/>
    <div className="screen-grid play-heading">
      <RankedEntry/>
      <article className="card play-card"><img src="/art/city.webp" alt="Emerald City"/><div><span className="pill">Classic · Practice</span><h2>Play against AI</h2><p>Learn the board with three rivals. Your practice match is saved in this browser.</p><Link className="button primary" href="/app/match">{match?.phase==="complete"?"View Practice Result":match?"Resume Practice":"Start Practice"} <ArrowRight size={17}/></Link></div></article>
      <article className="card play-card"><img src="/art/corporate.webp" alt="City skyscrapers"/><div><span className="pill">Classic · Sepolia</span><h2>Play with friends</h2><p>Invite three wallets to a contract-enforced match. The economy uses Zama encryption.</p><Link className="button primary" href={room?`/app/lobby?${roomQuery(room,quick)}`:newCityLobby}>{room?"Resume Online Room":(ENTRY_SESSION_CONTRACT||LIFETIME_SESSION_CONTRACT||PRIVATE_SESSION_CONTRACT||SESSION_CONTRACT||DEVELOPMENT_CONTRACT||CLASS_CONTRACT||DISTRICT_CONTRACT||TRADE_CONTRACT)?"Open Living World Lobby":CITY_CONTRACT?"Open City Lobby":"Open Online Lobby"} <ArrowRight size={17}/></Link>{room&&<Link className="button secondary" href={newCityLobby}>Create a Room</Link>}{(ENTRY_SESSION_CONTRACT||LIFETIME_SESSION_CONTRACT||PRIVATE_SESSION_CONTRACT||SESSION_CONTRACT||DEVELOPMENT_CONTRACT||CLASS_CONTRACT||DISTRICT_CONTRACT||TRADE_CONTRACT)&&CITY_CONTRACT&&<Link className="button secondary" href="/app/lobby?cities=1">Open City Lobby for Friend Invites</Link>}{!CITY_CONTRACT&&(MARKET_CONTRACT?<Link className="button secondary" href="/app/lobby?market=1">Open Market Lobby</Link>:LENDING_CONTRACT&&<Link className="button secondary" href="/app/lobby?lending=1">Open Lending Lobby</Link>)}{!ENTRY_SESSION_CONTRACT&&!LIFETIME_SESSION_CONTRACT&&!PRIVATE_SESSION_CONTRACT&&!SESSION_CONTRACT&&!DEVELOPMENT_CONTRACT&&!CLASS_CONTRACT&&!DISTRICT_CONTRACT&&!TRADE_CONTRACT&&(WORLD_CONTRACT||PROTECTED_CONTRACT||INFRASTRUCTURE_CONTRACT)&&<Link className="button secondary" href={INFRASTRUCTURE_CONTRACT?"/app/lobby?infrastructure=1":PROTECTED_CONTRACT?"/app/lobby?protected=1":"/app/lobby?world=1"}>Living World Lobby</Link>}</div></article>
    </div>
    <div className="section-header play-heading"><h2>Planned modes</h2></div>
    <div className="mode-grid planned">{modes.filter(mode=>!mode.supported).map(({name,detail,art,icon:Icon})=><article className="mode-card" key={name}><img src={`/art/${art}.webp`} alt=""/><div><Icon size={20}/><span><strong>{name}</strong><small>{detail}</small></span></div></article>)}</div>
  </main>;
}

function Guide() {
  const steps = [
    [Dice5,"Roll and move","Take turns rolling two dice. Pass Headquarters to collect M$ 350."],
    [Building2,"Acquire and develop","Buy a property when you land on it. Develop it on a later Manage action to increase rent."],
    [Gavel,"Bid in secret","Send an eligible bid above the reserve, or pass. The highest bid wins and the city releases the other reservations."],
    [Handshake,"Strike a deal","Offer a property to another player for a price you choose. If they accept and can pay, the property and cash settle together."],
    [Trophy,"Win the city","Be the last solvent player. In ranked and tournament games, three consecutive turns without rolling eliminate you."]
  ] as const;
  return <main id="main" className="inner"><Heading title="How to Play" description="Keep your empire solvent until every rival is out."/><div className="guide-list">{steps.map(([Icon,title,copy])=><article className="card panel" key={title}><span><Icon size={23}/></span><div><h2>{title}</h2><p>{copy}</p></div></article>)}</div>
    <Link className="button primary" href="/app/match">Start Practice <ArrowRight size={17}/></Link>
  </main>;
}

function SettingsPage({walletState}: {walletState:ReturnType<typeof useWallet>}) {
  return <main id="main" className="inner"><Heading title="Settings" description="Manage the wallet for your online matches."/>
    <section className="card panel settings-panel"><h2>Wallet</h2><WalletSetup walletState={walletState}/></section>
    <section className="card panel play-heading settings-panel"><h2>Explore MOGUL</h2>
      <div className="actions">{[["profile","Player Profile"],["community","Community"],["competitive","Competitive Arena"],["economy","City Economy"],["auctions","Auction House"],["bank","Private Banking"],["privacy","Privacy Center"]].map(([path,label])=><Link key={path} href={page(path)} className="button secondary">{label}</Link>)}</div>
    </section>
  </main>;
}

function Privacy() {
  return <main id="main" className="inner"><Heading title="Privacy Center" description="See what the city can learn about your game."/>
    <div className="screen-grid">
      <section className="card panel"><div className="eyeline"><ShieldCheck size={18}/> Sepolia rooms</div><h2>Encrypted finances</h2>
        <p>Zama processes match balances, bids and sale prices as ciphertext. A signed wallet authorization opens your balance or a deal price shared with you.</p>
        <p>Ownership, player positions, trade participants, auction participation and match winners are public. Affordability results and visible purchases can reveal clues about financial position.</p><Link href="/app/lobby" className="button secondary">Open Online Lobby</Link>
      </section>
      <section className="card panel"><div className="eyeline"><Gamepad2 size={18}/> Local practice</div><h2>Practice stays in your browser</h2>
        <p>Practice uses your browser storage and three AI opponents. It does not submit blockchain transactions or use Zama encryption.</p><Link href="/app/match" className="button secondary">Play Practice</Link>
      </section>
    </div>
  </main>;
}

function SideScreen({section,match}: {section:string;match:Match|null}) {
  const [visible,setVisible] = useState(false);
  if (section==="protection") return <main id="main" className="inner"><Heading title="Insurance & Repairs" description="Open a Living World match to manage your properties."/><Link className="button primary" href="/app/play/">Open Play</Link></main>;
  if (section==="economy") return <main id="main" className="inner"><Heading title="City Economy" description="Base prices and rents across the four districts."/>
    <section className="card panel"><div className="table-scroll"><table><thead><tr><th>Property</th><th>List price</th><th>Base rent</th></tr></thead><tbody>{TILES.filter(t=>t.property).map(t=><tr key={t.id}><th scope="row"><Link href={`/app/match?tile=${t.id}`}>{t.name}</Link></th><td>{cash(t.price)}</td><td>{cash(t.rent)}</td></tr>)}</tbody></table></div></section>
  </main>;
  if (section==="bank") return <main id="main" className="inner"><Heading title="Private Banking" description="Check your personal balance for the active match."/>
    <div className="screen-grid"><section className="card panel vault-mini"><div className="eyeline"><LockKeyhole size={17}/> Practice Vault</div><strong>{match&&visible?cash(match.players[0].cash):"••••••"}</strong>
      <p>{match?"Your local practice balance.":"Start a practice match to open this vault."}</p>
      {match ? <button className="button primary" onClick={()=>setVisible(v=>!v)}>{visible?"Hide Balance":"Show Balance"}</button>:<Link href="/app/match" className="button primary">Start Practice</Link>}
    </section><section className="card panel"><h2>Sepolia Vault</h2><p>Join an online match to request wallet-authorized access to your encrypted balance.</p><Link href="/app/lobby" className="button secondary">Find a Room</Link></section>{LENDING_CONTRACT&&<LendingEntry/>}</div>
  </main>;
  if (section==="auctions" || section==="empire/deals") {
    const auctions = section==="auctions";
    return <main id="main" className="inner"><Heading title={auctions?"Auction House":"Deal Room"} description={auctions?"Find sealed-bid property sales in your active match.":"Sell a property or review offers during a match."}/>
      <article className="card play-card compact-play"><img src={auctions?"/art/auction.webp":"/art/corporate.webp"} alt=""/><div><h2>{auctions?"Auctions open on the board":"Deals start with a property"}</h2>
        <p>{auctions?"Land on an available property and choose Auction. A sealed auction awards the property to the highest eligible bidder.":"Develop a practice portfolio and offer a property to an AI rival, or choose a buyer from an online room."}</p>
        <div className="actions"><Link href="/app/match" className="button primary">Open Practice Match</Link><Link href="/app/lobby" className="button secondary">Find Online Room</Link></div></div></article>
    </main>;
  }
  return null;
}

function MatchQuery({sync}: {sync: (params: {get(name: string): string | null}) => void}) {
  const params = useSearchParams();
  useEffect(()=>{sync(params);},[params,sync]);
  return null;
}

export function Launcher({section}: {section:string}) {
  const [ready,setReady] = useState(false);
  const [match,setMatch] = useState<Match|null>(null);
  const [room,setRoom] = useState<bigint|null>(null);
  const [explicit,setExplicit] = useState<bigint|null>(null);
  const [quick,setQuick] = useState<RoomMode>("");
  const [requestedFriend,setRequestedFriend]=useState<string|null>(null);
  const [requestedProfile,setRequestedProfile]=useState<string|null>(null);
  const [bracket,setBracket]=useState<bigint|null>(null);
  const [entryBracket,setEntryBracket]=useState<0|1|2>(0);
  const [newRoomMode,setNewRoomMode]=useState<RoomMode>("");
  const [practicePortfolio,setPracticePortfolio]=useState(false);
  const [startTile,setStartTile] = useState<number | undefined>(undefined);
  const walletState = useWallet();
  const onSave = useCallback((game: Match)=>setMatch(game),[]);
  const sync = useCallback((params: {get(name: string): string | null})=>{
    const queryRoom = readRoom(params.get("room"));
    setMatch(readPractice());
    setExplicit(queryRoom);
    setNewRoomMode(params.get("survival")==="1"?"survival":params.get("entry-session")==="1"?"entry-session":params.get("lifetime-session")==="1"?"lifetime-session":params.get("private-session")==="1"?"private-session":params.get("session")==="1"?"session":params.get("development")==="1"?"development":params.get("classes")==="1"?"classes":params.get("districts")==="1"?"districts":params.get("bundles")==="1"?"bundles":params.get("infrastructure")==="1"?"infrastructure":params.get("protected")==="1"?"protected":params.get("world")==="1"?"world":params.get("cities")==="1"?"cities":params.get("market")==="1"?"market":params.get("lending")==="1"?"lending":SURVIVAL_CONTRACT?"survival":ENTRY_SESSION_CONTRACT?"entry-session":LIFETIME_SESSION_CONTRACT?"lifetime-session":PRIVATE_SESSION_CONTRACT?"private-session":SESSION_CONTRACT?"session":DEVELOPMENT_CONTRACT?"development":CLASS_CONTRACT?"classes":DISTRICT_CONTRACT?"districts":TRADE_CONTRACT?"bundles":CITY_CONTRACT?"cities":"");
    const requestedBracket=readRoom(params.get("bracket"));
    setBracket(requestedBracket);
    const latestBracket=!requestedBracket&&params.get("archive")!=="1"&&params.get("entry")===null;
    setEntryBracket(STANDING_TOURNAMENT&&(params.get("entry")==="2"||latestBracket)?2:TOURNAMENT_ENTRY_CONTRACT&&(params.get("entry")==="1"||latestBracket)?1:0);
    setRequestedProfile(params.get("wallet"));
    setRequestedFriend(params.get("friend"));
    setPracticePortfolio(params.get("view")==="practice");
    const explicitMode=queryRoomMode(params);
    try {
      const mode=queryRoom ? explicitMode : localStorage.getItem(ACTIVE_ROOM_MODE_KEY);
      setQuick(readRoomMode(mode));
      setRoom(queryRoom || readRoom(localStorage.getItem(ACTIVE_ROOM_KEY)));
    } catch {
      setQuick(readRoomMode(explicitMode));
      setRoom(queryRoom);
    }
    const tile = params.get("tile");
    setStartTile(tile && /^\d{1,2}$/.test(tile) && Number(tile)<24 ? Number(tile) : undefined);
    setReady(true);
  },[]);

  const matchFeature = ["bank","auctions","empire/deals","protection"].includes(section);
  const online = section==="lobby" || section==="match" && !!explicit || matchFeature && !!room || section==="economy"&&marketMode(quick)&&!!room;
  const onlineMode=section==="lobby"&&!explicit?newRoomMode:quick;
  let content;
  if (section==="home") content=<Dashboard match={match}/>;
  else if (section==="tournaments"&&ready) content=<Tournament key={String(bracket)+entryBracket} requested={bracket} entry={entryBracket} walletState={walletState}/>;
  else if (section==="competitive") content=<Ranked walletState={walletState}/>;
  else if (section==="play") content=<Play match={match} room={room} quick={quick} walletState={walletState}/>;
  else if (section==="privacy") content=<Privacy/>;
  else if (section==="guide") content=<Guide/>;
  else if (section==="settings") content=<SettingsPage walletState={walletState}/>;
  else if (!ready) content=<main className="inner" id="main"><p role="status">Loading MOGUL…</p></main>;
  else if (section==="community") content=<Community requested={requestedFriend} walletState={walletState}/>;
  else if (section==="profile") content=<Profile requested={requestedProfile} walletState={walletState}/>;
  else if (section==="empire") content=<Empire match={match} room={room} explicit={explicit} quick={quick} view={practicePortfolio||!CONTRACT?"practice":"live"} walletState={walletState}/>;
  else if (online) content=<Online key={`${section}/${explicit || room}/${onlineMode}`} quick={onlineMode} section={section} walletState={walletState} roomId={section==="lobby"?explicit:explicit || room} startTile={startTile}/>;
  else if (section==="match") content=<Practice key={startTile??"default"} initial={match} onSave={onSave} startTile={startTile}/>;
  else content=<SideScreen section={section} match={match}/>;
  return <div className={section==="home"?"shell home-shell":"shell"}><Suspense fallback={null}><MatchQuery sync={sync}/></Suspense><a href="#main" className="skip">Skip to content</a><Rail section={section}/><div className="shell-content"><Header address={walletState.address} section={section}/>{content}</div></div>;
}
