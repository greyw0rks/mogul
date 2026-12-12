import { getCity, propertyValue, tileRent } from "./board";

export type MarketEvent = {
  round:number;
  district:number;
  eventType:number;
  valueBps:number;
  rentBps:number;
  restoredTiles?:number[];
};

const names = ["Investment Surge","Market Slowdown","Transit Expansion","Business Closures"];
const world = [
  {name:"Presidential Visit",effect:"motorcade",detail:"A fictional presidential visit draws investment to the district."},
  {name:"Residential Flooding",effect:"flood",detail:"Flooded streets reduce property values and rental income."},
  {name:"Transit Expansion",effect:"transit",detail:"A new rail stop brings more demand to the neighborhood."},
  {name:"Sewer Failure",effect:"sewer",detail:"A damaged sewer line disrupts local homes and businesses."}
] as const;
export const worldEvent = (event:MarketEvent) => world[event.eventType];

export const DISTRICT_COST=300;
export const INFRASTRUCTURE_EFFECT="+10% purchase prices and property values · +15% rents";

export function propertyQuote(id:number,level:number,market:MarketEvent|null = null,city=0,upgrades:readonly number[] = [],rentBonuses:readonly number[] = [],classed=false,rentDevelopment?:number) {
  const tile=getCity(city,classed).tiles[id];
  const affected=market?.district===tile.district&&tile.property&&!market.restoredTiles?.includes(id);
  const improved=tile.property&&upgrades.includes(tile.district);
  const valueBps=Math.floor((affected?market.valueBps:10_000)*(improved?110:100)/100);
  const rentBps=Math.floor((affected?market.rentBps:10_000)*(improved?115:100)/100);
  const developedRent=rentDevelopment===undefined?tileRent(id,level,city,classed)
    :tile.rent+Math.floor(tile.rent*(level+rentDevelopment)/2);
  const developedValue=rentDevelopment===undefined?propertyValue(id,level,city,classed)
    :tile.price+Math.floor(tile.price*(3*level-2*rentDevelopment)/4);
  const rent=Math.floor(developedRent*rentBps/10_000);
  const ownershipBonus=tile.property?Math.floor(rent*(rentBonuses[tile.district]??0)/10_000):0;
  return {
    price:Math.floor(tile.price*valueBps/10_000),
    value:Math.floor(developedValue*valueBps/10_000),
    rent:rent+ownershipBonus, ownershipBonus,
    affected,improved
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

const districtStages = [
  {name:"Advance warning", effect:0},
  {name:"Full impact", effect:1},
  {name:"Recovery 1", effect:2},
  {name:"Recovery 2", effect:4},
  {name:"Restored", effect:0}
] as const;

export function districtTimeline(forecast:MarketEvent) {
  return districtStages.map(({name,effect},index)=>{
    const round=forecast.round+index;
    const rate=(bps:number)=>effect?Math.floor((bps+10_000*(effect-1))/effect):10_000;
    return {name,round,market:{...forecast,round,valueBps:rate(forecast.valueBps),rentBps:rate(forecast.rentBps)}};
  });
}

export function districtUpdate(forecast:MarketEvent,round:number,city:number) {
  const stage=districtTimeline(forecast).find(step=>step.round===round);
  if (!stage) return "";
  const changes=stage.name==="Advance warning"
    ? `Round ${round+1}: ${marketChanges(forecast)}. Prices and rents are unchanged this round.`
    : stage.name==="Restored" ? "Property values and rents are back to baseline." : `${marketChanges(stage.market)}.`;
  return `${stage.name} · ${marketHeadline(forecast,city,true)}. ${changes}`;
}
