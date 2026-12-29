// One physical set of instruments in seat space, shared by both eyes. MIT.
import * as T from 'three';
import {PANEL,surfaceHit,pointing} from './xr-seat.js';
import {WalkHands11} from './xr-walk-hands11.js';
import {frame21} from './moon-ui21-xr.js';
import {ink20} from './xr-text20.js';
import {panelIds22} from './pilot22-ui-fields.js';
import {plot22} from './pilot22-ui-plot.js';

export const frame22=frame21;
const header=['center','leave','resume'];
export function tile22(id){
  if(id==='test')return {x:1068,y:910,w:340,h:89};
  const j=header.indexOf(id);
  if(j>=0)return {x:635+261*j,y:26,w:250,h:90};
  const i=panelIds22.indexOf(id);
  if(i>=12)return {x:32+277*(i-12),y:652,w:266,h:108};
  return i<0?null:{x:32+347*(i%4),y:295+119*Math.floor(i/4),w:335,h:108};
}
const tiles=[...header,...panelIds22,'test'].map(id=>({id,...tile22(id)}));
export function hit22(hand,frame){
  if(!hand?.ray?.pos||!hand.ray.quat)return null;
  let {pos,quat}=hand.ray,dir=pointing(quat);
  if(frame){
    const {pos:p,cos:c,sin:s}=frame;
    const local=(x,y,z)=>[x*c+z*s,y,z*c-x*s];
    pos=local(pos[0]-p[0],pos[1]-p[1],pos[2]-p[2]);
    dir=local(...dir);
  }
  const hit=surfaceHit(pos,dir,PANEL);
  if(!hit)return null;
  const tile=tiles.find(t=>hit.x>=t.x&&hit.x<t.x+t.w&&hit.y>=t.y&&hit.y<t.y+t.h);
  return {...hit,id:tile?.id};
}

