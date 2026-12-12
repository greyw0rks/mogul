"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { COLORS, getCity, PROPERTY_CLASSES } from "../lib/board";
import { BoardEffects } from "./BoardEffects";
import type { EffectKind, EffectSite } from "./board-effects-scene";
import { worldEvent, type MarketEvent } from "../lib/market";

type BoardProps = {
  owners?: number[]; levels?: number[]; positions?: number[]; active?: number;
  city?:number; classed?:boolean; rentDevelopments?:readonly number[]|null; round?:number; forecast?:MarketEvent|null;
  projects?:readonly {sponsor:number;opensRound:number}[]|null;
  repairs?:readonly {readyRound:number}[]|null;
   rentBonuses?:readonly number[]; world?:MarketEvent|null; tile?: number; onSelect?: (id: number) => void; compact?: boolean;
};

export const BOARD_PIECES = ["Horse", "Shoes", "Sailboat", "Tram"] as const;

const piecePaths = [
  "M-7 7h14v-2H4l1-4 3-3-2-3-4-2-2-3-1 4-5 2-3 5 3 2 3-2 1 3h-5Z",
  "M-8-7h5v5l4 2v4h-9Zm9 2h5v5l4 2v4H1Z",
  "M-9 3h18L6 8H-5Zm9-13v11h-7Zm2 4 5 7H2Z",
  "M-8-6a2 2 0 0 1 2-2H6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H-6a2 2 0 0 1-2-2ZM-5-5v4H5v-4Zm1 12-3 3m11-3 3 3"
];

function TokenPiece({player,active}: {player:number;active:boolean}) {
  return <>
    <ellipse cy="0" rx="11" ry="4" fill="#39456c" opacity=".25"/>
    <ellipse cy="-3" rx="11" ry="4" fill={COLORS[player]} stroke={active?"#e5ab26":"white"} strokeWidth={active?2.5:1.5}/>
    <path transform="translate(0 -11)" d={piecePaths[player]} fill={COLORS[player]} fillRule="evenodd" stroke="white" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round"/>
  </>;
}

const point = (x: number, y: number) => [430 + (x - y) * 50, 113 + (x + y) * 25];
const polygon = (x: number, y: number, radius: number, height = 0) =>
  `${x},${y - radius / 2 - height} ${x + radius},${y - height} ${x},${y + radius / 2 - height} ${x - radius},${y - height}`;
function tileCoords(index: number) {
  if (index <= 6) return [index, 0];
  if (index <= 12) return [6, index - 6];
  if (index <= 18) return [18 - index, 6];
  return [0, 24 - index];
}

