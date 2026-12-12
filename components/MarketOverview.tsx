import Link from "next/link";
import { TrendingUp } from "lucide-react";
import { cash, getCity } from "../lib/board";
import { marketChanges, marketHeadline, propertyQuote, worldEvent, type MarketEvent } from "../lib/market";

export function MarketBrief({event,city=0,living=false}: {event:MarketEvent;city?:number;living?:boolean}) {
  return <div className="market-brief" data-market-event={event.eventType}>
    <TrendingUp size={17} aria-hidden="true"/>
    <div><strong>{marketHeadline(event,city,living)}</strong><small>{marketChanges(event)} · Round {event.round}</small>{living&&<p className="world-event-detail">{worldEvent(event).detail}</p>}</div>
  </div>;
}

export function MarketOverview({market,forecasts,upgrades=[],rentBonuses=[],levels,propertyLink,city=0,classed=false,rentDevelopments=null}: {
  market:MarketEvent|null;forecasts?:MarketEvent[]|null;upgrades?:readonly number[];rentBonuses?:readonly number[];city?:number;classed?:boolean;rentDevelopments?:readonly number[]|null;levels:number[];propertyLink:(id:number)=>string;
}) {
  const {tiles,districts}=getCity(city,classed);
  return <section className="card panel play-heading">
    <h2>City Economy</h2>
    {!market&&!upgrades.length&&<p>{forecasts
      ? "Current prices and rents are at baseline. See City News for district forecasts."
      :"The first verified roll will announce this match’s opening market event."}</p>}
    <div className="table-scroll">
      <table className="market-table" aria-label="Live property values and rents">
        <thead><tr><th scope="col">Property</th><th scope="col">District</th><th scope="col">Purchase price</th>
          <th scope="col">Property value</th><th scope="col">Rent per landing</th></tr></thead>
        <tbody>{tiles.filter(tile=>tile.property).map(tile=>{
          const quote=propertyQuote(tile.id,levels[tile.id],market,city,upgrades,rentBonuses,classed,rentDevelopments?.[tile.id]);
          return <tr key={tile.id} data-affected={quote.affected}>
            <th scope="row"><Link href={propertyLink(tile.id)}>{tile.name}</Link>{tile.classification&&<small className="infrastructure-rate">{tile.classification.name}</small>}</th>
            <td>{districts[tile.district].name}{quote.improved&&<small className="infrastructure-rate">Infrastructure active</small>}</td><td>{cash(quote.price)}</td><td>{cash(quote.value)}</td><td>{cash(quote.rent)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  </section>;
}