const dark='#061723',ink='#f0f8ff',muted='#abc7d9',mint='#87efcd',blue='#76d9ff',gold='#ffbf70',red='#ff9885',edge='#34576b';
const mono='Consolas, monospace';
function text(g,s,x,y,size,w,color=ink,align='left',font='Arial, sans-serif'){
  g.font='600 '+size+'px '+font;g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;
  ink20(g,s,x,y,w,false);
}
function box(g,x,y,w,h,bg,stroke,r=14){
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=bg;g.fill();
  if(stroke){g.strokeStyle=stroke;g.lineWidth=2;g.stroke();}
}
function line(g,x,y,w,h,c=edge){g.fillStyle=c;g.fillRect(x,y,w,h);}
function button(g,f,t,hot){
  const {x,y,w,h,id}=t,b=f.buttons[id],point=hot.includes(id)&&!b.disabled,main=b.main&&!b.disabled;
  const color=point?dark:b.disabled?'#869faf':b.warn?red:main?gold:b.active?mint:ink;
  box(g,x,y,w,h,point?gold:b.disabled?'#102432':b.active?'#144546':'#143248',
    b.disabled?'#263d4b':point||main?gold:b.warn?red:b.active?mint:edge,11);
  const key=id==='center'?'Y    ':id==='resume'?'B    ':'';
  text(g,key+b.name,x+17,y+h*(b.sub ? .35 : .5),32,w-34,color);
  if(b.sub)text(g,b.sub,x+17,y+h*.72,25,w-34,point?dark:b.disabled?'#8ca3b0':muted);
}
function pair(g,left,top,width,name,value,color=ink,size=35){
  text(g,name,left,top,23,width-7,muted);
  text(g,value,left,top+40,size,width-7,color,'left',mono);
}
function meter(g,f,x,y,w){
  const span=n=>Math.max(0,Math.min(w,Math.round(n*w)));
  line(g,x,y,w,9);line(g,x,y,span(f.actual),9,mint);
  line(g,x+span(f.reference)-2,y-4,4,17,gold);
  line(g,x+span(f.cmd)-2,y-2,4,13,ink);
}
function sheet22(g,f,hot){
  const l=f.l;
  g.clearRect(0,0,1440,1024);
  box(g,2,2,1436,1020,dark,edge,26);
  line(g,32,33,6,74,gold);
  text(g,l.panel,60,52,40,548);
  text(g,f.site+'   /   '+l.paused+'   '+f.clock,60,94,25,548,mint);
  box(g,32,135,1376,89,'#0e293a');
  pair(g,52,157,198,l.agl,f.agl);
  pair(g,253,157,230,l.vertical,f.vertical,blue);
  pair(g,487,157,208,l.margin,f.margin,f.risk?red:mint);
  pair(g,700,157,212,l.fuel,f.prop);
  pair(g,919,157,224,l.hoverPower,f.hover,gold);
  pair(g,1150,157,244,l.target,f.range,gold);
  text(g,f.status,33,259,26,1370,f.alert?red:gold);
  const drill=!f.buttons.test.disabled,span=drill?1008:1372;
  for(const tile of tiles)if(drill||tile.id!=='test')button(g,f,tile,hot);
  text(g,f.impact||l.sticksFly,34,803,29,1372);
  text(g,f.forecast||l.grab,34,848,28,1372,blue);
  text(g,f.flying?l.fine:f.cue,34,893,26,1372,muted);
  text(g,f.flying?l.takeoverHelp:f.nav.offset+'   /   '+f.gear+'   /   '+f.prop,34,934,25,span,mint);
  line(g,32,956,span,2);
  text(g,l.laser,34,985,25,span,muted);
}
function strip22(g,f){
  const l=f.l;
  g.clearRect(0,0,1320,300);
  box(g,2,2,1316,296,'rgba(5,20,31,.94)',edge,24);
  const scale=plot22(g,f.nav,123,126,91);
  text(g,scale+' m',123,241,23,193,muted,'center',mono);
  text(g,f.target+'   '+f.range,248,38,28,292,gold);
  text(g,f.nav.offset,248,83,33,292,ink,'left',mono);
  text(g,l.drift+'   '+f.drift,248,133,26,292,blue);
  text(g,f.nav.motion,248,175,31,292,blue,'left',mono);
  text(g,l.pitch+' '+f.pitch+'   '+l.roll+' '+f.bank,248,217,24,292,muted);
  line(g,557,27,2,199);
  pair(g,584,39,172,l.agl,f.agl,ink,39);
  pair(g,772,39,219,l.vertical,f.vertical,f.risk?red:blue,38);
  pair(g,584,136,169,l.margin,f.margin,f.risk?red:mint);
  pair(g,772,136,219,l.fuel,f.prop);
  text(g,l.gear+'   '+f.gear,584,219,24,178,gold);
  text(g,l.guard+'   '+f.guard,772,219,24,206,f.risk?red:mint);
  line(g,998,27,2,199);
  text(g,f.phase,1024,39,32,265,mint);
  text(g,l.power+'   '+f.power,1024,86,27,266);
  meter(g,f,1024,119,264);
  text(g,l.command+'   '+f.command,1024,165,26,264);
  text(g,l.hoverPower+'   '+f.hover,1024,210,25,265,gold);
  line(g,235,244,1054,2);
  text(g,'B   '+l.menu,30,272,25,191,mint);
  text(g,f.status,248,272,25,1043,f.alert?red:gold);
}
function wrist22(g,f){
  const l=f.l;
  g.clearRect(0,0,512,320);
  box(g,0,0,512,320,dark,edge);
  text(g,f.phase,20,42,39,286,mint);
  text(g,f.clock,490,42,42,166,ink,'right',mono);
  pair(g,21,110,244,l.fuel,f.prop);
  pair(g,276,110,218,f.reserve?l.reserve:l.spent,f.reserve||f.spent,gold);
  meter(g,f,24,195,464);
  pair(g,21,246,236,l.actual,f.power);
  pair(g,276,246,218,l.command,f.command);
}
function screen(group,px,py,w,h,x,y,z){
  const c=document.createElement('canvas');c.width=px;c.height=py;
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.minFilter=T.LinearMipmapLinearFilter;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  mesh.position.set(x,y,z);mesh.renderOrder=2;group.add(mesh);
  return {mesh,map,g:c.getContext('2d')};
}
function paint(panel,key,painter,f,hot){
  if(panel.key===key)return;
  panel.key=key;painter(panel.g,f,hot);panel.map.needsUpdate=true;
}
export class PilotGlass22 {
  constructor(group){
    this.group=group;
    this.hands=new WalkHands11(group);
    this.strip=screen(group,1320,300,1.36,1.36*300/1320,0,-.40,-1.27);
    this.frame=new T.Group();group.add(this.frame);
    const p=PANEL;
    this.sheet=screen(this.frame,p.pixelsX,p.pixelsY,p.width,p.height,p.x,p.y,p.z);
  }
  draw(xr,f,paused,frame,version){
    const hot=[],hits={};
    this.strip.mesh.visible=!paused;
    this.frame.visible=paused;
    for(const side of ['left','right']){
      const hit=paused&&hit22(xr[side],frame);
      if(hit?.id&&f.buttons[hit.id].disabled)hit.id=null;
      if(hit?.id)hot.push(hit.id);
      hits[side]=hit;
    }
    this.hands.draw(xr,paused?'pause':'walk',hits);
    paint(this.hands,version,wrist22,f);
    if(paused){
      this.frame.position.fromArray(frame?.pos||[0,0,0]);
      this.frame.rotation.y=-(frame?.yaw||0);
      paint(this.sheet,version+'|'+hot.join(),sheet22,f,hot);
    }else paint(this.strip,version,strip22,f);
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
