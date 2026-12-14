import { Building2 } from "lucide-react";
import { cash, getCity } from "../lib/board";
import type { Room } from "../lib/chain";
import { DISTRICT_COST, INFRASTRUCTURE_EFFECT } from "../lib/market";

export function DistrictProjects({room,seat,available,fund}:{
  room:Room;seat:number;available:boolean;fund:(district:number)=>void;
}) {
  if(!room.projects) return null;
  const {districts,tiles}=getCity(room.city);
  const round=Math.floor(room.turns/4)+1;
  return <section className="card panel play-heading" aria-labelledby="infrastructure-title">
    <div className="eyeline"><Building2 size={17} aria-hidden/> Living World</div>
    <h2 id="infrastructure-title">District infrastructure</h2>
    <p>Own a property in a district to fund its upgrade on your turn. Work opens next round and benefits every property in the district.</p>
    <p>{INFRASTRUCTURE_EFFECT}. District events still affect the final rates.</p>
    <ul className="protection-properties infrastructure-projects">{room.projects.map((project,id)=>{
      const owns=seat>=0&&tiles.some(tile=>tile.district===id&&room.owners[tile.id]===seat);
      return <li key={id}>
        <h3>{districts[id].name}</h3>
        {project.opensRound
          ? <small>{round>=project.opensRound?`Open since round ${project.opensRound}`:`Funded · opens in round ${project.opensRound}`}</small>
          : owns&&room.phase<5&&(room.unlimited||round<8)
          ? <button type="button" className="button primary" disabled={!available} onClick={()=>fund(id)}>Fund upgrade · {cash(DISTRICT_COST)}</button>
          : <small>{room.phase>=5||(!room.unlimited&&round>=8)?"Funding closed":seat<0?"Connect a seated wallet to fund upgrades.":"Own a property here to fund this upgrade."}</small>}
      </li>;
    })}</ul>
  </section>;
}
