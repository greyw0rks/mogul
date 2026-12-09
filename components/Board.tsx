"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { COLORS, DISTRICTS, TILES } from "../lib/board";

type BoardProps = {
  owners?: number[]; levels?: number[]; positions?: number[]; active?: number;
  tile?: number; onSelect?: (id: number) => void; compact?: boolean;
};

const point = (x: number, y: number) => [430 + (x - y) * 50, 113 + (x + y) * 25];
const polygon = (x: number, y: number, radius: number, height = 0) =>
  `${x},${y - radius / 2 - height} ${x + radius},${y - height} ${x},${y + radius / 2 - height} ${x - radius},${y - height}`;
function tileCoords(index: number) {
  if (index <= 6) return [index, 0];
  if (index <= 12) return [6, index - 6];
  if (index <= 18) return [18 - index, 6];
  return [0, 24 - index];
}

function Building({ x, y, height, width = 28, tone, windows = true, districtRoof = false }: {
  x: number; y: number; height: number; width?: number; tone: number; windows?: boolean; districtRoof?: boolean;
}) {
  const palettes = [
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

function Tree({x,y, size=1}: {x:number;y:number;size?:number}) {
  return <g transform={`translate(${x} ${y}) scale(${size})`} pointerEvents="none">
    <ellipse cx="4" cy="2" rx="10" ry="4" fill="#284e62" opacity=".16"/>
    <path d="M0 1v-16" stroke="#855e4a" strokeWidth="3"/>
    <ellipse cy="-18" rx="8" ry="12" fill="#48a87b"/>
    <ellipse cx="-2" cy="-21" rx="5" ry="8" fill="#75c993"/>
  </g>;
}

export function Board({owners = [], levels = [], positions = [], active, tile, onSelect, compact = false}: BoardProps) {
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
  const perimeter = TILES.map(({id}) => {
    const [x,y] = tileCoords(id);
    return { id, depth: x+y, center: point(x,y) };
  }).sort((a,b) => a.depth-b.depth || a.id-b.id);

  return <div className={`board-stage${compact ? " board-compact" : ""}`}>
    <svg viewBox={view} aria-label="Isometric Emerald City game board" role={onSelect ? "group" : "img"}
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
          <stop stopColor="#9ee9eb"/><stop offset="1" stopColor="#719cde"/>
        </linearGradient>
      </defs>
      <rect x="-300" y="-220" width="1460" height="920" fill={`url(#${uid}grid)`}/>
      <polygon points={polygon(430, 281, 361)} fill="#7564a5" opacity=".14"/>
      <polygon points="430,79 770,249 770,271 430,441 90,271 90,249" fill="#5889b8"/>
      <polygon points={polygon(430,249,340)} fill={`url(#${uid}water)`}/>
      <polygon points={polygon(430,257,274)} fill="#65c6af" opacity=".72"/>
      <polygon points={polygon(430,250,258)} fill="#b2ddbd"/>
      <polygon points={polygon(430,249,229)} fill="#ede9d4"/>
      <polygon points={polygon(430,249,211)} fill="#c8e5bd"/>
      <polygon points={polygon(430,249,137)} fill="#92d4ce"/>
      <polygon points={polygon(430,250,82)} fill="#e6eee2"/>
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
        const data = TILES[id], district = DISTRICTS[data.district], selected = tile === id;
        const owner = owners[id] ?? -1;
        return <g key={id} data-tile={id} tabIndex={onSelect ? 0 : undefined} role={onSelect ? "button" : undefined}
          aria-label={`${data.name}${owner >= 0 ? `, owned by player ${owner+1}` : ""}`}
          aria-pressed={onSelect ? selected : undefined} className={onSelect ? "board-tile" : undefined}
          onClick={onSelect ? () => onSelect(id) : undefined}
          onKeyDown={event => {
            if (onSelect && ["Enter"," "].includes(event.key)) { event.preventDefault(); onSelect(id); }
          }}>
          <title>{data.name}</title>
          <polygon points={polygon(x,y+7,48)} fill={data.property ? district.color : "#86a6cf"}/>
          <polygon className="tile-top" points={polygon(x,y,48)} fill={data.property ? district.land : "#f4f2ff"}
            stroke={selected ? "#633be7" : owner >= 0 ? COLORS[owner] : "#faffff"} strokeWidth={selected || owner >= 0 ? 3 : 1.7}/>
          {data.property ? <Building x={x} y={y-4} height={16 + id % 4 * 5 + (levels[id] ?? 0) * 10} width={15 + id % 3 * 3} tone={data.district} districtRoof/>
            : <g pointerEvents="none">
                <circle cx={x} cy={y-4} r="12" fill="#fff" stroke="#aaa1df"/>
                <text x={x} y={y} textAnchor="middle" fontSize="11" fontWeight="800" fill="#5a4aa8">{id === 0 ? "HQ" : data.bonus > 0 ? "+" : data.bonus < 0 ? "−" : "◇"}</text>
              </g>}
        </g>;
      })}
      <g pointerEvents="none">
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
      </g>
      {tokenPositions.map((position,player)=>{
        if (position<0) return null;
        const [x,y] = point(...tileCoords(position) as [number, number]);
        const nearby = tokenPositions.flatMap((pos,i)=>pos===position?[i]:[]);
        const left = x + (nearby.indexOf(player)-(nearby.length-1)/2)*14;
        return <g className="board-token" key={player} pointerEvents="none" style={{transform:`translate(${left}px,${y+9}px)`}}>
          <ellipse rx="8" ry="4" fill="#39456c" opacity=".25"/>
          <circle cy="-5" r={player===active?7:5.7} fill={COLORS[player]} stroke="white" strokeWidth="2"/>
        </g>;
      })}
    </svg>
    {!compact && <div className="map-controls">
      <button className="icon-button" aria-label="Zoom out" onClick={() => { setZoom(Math.max(1,zoom-.25)); if (zoom <= 1.25) setPan([0,0]); }} disabled={zoom===1}><Minus size={17}/></button>
      <button className="icon-button" aria-label="Zoom in" onClick={() => setZoom(Math.min(2,zoom+.25))} disabled={zoom===2}><Plus size={17}/></button>
      <button className="icon-button" aria-label="Reset board view" onClick={() => {setZoom(1);setPan([0,0]);}}><RotateCcw size={15}/></button>
    </div>}
  </div>;
}
