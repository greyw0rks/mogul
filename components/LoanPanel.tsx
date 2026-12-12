"use client";

import Link from "next/link";
import { Landmark, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { cash, getCity } from "../lib/board";
import type { Room } from "../lib/chain";

const outcomes = [
  "", "Borrow request awaiting Zama verification.", "Repayment awaiting Zama verification.",
  "Loan opened. Your property is pledged.", "Repayment applied.",
  "Loan paid in full. Your property is available to trade again.",
  "Request declined. Check the amount, borrowing limit, or available cash.",
  "Loan defaulted when the player went bankrupt."
];

export function LoanPanel({room,seat,canTransact,canReveal,clearDebt,onReveal,onBorrow,onRepay}: {
  room:Room;seat:number;canTransact:boolean;canReveal:boolean;clearDebt?:bigint;
  onReveal:()=>void;onBorrow:(tile:number,amount:number)=>void;onRepay:(amount:number)=>void;
}) {
  const [tile,setTile]=useState<number|null>(null);
  const [amount,setAmount]=useState("");
  const [showDebt,setShowDebt]=useState(false);
  const loan=room.loan;
  const {tiles}=getCity(room.city,room.classed);
  const pledged=loan&&loan.tile>=0 ? tiles[loan.tile]:null;
  const eligible=tiles.filter(property=>property.property&&room.owners[property.id]===seat);
  const selected=eligible.find(property=>property.id===tile)??eligible[0];
  const limit=selected?Math.floor(selected.price/2):0;
  const numeric=/^\d{1,10}$/.test(amount)?Number(amount):0;
  const displayed=showDebt?clearDebt:undefined;
  const valid=Number.isSafeInteger(numeric)&&numeric>0&&numeric<=0xffffffff&&(pledged
    ? displayed===undefined||BigInt(numeric)<=displayed
    : numeric<=limit);
  const completed=room.phase>=5;
  return <section className="card panel vault-loan">
    <div className="eyeline"><Landmark size={17}/> City Lending</div>
    <h2>Property-backed loans</h2>
    {!loan?<p>Connect the wallet assigned to your seat to manage a loan.</p>:<>
      {pledged?<div className="loan-amount-row">
        <div><small>Outstanding balance</small><strong>{displayed===undefined?"••••••":cash(displayed)}</strong><p>{pledged.name} is pledged as collateral.</p></div>
        <button type="button" className="button soft" disabled={!canReveal} onClick={()=>{
          if(displayed!==undefined) setShowDebt(false);
          else {setShowDebt(true);if(clearDebt===undefined) onReveal();}
        }}><LockKeyhole size={16}/>{displayed===undefined?"Reveal Loan Balance":"Hide Loan Balance"}</button>
      </div>:<p>Use a property you own to borrow up to half its base price. Loans are interest-free.</p>}
      {outcomes[loan.status]&&<p className="alert" role="status">{outcomes[loan.status]}</p>}
      {!completed&&(pledged||selected)?<form className="loan-form" onSubmit={event=>{
        event.preventDefault();
        if(!canTransact||!valid) return;
        if(pledged) onRepay(numeric);
        else if(selected) onBorrow(selected.id,numeric);
      }}>
        {!pledged&&<>
          <label htmlFor="loan-collateral">Collateral property</label>
          <select id="loan-collateral" value={selected?.id??""} onChange={event=>{setTile(Number(event.target.value));setAmount("");}}>
            {eligible.map(property=><option key={property.id} value={property.id}>{property.name}</option>)}
          </select>
          <small>Borrowing limit {cash(limit)}. The property becomes tradeable again after full repayment.</small>
        </>}
        <label htmlFor="loan-amount">{pledged?"Repayment amount (M$)":"Loan amount (M$)"}</label>
        <input id="loan-amount" type="text" inputMode="numeric" pattern="[0-9]+" maxLength={10} required
          value={amount} onChange={event=>setAmount(event.target.value)}/>
        <div className="actions">
          <button className="button primary" disabled={!canTransact||!valid}>{pledged?"Submit Encrypted Repayment":"Request Encrypted Loan"}</button>
          {pledged&&displayed!==undefined&&<button type="button" className="button secondary" onClick={()=>setAmount(String(displayed))}>Use Full Balance</button>}
        </div>
        {!canTransact&&<small>Borrow or repay on your turn when other transactions have settled.</small>}
      </form>:!completed&&!pledged?<p>Buy a property to use it as collateral.</p>:null}
    </>}
  </section>;
}

export function LendingEntry() {
  return <section className="card panel">
    <div className="eyeline"><Landmark size={17}/> City Lending</div>
    <h2>Property-backed loans</h2>
    <p>Use the Private Vault in a new lending room to borrow Mogul Cash against property you own.</p>
    <div className="actions"><Link className="button primary" href="/app/play">Open Quick Play</Link>
      <Link className="button secondary" href="/app/lobby?lending=1">Open Lending Lobby</Link></div>
  </section>;
}
