import { Handshake, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { cash, getCity } from "../lib/board";
import type { Room } from "../lib/chain";

const statuses=["Unknown","Open","Awaiting proof","Settled","Closed","Superseded"];
const maxBundle=4;

export function BundleDealRoom({room,seat,now,available,canManage,offset,priceOf,label,submit,accept,close,reveal,page}:{
  room:Room;seat:number;now:number;available:boolean;canManage:boolean;offset:number;
  priceOf:(handle:string)=>bigint|undefined;label:(seat:number)=>string;
  submit:(bundle:number,buyer:number,previous:bigint,price:number,done:()=>void)=>void;
  accept:(offer:bigint)=>void;close:(offer:bigint)=>void;reveal:(handle:string,offer:bigint)=>void;page:(offset:number)=>void;
}) {
  const [selected,setSelected]=useState<number[]>([]);
  const [recipient,setRecipient]=useState("");
  const [amount,setAmount]=useState("");
  const [counter,setCounter]=useState<bigint|null>(null);
  const [counterAmount,setCounterAmount]=useState("");
  const {tiles}=getCity(room.city);
  const canOffer=seat>=0&&!room.bankrupt[seat]&&room.phase>0&&room.phase<5;
  const saleable=tiles.filter(tile=>seat>=0&&room.owners[tile.id]===seat&&tile.id!==room.loan?.tile);
  const ready=selected.length>0&&selected.every(id=>saleable.some(tile=>tile.id===id));
  const offers=room.bundles??[];
  const visible=offers.filter(offer=>offer.seller===seat||offer.buyer===seat);

  return <div className="screen-grid">
    <section className="card panel"><div className="eyeline"><Handshake size={17}/> Private trade</div>
      <h2>Make an offer</h2>
      {canOffer&&saleable.length>0?<form onSubmit={event=>{
        event.preventDefault();
        if(!ready)return;
        const bundle=selected.reduce((bits,id)=>bits|(1<<id),0);
        submit(bundle,Number(recipient)+1,0n,Number(amount),()=>{setSelected([]);setAmount("");});
      }}>
        <fieldset className="bundle-picker"><legend>Properties to sell</legend>
          <small>Select up to four properties.</small>
          {saleable.map(tile=><label key={tile.id}>
            <input type="checkbox" checked={selected.includes(tile.id)}
              disabled={selected.length>=maxBundle&&!selected.includes(tile.id)}
              onChange={event=>setSelected(event.target.checked?[...selected,tile.id]:selected.filter(id=>id!==tile.id))}/>
            {tile.name}
          </label>)}
        </fieldset>
        <label htmlFor="bundle-buyer">Buyer</label><select id="bundle-buyer" value={recipient} onChange={e=>setRecipient(e.target.value)} required>
          <option value="">Choose a player</option>
          {room.players.map((_,i)=>i!==seat&&!room.bankrupt[i]&&<option key={i} value={i}>{label(i)}</option>)}
        </select>
        <label htmlFor="bundle-price">Total asking price (M$)</label>
        <input id="bundle-price" type="number" min="1" max="4294967295" step="1" value={amount} onChange={e=>setAmount(e.target.value)} required/>
        <button className="button primary" disabled={!available||!ready}>Submit Private Offer</button>
        <small>The properties and participants are public. Only the buyer and seller can reveal the total price with their wallets.</small>
      </form>:<p>{seat<0?"Connect a seated wallet to trade.":!canOffer?"Trading is closed for this match.":"Buy a property or release loan collateral to make an offer."}</p>}
    </section>
    <section className="card panel"><h2>Sent and received</h2>
      {visible.map(offer=>{
        const received=offer.author!==seat;
        const quote=priceOf(offer.handle);
        const expired=offer.status===1&&now>offer.expires;
        const current=offer.tiles.every(id=>room.owners[id]===offer.seller)&&!room.bankrupt[offer.seller]&&!room.bankrupt[offer.buyer];
        const open=offer.status===1&&!expired&&canOffer;
        return <article className="deal" key={String(offer.id)} aria-label={`Offer ${offer.id}`}>
          <h3>{offer.previous>0n?`Counteroffer #${offer.id}`:`Offer #${offer.id}`}</h3>
          <span className="pill">{expired?"Expired":statuses[offer.status]}</span>
          <p className="bundle-properties">{offer.tiles.map(tile=>tiles[tile].name).join(" · ")}</p>
          <small>{received?`From ${label(offer.author)}`:`To ${label(offer.author===offer.seller?offer.buyer:offer.seller)}`}
            {offer.previous>0n&&` · Revises #${offer.previous}`}{offer.replacement>0n&&` · Replaced by #${offer.replacement}`}</small>
          <p>{quote===undefined?"Total price sealed":cash(quote)}</p>
          <div className="actions">
            {quote===undefined&&<button type="button" className="button soft" disabled={!available} onClick={()=>reveal(offer.handle,offer.id)}><LockKeyhole size={15}/> View Price</button>}
            {open&&received&&quote!==undefined&&current&&canManage&&<button type="button" className="button primary" disabled={!available} onClick={()=>accept(offer.id)}>Accept Offer</button>}
            {open&&received&&current&&<button type="button" className="button secondary" disabled={!available} onClick={()=>{setCounter(offer.id);setCounterAmount("");}}>Counteroffer</button>}
            {open&&<button type="button" className="button quiet" disabled={!available} onClick={()=>close(offer.id)}>{received?"Reject":"Cancel"}</button>}
          </div>
          {open&&received&&<small>{current?"Accept an offer you received during the Manage phase of your turn.":"The bundle is no longer available."}</small>}
          {open&&received&&current&&counter===offer.id&&<form onSubmit={e=>{
            e.preventDefault();
            submit(0,0,offer.id,Number(counterAmount),()=>{setCounter(null);setCounterAmount("");});
          }}>
            <label htmlFor={`counter-${offer.id}`}>New total price (M$)</label>
            <input id={`counter-${offer.id}`} type="number" min="1" max="4294967295" step="1" required value={counterAmount} onChange={event=>setCounterAmount(event.target.value)}/>
            <button className="button primary" disabled={!available}>Send Counteroffer</button>
            <small>This replaces the current offer for the same properties.</small>
          </form>}
        </article>;
      })}
      {!visible.length&&<p>No offers on this page.</p>}
      <div className="actions">
        {offset>0&&<button className="button quiet" onClick={()=>page(Math.max(0,offset-12))}>Newer</button>}
        {offers.length===12&&<button className="button quiet" onClick={()=>page(offset+12)}>Older</button>}
      </div>
    </section>
  </div>;
}
