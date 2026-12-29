// One seat-space dial, strip and paused sheet, shared by both eye passes. MIT.
import * as T from 'three';
import {PANEL,inSeat,pointing,surfaceHit} from './xr-seat.js';
import {tracked} from './xr-pilot08.js';
import {WalkHands11} from './xr-walk-hands11.js';
import {ink20} from './xr-text20.js';
import {revision} from './i18n/registry.js';
import {panelIds21} from './moon-ui21-fields.js';
import {point23} from './cabin-ui23.js';
import {launcher23,sheet23,strip23} from './cabin-ui23-glass.js';

export function tile21(id){
  if(id==='resume')return {x:1100,y:26,w:308,h:92};
  const i=panelIds21.indexOf(id);
  if(i<0)return null;
  return {x:32+347*(i%4),y:309+126*Math.floor(i/4),w:335,h:114};
}
const tiles=['resume',...panelIds21].map(id=>({id,...tile21(id)}));

// Capture a horizontal, comfortable sheet where the user opened it. Never
// drag the world around when looking sideways and never advance the suit.
export function frame21(xr){
  const t=xr.pose?.transform;
  if(!tracked(t)||!xr.origin)return null;
  const {pos,quat}=inSeat(t,xr.origin),[x,,z]=pointing(quat);
  const yaw=Math.hypot(x,z)>.12?Math.atan2(x,-z):0;
  return {pos,yaw,cos:Math.cos(yaw),sin:Math.sin(yaw)};
}
export function hit21(hand,frame,hab=null){
  if(!hand?.ray)return null;
  const {pos,quat}=hand.ray;
  if(!pos||!quat)return null;
  let origin=pos,vector=pointing(quat);
  if(frame){
    const {pos:p,cos:c,sin:s}=frame;
    const local=(x,y,z)=>[x*c+z*s,y,z*c-x*s];
    origin=local(pos[0]-p[0],pos[1]-p[1],pos[2]-p[2]);
    vector=local(...vector);
  }
  const hit=surfaceHit(origin,vector,PANEL);
  if(!hit)return null;
  if(hab){
    const id=point23(hit.x,hit.y,hab.panel);
    if(id||hab.panel)return {...hit,id};
  }
  const tile=tiles.find(b=>hit.x>=b.x&&hit.x<b.x+b.w&&hit.y>=b.y&&hit.y<b.y+b.h);
  return {...hit,id:tile?.id};
}

const dark='#071723',glass='rgba(5,19,30,.93)',aqua='#7cf2d9',ink='#f2f8fd',sky='#adcde3',
  edge='#426276',gold='#ffbf69',danger='#ff9986',teal='#133f45';
