import { getCity, propertyValue, tileRent } from "./board";

export type MarketEvent = {
  round:number;
  district:number;
  eventType:number;
  valueBps:number;
  rentBps:number;
};

const names = ["Investment Surge","Market Slowdown","Transit Expansion","Business Closures"];
const world = [
  {name:"Presidential Visit",effect:"motorcade",detail:"A fictional presidential visit draws investment to the district."},
  {name:"Residential Flooding",effect:"flood",detail:"Flooded streets reduce property values and rental income."},
  {name:"Transit Expansion",effect:"transit",detail:"A new rail stop brings more demand to the neighborhood."},
  {name:"Sewer Failure",effect:"sewer",detail:"A damaged sewer line disrupts local homes and businesses."}
] as const;
export const worldEvent = (event:MarketEvent) => world[event.eventType];

export function propertyQuote(id:number,level:number,market:MarketEvent|null = null,city=0) {
  const tile=getCity(city).tiles[id];
  const affected=market?.district===tile.district&&tile.property;
  const valueBps=affected?market.valueBps:10_000;
  const rentBps=affected?market.rentBps:10_000;
  return {
    price:Math.floor(tile.price*valueBps/10_000),
    value:Math.floor(propertyValue(id,level,city)*valueBps/10_000),
    rent:Math.floor(tileRent(id,level,city)*rentBps/10_000),
    affected
  };
}

export function marketHeadline(event:MarketEvent,city=0,living=false) {
  return `${getCity(city).districts[event.district].name} · ${living?worldEvent(event).name:names[event.eventType]}`;
}

function change(bps:number) {
  const percent=(bps-10_000)/100;
  return `${percent>0?"+":""}${percent}%`;
}

export function marketChanges(event:MarketEvent) {
  return `${change(event.valueBps)} property values · ${change(event.rentBps)} rents`;
}
