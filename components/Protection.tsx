import { ShieldCheck, Wrench } from "lucide-react";
import { cash, getCity } from "../lib/board";
import type { Room } from "../lib/chain";
import { propertyProtection, repairStatus, type ProtectionAction } from "../lib/protection";

export function PropertyProtection({room,seat,available,onAction}:{
  room:Room;seat:number;available:boolean;onAction:(tile:number,action:ProtectionAction)=>void;
}) {
  const {tiles,districts}=getCity(room.city,room.classed);
  const round=Math.floor(room.turns/4)+1;
  const forecast=room.world?.at(-1);
  const owned=tiles.filter(tile=>seat>=0&&room.owners[tile.id]===seat);
  return <section className="card panel" aria-labelledby="protection-heading">
    <div className="eyeline"><ShieldCheck size={17} aria-hidden/> Living World</div>
    <h2 id="protection-heading">Insurance &amp; Repairs</h2>
    {!room.protections ? <p>Start a new Living World match to use property insurance and repairs.</p> : <>
      <p>Insure a property before its district warning, then file a claim during impact or recovery. Paid repairs restore that property’s value and rent at the start of the next round.</p>
      {seat<0?<p>Connect the wallet you joined with to manage your properties.</p>
        :!owned.length?<p>Buy a property to open its insurance and repair options.</p>
        :!available&&<p>Manage coverage, claims, and repairs during your turn while the board is ready.</p>}
      <ul className="protection-properties">
        {owned.map(tile=>{
          const asset=room.protections![tile.id];
          const status=propertyProtection(asset,tile.district,forecast,round);
          return <li key={tile.id}>
            <h3>{tile.name}</h3><small>{districts[tile.district].name} · {status.insured?"Insured":"Uninsured"}{status.claimed?" · Claim paid":""}</small>
            {asset.readyRound>0&&<small className="protection-progress"><Wrench size={14} aria-hidden/> {repairStatus(asset,round)}</small>}
            {!status.insured&&status.warned&&<small>Coverage closed for this event when the warning was issued.</small>}
            {status.canInsure&&<button className="button secondary" disabled={!available} onClick={()=>onAction(tile.id,0)}>Insure · {cash(Math.floor(tile.price*4/100))}</button>}
            {status.canClaim&&<button className="button secondary" disabled={!available} onClick={()=>onAction(tile.id,1)}>File Claim · {cash(Math.floor(tile.price*8/100))}</button>}
            {status.canRepair&&<button className="button primary" disabled={!available} onClick={()=>onAction(tile.id,2)}>Pay for Repair · {cash(Math.floor(tile.price*12/100))}</button>}
          </li>;
        })}
      </ul>
    </>}
  </section>;
}
