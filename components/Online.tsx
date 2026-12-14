"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Building2, Copy, Dice5, Gavel, Handshake, Landmark, LockKeyhole, ShieldCheck, Trophy, Wallet } from "lucide-react";
import { LobbyFriends } from "./Social";
import { socialLobby } from "../lib/social";
import { MarketOverview } from "./MarketOverview";
import { DevelopmentOptions } from "./DevelopmentOptions";
import { xpForResult } from "../lib/progression";
import { propertyQuote } from "../lib/market";
import { LendingEntry, LoanPanel } from "./LoanPanel";
import { BundleDealRoom } from "./BundleDealRoom";
import { DistrictProjects } from "./Infrastructure";
import { PropertyProtection } from "./Protection";
import { type ProtectionAction } from "../lib/protection";
import { CityPicker } from "./CityPicker";
import { Board, BOARD_PIECES } from "./Board";
import { CityMusic, HumanTurn, LiveCityNews, TimedHumanTurn, TurnCountdown, TurnReadyNotice } from "./CityMoments";
import { QuickPlayStatus, useQuickRunner } from "./QuickPlay";
import { MatchTitle, PropertyPanel } from "./Practice";
import { cash, COLORS, getCity, upgradeCost } from "../lib/board";
import { standingMode, LENDING_CONTRACT, MARKET_CONTRACT, SOCIAL_CONTRACT, cityMode, rankedRoomMode, tournamentRoomMode, competitiveEntryMode, privateSessionMode, lifetimeSessionMode, entrySessionMode, sessionMode, authorizeMatchSession, matchSessionActive, forgetFinishedMatchSession, worldMode, marketMode, managedMode, timedQuickMode, roomContract, roomQuery, type RoomMode, chainContract, connectWallet, readWallet, advanceOrdinaryTurn, recoverRoomProof, rememberRoom, describe, fetchRoom, readRoom, reveal, seal, shortAddress, verifyRoom, wallet, writeAt, writeProtectionAt, fundDistrictAt, closeBundleAt, type Room, type WalletStatus } from "../lib/chain";

const phases = { LOBBY:0, ROLL:1, BUY:2, MANAGE:3, AUCTION:4, SCORING:5, COMPLETE:6 };
const jobs = ["", "Dice roll", "Property purchase", "Rent or city dues", "Development", "Auction winner", "Trade settlement", "Match winner", "Loan request", "Loan repayment", "Property payment"];
const dealStates = ["Unknown","Open","Awaiting proof","Settled","Closed"];

export function useWallet() {
  const [{address,status},setWallet] = useState<{address:string;status:WalletStatus}>({address:"",status:"loading"});
  useEffect(() => {
    let active = true;
    let revision = 0;
    let injected:ReturnType<typeof wallet>;
    const events=["accountsChanged","chainChanged","connect","disconnect"];
    const change = () => {
      const sequence = ++revision;
      readWallet().catch(()=>({address:"",status:"disconnected" as const})).then(value=>{if (active && sequence===revision) setWallet(value);});
    };
    const bind = () => {
      const current=wallet();
      if (current!==injected) {
        for (const event of events) {
          injected?.removeListener?.(event,change);
          current?.on?.(event,change);
        }
        injected=current;
      }
      change();
    };
    bind();
    window.addEventListener("ethereum#initialized",bind);
    window.addEventListener("focus",bind);
    return () => {
      active=false;
      window.removeEventListener("ethereum#initialized",bind);
      window.removeEventListener("focus",bind);
      for (const event of events) injected?.removeListener?.(event,change);
    };
  },[]);
  const connect = useCallback(async () => { await connectWallet(); setWallet(await readWallet()); },[]);
  return {address,status,connect};
}
type WalletContext = ReturnType<typeof useWallet>;

