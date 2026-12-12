import * as THREE from "three";

export const BOARD_WIDTH=860;
export const BOARD_HEIGHT=484;
export type EffectKind = "flood" | "sewer" | "motorcade" | "transit" | "construction" | "repair";
export type EffectSite = {kind:EffectKind;x:number;y:number;strength:number};
type Update = (time:number)=>void;

function water(site:EffectSite,group:THREE.Group):Update {
  const flood=site.kind==="flood";
  const waterColor=flood?"#199fde":"#327fbe";
  const pool=new THREE.Mesh(new THREE.CircleGeometry(1,40),
    new THREE.MeshPhongMaterial({color:waterColor,emissive:"#063f57",transparent:true,opacity:.66,depthWrite:false,shininess:85}));
  pool.rotation.x=-Math.PI/3;
  pool.position.set(5,-3,0);
  group.add(pool);

  const waveMaterial=new THREE.MeshBasicMaterial({color:"#acfbff",side:THREE.DoubleSide,transparent:true,opacity:.68,depthWrite:false});
  const waves=Array.from({length:3},()=>{
    const ring=new THREE.Mesh(new THREE.RingGeometry(.88,1,30),waveMaterial);
    ring.position.set(5,-3,1);
    ring.rotation.x=-Math.PI/3;
    group.add(ring);
    return ring;
  });

  const stream=new THREE.CubicBezierCurve3(
    new THREE.Vector3(-13,5,4),
    new THREE.Vector3(flood?-8:0,flood?10:52,18),
    new THREE.Vector3(14,flood?6:33,13),
    new THREE.Vector3(21,-3,1)
  );
  const jet=new THREE.Mesh(new THREE.TubeGeometry(stream,24,flood?1.5:2.6,6,false),
    new THREE.MeshPhongMaterial({color:"#60dbf5",emissive:"#146180",transparent:true,opacity:.78,depthWrite:false,shininess:70}));
  group.add(jet);

  const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,5),
    new THREE.MeshPhongMaterial({color:"#94eaff",emissive:"#12516b",shininess:92}),flood?12:19);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.frustumCulled=false;
  group.add(drops);
  const bead=new THREE.Object3D();
  const hit=new THREE.Vector3();

  return time=>{
    const swell=Math.min(1,.52+time*.23);
    const size=(flood?39:25)*site.strength;
    pool.scale.set(size*swell,size*.72*swell,1);
    for (const [index,ring] of waves.entries()) {
      const radius=(.16+((time*.75+index/3)%1)*.84)*size;
      ring.scale.set(radius,radius*.72,1);
    }
    jet.material.opacity=.67+Math.sin(time*9)*.1;
    for(let index=0;index<drops.count;index++){
      const progress=(time*(flood?.75:1.3)+index/drops.count)%1;
      stream.getPointAt(progress,hit);
      const scatter=(index%5-2)*Math.sin(progress*Math.PI);
      bead.position.set(hit.x+scatter*1.9,hit.y+(index%3)*progress,hit.z+scatter);
      bead.scale.setScalar(1+(index%4)*.3);
      bead.updateMatrix();
      drops.setMatrixAt(index,bead.matrix);
    }
    drops.instanceMatrix.needsUpdate=true;
  };
}

function box(w:number,h:number,d:number,color:string,x:number,y:number,z=0) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshPhongMaterial({color}));
  mesh.position.set(x,y,z);
  return mesh;
}

function vehicle(kind:EffectKind,group:THREE.Group):Update {
  const transit=kind==="transit";
  const length=transit?25:18;
  const car=new THREE.Group();
  car.add(box(length,7,8,transit?"#26ceb9":kind==="repair"?"#eeb043":"#233252",0,2));
  car.add(box(length*.68,4,6,"#d4f1fb",-1,7,1));
  car.add(box(length*.67,2,7,"#313964",-1,9,1));
  for(const x of [-length*.34,length*.34]) {
    const wheel=new THREE.Mesh(new THREE.CylinderGeometry(2,2,3,9),new THREE.MeshPhongMaterial({color:"#141c31"}));
    wheel.rotation.x=Math.PI/2;
    wheel.position.set(x,-2,4);
    car.add(wheel);
  }
  const lamp=box(3,2,4,transit?"#c1fff0":"#ffd58b",length*.47,4,2);
  car.add(lamp);
  car.rotation.y=-.36;
  group.add(car);
  return time=>{
    const progress=kind==="repair"?.65:(time*.36)%1;
    car.position.set(-32+64*progress,4-18*progress,6);
    lamp.material.emissive.set(transit?"#1ee2b5":"#ffd073");
    lamp.material.emissiveIntensity=.35+Math.sin(time*9)**2*.55;
  };
}

