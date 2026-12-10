"use client";

import { useId } from "react";
import { CITIES, getCity } from "../lib/board";
import { Board } from "./Board";

export function CityPicker({city,onChange,disabled=false}: {city:number;onChange:(id:number)=>void;disabled?:boolean}) {
  const group=useId();
  const selected=getCity(city);
  return <fieldset className="city-picker" disabled={disabled}>
    <legend>Choose a city</legend>
    <div className="city-picker-layout">
      <div className="city-picker-options">
        {CITIES.map(item=><label key={item.id} className="city-choice" data-selected={item.id===city}>
          <input type="radio" name={group} value={item.id} checked={item.id===city} aria-label={item.name} onChange={()=>onChange(item.id)}/>
          <span><strong>{item.name}</strong><small>{item.description}</small></span>
        </label>)}
      </div>
      <div className="city-picker-preview">
        <Board compact city={city}/>
        <div className="legend">
          {selected.districts.map(district=><span key={district.name}><i style={{background:district.color}}/>{district.name}</span>)}
        </div>
      </div>
    </div>
  </fieldset>;
}
