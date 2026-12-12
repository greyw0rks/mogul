import { Building2 } from "lucide-react";
import { cash, getCity, upgradeCost } from "../lib/board";
import { propertyQuote, type MarketEvent } from "../lib/market";

export const developmentNames = {
  Residential: ["Furnished Suites","Green Retrofit"],
  Commercial: ["Flexible Offices","Flagship Storefront"],
  Industrial: ["Automated Fulfillment","Facility Modernization"]
} as const;

export function DevelopmentOptions({id,level,rentDevelopment,city,market,upgrades,rentBonuses,onDevelop,unavailable}: {
  id:number;level:number;rentDevelopment:number;city:number;market:MarketEvent|null;
  upgrades:readonly number[];rentBonuses:readonly number[];
  onDevelop?:(rentFocused:boolean)=>void;unavailable?:boolean;
}) {
  const kind=getCity(city,true).tiles[id].classification;
  if(!kind) return null;
  const [rentName,valueName]=developmentNames[kind.name];
  const current=propertyQuote(id,level,market,city,upgrades,rentBonuses,true,rentDevelopment);
  const initial=propertyQuote(id,0,market,city,upgrades,rentBonuses,true,0);
  const cost=upgradeCost(id,level,city,true);
  const choices=[
    {name:rentName,focus:"Rent-focused",rentFocused:true},
    {name:valueName,focus:"Value-focused",rentFocused:false}
  ];
  return <details className="development-options" open={onDevelop?true:undefined}>
    <summary><Building2 size={16} aria-hidden="true"/> Development paths</summary>
    {level>0&&<div className="development-applied">
      <p>{rentDevelopment>0&&`${rentName} ×${rentDevelopment}`}{rentDevelopment>0&&level>rentDevelopment&&" · "}
        {level>rentDevelopment&&`${valueName} ×${level-rentDevelopment}`}</p>
      <p>Added by development · +{cash(current.rent-initial.rent)} rent · +{cash(current.value-initial.value)} value</p>
    </div>}
    {level<4&&<>
      <p>Next upgrade costs {cash(cost)}.</p>
      <div className="development-choices">
        {choices.map(choice=>{
          const next=propertyQuote(id,level+1,market,city,upgrades,rentBonuses,true,rentDevelopment+Number(choice.rentFocused));
          return <section className="development-choice" key={choice.name} aria-label={choice.name}>
            <small>{choice.focus}</small><h3>{choice.name}</h3>
            <dl>
              <div><dt>Rent</dt><dd>{cash(next.rent)} <span>+{cash(next.rent-current.rent)}</span></dd></div>
              <div><dt>Market value</dt><dd>{cash(next.value)} <span>+{cash(next.value-current.value)}</span></dd></div>
            </dl>
            {onDevelop&&<button type="button" className="button secondary" disabled={unavailable}
              onClick={()=>onDevelop(choice.rentFocused)}>Build {choice.name}</button>}
          </section>;
        })}
      </div>
    </>}
  </details>;
}
