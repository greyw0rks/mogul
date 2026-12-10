import { DISTRICTS, propertyValue, TILES, tileRent } from "./board";

export type MarketEvent = {
  round:number;
  district:number;
  eventType:number;
  valueBps:number;
  rentBps:number;
};

const names = ["Investment Surge","Market Slowdown","Transit Expansion","Business Closures"];

export function propertyQuote(id:number,level:number,market:MarketEvent|null = null) {
  const tile=TILES[id];
  const affected=market?.district===tile.district&&tile.property;
  const valueBps=affected?market.valueBps:10_000;
  const rentBps=affected?market.rentBps:10_000;
  return {
    price:Math.floor(tile.price*valueBps/10_000),
    value:Math.floor(propertyValue(id,level)*valueBps/10_000),
    rent:Math.floor(tileRent(id,level)*rentBps/10_000),
    affected
  };
}

export function marketHeadline(event:MarketEvent) {
  return `${DISTRICTS[event.district].name} · ${names[event.eventType]}`;
}

function change(bps:number) {
  const percent=(bps-10_000)/100;
  return `${percent>0?"+":""}${percent}%`;
}

export function marketChanges(event:MarketEvent) {
  return `${change(event.valueBps)} property values · ${change(event.rentBps)} rents`;
}