function Building({ x, y, height, width = 28, tone, windows = true, districtRoof = false, city=0 }: {
  x: number; y: number; height: number; width?: number; tone: number; windows?: boolean; districtRoof?: boolean; city?:number;
}) {
  const palettes = city===1 ? [
    ["#def4ff","#6594bb","#436f9c","#ffeda8"],["#f5dbaf","#a98056","#6d5149","#fbe6b3"],
    ["#ede8fd","#a195bf","#655d92","#f8e9b8"],["#d7e9e7","#7da9ac","#477d84","#fff6cc"],
    ["#f8f1e5","#b99373","#866d64","#fff4ce"]
  ] : city===2 ? [
    ["#ffe8f5","#d974ba","#955194","#fff0c9"],["#f2e3ff","#8b62d6","#5543a0","#ffb5eb"],
    ["#c8f7ff","#48a5d7","#356ca8","#bbfff2"],["#baf8ed","#499eaa","#3b6c9d","#fcfcba"],
    ["#ffe3ef","#d96a91","#994d8c","#ffe2b9"]
  ] : [
    ["#ecfff8", "#65baa9", "#3d907f", "#f0fffb"],
    ["#ffe7ea", "#e88aa5", "#c45e89", "#fff5db"],
    ["#eee5ff", "#a28add", "#6d56af", "#fff2d9"],
    ["#d9f5ff", "#77b7e4", "#4b83c2", "#edf7ff"],
    ["#fff2c5", "#e7af72", "#b97762", "#fffbe9"]
  ];
  const [top, left, right, light] = palettes[tone % palettes.length];
  return <g pointerEvents="none">
    <ellipse cx={x + 4} cy={y + 7} rx={width + 8} ry={width / 2 + 3} fill="#234e63" opacity=".11"/>
    <path d={`M${x-width} ${y-height} L${x} ${y+width/2-height} V${y+width/2} L${x-width} ${y} Z`} fill={left}/>
    <path d={`M${x} ${y+width/2-height} L${x+width} ${y-height} V${y} L${x} ${y+width/2} Z`} fill={right}/>
    <polygon points={polygon(x, y, width, height)} fill={top}/>
    <polygon points={polygon(x, y, width * .75, height + 2)} fill={left} opacity=".32"/>
    {districtRoof && tone===0 && <path d={`M${x-width} ${y-height}l${width} -${width*.88} ${width} ${width*.88} -${width} ${width/2}Z`} fill={left} stroke={top} strokeWidth="1.3"/>}
    {districtRoof && tone===1 && <g>
      <polygon points={polygon(x,y,width*.88,height+5)} fill="#ffe6a1" stroke="#cc677c" strokeWidth="1.5"/>
      <path d={`M${x-width*.66} ${y-height+4}l${width*.66} ${width*.33} ${width*.66} -${width*.33}`} fill="none" stroke="#ffe6a1" strokeWidth="3"/>
    </g>}
    {districtRoof && tone===2 && <g>
      <polygon points={polygon(x,y,width*.56,height+6)} fill="#c9baff" stroke={top} strokeWidth="1.3"/>
      <path d={`M${x} ${y-height-6}v-11`} stroke="#6552a4" strokeWidth="1.7"/>
      <circle cx={x} cy={y-height-17} r="2" fill="#ffd287"/>
    </g>}
    {districtRoof && tone===3 && <g>
      <polygon points={polygon(x,y,width*.72,height+3)} fill="#bcebf6" stroke="#edfaff"/>
      <path d={`M${x-width*.55} ${y-height-1}l${width*.53} ${width*.27} ${width*.54} -${width*.27}`} fill="none" stroke="#4b83c2" strokeWidth="1.5"/>
    </g>}
    {windows && Array.from({ length: Math.min(6, Math.floor((height - 7) / 11)) }, (_, row) =>
      [-.7,-.4,.28,.59].map((offset, column) => {
        const wx = x + width * offset;
        const wy = y - height + (1 - Math.abs(offset)) * width / 2 + 7 + row * 11;
        return <path key={`${row}-${column}`} d={`M${wx} ${wy} l5 ${offset>0?-2.5:2.5} v5 l-5 ${offset>0?2.5:-2.5} Z`} fill={light} opacity={row % 3 === 0 ? ".92" : ".64"}/>;
      }))}
  </g>;
}

function Tree({x,y,size=1,blossom=false}: {x:number;y:number;size?:number;blossom?:boolean}) {
  return <g transform={`translate(${x} ${y}) scale(${size})`} pointerEvents="none">
    <ellipse cx="4" cy="2" rx="10" ry="4" fill="#284e62" opacity=".16"/>
    <path d="M0 1v-16" stroke="#855e4a" strokeWidth="3"/>
    <ellipse cy="-18" rx="8" ry="12" fill={blossom?"#d66ba6":"#48a87b"}/>
    <ellipse cx="-2" cy="-21" rx="5" ry="8" fill={blossom?"#ffc8dd":"#75c993"}/>
  </g>;
}

const terrain=[
  ["#9ee9eb","#719cde","#65c6af","#b2ddbd","#ede9d4","#c8e5bd","#92d4ce","#e6eee2"],
  ["#a8d8f1","#588bb6","#65809e","#a6b0bc","#e5d9ce","#c8d1c5","#81a7c2","#e3ccae"],
  ["#82c9ef","#6864bd","#997dd4","#c0a0e4","#f0d1ed","#bfb9ee","#7d9dda","#e3def7"]
];