const mono='Consolas, monospace',sans='Arial, sans-serif';
function text(g,value,x,y,size,width,color=ink,align='left',face=sans){
  g.fillStyle=color;g.font='600 '+size+'px '+face;g.textAlign=align;g.textBaseline='middle';
  ink20(g,value,x,y,width,false);
}
function box(g,x,y,w,h,fill,stroke,r=14){
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
  if(stroke){g.strokeStyle=stroke;g.lineWidth=2;g.stroke();}
}
function bar(g,x,y,w,h,color){
  g.fillStyle=color;g.fillRect(x,y,w,h);
}
const paint23={text,bar,box,dark,glass,aqua,ink,sky,edge,gold,danger,teal,mono};
function compass(g,x,y,r,b){
  const a=b.degrees*Math.PI/180;
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.strokeStyle=edge;g.lineWidth=3;g.stroke();
  bar(g,x-2,y-r-2,4,9,ink);
  const point=(dx,dy)=>[x+r*(dx*Math.cos(a)-dy*Math.sin(a)),y+r*(dx*Math.sin(a)+dy*Math.cos(a))];
  g.beginPath();g.moveTo(...point(0,-.75));g.lineTo(...point(.45,.51));
  g.lineTo(...point(0,.25));g.lineTo(...point(-.45,.51));g.closePath();g.fillStyle=gold;g.fill();
}
function button(g,f,id,hot){
  const {x,y,w,h}=tile21(id),{name,sub,main,disabled,done}=f.buttons[id];
  const focus=hot.includes(id)&&!disabled;
  const color=focus?dark:done?aqua:disabled?'#93a9b7':main?gold:id==='leave'?danger:ink;
  box(g,x,y,w,h,focus?gold:disabled?'#112432':main?teal:'#163147',focus||main?gold:disabled?'#273d4d':edge);
  text(g,(id==='resume'?'B   ':'')+name,x+17,y+h*(sub ? .35 : .5),32,w-34,color);
  if(sub)text(g,sub,x+17,y+h*.72,24,w-34,focus?dark:done?aqua:sky);
}
function gauges(g,meter,x,y,w,size){
  const dx=w/meter.length;
  meter.forEach(({name,value,alert},i)=>{
    const left=x+i*dx,span=dx-18,c=alert?danger:aqua;
    text(g,name,left,y,size,span*.56,sky);
    text(g,value+'%',left+span,y,size+3,span*.42,c,'right',mono);
    bar(g,left,y+size*.8,span,6,edge);bar(g,left,y+size*.8,span*value/100,6,c);
  });
}
function sheet21(g,f,hot){
  if(f.hab?.panel)return sheet23(g,f,hot,paint23);
  const l=f.labels;
  g.clearRect(0,0,1440,1024);
  box(g,2,2,1436,1020,dark,edge,30);
  bar(g,34,34,6,74,gold);
  if(f.hab)launcher23(g,f.hab,hot,paint23);
  text(g,l.panel,61,52,41,f.hab?449:625);
  text(g,f.site+'   /   '+l.paused,62,94,26,f.hab?449:628,aqua);
  text(g,l.left,1062,44,24,f.hab?265:288,sky,'right');
  text(g,f.clock,1062,89,48,f.hab?265:288,f.alert?danger:ink,'right',mono);
  button(g,f,'resume',hot);
  box(g,32,134,1376,83,'#10293a');
  gauges(g,f.meter,55,164,1347,27);
  text(g,f.title+'   '+f.target.direction+'   '+f.target.range,33,249,28,642,gold);
  text(g,l.home+'   '+f.ladder.direction+'   '+f.ladder.range,700,249,27,318,aqua);
  text(g,f.supplies,1405,249,26,364,sky,'right');
  text(g,f.status||l.laser,33,285,24,1374,f.status?gold:sky);
  for(const id of panelIds21)button(g,f,id,hot);
  text(g,f.riding?l.xrRover:l.xrMove,33,841,27,1374);
  text(g,f.riding?l.xrExit:f.controls,33,883,27,1374);
  text(g,'X   '+f.turn+'          Y   '+l.center+'          B   '+l.resume,33,925,26,1374,aqua);
  bar(g,32,952,1376,2,edge);
  text(g,l.navBuild,33,982,25,1374,sky);
}
function strip21(g,f){
  if(f.hab?.occupied)return strip23(g,f,paint23);
  const l=f.labels;
  g.clearRect(0,0,1080,170);
  box(g,2,2,1076,166,glass,edge,24);
  compass(g,65,63,42,f.target);
  text(g,f.title,128,41,35,375,gold);
  text(g,f.target.direction+'   '+f.target.range,129,84,29,365,ink);
  text(g,f.mode+'   '+f.speed,525,41,27,352,ink);
  text(g,l.home+'   '+f.ladder.direction+'   '+f.ladder.range,525,84,26,352,aqua);
  text(g,f.clock,1054,41,37,173,f.alert?danger:aqua,'right',mono);
  text(g,f.replaying?l.replaying:f.flying?f.vertical:f.practice?l.practice:l.mission,1054,84,25,171,f.replaying?gold:sky,'right');
  bar(g,25,108,1030,2,edge);
  text(g,'A   '+f.primary,26,137,26,319,ink);
  text(g,f.status||f.controls,360,137,24,539,f.status?gold:sky);
  text(g,'B   '+l.menu,1053,137,25,135,aqua,'right');
}
function watch21(g,f){
  g.clearRect(0,0,512,320);
  box(g,0,0,512,320,dark,edge,12);
  text(g,f.clock,21,44,51,173,f.alert?danger:aqua,'left',mono);
  text(g,f.mode,490,44,37,276,ink,'right');
  gauges(g,f.meter.slice(0,2),22,107,485,32);
  gauges(g,f.meter.slice(2,4),22,184,485,32);
  box(g,15,236,482,69,'#153040');
  const read=f.riding?f.labels.rover+'   '+f.meter[4].value+'%':f.supplies;
  text(g,read,256,271,33,447,ink,'center');
}
function screen(group,pixelsX,pixelsY,width,height,x,y,z){
  const c=document.createElement('canvas');
  c.width=pixelsX;c.height=pixelsY;
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.minFilter=T.LinearMipmapLinearFilter;
  const mesh=new T.Mesh(new T.PlaneGeometry(width,height),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  mesh.position.set(x,y,z);mesh.renderOrder=2;group.add(mesh);
  return {g:c.getContext('2d'),map,mesh};
}
function paint(target,key,painter,f,hot){
  if(target.key===key)return;
  target.key=key;
  painter(target.g,f,hot);
  target.map.needsUpdate=true;
}

export class MoonGlass21 {
  constructor(group){
    this.group=group;
    this.hands=new WalkHands11(group);
    this.strip=screen(group,1080,170,1.12,.176,0,-.405,-1.22);
    this.frame=new T.Group();group.add(this.frame);
    const p=PANEL;
    this.sheet=screen(this.frame,p.pixelsX,p.pixelsY,p.width,p.height,p.x,p.y,p.z);
  }
  draw(xr,field,paused,frame){
    const f=field,hot=[],hits={};
    this.strip.mesh.visible=!paused;
    this.frame.visible=paused;
    for(const side of ['left','right']){
      const hit=paused&&hit21(xr[side],frame,f.hab);
      if(hit?.id&&(hit.id.startsWith('hab-')?f.hab.buttons[hit.id.slice(4)]?.disabled:f.buttons[hit.id]?.disabled))hit.id=null;
      if(hit?.id)hot.push(hit.id);
      hits[side]=hit;
    }
    this.hands.draw(xr,paused?'pause':'walk',hits);
    const signature=[revision(),f.mode,f.clock,f.alert,f.supplies,...f.meter.map(m=>m.value)].join('|');
    paint(this.hands,signature,watch21,f);
    const key=[signature,f.status,f.title,f.primary,f.target.direction,f.target.range,
      f.ladder.direction,f.ladder.range,f.site,f.replaying,f.hab?.where,f.hab?.compact,f.hab?.alert].join('|');
    if(paused){
      this.frame.position.fromArray(frame?.pos||[0,0,0]);
      this.frame.rotation.y=-(frame?.yaw||0);
      const p=f.hab;
      const content=p?.panel?[p.buttons,p.meters,p.notice,p.health,p.line,p.stores,p.losses,p.status,p.forecast]:f.buttons;
      const code=key+'|'+f.turn+'|'+hot.join()+'|'+JSON.stringify(content);
      paint(this.sheet,code,sheet21,f,hot);
    }else{
      this.strip.mesh.position.y=f.riding?-.235:-.405;
      paint(this.strip,[key,f.speed,f.vertical].join('|'),strip21,f);
    }
  }
  dispose(){
    const pool=new Set();
    this.group.traverse(o=>{
      if(o.geometry)pool.add(o.geometry);
      if(o.material){pool.add(o.material);if(o.material.map)pool.add(o.material.map);}
    });
    for(const item of pool)item.dispose();
    this.group.clear();
  }
}
