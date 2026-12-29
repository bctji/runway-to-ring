// A single small atlas for the air desk, the two lock meters and the stock
// compartment. Each face is bolted to its panel, never to the observer. MIT.
import * as T from 'three';
import {labels23} from './quarters23-fittings.js';
import {plus} from './quarters23-material.js';

const width=640,height=416;
const sectors=[[0,0,640,344],[0,344,320,72],[320,344,320,72]];
const lang23={
  en:['Cabin','Ready','Check','Battery','Air','Tank','Lock','Kits','Modules','Temp','Solar','Load'],
  es:['Cabina','Lista','Revisar','Batería','Aire','Gas','Esclusa','Kits','Mód.','Temp','Solar','Consumo'],
  zh:['居住舱','就绪','检查','电池','气压','储气','气闸舱','维修件','舱段','温度','太阳能','用电'],
};
const blue='#0c2331',steel='#36515e',paper='#f6f5e7',aqua='#87ffe0',gold='#ffbc64',grey='#abc3c9';
const fmt=(x,n=0)=>Number.isFinite(x)?x.toFixed(n):'—';

// Quantize on the physical scale of the instruments. The pressure lock
// reports integer kPa during a cycle. No independent ticking or integration.
export function readings23(h,lang='en'){
  return {
    lang:lang.startsWith('zh')?'zh':lang==='es'?'es':'en',online:!!h.powered,safe:!!h.safe,
    oxygen:fmt(h.oxygenKPa,1),air:fmt(h.pressureKPa,1),co2:fmt(h.co2KPa,2),
    temp:fmt(h.tempC,1),battery:fmt(h.batteryWh),tank:fmt(h.tankKg,1),
    lock:fmt(h.lockKPa),generation:fmt(h.solarW),load:fmt(h.loadW),
    pump:!!h.pump,heat:!!h.heat,kits:h.kits,modules:h.modules,
  };
}
export function paint23(g,r){
  const [room,ready,check,battery,air,tank,lock,kits,modules,heat,solar,load]=lang23[r.lang];
  const fill=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const text=(word,x,y,max,size,c=paper,end=false)=>{
    g.font='600 '+size+'px Arial,"Ring CJK",sans-serif';
    g.textAlign=end?'right':'left';g.textBaseline='middle';g.fillStyle=c;
    g.fillText(word,x,y,max);
  };
  fill(0,0,width,height,blue);
  if(!r.online)return;
  const flag=r.safe?aqua:gold;
  fill(15,12,8,32,flag);
  text(room+'   /   01',39,30,293,29);
  text(r.safe?ready:check,616,30,243,28,flag,true);
  fill(18,58,604,2,steel);
  text(battery+'   Wh',18,89,254,25,grey);
  text('O₂   kPa',336,89,244,25,grey);
  text(r.battery,18,147,265,74,aqua);
  text(r.oxygen,336,147,259,74,flag);
  fill(20,190,265,8,steel);
  fill(20,190,Math.max(0,Math.min(265,265*(Number(r.battery)||0)/1200)),8,aqua);
  text(air+'  '+r.air+' kPa',336,195,282,23,grey);
  fill(19,215,603,2,steel);
  text(heat+'  '+r.temp+' °C',18,246,285,27,r.heat?paper:gold);
  text('CO₂   '+r.co2+' kPa',336,246,288,27,r.pump?paper:gold);
  text(solar+'  '+r.generation+' W',18,287,284,24,grey);
  text(load+'  '+r.load+' W',336,287,284,24,grey);
  text(tank+'   '+r.tank+' kg',18,323,287,22,aqua);
  fill(0,344,640,72,'#133845');
  text(lock,11,381,139,29,grey);
  text(r.lock+' kPa',306,381,149,34,aqua,true);
  text(kits+'  '+r.kits,332,381,148,28,paper);
  text(modules+'  '+r.modules,627,381,126,28,gold,true);
}

function faces23(){
  const g=new T.BufferGeometry(),vertices=[],uv=[],ix=[];
  for(const {origin,u,v,w,h,region} of labels23){
    const [x,y,s,t]=sectors[region],k=vertices.length/3;
    for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
      vertices.push(...plus(plus(origin,u,w*(i-.5)),v,h*(j-.5)));
      uv.push((x+1+i*(s-2))/width,1-(y+1+(1-j)*(t-2))/height);
    }
    ix.push(k,k+1,k+2,k,k+2,k+3);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ix);return g;
}

export function screen23(){
  // Measurement and clearance checks also run in Node without a DOM.
  const canvas=globalThis.document?.createElement?.('canvas');
  if(canvas){canvas.width=width;canvas.height=height}
  const g=canvas?.getContext?.('2d');
  const map=g?new T.CanvasTexture(canvas):null;
  if(map){
    map.colorSpace=T.SRGBColorSpace;
    map.minFilter=T.LinearMipmapLinearFilter;
  }
  const mat=new T.MeshBasicMaterial({map,color:map?0xffffff:0x0c2331,toneMapped:false});
  const mesh=new T.Mesh(faces23(),mat);
  mesh.name='Homestead · instruments';
  let previous='';
  function update(h,lang){
    mesh.visible=!!h.powered;
    if(!mesh.visible)return;
    const next=readings23(h,lang),key=Object.values(next).join('|');
    if(previous===key)return;
    previous=key;
    if(g){
      paint23(g,next);
      map.needsUpdate=true;
    }
  }
  return {mesh,update};
}