function CityLandmarks({city}: {city:number}) {
  if(city===1) return <g pointerEvents="none">
    <path d="m274 260 116 58m-105-73 116 58" stroke="#b76a47" strokeWidth="4"/>
    <path d="m282 259 114 57m-99-75 112 56" stroke="#fff3d7" strokeWidth="2"/>
    <path d="M283 260v-23l13-6v22m91 59v-23l13-6v23" fill="none" stroke="#6083a0" strokeWidth="4"/>
    <Building x={363} y={218} width={24} height={77} tone={1} city={city}/>
    <Building x={418} y={203} width={23} height={87} tone={0} city={city}/>
    <Building x={485} y={226} width={25} height={68} tone={3} city={city}/>
    <Building x={444} y={247} width={34} height={105} tone={2} city={city}/>
    <Building x={444} y={143} width={19} height={23} tone={0} city={city} windows={false}/>
    <path d="M444 120v-19" stroke="#5078ab" strokeWidth="2"/>
    <path d="m503 270 36-18 38 19-37 19z" fill="#80b58f" stroke="#fff5cf" strokeWidth="2"/>
    <Tree x={521} y={271}/><Tree x={548} y={280}/>
    <Building x={393} y={266} width={22} height={37} tone={4} city={city}/>
  </g>;
  if(city===2) return <g pointerEvents="none">
    <path d="m300 251 130-64 132 65-132 65Z" fill="none" stroke="#f7c9f0" strokeWidth="7"/>
    <path d="m300 251 130-64 132 65-132 65Z" fill="none" stroke="#6953ac" strokeWidth="2"/>
    <Building x={369} y={219} width={25} height={72} tone={2} city={city}/>
    <Building x={484} y={230} width={24} height={96} tone={1} city={city}/>
    <path d="M491 169v32m-8-45v-20m15 10v25" stroke="#ffc6ed" strokeWidth="3"/>
    <Building x={429} y={252} width={43} height={30} tone={4} city={city}/>
    <path d="m378 222 29-14 22-22 22 22 29 14-51 26z" fill="#7a4da4" stroke="#f9d8fa" strokeWidth="2"/>
    <path d="m397 209 19-12 13-18 12 18 20 12-32 18z" fill="#c9639e" stroke="#ffe2da" strokeWidth="2"/>
    <path d="m416 196 13-20 14 20-14 8z" fill="#ffb786" stroke="#ffe3ee"/>
    <Tree x={342} y={251} blossom/><Tree x={369} y={271} blossom/><Tree x={510} y={269} blossom/>
    <Tree x={548} y={246} blossom/><Tree x={444} y={294} size={.7} blossom/>
    <path d="m405 294 24-12 12 6-24 12z" fill="#82eef0" stroke="#fef7ff" strokeWidth="2"/>
  </g>;
  return null;
}