function worksite(kind:EffectKind,group:THREE.Group):Update {
  const repair=kind==="repair";
  const amber="#ffb63d",dark="#34405e";
  const height=repair?22:34;
  group.add(box(4,height,6,amber,-11,height*.5,1));
  group.add(box(4,height*.68,5,amber,9,height*.34,1));
  group.add(box(24,2.5,5,dark,0,height*.54,2));
  group.add(box(24,2.5,5,dark,0,3,2));
  const arm=new THREE.Group();
  arm.position.set(-11,height,2);
  arm.add(box(27,3,5,amber,7,0));
  const load=box(6,6,6,repair?"#c0dcfa":amber,16,-13,1);
  arm.add(load);
  group.add(arm);
  const move=repair?vehicle(kind,group):null;
  return time=>{
    arm.rotation.y=Math.sin(time*1.25)*.6;
    load.position.y=-9-Math.sin(time*1.8)*5;
    move?.(time);
  };
}

export function startBoardEffects(canvas:HTMLCanvasElement,sites:readonly EffectSite[]) {
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.setSize(BOARD_WIDTH,BOARD_HEIGHT,false);
  renderer.setClearColor(0,0);
  const scene=new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#f4fdff","#647397",2.6));
  const light=new THREE.DirectionalLight("#f5fcff",2.05);
  light.position.set(235,490,325);
  scene.add(light);
  const camera=new THREE.OrthographicCamera(0,BOARD_WIDTH,BOARD_HEIGHT,0,.1,1200);
  camera.position.z=520;

  const updates=sites.map(site=>{
    const group=new THREE.Group();
    group.position.set(site.x,BOARD_HEIGHT-site.y,0);
    scene.add(group);
    if(site.kind==="flood"||site.kind==="sewer") return water(site,group);
    if(site.kind==="construction"||site.kind==="repair") return worksite(site.kind,group);
    return vehicle(site.kind,group);
  });

  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  let started=performance.now(),lastDraw=0;
  function draw(time:number) {
    for (const update of updates) update(time);
    renderer.render(scene,camera);
  }
  function animate(now:number) {
    if (now-lastDraw<32) return;
    lastDraw=now;
    draw((now-started)/1000);
  }
  function sync() {
    renderer.setAnimationLoop(null);
    if (document.hidden) return;
    started=performance.now();
    draw(motion.matches?2:0);
    if (!motion.matches) renderer.setAnimationLoop(animate);
  }
  function lost(event:Event) {
    event.preventDefault();
    renderer.setAnimationLoop(null);
    canvas.dataset.state="fallback";
  }
  canvas.addEventListener("webglcontextlost",lost);
  document.addEventListener("visibilitychange",sync);
  motion.addEventListener("change",sync);
  sync();
  return ()=>{
    renderer.setAnimationLoop(null);
    canvas.removeEventListener("webglcontextlost",lost);
    document.removeEventListener("visibilitychange",sync);
    motion.removeEventListener("change",sync);
    const geometries=new Set<THREE.BufferGeometry>();
    const materials=new Set<THREE.Material>();
    scene.traverse(item=>{
      if (item instanceof THREE.InstancedMesh) item.dispose();
      if (item instanceof THREE.Mesh) {
        geometries.add(item.geometry);
        for(const material of [item.material].flat()) materials.add(material);
      }
    });
    geometries.forEach(geometry=>geometry.dispose());
    materials.forEach(material=>material.dispose());
    renderer.dispose();
  };
}
