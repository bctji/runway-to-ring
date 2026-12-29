// Seat-space advisory sheet. One texture and one hand sample serve both eyes.
import * as T from 'three';
import {PANEL} from './xr-seat.js';
import {point25} from './advice25-ui-controls.js';
import {WalkHands11} from './xr-walk-hands11.js';
import {fontStack} from './i18n/registry.js';

const night='#071c2a',bay='#0b2536',paper='#f6f4e9',line='#426477',dim='#b8d1df',
 mint='#89efdb',amber='#ffd28b',danger='#ffad95',ice='#d7f1ff',ink='#eef8ff';
const signal={watch:amber,info:mint,hold:danger,unknown:'#c0d3df'};
const sans=fontStack('"Segoe UI",Arial,sans-serif'),mono=fontStack('Consolas,monospace');
function box(g,x,y,w,h,fill,stroke='',r=10){
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
 if(stroke){g.lineWidth=2;g.strokeStyle=stroke;g.stroke()}
}
function rule(g,x,y,w,h,color=line){g.fillStyle=color;g.fillRect(x,y,w,h)}
function emblem(g,x,y){
 g.lineWidth=2;g.strokeStyle=amber;
 g.beginPath();g.arc(x,y,29,0,Math.PI*2);g.stroke();
 g.beginPath();g.ellipse(x,y,38,12,-.48,0,Math.PI*2);g.stroke();
 g.beginPath();g.moveTo(x,y-25);g.lineTo(x+15,y+16);g.lineTo(x,y+7);g.lineTo(x-15,y+16);
 g.closePath();g.fillStyle=amber;g.fill();
}
const font=(px,face)=>'600 '+px+'px '+face;
const width=(g,s)=>g.measureText?.(s)?.width??s.length*16;
function wrap(g,s,max){
 const words=s.match(/\p{Script=Han}|[^\p{Script=Han}\s]+|\s+/gu)||[];
 const lines=[];let line='';
 for(const word of words){
   if(!word.trim()){line+=' ';continue}
   if(line.trim()&&width(g,line+word)>max){lines.push(line.trim());line=''}
   line+=word;
 }
 if(line.trim())lines.push(line.trim());
 return lines;
}
// Fit by wrapping first, with conservative line height. A long numeric or
// unbroken term can be compressed by the canvas but never silently clipped.
function text(g,value,x,y,w,h,size,color=ink,align='left',face=sans,limit=1){
 const s=String(value??'');if(!s)return;
 let px=size,rows;
 for(;px>=18;px--){
   g.font=font(px,face);
   rows=limit===1?[s]:wrap(g,s,w);
   if(rows.length<=limit&&rows.length*px*1.19<=h&&rows.every(r=>width(g,r)<=w))break;
 }
 if(px<18){
   px=18;g.font=font(px,face);
   const n=Math.max(1,Math.min(limit,Math.floor(h/(px*1.19))));
   if(rows.length>n)rows=[...rows.slice(0,n-1),rows.slice(n-1).join(' ')];
 }
 g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';
 const cy=y+h/2+1,tx=x+(align==='center'?w/2:align==='right'?w:0);
 rows.forEach((line,i)=>g.fillText(line,tx,cy+(i-(rows.length-1)/2)*px*1.19,w));
}
function button(g,b,hot){
 const {x,y,w,h,id,kind,disabled,selected}=b;
 const lit=!disabled&&hot.includes(id),tab=kind==='tab',topic=kind==='topic';
 const accent=id==='close'||id==='service';
 const fill=lit?amber:disabled?'#132c3a':selected?'#16464e':accent?paper:topic?'#143548':'#173447';
 const border=lit?amber:disabled?'#304756':selected?mint:line;
 const color=disabled?'#90a6b2':lit||accent?night:selected?mint:ink;
 box(g,x,y,w,h,fill,border,11);
 if(selected&&!lit)rule(g,x+6,y+12,5,h-24,mint);
 const label=id==='previous'?'‹':id==='next'?'›':b.label;
 const size=label==='‹'||label==='›'?47:topic?29:tab?30:26;
 text(g,label,x+(topic?23:12),y+5,w-(topic?36:24),h-10,size,color,topic?'left':'center',sans,topic||kind==='related'?2:1);
}
export function paint25(g,f,targets,hot=[],lock=''){
 const {card,w}=f,tone=signal[card.level];
 g.clearRect(0,0,1440,1024);
 box(g,2,2,1436,1020,night,line,25);
 box(g,406,225,1011,711,bay,'',14);
 emblem(g,72,61);
 text(g,'ZERO-ONE',124,19,190,34,24,amber,'left',mono);
 text(g,w.title,123,48,231,54,39,paper);
 rule(g,362,29,2,65);
 text(g,w.offline,384,24,200,36,27,mint);
 text(g,w.advisory,384,60,200,37,25,dim);
 text(g,w.topic,35,217,335,46,26,dim);
 text(g,card.title,432,229,717,53,38,ice);
 box(g,1153,235,246,44,'#0a1e2c',tone,8);
 text(g,f.status,1161,235,230,44,25,tone,'center');
 text(g,card.summary,432,288,963,83,34,paper,'left',sans,2);
 rule(g,432,382,965,2);
 text(g,w.source,432,386,272,40,25,dim);
 text(g,f.clock,700,386,695,40,25,mint,'right',mono);
 for(const [j,row] of f.rows.entries()){
   rule(g,435,442+34*j,7,7,dim);
   text(g,row,459,428+34*j,922,34,25,ink,'left',mono);
 }
 rule(g,432,538,965,2);
 text(g,f.line,432,549,410,74,29,amber);
 const depth=f.help?76:164,slot=depth/f.shown.length;
 for(const [j,step] of f.shown.entries()){
   const top=628+slot*j,number=String((f.full?j:f.index)+1).padStart(2,'0');
   const h=Math.min(slot,82);
   text(g,number,435,top,57,h,27,amber,'left',mono);
   text(g,step,495,top,899,h,f.full?27:31,ink,'left',sans,slot>=60?2:1);
 }
 if(f.help)text(g,f.reason,797,709,592,80,24,dim,'left',sans,3);
 if(f.links.length)text(g,w.related,431,794,934,40,24,dim);
 if(!f.buttons.back)text(g,w.only,43,805,332,120,24,dim,'left',sans,4);
 for(const target of targets)button(g,target,hot);
 rule(g,34,948,1372,2);
 text(g,lock?w[lock]:w.point,36,952,868,64,27,lock?amber:dim,'left',sans,2);
 text(g,'Y  '+w.center+'     B  '+w.close,905,954,500,60,27,mint,'right');
}
function watch(g,f){
 box(g,0,0,512,320,night);
 text(g,'ZERO-ONE',25,8,462,69,34,amber,'left',mono);
 text(g,f.w.title,25,79,462,76,53,ink);
 text(g,f.status,25,157,462,61,36,signal[f.card.level]);
 text(g,'B  '+f.w.close,25,232,462,71,40,mint);
}
export class Glass25{
 constructor(group){
   this.group=group;this.hands=new WalkHands11(group);
   const c=document.createElement('canvas'),p=PANEL;
   c.width=p.pixelsX;c.height=p.pixelsY;
   this.g=c.getContext('2d');
   const map=this.map=new T.CanvasTexture(c);
   map.colorSpace=T.SRGBColorSpace;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=2;
   const panel=new T.Mesh(new T.PlaneGeometry(p.width,p.height),
     new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
   panel.position.set(p.x,p.y,p.z);panel.renderOrder=1;
   this.mount=new T.Group();this.mount.add(panel);group.add(this.mount);
 }
 draw(xr,field,pointer,targets,signature){
   pointer.anchor(xr);
   const frame=pointer.frame;
   this.mount.position.fromArray(frame?.pos??[0,0,0]);
   this.mount.rotation.y=-(frame?.yaw||0);
   const hits={},hot=[];
   for(const side of ['left','right']){
     const hit=point25(xr[side],frame,targets);
     if(hit?.id&&!pointer.lock)hot.push(hit.id);
     if(hit&&pointer.lock)hit.id=null;
     hits[side]=hit;
   }
   this.hands.draw(xr,'pause',hits);
   const key=signature+'|'+pointer.lock+'|'+hot.join(',');
   if(key!==this.key){
     paint25(this.g,field,targets,hot,pointer.lock);
     this.map.needsUpdate=true;this.key=key;
   }
   if(this.watch!==signature){
     watch(this.hands.g,field);this.hands.map.needsUpdate=true;this.watch=signature;
   }
 }
 dispose(){
   const pool=new Set();
   this.group.traverse(o=>{
     if(o.geometry)pool.add(o.geometry);
     if(o.material){pool.add(o.material);if(o.material.map)pool.add(o.material.map)}
   });
   for(const resource of pool)resource.dispose();
   this.group.clear();
 }
}
