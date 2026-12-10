"use client";

import Link from "next/link";
import { ArrowRight, Bell, Check, Send, UserPlus, UsersRound } from "lucide-react";
import { ZeroAddress } from "ethers";
import { useCallback, useEffect, useState } from "react";
import { describe, shortAddress, SOCIAL_CONTRACT, writeAt } from "../lib/chain";
import { profileAddress, profileUrl } from "../lib/profile-chain";
import { contactStatus, readCommunity, readLobbyFriends } from "../lib/social";
import { WalletSetup, type WalletContext } from "./WalletSetup";

function useSocialRead<T>(load:()=>Promise<T>) {
  const [data,setData] = useState<T|null>(null);
  const [failed,setFailed] = useState(false);
  const [version,setVersion] = useState(0);
  useEffect(()=>{
    let active=true, pending=false;
    async function update() {
      if (pending||document.hidden) return;
      pending=true;
      try {
        const next=await load();
        if (active) {setData(next);setFailed(false);}
      } catch {
        if (active) setFailed(true);
      } finally {pending=false;}
    }
    void update();
    const timer=window.setInterval(update,10000);
    document.addEventListener("visibilitychange",update);
    return ()=>{active=false;window.clearInterval(timer);document.removeEventListener("visibilitychange",update);};
  },[load,version]);
  return {data,failed,refresh:()=>setVersion(value=>value+1)};
}

function useSocialAction(refresh:()=>void) {
  const [busy,setBusy] = useState(false);
  const [feedback,setFeedback] = useState<{text:string;error:boolean}|null>(null);
  async function send(message:string, action:string, ...args:unknown[]) {
    if (busy) return false;
    setBusy(true);
    setFeedback(null);
    try {
      await writeAt(SOCIAL_CONTRACT,action,...args);
      refresh();
      setFeedback({text:message,error:false});
      return true;
    } catch (reason) {
      setFeedback({text:describe(reason),error:true});
      return false;
    } finally {setBusy(false);}
  }
  return {busy,feedback,send,report:(text:string)=>setFeedback({text,error:true})};
}

function SocialMessage({busy,feedback}: {busy:boolean;feedback:{text:string;error:boolean}|null}) {
  return <>{busy&&<p className="alert" role="status">Confirm the action in your Sepolia wallet.</p>}
    {feedback&&<p className={`alert ${feedback.error?"error":"success"}`} role={feedback.error?"alert":"status"}>{feedback.text}</p>}</>;
}

function WalletLink({wallet}: {wallet:string}) {
  return <Link className="social-wallet-link" href={profileUrl(wallet)} title={wallet}>{shortAddress(wallet)}</Link>;
}

function WalletCommunity({address,initialFriend}: {address:string;initialFriend:string}) {
  const load=useCallback(()=>readCommunity(address),[address]);
  const {data,failed,refresh}=useSocialRead(load);
  const action=useSocialAction(refresh);
  const [entry,setEntry]=useState(initialFriend);
  const contacts=data?.contacts ?? [];
  const friends=contacts.filter(contact=>Number(contact.status)===contactStatus.friend);
  const incoming=contacts.filter(contact=>Number(contact.status)===contactStatus.incoming);
  const sent=contacts.filter(contact=>Number(contact.status)===contactStatus.sent);

  async function requestFriend() {
    const candidate=profileAddress(entry);
    if (!candidate||candidate===ZeroAddress) {
      action.report("Enter a valid Ethereum wallet address.");
      return;
    }
    if (candidate.toLowerCase()===address.toLowerCase()) {
      action.report("Enter a friend’s wallet address.");
      return;
    }
    const current=contacts.find(contact=>contact.wallet.toLowerCase()===candidate.toLowerCase());
    if (current) {
      action.report(Number(current.status)===contactStatus.friend?"This wallet is already your friend.":
        Number(current.status)===contactStatus.incoming?"This wallet sent you a request. Accept it below.":"A request to this wallet is already pending.");
      return;
    }
    if (await action.send("Friend request sent.","requestFriend",candidate)) setEntry("");
  }

  return <>
    <SocialMessage busy={action.busy} feedback={action.feedback}/>
    {failed&&<p className="alert error" role="alert">Couldn’t refresh Community from Sepolia. <button type="button" className="button quiet" onClick={refresh}>Retry</button></p>}
    <div className="screen-grid">
      <section className="card panel social-panel"><div className="eyeline"><UserPlus size={17}/> Wallet contacts</div>
        <h2>Add a Friend</h2>
        <p>Send a request to their wallet address. They’ll see it in Community when they connect.</p>
        <form onSubmit={event=>{event.preventDefault();void requestFriend();}}>
          <label htmlFor="friend-wallet">Friend’s wallet address</label>
          <input id="friend-wallet" placeholder="0x…" value={entry} onChange={event=>setEntry(event.target.value)} autoComplete="off" spellCheck={false} required/>
          <button className="button primary" disabled={action.busy}><UserPlus size={16}/> Send Friend Request</button>
        </form>
      </section>
      <section className="card panel social-panel"><div className="eyeline"><Bell size={17}/> Wallet inbox</div><h2>Match Invites</h2>
        {!data&&!failed&&<p role="status">Checking Sepolia invites…</p>}
        {data&&data.invites.length===0&&<p>No match invites yet. New invites from friends appear here.</p>}
        <ul className="social-list">{data?.invites.map(invite=><li key={String(invite.id)}>
          <div><strong>{invite.city} · Room #{String(invite.room)}</strong><small>From <WalletLink wallet={invite.host}/> · {invite.status}</small></div>
          <div className="actions">
            {invite.href&&<Link className="button secondary" href={invite.href}>{invite.status==="Joined"?"Open Match Lobby":"Open Invited Lobby"} <ArrowRight size={15}/></Link>}
            <button type="button" className="button quiet" disabled={action.busy} onClick={()=>void action.send("Invite dismissed.","dismissInvite",invite.id)}>Dismiss</button>
          </div>
        </li>)}</ul>
      </section>
    </div>
    <div className="screen-grid play-heading">
      <section className="card panel social-panel"><h2>Friend Requests</h2>
        {data&&incoming.length===0&&sent.length===0&&<p>No pending friend requests.</p>}
        {!data&&!failed&&<p role="status">Checking friend requests…</p>}
        <ul className="social-list">
          {incoming.map(({wallet})=><li key={wallet}><div><WalletLink wallet={wallet}/><small>Incoming request</small></div>
            <div className="actions">
              <button type="button" className="button primary" disabled={action.busy} onClick={()=>void action.send("Friend added.","respondFriend",wallet,true)}><Check size={15}/> Accept</button>
              <button type="button" className="button quiet" disabled={action.busy} onClick={()=>void action.send("Request declined.","respondFriend",wallet,false)}>Decline</button>
            </div>
          </li>)}
          {sent.map(({wallet})=><li key={wallet}><div><WalletLink wallet={wallet}/><small>Request sent</small></div>
            <button type="button" className="button quiet" disabled={action.busy} onClick={()=>void action.send("Request canceled.","removeFriend",wallet)}>Cancel Request</button>
          </li>)}
        </ul>
      </section>
      <section className="card panel social-panel"><h2>Friends</h2>
        {data&&friends.length===0&&<p>Accepted friends appear here and in the invite picker when you host a match.</p>}
        {!data&&!failed&&<p role="status">Checking your friends…</p>}
        <ul className="social-list">{friends.map(({wallet})=><li key={wallet}>
          <WalletLink wallet={wallet}/>
          <button type="button" className="button quiet" disabled={action.busy} onClick={()=>{
            if (window.confirm(`Remove ${shortAddress(wallet)} from your friends?`)) void action.send("Friend removed.","removeFriend",wallet);
          }}>Remove Friend</button>
        </li>)}</ul>
        <Link className="button secondary" href="/app/lobby">Open City Lobby <ArrowRight size={16}/></Link>
      </section>
    </div>
  </>;
}