export function Board({owners = [], levels = [], positions = [], active, tile, onSelect, compact = false, city=0, world=null, rentBonuses=[], classed=false, round=1, forecast=null, projects=null, repairs=null, rentDevelopments=null}: BoardProps) {
  const board=getCity(city,classed);
  const colors=terrain[board.id];
  const effect=world?worldEvent(world).effect:null;
  const uid = useId();
  const [zoom, setZoom] = useState(1);
  const positionsKey = positions.join(",");
  const [tokenPositions, setTokenPositions] = useState(positions);
  const animated = useRef(positions);
  useEffect(() => {
    const targets = positionsKey ? positionsKey.split(",").map(Number) : [];
    if (!targets.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      animated.current=targets;
      setTokenPositions(targets);
      return;
    }
    const step = () => {
      let moved = false;
      const next = targets.map((position,i)=>{
        const current = animated.current[i];
        const distance = (position-current+24)%24;
        if (current<0 || position<0 || !distance || distance>12) return position;
        moved=true;
        return (current+1)%24;
      });
      animated.current=next;
      setTokenPositions(next);
      return moved;
    };
    if (!step()) return;
    const timer = setInterval(()=>{if (!step()) clearInterval(timer);},122);
    return ()=>clearInterval(timer);
  },[positionsKey]);
  const [pan, setPan] = useState([0, 0]);
  const [drag, setDrag] = useState<{ x: number; y: number; px: number; py: number } | null>(null);
  const view = compact ? "42 28 776 434" : `${430 - 430/zoom + pan[0]} ${242 - 242/zoom + pan[1]} ${860/zoom} ${484/zoom}`;
  const perimeter = board.tiles.map(({id}) => {
    const [x,y] = tileCoords(id);
    return { id, depth: x+y, center: point(x,y) };
  }).sort((a,b) => a.depth-b.depth || a.id-b.id);

  const site=(id:number,kind:EffectKind,strength=1):EffectSite=>{
    const [x,y]=point(...tileCoords(id) as [number,number]);
    return {kind,x,y,strength};
  };
  const effects:EffectSite[]=[];
  if(world&&effect) {
    const affected=board.tiles.filter(tile=>tile.property&&tile.district===world.district&&!world.restoredTiles?.includes(tile.id));
    const owned=affected.filter(tile=>(owners[tile.id]??-1)>=0);
    const center=owned[0]??affected[0];
    const strength=Math.max(.54,Math.min(1,(10_000-world.rentBps)/2400));
    if(effect==="flood") effects.push(...affected.map(tile=>site(tile.id,effect,strength)));
    else if(center) effects.push(site(center.id,effect,strength));
  }
  for(const [district,project] of (projects??[]).entries()) {
    if(!project.opensRound||round>project.opensRound) continue;
    const properties=board.tiles.filter(tile=>tile.property&&tile.district===district);
    const anchor=properties.find(tile=>owners[tile.id]===project.sponsor)??properties[0];
    if(anchor) effects.push(site(anchor.id,round===project.opensRound?"transit":"construction"));
  }
  for(const [id,repair] of (repairs??[]).entries()) {
    if(repair.readyRound>round) effects.push(site(id,"repair"));
  }

  return <div className={`board-stage${compact ? " board-compact" : ""}`} data-city={board.id}>
    <svg viewBox={view} aria-label={`Isometric ${board.name} game board`} role={onSelect ? "group" : "img"}
      onPointerDown={event => {
        if (compact || zoom === 1 || (event.target as Element).closest("[data-tile]")) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag({x:event.clientX,y:event.clientY,px:pan[0],py:pan[1]});
      }}
      onPointerMove={event => {
        if (!drag) return;
        const unit = 860 / zoom / event.currentTarget.clientWidth;
        setPan([drag.px - (event.clientX-drag.x)*unit, drag.py - (event.clientY-drag.y)*unit]);
      }}
      onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
      <defs>
        <pattern id={uid+"grid"} width="36" height="36" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.3" fill="#9aade2" opacity=".27"/>
        </pattern>
        <linearGradient id={uid+"water"} x2="0%" y2="100%">
          <stop stopColor={colors[0]}/><stop offset="1" stopColor={colors[1]}/>
        </linearGradient>
      </defs>
      <rect x="-300" y="-220" width="1460" height="920" fill={`url(#${uid}grid)`}/>
      <polygon points={polygon(430, 281, 361)} fill="#7564a5" opacity=".14"/>
      <polygon points="430,79 770,249 770,271 430,441 90,271 90,249" fill="#5889b8"/>
      <polygon points={polygon(430,249,340)} fill={`url(#${uid}water)`}/>
      <polygon points={polygon(430,257,274)} fill={colors[2]} opacity=".72"/>
      <polygon points={polygon(430,250,258)} fill={colors[3]}/>
      <polygon points={polygon(430,249,229)} fill={colors[4]}/>
      <polygon points={polygon(430,249,211)} fill={colors[5]}/>
      <polygon points={polygon(430,249,137)} fill={colors[6]}/>
      <polygon points={polygon(430,250,82)} fill={colors[7]}/>
      <g pointerEvents="none">
        <path d="M204 249 430 136 656 249 430 362Z" fill="none" stroke="#fff9e5" strokeWidth="3"/>
        <path d="M228 249 430 148 632 249 430 350Z" fill="none" stroke="#f4efdc" strokeWidth="2" strokeDasharray="7 5"/>
        <path d="M293 246 430 181 566 246 430 312Z" fill="none" stroke="#73b7b7" strokeWidth="2"/>
        <path d="m306 253 124 60 123-59M349 270l17-8m110 30 17-8M406 321l15-7m22-4 15-7" fill="none" stroke="#eefcfa" strokeWidth="2" strokeLinecap="round"/>
        <path d="m430 290 25-13 11 5-25 13z" fill="#f9edcd" stroke="#d5bc94"/>
        <path d="m417 309 27-13 11 5-27 13z" fill="#f9edcd" stroke="#d5bc94"/>
        <path d="m236 255 34-17m307 33 34-17m-235 69 33 16m64-143 32-16" fill="none" stroke="#fffbed" strokeWidth="4" strokeLinecap="round"/>
      </g>
      {perimeter.map(({id,center:[x,y]}) => {
        const data = board.tiles[id], district = board.districts[data.district], selected = tile === id;
        const owner = owners[id] ?? -1;
        const developed=Boolean(rentDevelopments&&levels[id]>0);
        const bonus=data.property?(rentBonuses[data.district]??0)/100:0;
        return <g key={id} data-tile={id} tabIndex={onSelect ? 0 : undefined} role={onSelect ? "button" : undefined}
          aria-label={`${data.name}${data.classification?`, ${data.classification.name}`:""}${owner >= 0 ? `, owned by player ${owner+1}` : ""}${bonus ? `, plus ${bonus}% district rent bonus` : ""}${developed?`, ${levels[id]} upgrades`:""}`}
          aria-pressed={onSelect ? selected : undefined} className={onSelect ? "board-tile" : undefined}
          onClick={onSelect ? () => onSelect(id) : undefined}
          onKeyDown={event => {
            if (onSelect && ["Enter"," "].includes(event.key)) { event.preventDefault(); onSelect(id); }
          }}>
          <title>{data.name}{data.classification&&" · "+data.classification.name}</title>
          <polygon points={polygon(x,y+7,48)} fill={data.property ? district.color : "#86a6cf"}/>
          <polygon className="tile-top" points={polygon(x,y,48)} fill={data.property ? district.land : "#f4f2ff"}
            stroke={selected ? "#633be7" : owner >= 0 ? COLORS[owner] : "#faffff"} strokeWidth={selected || owner >= 0 ? 3 : 1.7}/>
          {data.classification&&<g pointerEvents="none" aria-hidden="true">
            <circle cx={x-29} cy={y} r="8" fill={data.classification.color} stroke="white"/>
            <text x={x-29} y={y+3} textAnchor="middle" fontSize="9" fontWeight="800" fill="white">{data.classification.short}</text>
          </g>}
          {developed&&<g pointerEvents="none" aria-hidden="true">
            <circle cx={x+23} cy={y-2} r="7" fill="#6b4718" stroke="#fff6cc"/>
            <text x={x+23} y={y+1} textAnchor="middle" fontWeight="800" fontSize="8" fill="white">{levels[id]}</text>
          </g>}
          {bonus>0&&<g pointerEvents="none" aria-hidden="true">
            <rect x={x-17} y={y+12} width="34" height="14" rx="7" fill="#31533e" stroke="#fff9e5"/>
            <text x={x} y={y+22} textAnchor="middle" fontSize="9" fontWeight="800" fill="white">+{bonus}%</text>
          </g>}
          {forecast&&forecast.round===round&&forecast.district===data.district&&data.property&&
            <polygon className="world-forecast" points={polygon(x,y,42)} aria-hidden="true"/>}
          {effect&&world?.district===data.district&&!world.restoredTiles?.includes(id)&&<polygon className="world-tile" data-effect={effect} points={polygon(x,y,44)} aria-hidden="true"/>}
          {data.property ? <Building x={x} y={y-4} height={16 + id % 4 * 5 + (city===1?6:city===2&&id%3===0?8:0) + (levels[id] ?? 0) * 10} width={15 + id % 3 * 3} tone={data.district} city={board.id} districtRoof/>
            : <g pointerEvents="none">
                <circle cx={x} cy={y-4} r="12" fill="#fff" stroke="#aaa1df"/>
                <text x={x} y={y} textAnchor="middle" fontSize="11" fontWeight="800" fill="#5a4aa8">{id === 0 ? "HQ" : data.bonus > 0 ? "+" : data.bonus < 0 ? "−" : "◇"}</text>
              </g>}
          {effect&&world?.district===data.district&&!world.restoredTiles?.includes(id)&&<g className="world-activity" data-effect={effect} aria-hidden="true" pointerEvents="none">
            {effect==="flood"&&<path d={`M${x-25} ${y+6}q6-3 12 0t12 0m4 4q6-3 12 0t12 0 M${x+17} ${y-24}l-5 12m18-15-5 12`} fill="none" stroke="#e0ffff" strokeWidth="2"/>}
            {effect==="motorcade"&&<><rect x={x+14} y={y+1} width="17" height="5" rx="2" fill="#173044"/><circle cx={x+30} cy={y+2} r="2" fill="#ffe8a1"/><circle cx={x+15} cy={y+4} r="1.8" fill="#e2edff"/></>}
            {effect==="transit"&&<><path d={`M${x+7} ${y+13}l23-12`} stroke="#105e57" strokeWidth="4"/><path d={`M${x+10} ${y+11}l17-9`} stroke="#f8fff1" strokeDasharray="3 2" strokeWidth="2"/></>}
            {effect==="sewer"&&<><rect x={x+13} y={y+3} width="17" height="7" rx="1" fill="#fff0af"/><path d={`M${x+14} ${y+8}l4-4m3 4 4-4m2 4 3-3`} stroke="#ba5a29" strokeWidth="2"/></>}
          </g>}
        </g>;
      })}
      {board.id!==0?<CityLandmarks city={board.id}/>:<g pointerEvents="none">
        <Tree x={305} y={224} size={.65}/><Tree x={323} y={214} size={.65}/>
        <Tree x={557} y={231} size={.7}/><Tree x={574} y={240} size={.7}/>
        <Tree x={404} y={307} size={.67}/><Tree x={458} y={306} size={.67}/>
        <Tree x={338} y={226}/><Tree x={297} y={245}/><Tree x={340} y={278}/>
        <Tree x={519} y={235}/><Tree x={552} y={254}/><Tree x={487} y={289}/>
        <Building x={379} y={223} height={57} width={24} tone={3}/>
        <Building x={485} y={234} height={74} width={26} tone={2}/>
        <Building x={431} y={255} height={42} width={48} tone={4}/>
        <Building x={431} y={221} height={16} width={33} tone={1} windows={false}/>
        <Building x={431} y={207} height={23} width={23} tone={0} windows={false}/>
        <path d="M431 174v-19l19 6-19 6" fill="#ffc65d" stroke="#ad774d" strokeWidth="1.5"/>
        <path d="m400 252 31 16 31-16m-56 4 25 13 25-13m-44 9 19 10 19-10" fill="none" stroke="#fff0cd" strokeWidth="2"/>
        <Tree x={384} y={271}/><Tree x={474} y={277}/>
      </g>}
      {effects.length>0&&<BoardEffects sites={effects}/>}
      {tokenPositions.map((position,player)=>{
        if (position<0) return null;
        const [x,y] = point(...tileCoords(position) as [number, number]);
        const nearby = tokenPositions.flatMap((pos,i)=>pos===position?[i]:[]);
        const left = x + (nearby.indexOf(player)-(nearby.length-1)/2)*23;
        return <g className="board-token" role="img" aria-label={`Player ${player+1} · ${BOARD_PIECES[player]}`}
          key={player} pointerEvents="none" style={{transform:`translate(${left}px,${y+9}px)`}}>
          <TokenPiece player={player} active={player===active}/>
        </g>;
      })}
    </svg>
    {classed&&<ul className="property-class-legend" aria-label="Property classes">
      {PROPERTY_CLASSES.map(kind=><li key={kind.short}><span aria-hidden="true" style={{background:kind.color}}>{kind.short}</span>{kind.name}</li>)}
    </ul>}
    {!compact && <div className="map-controls">
      <button className="icon-button" aria-label="Zoom out" onClick={() => { setZoom(Math.max(1,zoom-.25)); if (zoom <= 1.25) setPan([0,0]); }} disabled={zoom===1}><Minus size={17}/></button>
      <button className="icon-button" aria-label="Zoom in" onClick={() => setZoom(Math.min(2,zoom+.25))} disabled={zoom===2}><Plus size={17}/></button>
      <button className="icon-button" aria-label="Reset board view" onClick={() => {setZoom(1);setPan([0,0]);}}><RotateCcw size={15}/></button>
    </div>}
  </div>;
}