export function Online({section,walletState,roomId,quick="",startTile}: { section:string;walletState:WalletContext;roomId:bigint|null;quick?:RoomMode;startTile?:number }) {
  const router = useRouter();
  const {address,connect} = walletState;
  const [room,setRoom] = useState<Room | null>(null);
  const [error,setError] = useState("");
  const [readError,setReadError] = useState("");
  const [busy,setBusy] = useState("");
  const inFlight = useRef(false);
  const [toast,setToast] = useState("");
  const [tick,setTick] = useState(0);
  const [offset,setOffset] = useState(0);
  const [slowProof,setSlowProof]=useState("");
  const [now,setNow] = useState(0);
  const [pickedCity,setPickedCity] = useState(0);
  const [roomCode,setRoomCode] = useState("");
  const [selected,setSelected] = useState<number | null>(null);
  const [buyer,setBuyer] = useState("");
  const [asset,setAsset] = useState("");
  const [price,setPrice] = useState("");
  const [bid,setBid] = useState("");
  const [opened,setOpened] = useState<Record<string,bigint>>({});
  const [maskCash,setMaskCash] = useState(false);
  const seat = (address && room) ? room.players.findIndex(p => p.toLowerCase()===address.toLowerCase()) : -1;
  const pendingHandle=room?.job?room.jobHandle:"";
  useEffect(()=>{
    if (!pendingHandle) return;
    const timer=window.setTimeout(()=>setSlowProof(pendingHandle),35_000);
    return ()=>clearTimeout(timer);
  },[pendingHandle]);
  const priceKey = (handle: string) => address.toLowerCase()+"/"+handle;
  const balanceHandle = seat>=0 ? room?.balanceHandles[seat] : undefined;
  const clearBalance = balanceHandle && !maskCash ? opened[priceKey(balanceHandle)] : undefined;
  const mine = room?.turn===seat;
  const target = roomContract(quick);
  const competitive=competitiveEntryMode(quick);
  const privateMatch = privateSessionMode(quick)||competitive;
  const entryMatch = entrySessionMode(quick);
  const needsApproval = privateMatch && !entryMatch && !competitive;
  const lifetime = lifetimeSessionMode(quick)||competitive;
  const approvalEnded = lifetime && room?.phase===phases.COMPLETE;
  const [approvedMatch,setApprovedMatch]=useState("");
  const approvalKey=roomId&&address?`${target}/${roomId}/${address}`:"";
  useEffect(()=>{
    if (!needsApproval || !roomId || !address) return;
    let active=true;
    matchSessionActive(target,address,roomId).then(approved=>{
      if(active && approved) setApprovedMatch(approvalKey);
    }).catch(()=>{});
    return ()=>{active=false;};
  },[needsApproval,target,address,roomId,approvalKey]);
  useEffect(()=>{
    if (approvalEnded && roomId && address) void forgetFinishedMatchSession(target,address,roomId).catch(()=>{});
  },[approvalEnded,target,address,roomId]);
  const ranked = rankedRoomMode(quick);
  const tournament = tournamentRoomMode(quick);
  const quickMode = managedMode(quick);
  const market=marketMode(quick);
  const lending = market || quick==="3" || quick==="lending";
  const timed = timedQuickMode(quick);
  const held = Boolean(timed && mine && room && room.deadline===Number((1n<<64n)-1n));
  const isLive = Boolean(roomId && target);
  const timedOut = Boolean(room && (timed&&mine?now>=room.deadline:now>room.deadline));
  const runner = useQuickRunner(ranked||tournament||quick==="lending"||quick==="market"||quick==="cities"||quick==="world"||quick==="protected"||quick==="infrastructure"||quick==="bundles"||quick==="districts"||quick==="classes"||quick==="development"||quick==="session"||quick==="private-session"||quick==="lifetime-session"||quick==="entry-session"||quick==="survival"?null:roomId,address,room?.phase,quickMode);
  const botAt = (index: number) => runner.team.find(bot=>bot.address.toLowerCase()===room?.players[index]?.toLowerCase());
  const ownerLabel = (index: number) => index === seat ? "You" : botAt(index)?.name??`Player ${index+1}`;
  const url = (route: string) => roomId?`/app/${route}?${roomQuery(roomId,quick)}`:`/app/${route}`;

  useEffect(() => {
    setOpened({});
    setMaskCash(false);
  },[address,roomId]);
  useEffect(() => {
    if (!roomId || !target) return;
    let alive = true, loading = false;
    const load = async () => {
      if (loading) return;
      loading = true;
      try {
        const next = await fetchRoom(roomId,address,section==="empire/deals"?offset:null,target);
        if (alive) { setRoom(next); setReadError(""); }
      } catch (reason) {
        if (alive) setReadError(describe(reason));
      } finally { loading=false; }
    };
    void load();
    const timer = setInterval(load,5000);
    const visible = () => { if (!document.hidden) void load(); };
    window.addEventListener("focus",visible);
    document.addEventListener("visibilitychange",visible);
    return () => {
      alive=false;clearInterval(timer);
      window.removeEventListener("focus",visible);
      document.removeEventListener("visibilitychange",visible);
    };
  },[address,roomId,section,offset,tick,target]);
  useEffect(() => {
    if (!isLive) return;
    const update = () => setNow(Math.floor(Date.now()/1000));
    update();
    const timer = setInterval(update,1000);
    return ()=>clearInterval(timer);
  },[isLive]);
  useEffect(()=>{
    if (seat>=0 && roomId && address) rememberRoom(address,roomId,quick);
  },[seat,roomId,quick,address]);
  useEffect(()=>{
    if (!toast) return;
    const timer = setTimeout(()=>setToast(""),4500);
    return ()=>clearTimeout(timer);
  },[toast]);
  useEffect(()=>{setSelected(null);},[room?.turn,room?.turns,room?.dice]);

  async function perform(label: string, fire: () => Promise<unknown>, success?: string) {
    if (inFlight.current) return;
    inFlight.current=true;
    setBusy(label); setError(""); setToast("");
    try {
      await fire();
      if (success) setToast(success);
    } catch (failure) {
      setError(describe(failure));
    } finally {
      inFlight.current=false;setBusy("");setTick(value=>value+1);
    }
  }
  const send = (label: string, action: string, ...args: unknown[]) => perform(label,async()=>{
    if (quickMode && room && seat===0) {
      const trigger = action==="endTurn" ? "end" : action==="openAuction" ? "auction" : action==="bid" ? "bid" :
        ["roll","buy","upgrade","develop","accept","acceptBundle"].includes(action) ? "proof" : null;
      if (trigger) await runner.enqueue(trigger,room.turns);
    }
    await writeAt(target,action,...args);
  },"Transaction confirmed.");
  const openHandle = (handle: string, label: string, offer?:bigint) => perform(label,async()=>{
    if (approvalEnded) throw new Error("This match has ended.");
    const value = await reveal(handle,address,target,roomId?{room:roomId,seat:seat+1,offer}:undefined);
    setOpened(previous=>({...previous,[priceKey(handle)]:value}));
  });
  function go(value: string) {
    const id = readRoom(value.trim());
    if (!id) {setError("Enter a valid room number.");return;}
    setError(""); setRoom(null); router.push(`/app/lobby?${roomQuery(id,quick==="market"||quick==="lending"||quick==="cities"||quick==="world"||quick==="protected"||quick==="infrastructure"||quick==="bundles"||quick==="districts"||quick==="classes"||quick==="development"||quick==="session"||quick==="private-session"||quick==="lifetime-session"||quick==="entry-session"||quick==="survival"?quick:"")}`);
  }
  async function create() {
    await perform("Creating room",async()=>{
      const receipt = cityMode(quick) ? await writeAt(target,"createCityMatch",pickedCity) : await writeAt(target,"createMatch");
      const contract = chainContract(target);
      for (const log of receipt.logs) {
        if (log.address.toLowerCase()!==target.toLowerCase()) continue;
        const event = contract.interface.parseLog({topics:[...log.topics],data:log.data});
        if (event?.name==="MatchCreated") {go(String(event.args.gameId));return;}
      }
      throw new Error("Room creation was confirmed, but the room ID was unavailable.");
    });
  }

  const refreshRoom = () => setTick(value=>value+1);
  const waitingForProof = busy === "Waiting for Zama’s public proof";
  const checkingDeadline = busy === "Checking the Sepolia deadline";
  const messages = <>
    {busy && <p className="alert" role="status"><span className="spinner"/> {busy}…{!waitingForProof&&!checkingDeadline&&!competitive&&!sessionMode(quick)&&" Check your wallet for a request."}</p>}
    {error && <p className="alert error" role="alert">{error}</p>}
    {readError && <div className="alert error room-read-error"><span role="alert">Couldn’t refresh the room from Sepolia. {room&&"The board shows the last confirmed state."}</span><button className="button secondary" onClick={refreshRoom}>Retry Room Update</button></div>}
    {toast && <p className="alert success" role="status">{toast}</p>}
  </>;
  const connectButton = <button className="button primary" disabled={Boolean(busy)||walletState.status==="loading"} onClick={()=>perform("Connecting wallet",connect)}><Wallet size={17}/> {walletState.status==="wrong-network"?"Switch to Sepolia":"Connect Sepolia Wallet"}</button>;

  if (!target) return <main id="main" className="inner"><MatchTitle label="Sepolia multiplayer"/>
    <div className="card panel empty"><ShieldCheck/><h2>Sepolia deployment needed</h2><p>This build has no MOGUL contract address. Practice is ready to play in your browser.</p><Link href="/app/match" className="button primary">Start Practice <ArrowRight size={17}/></Link></div>
  </main>;
  if (!roomId) return <main id="main" className="inner">
    <MatchTitle city={pickedCity} label={worldMode(quick)?"Living World lobby · Sepolia":cityMode(quick)?"City lobby · Sepolia":market?"Market lobby · Sepolia":lending?"Lending lobby · Sepolia":"Sepolia multiplayer"}/>
    {messages}
    <div className="screen-grid">
      <section className="card panel"><h2>Create a room</h2><p>Invite three other Sepolia wallets. The first turn starts when the fourth player joins.</p>
        {cityMode(quick)&&<CityPicker city={pickedCity} onChange={setPickedCity} disabled={Boolean(busy)}/>}
        {address ? <button className="button primary" disabled={Boolean(busy)} onClick={create}>Create Room <ArrowRight size={17}/></button> : connectButton}
      </section>
      <section className="card panel"><h2>Join a room</h2><p>Enter the room number or follow a link from your host.</p><form onSubmit={event=>{event.preventDefault();go(roomCode);}}>
        <label htmlFor="room-code">Room number</label><input id="room-code" inputMode="numeric" placeholder="e.g. 42" value={roomCode} onChange={e=>setRoomCode(e.target.value)} required/>
        <button className="button primary">Find Room <ArrowRight size={17}/></button></form></section>
    </div>
  </main>;

  if (!room) return <main id="main" className="inner"><MatchTitle label={`Room #${roomId}`}/>{messages}
    {!readError && <p role="status">Loading room…</p>}<Link className="button secondary" href="/app/lobby">Back to Lobby</Link></main>;

  const city=room.city;
  const {name:cityName,tiles,districts}=getCity(city,room?.classed);
  const roomLabel=`${tournament?"Tournament · Sepolia":ranked?"Ranked · Sepolia":worldMode(quick)?"Living World · Sepolia":market?"Dynamic Economy · Sepolia":lending?"City Lending · Sepolia":"Sepolia"} · Room #${roomId}`;
  const bracketUrl=`/app/tournaments?bracket=${room.tournamentId}${quick==="tournament-standing"?"&entry=2":competitive?"&entry=1":""}`;
  const capacity=tournament&&room.seats===2&&room.phase!==phases.LOBBY?2:4;
  const readyToPlay=room.seats===capacity;

  if (section==="lobby" || room.phase===phases.LOBBY) return <main id="main" className="inner">
    <MatchTitle city={city} label={roomLabel}>
      <button className="button secondary" disabled={Boolean(busy)} onClick={()=>perform("Copying link",()=>navigator.clipboard.writeText(new URL(url("lobby"),location.origin).href),"Invite link copied.")}><Copy size={16}/> {tournament?"Copy Room Link":"Copy Invite Link"}</button>
    </MatchTitle>
    {messages}<QuickPlayStatus runner={runner}/>
    <section className="card panel"><h2>{room.seats} of {capacity} players</h2>
      <p>{readyToPlay ? "The match is ready. Take your seat or watch the board." : runner.known ? "Three managed bots are joining your room." : "Share the invite link with your rivals. Each player needs a different Sepolia wallet."}</p>
      <div className="player-row">{room.players.slice(0,capacity).map((p,i)=><div className="player-card card" key={i}><span className="avatar" style={{background:COLORS[i]}}>{i+1}</span><div><strong>{i<room.seats ? ownerLabel(i) : "Open seat"}</strong><small>{i<room.seats ? botAt(i)?.style??shortAddress(p) : "Open seat"}</small></div></div>)}</div>
      {needsApproval && seat>=0 && approvedMatch!==approvalKey && room.phase!==phases.COMPLETE && <p>Approve once to play and reveal your private cash, loan balance, and trade prices. {lifetime?"You can return in this browser until the match ends.":"You can return to this match in this browser for up to two hours."}</p>}
      <div className="actions">
        {needsApproval && seat>=0 && approvedMatch!==approvalKey && room.phase!==phases.COMPLETE &&
          <button className="button primary" disabled={Boolean(busy)} onClick={()=>void perform("Approving moves and private reveals",async()=>{
            await authorizeMatchSession(target,address,roomId);
            setApprovedMatch(approvalKey);
          })}>Approve Match</button>}
        {readyToPlay && (!needsApproval || seat<0 || approvedMatch===approvalKey || room.phase===phases.COMPLETE) ? <Link className="button primary" href={url("match")}>{seat>=0?"Open Match":"Watch Match"} <ArrowRight size={17}/></Link>
          : !address ? connectButton : seat<0 ? <button className="button primary" disabled={Boolean(busy)} onClick={()=>send("Joining room","joinMatch",roomId)}>Join Room</button> : <span className="pill">You’ve joined</span>}
      </div>
    </section>
    {SOCIAL_CONTRACT&&room.phase===phases.LOBBY&&seat===0&&socialLobby(quick)&&
      <LobbyFriends key={address} address={address} game={target} room={roomId} players={room.players}/>}
  </main>;

  const id = selected ?? startTile ?? room.positions[room.turn];
  const landed = tiles[room.positions[room.turn]];
  const available = !busy && !readError;
  const sponsoredRoom=Boolean(room.rentDevelopments)||competitive;
  const canSettle=Boolean(address&&(seat>=0||!sponsoredRoom));
  const canPlay = available && !room.job && mine && !held && !timedOut && !room.bankrupt[seat];
  const startClock = () => perform(entryMatch?"Rolling dice":"Starting your turn",async()=>{
    if (entryMatch) {
      await writeAt(target,"startAndRoll",roomId,room.turns);
    } else {
      await runner.enqueue("timeout",room.turns);
      await writeAt(target,"startQuickTurn",roomId,room.turns);
    }
  });
  const bank = <section className="card panel vault-mini"><div className="eyeline"><Landmark size={17}/> Private Vault</div>
    <strong>{clearBalance!==undefined ? cash(clearBalance) : "••••••"}</strong>
    <p>{seat>=0 ? privateMatch ? "Your match approval covers private balance reveals." : "Authorize this wallet to view your current match balance." : "Connect the wallet for your seat to open your vault."}</p>
    {!address ? connectButton : balanceHandle && !approvalEnded && <button className="button soft" disabled={!available} onClick={()=>{
      if (clearBalance!==undefined) setMaskCash(true);
      else if (opened[priceKey(balanceHandle)]!==undefined) setMaskCash(false);
      else { setMaskCash(false); void openHandle(balanceHandle,"Opening vault"); }
    }}><LockKeyhole size={16}/> {clearBalance!==undefined?"Hide Balance":"Reveal Balance"}</button>}
  </section>;
  const requestLoan = (amount:number,tile?:number) => perform(tile===undefined?"Submitting encrypted repayment":"Submitting encrypted loan",async()=>{
    if (lending&&quickMode&&seat===0) await runner.enqueue("proof",room.turns);
    const encrypted=await seal(address,amount,target);
    if (tile===undefined) await writeAt(target,"repayLoan",roomId,...encrypted);
    else await writeAt(target,"borrow",roomId,tile,...encrypted);
  },"Request submitted for verification.");
  const vaultLoans = lending ? <LoanPanel key={`${roomId}/${address}`} room={room} seat={seat}
    canTransact={available&&!room.job&&mine&&!timedOut&&!room.bankrupt[seat]&&room.phase>=phases.ROLL&&room.phase<=phases.MANAGE}
    canReveal={available} clearDebt={room.loan?opened[priceKey(room.loan.handle)]:undefined}
    onReveal={()=>{if(room.loan && !approvalEnded) void openHandle(room.loan.handle,"Opening loan balance");}}
    onBorrow={(tile,amount)=>void requestLoan(amount,tile)} onRepay={amount=>void requestLoan(amount)}/>
    : (LENDING_CONTRACT||MARKET_CONTRACT) ? <LendingEntry/>:null;
  const submitProtection = (tile:number,action:ProtectionAction) => perform(
    ["Buying coverage","Filing claim","Paying for repairs"][action],async()=>{
      if (action!==1&&quickMode&&seat===0) await runner.enqueue("proof",room.turns);
      await writeProtectionAt(target,roomId,tile,action);
    },action===1?"Claim paid to your encrypted balance.":"Payment submitted for verification.");
  const protectionPanel=<PropertyProtection room={room} seat={seat}
    available={available&&mine&&!room.job&&!timedOut&&!room.bankrupt[seat]&&room.phase>=phases.ROLL&&room.phase<=phases.MANAGE}
    onAction={submitProtection}/>;
  const districtProjects=<DistrictProjects room={room} seat={seat}
    available={available&&mine&&!room.job&&!timedOut&&!room.bankrupt[seat]&&room.phase>=phases.ROLL&&room.phase<=phases.MANAGE}
    fund={district=>void perform("Funding district infrastructure",async()=>{
      if(quickMode&&seat===0) await runner.enqueue("proof",room.turns);
      await fundDistrictAt(target,roomId,district);
    },"Funding submitted for verification.")}/>;
  const complete = room.phase===phases.COMPLETE;
  const auction = room.phase===phases.AUCTION;
  const allBids = room.bankrupt.every((out,i)=>out || (room.auction.mask & (1<<i))!==0);
  const auctionPanel = !auction ? <section className="card panel empty"><Gavel/><h2>No active auction</h2><p>An unowned property can go to auction when the active player lands on it.</p></section>
    : <section className="card panel"><div className="eyeline"><Gavel size={17}/> Sealed-bid auction</div>
      <h2>{tiles[room.auction.tile].name}</h2>
      <p>Reserve {cash(Math.floor(propertyQuote(room.auction.tile,0,room.market,city,room.upgrades,room.rentBonuses,room.classed).price/2))} · {room.auction.resolved ? "Settling" : `${Math.max(0,room.deadline-now)} seconds remaining`}</p>
      <div className="bid-list">{room.players.map((_,i)=><div key={i}><span>{ownerLabel(i)}</span><strong>{room.bankrupt[i] ? (competitive?"Eliminated":"Bankrupt") : room.auction.mask & (1<<i) ? "Sealed" : "Pending"}</strong></div>)}</div>
      {address && !timedOut && !room.job && !room.auction.resolved && seat>=0 && !room.bankrupt[seat] && !(room.auction.mask & (1<<seat)) &&
        <form onSubmit={event=>{event.preventDefault();void perform("Encrypting and submitting bid",async()=>{
          if (quickMode) await runner.enqueue("bid",room.turns);
          await writeAt(target,"bid",roomId,...await seal(address,Number(bid),target));setBid("");
        },"Sealed bid confirmed.");}}>
          <label htmlFor="sealed-bid">Your bid (M$)</label>
          <input id="sealed-bid" type="number" min={Math.floor(propertyQuote(room.auction.tile,0,room.market,city,room.upgrades,room.rentBonuses,room.classed).price/2)} max="4294967295" step="1" required value={bid} onChange={e=>setBid(e.target.value)}/>
          <div className="actions"><button className="button primary" disabled={!available}><LockKeyhole size={16}/> Place Private Bid</button>
          <button type="button" className="button quiet" disabled={!available} onClick={()=>perform("Passing",async()=>{if (quickMode) await runner.enqueue("bid",room.turns); await writeAt(target,"bid",roomId,...await seal(address,0,target));},"Pass confirmed.")}>Pass</button></div>
          <small>Eligible bids reserve funds. The highest eligible bid wins, with ties going to the lower seat number.</small>
        </form>}
      {canSettle && !room.job && !room.auction.resolved && (timedOut || allBids) && <button className="button primary" disabled={!available} onClick={()=>send("Requesting result","requestAuction",roomId)}>Request Auction Result</button>}
      {room.auction.resolved && <><p>{room.auction.winner>=0 ? `${ownerLabel(room.auction.winner)} won. The bid amount stays sealed.` : "No eligible bid. The property stays with the city."}</p>
        {canSettle && <button className="button primary" disabled={!available} onClick={()=>send("Releasing bid escrow","releaseBid",roomId)}>Release Escrow · {room.auction.refunds}/4</button>}</>}
    </section>;
  const offeredAssets = tiles.filter(t=>seat>=0 && room.owners[t.id]===seat && t.id!==room.loan?.tile);
  const trade = room.bundles ? <BundleDealRoom room={room} seat={seat} now={now} available={available&&!approvalEnded}
    canManage={canPlay&&room.phase===phases.MANAGE} offset={offset} page={setOffset} label={ownerLabel}
    priceOf={handle=>opened[priceKey(handle)]} reveal={(handle,offer)=>void openHandle(handle,"Revealing the total price",offer)}
    submit={(bundle,recipient,previous,total,done)=>void perform(previous?"Encrypting counteroffer":"Encrypting private bundle",async()=>{
      await writeAt(target,"submitBundle",roomId,bundle,recipient,previous,...await seal(address,total,target));
      done();
    },previous?"Private counteroffer sent.":"Private offer sent.")}
    accept={id=>void send("Accepting private bundle","acceptBundle",id)}
    close={id=>void perform("Closing offer",()=>closeBundleAt(target,id),"Offer closed.")}
  /> : <div className="screen-grid">
    <section className="card panel"><div className="eyeline"><Handshake size={17}/> Private trade</div><h2>Make an offer</h2>
      {seat>=0 && !complete && room.phase<phases.SCORING && offeredAssets.length ? <form onSubmit={event=>{
        event.preventDefault(); void perform("Encrypting offer",async()=>{
          await writeAt(target,"propose",roomId,Number(asset),Number(buyer)+1,...await seal(address,Number(price),target));setPrice("");
        },"Private offer sent.");
      }}>
        <label htmlFor="sale-property">Property to sell</label><select id="sale-property" value={asset} onChange={e=>setAsset(e.target.value)} required>
          <option value="">Choose a property</option>{offeredAssets.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <label htmlFor="sale-buyer">Buyer</label><select id="sale-buyer" value={buyer} onChange={e=>setBuyer(e.target.value)} required>
          <option value="">Select a player</option>{room.players.map((_,i)=>i!==seat&&!room.bankrupt[i]&&<option key={i} value={i}>{ownerLabel(i)}</option>)}</select>
        <label htmlFor="sale-price">Asking price (M$)</label><input id="sale-price" type="number" min="1" max="4294967295" step="1" required value={price} onChange={e=>setPrice(e.target.value)}/>
        <button className="button primary" disabled={!available}>Submit Private Offer</button>
        <small>The property and participants appear onchain. Only those participants may decrypt the asking price.</small>
      </form> : <p>{complete ? "This match is complete." : room.loan&&room.loan.tile>=0 ? "Pay off the loan to offer the pledged property for sale." : "Own a property in this match to offer it for sale."}</p>}
    </section>
    <section className="card panel"><h2>Sent and received</h2>
      {room.deals.filter(d=>d.seller===seat || d.buyer===seat).map(d=>{
        const quote = opened[priceKey(d.handle)], expired = d.state===1 && now>d.expires;
        const current = room.owners[d.tile]===d.seller;
        const taker = d.buyer===seat;
        return <article className="deal" key={String(d.id)}>
          <strong>{tiles[d.tile].name}</strong><span className="pill">{expired?"Expired":dealStates[d.state]}</span>
          <small>{taker?`From ${ownerLabel(d.seller)}`:`To ${ownerLabel(d.buyer)}`}</small>
          <p>{quote!==undefined ? cash(quote) : "Asking price sealed"}</p>
          <div className="actions">
            {quote===undefined && <button className="button soft" disabled={!available||approvalEnded} onClick={()=>openHandle(d.handle,"Revealing offer price",d.id)}>View Price</button>}
            {d.state===1 && !expired && !complete && <>
              {taker && quote!==undefined && current && !room.job && !timedOut && room.phase===phases.MANAGE && <button className="button primary" disabled={!available} onClick={()=>send("Accepting offer","accept",d.id)}>Accept</button>}
              <button className="button secondary" disabled={!available} onClick={()=>send("Closing offer","closeDeal",d.id)}>{taker?"Reject":"Cancel"}</button>
            </>}
          </div>
          {taker && d.state===1 && !complete && !expired && <small>{current ? "Accept after the dice roll, during the Manage phase." : "The seller no longer owns this property."}</small>}
        </article>;
      })}
      {!room.deals.some(d=>d.seller===seat || d.buyer===seat) && <p>No offers on this page.</p>}
      <div className="actions">{offset>0&&<button className="button quiet" onClick={()=>setOffset(v=>Math.max(0,v-12))}>Newer</button>}{room.deals.length===12&&<button className="button quiet" onClick={()=>setOffset(v=>v+12)}>Older</button>}</div>
    </section>
  </div>;
  const manualRecovery = !quickMode;
  const ordinaryTurn = manualRecovery && room.phase>=phases.ROLL && room.phase<=phases.MANAGE;
  const expiredTurn = ordinaryTurn && timedOut && !room.job;
  const advanceExpired = () => perform("Checking the Sepolia deadline",()=>advanceOrdinaryTurn(roomId,room.turns,room.deadline,target),"Expired turn advanced.");
  const automaticProof=sponsoredRoom;
  const showProofRecovery=!automaticProof||room.jobHandle===slowProof||Boolean(error);
  const proof = room.job!==0 && automaticProof && !showProofRecovery
    ? <p className="alert" role="status"><span className="spinner"/> {room.job===1?"Rolling dice…":"Confirming your move…"}</p>
    : room.job!==0 && <section className="card panel proof" aria-label="Pending game proof">
    <div><strong>{automaticProof?(room.job===1?"Dice result delayed":"Confirmation delayed"):`${jobs[room.job]} verification`}</strong><small>{manualRecovery
      ? `${ordinaryTurn&&timedOut?"The turn expired. The pending proof must settle before play advances.":"The room is waiting for a public Zama proof."} ${sponsoredRoom?"MOGUL sponsors the retry for seated players.":"Any funded Sepolia wallet can verify it."}`
      : automaticProof?"MOGUL is still checking the result. You can retry the confirmation.":"The Zama relayer returns a public proof for the permitted game result."}</small></div>
    {canSettle ? <button className="button primary" disabled={!available} onClick={()=>{
      if(!manualRecovery) return perform("Finding and submitting proof",()=>verifyRoom(roomId,room.jobHandle,target),"Game result verified.");
      return perform("Waiting for Zama’s public proof",async()=>{
        const submitted=await recoverRoomProof(roomId,room.jobHandle,address,target,()=>setBusy("Confirming proof on Sepolia"));
        setToast(submitted?"Game result verified.":"This proof was already settled. Updating the board.");
      });
    }}><ShieldCheck size={17}/> {automaticProof?"Retry Confirmation":manualRecovery&&error?"Retry Verification":"Verify Result"}</button> : !address?connectButton:null}
  </section>;
  const recovery = manualRecovery && !complete && <>
    {!address && !room.job && <section className="card panel room-recovery">
      <div><strong>{walletState.status==="wrong-network"?"Switch to Sepolia to resume":"Connect your wallet to resume"}</strong>
        <small>The board stays visible. Reconnect with the wallet you joined with to play your seat.</small>
      </div>{connectButton}
    </section>}
    {ordinaryTurn && !room.job && <section className="card panel room-recovery" aria-label="Turn status">
      <div><strong>{expiredTurn?"Turn expired":mine?"Your turn":`Waiting for ${ownerLabel(room.turn)}`}</strong>
        <small>{expiredTurn?(competitive?"MOGUL is passing this turn on Sepolia.":sponsoredRoom?"Any seated player can use a sponsored action to pass this turn.":"Any funded Sepolia wallet can pass this turn and keep the match moving.")
          :competitive?`${Math.max(0,room.deadline-now)}s left. MOGUL passes at expiry, even with every tab closed.`:`${Math.max(0,room.deadline-now)}s left. If the active player leaves, the turn can be passed after the deadline.`}</small>
        {competitive&&standingMode(quick)&&<small>{room.missedTurns} of 3 consecutive missed turns. Roll to reset the count.</small>}
      </div>{expiredTurn&&canSettle&&<button className="button primary" disabled={!available} onClick={advanceExpired}>Advance Expired Turn</button>}
    </section>}
    {auction && !room.job && (timedOut || room.auction.resolved) && section!=="auctions" && <section className="card panel room-recovery">
      <div><strong>{room.auction.resolved?"Auction escrow needs releasing":"Bidding closed"}</strong>
        <small>{sponsoredRoom?"A seated player can finish the auction with a sponsored action.":"Any funded Sepolia wallet can finish this auction and resume play."}</small></div>
      <Link className="button secondary" href={url("auctions")}>Open Auction</Link>
    </section>}
  </>;
  const firstTurn=Boolean(section==="match"&&timed&&seat===0&&mine&&room.turns===0&&
    !room.bankrupt[seat]&&room.phase>=phases.ROLL&&room.phase<=phases.AUCTION);
  const turnDuration=entryMatch?120:60;
  const seconds=Math.max(0,Math.min(turnDuration,room.deadline-now));
  const turnClock=<TimedHumanTurn held={held} seconds={seconds} duration={turnDuration} busy={!available||room.job!==0} onStart={entryMatch?undefined:startClock}/>;
  const showQuickClock=timed&&seat===0&&mine&&!room.bankrupt[seat]&&room.phase>=phases.ROLL&&room.phase<=phases.AUCTION;
  const showOrdinaryClock=ordinaryTurn&&mine&&!room.bankrupt[seat];
  const ordinarySeconds=Math.max(0,Math.min(competitive?120:180,room.deadline-now));
  const firstTurnTip=held
    ?entryMatch?"Roll Dice starts your two-minute turn. Choose what to do when you land.":"Confirm Play Turn to start your 60 seconds. Then roll the dice and choose what to do when you land."
    :timedOut
    ?"Time’s up. The server will finish any pending action, then hand the turn to the bots."
    :room.job
    ?room.job===1?"The server is verifying your roll. Your piece moves when it confirms."
      :"The server is verifying your action. The board updates when it confirms."
    :room.phase===phases.ROLL
    ?sessionMode(quick)?"Select Roll Dice to move. MOGUL confirms the result automatically.":room.rentDevelopments?"Select Roll Dice and sign the free action in your wallet.":"Select Roll Dice and confirm it in your wallet."
    :room.phase===phases.BUY
    ?"Buy for the listed price, open an auction for sealed bids, or choose Pass to end your turn."
    :auction
    ?"Enter your private bid or choose Pass. The highest eligible bid wins."
    :"Select End Turn to hand play back to the bots.";
  const gameDock=<section className="card panel game-dock"><div><strong>{room.phase===phases.SCORING ? "Verifying the winner" : mine?"Your turn":`${ownerLabel(room.turn)}’s turn`}</strong>
            <small>{room.dice>0 && `Rolled ${room.dice} · ${landed.name}`}{!room.job && !auction && room.phase<=phases.MANAGE && !(quickMode&&room.turn===0) && ` · ${Math.max(0,room.deadline-now)}s left`}</small></div>
            <div className="actions">
              {canSettle && !room.job && room.phase===phases.SCORING && <button className="button primary" disabled={!available} onClick={()=>send("Scoring match","scoreNext",roomId)}>{room.score<4 ? `Score Next Player · ${room.score}/4` : "Request Winner"}</button>}
              {entryMatch && timed && held && !room.job && <button className="button primary" disabled={!available} onClick={startClock}><Dice5 size={18}/> {busy?"Rolling…":"Roll Dice"}</button>}
              {canPlay && room.phase===phases.ROLL && <button className="button primary" onClick={()=>send("Requesting dice","roll",roomId)}><Dice5 size={18}/> Roll Dice</button>}
              {canPlay && room.phase===phases.BUY && <>{!room.triedPurchase && <button className="button primary" onClick={()=>send("Checking purchase","buy",roomId)}>Buy for {cash(propertyQuote(landed.id,0,room.market,city,room.upgrades,room.rentBonuses,room.classed).price)}</button>}
                <button className="button secondary" onClick={()=>send("Opening auction","openAuction",roomId)}><Gavel size={17}/> Auction</button></>}
              {address && !room.job && room.phase<=phases.MANAGE && ((timedOut && !manualRecovery && !(timed&&mine)) || mine && !timedOut && room.phase>=phases.BUY) && <button className="button secondary" disabled={!available} onClick={()=>send("Advancing turn","endTurn",roomId)}>{timedOut?"Advance Expired Turn":room.phase===phases.BUY?"Pass":"End Turn"}</button>}
              {(ranked||tournament)&&canPlay&&room.phase>=phases.ROLL&&room.phase<=phases.MANAGE&&<button className="button quiet" onClick={()=>{
                if(window.confirm(tournament?"Concede this match and leave the tournament bracket?":"Concede this ranked match? This records a loss when the match finishes.")) send("Conceding match",tournament?"concedeTournament":"concedeRanked",roomId);
              }}>Concede Match</button>}
            </div></section>;
  return <main id="main" className="inner">
    <MatchTitle unlimited={standingMode(quick)} city={city} turns={room.turns} label={roomLabel}>
      <div className="actions"><CityMusic/>{address ? <Link className="button secondary" href={url("lobby")}>Room Details</Link> : connectButton}</div>
    </MatchTitle>
    <nav className="tab-row" aria-label="Match navigation">
      {tournament&&<Link href={bracketUrl}>Tournament Bracket</Link>}
      {room.protections&&<Link href={url("protection")} className={section==="protection"?"selected":""}>Insurance &amp; Repairs</Link>}
      {market&&<Link href={url("economy")} className={section==="economy"?"selected":""}>City Economy</Link>}
      {[["match","Board"],["empire","My Empire"],["bank","Private Vault"],["auctions","Auction House"],["empire/deals","Deal Room"]].map(([route,label])=><Link className={section===route?"selected":""} href={url(route)} key={route}>{label}</Link>)}
    </nav>
    {messages}
    {firstTurn&&<section className="card panel first-turn-guide" aria-labelledby="first-turn-title">
      <div className="first-turn-heading">
        <div><h2 id="first-turn-title">Your first turn</h2><p role="status">{firstTurnTip}</p></div>
        {!held&&turnClock}
      </div>
    </section>}
    {!complete&&<QuickPlayStatus runner={runner}/>}{proof}{recovery}
    {showQuickClock&&held&&(!entryMatch||section==="match")&&turnClock}
    {showQuickClock&&!held&&!firstTurn&&<div className="match-turn-clock">{turnClock}</div>}
    {showOrdinaryClock&&<div className="match-turn-clock"><TurnCountdown seconds={ordinarySeconds} expired="Turn expired" label={competitive?"Two-minute turn countdown":undefined}/></div>}
    {showOrdinaryClock&&!timedOut&&<TurnReadyNotice key={room.turns}/>}
    {section==="match"&&quick==="1"&&<HumanTurn ready={mine&&!room.bankrupt[seat]&&room.phase>=phases.ROLL&&room.phase<=phases.MANAGE} turn={room.turns} busy={Boolean(busy)}/>}
    {section==="protection" ? <div className="screen-grid">{protectionPanel}<LiveCityNews room={room} label={ownerLabel} living/></div> : section==="economy" ? <><LiveCityNews room={room} label={ownerLabel} living={cityMode(quick)}/>{districtProjects}<MarketOverview city={city} classed={room.classed} rentBonuses={room.rentBonuses} rentDevelopments={room.rentDevelopments} market={room.market} forecasts={room.world} upgrades={room.upgrades} levels={room.levels}
      propertyLink={tile=>`${url("match")}&tile=${tile}`}/></> : section==="bank" ? <div className="screen-grid">{bank}{vaultLoans}</div> : section==="auctions" ? auctionPanel : section==="empire/deals" ? trade : complete
      ? <>{room.world&&<LiveCityNews room={room} label={ownerLabel} living/>}<section className="card panel results"><div className="result-art"><img src="/art/ranked.webp" alt=""/><Trophy size={52}/></div>
        <div><h2>{room.winner===seat && seat>=0 ? `You win ${cityName}!` : room.winner>=0 ? `${ownerLabel(room.winner)} wins ${cityName}` : "Match complete"}</h2><p>The match contract verified the result. Final balances remain private.</p>{seat>=0&&<p>+{xpForResult(room.winner===seat)} XP after two block confirmations.</p>}
          <div className="actions"><Link className="button primary" href={tournament?bracketUrl:ranked?"/app/competitive":"/app/play"}>{tournament?"View Bracket":ranked?"View Leaderboard":"Back to Play"}</Link>
          {seat>=0&&<Link className="button secondary" href="/app/profile">View My Profile</Link>}</div></div></section>
        {startTile!==undefined&&<div className="play-heading"><PropertyPanel city={city} id={id} owner={room.owners[id]>=0?ownerLabel(room.owners[id]):undefined} level={room.levels[id]} market={room.market} upgrades={room.upgrades} rentBonuses={room.rentBonuses} classed={room.classed} rentDevelopment={room.rentDevelopments?.[id]}/></div>}
      </>
      : <>
        <div className="player-row">{room.players.slice(0,capacity).map((p,i)=><div className={`player-card card ${room.turn===i?"current":""}`} key={i}>
          <span className="avatar" style={{background:COLORS[i]}}>{i+1}</span><div><strong>{ownerLabel(i)}</strong><small>{BOARD_PIECES[i]} · {room.bankrupt[i]?(tournament||ranked?"Eliminated":"Bankrupt"):room.turn===i?"Taking a turn":botAt(i)?.style??shortAddress(p)}</small></div>
        </div>)}</div>
        <div className="match-grid">
          <div><div className="card board-card"><Board city={city} world={cityMode(quick)?room.market:null} forecast={room.world?.at(-1)}
            round={Math.floor(room.turns/4)+1} projects={room.projects} repairs={room.protections} rentBonuses={room.rentBonuses} classed={room.classed} rentDevelopments={room.rentDevelopments} owners={room.owners} levels={room.levels} positions={room.positions.map((p,i)=>room.bankrupt[i]?-1:p)} active={room.turn} tile={id} onSelect={setSelected}/>
            <div className="legend">{districts.map(d=><span key={d.name}><i style={{background:d.color}}/>{d.name}</span>)}</div></div>
          {gameDock}</div>
          <aside className="match-side"><LiveCityNews room={room} label={ownerLabel} living={cityMode(quick)}/>{bank}{auction ? auctionPanel : <PropertyPanel city={city} id={id} owner={room.owners[id]>=0?ownerLabel(room.owners[id]):undefined} level={room.levels[id]} market={room.market} upgrades={room.upgrades} rentBonuses={room.rentBonuses} classed={room.classed} rentDevelopment={room.rentDevelopments?.[id]}>
            {room.protections&&room.owners[id]===seat&&seat>=0&&<Link className="button secondary full" href={url("protection")}>Insurance &amp; Repairs</Link>}
            {room.rentDevelopments&&room.owners[id]>=0&&<DevelopmentOptions key={id} id={id}
              level={room.levels[id]} rentDevelopment={room.rentDevelopments[id]} city={city}
              market={room.market} upgrades={room.upgrades} rentBonuses={room.rentBonuses}
              onDevelop={mine&&room.owners[id]===seat&&room.phase===phases.MANAGE&&room.levels[id]<4
                ?rentFocused=>void send("Checking development","develop",roomId,id,rentFocused):undefined}
              unavailable={!canPlay}/>}
            {!room.rentDevelopments && canPlay && room.phase===phases.MANAGE && room.owners[id]===seat && room.levels[id]<4 && <button className="button primary full" onClick={()=>send("Checking development","upgrade",roomId,id)}><Building2 size={16}/> Develop · {cash(upgradeCost(id,room.levels[id],city,room.classed))}</button>}
          </PropertyPanel>}</aside>
        </div>
      </>}
  </main>;
}