export function Community({walletState,requested}: {walletState:WalletContext;requested:string|null}) {
  const initialFriend=profileAddress(requested??"");
  return <main id="main" className="inner">
    <div className="page-heading"><div><span className="pill">Sepolia</span><h1>Community</h1><p>Connect with friends and invite them to live matches.</p></div></div>
    {!SOCIAL_CONTRACT?<section className="card panel"><p>Wallet friends require a connected MOGUL Social deployment.</p><Link href="/app/lobby" className="button secondary">Open City Lobby</Link></section>:
      !walletState.address?<section className="card panel"><h2>Connect your wallet</h2><WalletSetup walletState={walletState}/></section>:
      <WalletCommunity key={walletState.address+"/"+initialFriend} address={walletState.address} initialFriend={initialFriend}/>}
  </main>;
}

export function LobbyFriends({address,game,room,players}: {address:string;game:string;room:bigint;players:string[]}) {
  const load=useCallback(()=>readLobbyFriends(address,game,room),[address,game,room]);
  const {data,failed,refresh}=useSocialRead(load);
  const action=useSocialAction(refresh);
  const [recipient,setRecipient]=useState("");
  const [confirmed,setConfirmed]=useState<string[]>([]);
  const eligible=(data??[]).filter(friend=>!players.some(player=>player.toLowerCase()===friend.wallet.toLowerCase()));
  const available=eligible.filter(friend=>!friend.invited&&!confirmed.includes(friend.wallet));
  const selected=available.find(friend=>friend.wallet===recipient)?.wallet??"";
  return <section className="card panel play-heading social-panel">
    <div className="eyeline"><UsersRound size={17}/> Wallet friends</div>
    <h2>Invite Friends</h2>
    <p>Send an invite to a friend’s Community inbox. They’ll confirm their seat when they join the lobby.</p>
    {failed&&<p className="alert error" role="alert">Couldn’t refresh friends. <button type="button" className="button quiet" onClick={refresh}>Retry</button></p>}
    {!data&&!failed&&<p role="status">Checking your friends…</p>}
    {data&&available.length===0&&<p>{eligible.length?"Invites sent to all eligible friends.":"No friends available to invite to this room."}</p>}
    {available.length>0&&<form className="lobby-friend-form" onSubmit={async event=>{
      event.preventDefault();
      if (selected&&await action.send("Match invite sent.","sendInvite",selected,game,room)) {
        setConfirmed(current=>[...current,selected]);setRecipient("");
      }
    }}>
      <label htmlFor="lobby-friend">Choose a friend</label>
      <select id="lobby-friend" required value={selected} onChange={event=>setRecipient(event.target.value)}>
        <option value="">Select a friend</option>
        {available.map(({wallet})=><option key={wallet} value={wallet}>{shortAddress(wallet)}</option>)}
      </select>
      <button className="button primary" disabled={!selected||action.busy}><Send size={16}/> Send Match Invite</button>
    </form>}
    <SocialMessage busy={action.busy} feedback={action.feedback}/>
    <Link className="button secondary" href="/app/community">Manage Friends <ArrowRight size={16}/></Link>
  </section>;
}
