import type { MarketEvent } from "./market";

export type Protection = {coveredRound:number;claimedForecast:number;repairedForecast:number;readyRound:number};
export type ProtectionAction = 0 | 1 | 2;

export function repairedTiles(assets:Protection[],forecast:MarketEvent|undefined,round:number) {
  return assets.flatMap((asset,id)=>forecast&&asset.repairedForecast===forecast.round&&asset.readyRound<=round?[id]:[]);
}

export function propertyProtection(asset:Protection, district:number, forecast:MarketEvent|undefined, round:number) {
  const warned=Boolean(forecast&&forecast.district===district&&round<forecast.round+4);
  const impact=forecast&&warned&&round>forecast.round;
  const claimed=Boolean(forecast&&asset.claimedForecast===forecast.round);
  const insured=asset.coveredRound>0;
  return {
    insured,claimed,warned,
    canInsure:!insured&&!warned,
    canClaim:Boolean(impact&&insured&&asset.coveredRound<=forecast.round&&!claimed),
    canRepair:Boolean(impact&&round<forecast.round+3&&asset.repairedForecast!==forecast.round)
  };
}

export function repairStatus(asset:Protection, round:number) {
  if (!asset.readyRound) return "";
  return asset.readyRound>round?`Repair underway · ready in round ${asset.readyRound}`:`Repair complete · round ${asset.readyRound}`;
}
