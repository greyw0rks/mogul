"use client";

import { useEffect, useRef, useState } from "react";
import type { EffectSite } from "./board-effects-scene";

function BoardEffectFallback({sites}: {sites:readonly EffectSite[]}) {
  return <g data-board-effects-fallback="" aria-hidden="true" pointerEvents="none">
    {sites.map(({kind,x,y,strength},index)=><g key={index} transform={`translate(${x} ${y})`}>
      {kind==="flood"||kind==="sewer"?<>
        <ellipse className="board-water-pool" cx="6" cy="6" rx={(kind==="flood"?37:26)*strength} ry={13*strength}
          fill="#38b9e6" fillOpacity=".72" stroke="#c2faff" strokeWidth="1.2"/>
        <ellipse className="board-water-ripple" cx="6" cy="6" rx={(kind==="flood"?28:20)*strength} ry={10*strength}
          fill="none" stroke="#d8fbff" strokeWidth="1.3"/>
        <path d={kind==="sewer"?"M-14-5C-3-50 19-40 24 4":"M-14-5Q9-12 25 8"} fill="none" stroke="#168bb9" strokeWidth="7" strokeLinecap="round"/>
        <path className="board-water-flow" d={kind==="sewer"?"M-14-5C-3-50 19-40 24 4":"M-14-5Q9-12 25 8"}
          fill="none" stroke="#dcfcff" strokeWidth="2" strokeDasharray="6 5" strokeLinecap="round"/>
        <circle cx="-14" cy="-5" r="3" fill="#b9f7ff"/>
      </>:kind==="motorcade"||kind==="transit"?<g className="board-scene-vehicle">
        <path d="M-22 6l43-18" stroke="#f6faff" strokeWidth="2" strokeDasharray="3 3"/>
        <rect x="-13" y="-6" width="26" height="10" rx="3" fill={kind==="transit"?"#176e73":"#263655"} stroke="#effafe"/>
        <rect x="-9" y="-8" width="17" height="6" rx="2" fill="#bdf1fa"/>
        <circle cx="-7" cy="4" r="2.5" fill="#192539"/><circle cx="8" cy="4" r="2.5" fill="#192539"/>
      </g>:<g>
        <path d="M-13 3v-27h25m-8 0v14" fill="none" stroke="#633817" strokeWidth="6" strokeLinejoin="round"/>
        <path className="board-scene-work" d="M-13 3v-27h25m-8 0v14" fill="none" stroke="#ffc950" strokeWidth="3" strokeLinejoin="round"/>
        <rect x="0" y="-13" width="8" height="6" rx="1" fill={kind==="repair"?"#d3eaf8":"#ffbd52"} stroke="#3e3861"/>
      </g>}
    </g>)}
  </g>;
}

export function BoardEffects({sites}: {sites:readonly EffectSite[]}) {
  const canvas=useRef<HTMLCanvasElement|null>(null);
  const signature=JSON.stringify(sites);
  const [accelerated,setAccelerated]=useState(false);
  useEffect(()=>{
    const element=canvas.current;
    if (!element) return;
    let active=true;
    let clean:undefined|(()=>void);
    element.dataset.state="loading";
    setAccelerated(false);
    const showFallback=()=>setAccelerated(false);
    element.addEventListener("webglcontextlost",showFallback);
    void import("./board-effects-scene").then(({startBoardEffects})=>{
      if (!active) return;
      clean=startBoardEffects(element,JSON.parse(signature) as EffectSite[]);
      element.dataset.state="ready";
      setAccelerated(true);
    }).catch(()=>{
      if (active) element.dataset.state="fallback";
    });
    return ()=>{
      active=false;
      element.removeEventListener("webglcontextlost",showFallback);
      clean?.();
    };
  },[signature]);

  return <>
    {!accelerated&&<BoardEffectFallback sites={sites}/>}
    <foreignObject x="0" y="0" width="860" height="484" pointerEvents="none" aria-hidden="true">
    <canvas className="board-effects-canvas" ref={canvas} data-board-effects={Array.from(new Set(sites.map(site=>site.kind))).join(" ")}/>
    </foreignObject>
  </>;
}
