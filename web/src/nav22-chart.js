// 1440 × 840, independent of DOM, screen scale and the mission clock.
// Project actual XYZ, not a plane rotated out of the page. MIT.
import {RE,RM,DIST,RATE} from './lunar-dynamics19.js';
import {INJECTION_PHASE19} from './lunar-window19.js';
import {DEG,ground22,lunarFixed22,spherical22} from './nav22-orbit.js';
import {dot,unit,scale} from './frames.js';
import {LAND} from '../data/land.js';
import {ringsOf} from './land.js';
import {say22,status22,num22,dist22,elapsed22,angle22,mass22} from './nav22-labels.js';
import {fontStack,revision} from './i18n/registry.js';

const ink='#ecf8ff',soft='#a8c8d8',mint='#73f0d3',amber='#ffd07c',coral='#ff967d',blue='#79c6ff';
const navy='#061421',grid='#244355',edge='#365a6e',violet='#b6a9ff';
const sans=fontStack('Arial,sans-serif'),mono=fontStack('Consolas,monospace');
const {cos,sin,max,min,PI,hypot,abs}=Math;
const pos=s=>[s.x,s.y,s.z];
const centre=[457,370],tau=2*PI;
function text(g,value,x,y,size,width,color=ink,align='left',face=sans,weight=600){
 g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;
 g.font=weight+' '+size+'px '+face;g.fillText(String(value),x,y,width);
}
function stroke(g,c,w=2,dash=[]){
 g.lineWidth=w;g.strokeStyle=c;g.setLineDash(dash);g.stroke();g.setLineDash([]);
}
function box(g,x,y,w,h,fill,border=null,r=15){
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
 if(border)stroke(g,border,2);
}
function dotAt(g,p,r,c,line=0){
 g.beginPath();g.arc(p.x,p.y,r,0,tau);
 if(line)stroke(g,c,line);else{g.fillStyle=c;g.fill();}
}
function line(g,a,b,c,width=1,dash=[]){
 g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);stroke(g,c,width,dash);
}
function poly(g,pts,c,w,dash=[]){
 let on=false;
 g.beginPath();
 for(const p of pts){
  if(p){if(on)g.lineTo(p.x,p.y);else g.moveTo(p.x,p.y);on=true;}
  else on=false;
 }
 stroke(g,c,w,dash);
}
function axis(lat,lon){
 const a=lat*DEG,b=lon*DEG;
 const right=[-sin(b),cos(b),0],up=[-sin(a)*cos(b),-sin(a)*sin(b),cos(a)],front=spherical22(lat,lon);
 return p=>({x:dot(right,p),y:-dot(up,p),z:dot(front,p)});
}
function marker(g,p,c,r=7){
 dotAt(g,p,r+3,navy);dotAt(g,p,r,c,3);dotAt(g,p,2.6,c);
}
function surfaceMark(g,p,color){
 const c=p.z<0?soft:color;
 dotAt(g,p,12,navy);dotAt(g,p,11,c,3);
 for(const a of [0,PI/2,PI,PI*1.5]){
   const x=cos(a),y=sin(a);
   line(g,{x:p.x+6*x,y:p.y+6*y},{x:p.x+17*x,y:p.y+17*y},c,3);
 }
}
function slot(used,x,y,width){
 for(let d=0;d<=430;d+=32)for(const z of [y+d,y-d]){
   if(z<166||z>590||used.some(a=>x<=a.r+3&&x+width>=a.l-3&&abs(z-a.y)<=a.h+16))continue;
   used.push({l:x,r:x+width,y:z,h:16});
   return z;
 }
 return null;
}
function label(g,p,str,c,dy,used){
 const right=p.x<centre[0],sign=right?1:-1;
 const x=p.x+sign*38;
 const y=slot(used,right?x+7:x-177,min(584,max(171,p.y+dy)),170);
 if(y===null)return;
 line(g,p,{x,y},c,1.8);
 box(g,right?x+3:x-181,y-14,178,28,'#071928dc',null,6);
 text(g,str,x+sign*7,y,21,170,c,right?'left':'right');
}
function trajectory(g,path,burns,used,visible=()=>true){
 // Each burn has its own exact start and cutoff points in the sampled path.
 for(const back of [true,false]){
   poly(g,path.map(p=>p&&visible(p)!==back?p:null),back?'#556888':mint,back?2:3.7,back?[6,7]:[]);
 }
 for(const b of burns){
   if(!b.dv)continue;
   const portion=path.filter(p=>p&&p.t>=b.origin.t&&p.t<=b.end.t&&visible(p));
   if(!portion.length)continue;
   poly(g,portion,amber,7);
   const p=portion[0];
   if(p.x>55&&p.x<860&&p.y>152&&p.y<600){
     dotAt(g,p,7,amber);
     const y=slot(used,p.x-14,p.y+(b.id==='C'?30:-30),28);
     if(y!==null){
       const q={x:p.x,y};
       if(abs(y-p.y)>32)line(g,p,q,amber,1.6);
       dotAt(g,q,14,amber);text(g,b.id,q.x,y+1,19,23,navy,'center',mono,800);
     }
   }
 }
}
function ellipsis(g,from,to,project){
 let prev;
 for(let i=0;i<=16;i++){
   const a=from+(to-from)*i/16;
   const p=project([DIST*cos(a),DIST*sin(a),0]);
   if(i%4===0)dotAt(g,p,i===16?4:2.4,violet);
   if(prev)line(g,prev,p,'#7569aa',1.8);
   prev=p;
 }
}
function transfer(g,l,w){
 const f=l.forecast,view=axis(l.tilt,l.yaw-90);
 const angles=[f.origin,f.closest,f.final].map(s=>INJECTION_PHASE19+RATE*s.t);
 const samples=f.path.map(pos);
 for(let j=0;j<=32;j++){
   const a=angles[0]+(angles[2]-angles[0])*j/32;
   samples.push([DIST*cos(a),DIST*sin(a),0]);
 }
 const bounds=samples.concat([[0,0,0]]).map(view);
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const p of bounds){left=min(left,p.x);right=max(right,p.x);top=min(top,p.y);bottom=max(bottom,p.y);}
 const k=min(638/max(right-left,3e7),342/max(bottom-top,3e7));
 const ox=centre[0]-(left+right)*k*.5,oy=centre[1]-(top+bottom)*k*.5;
 const project=v=>{const p=view(v);return {x:p.x*k+ox,y:p.y*k+oy,z:p.z*k};};
 const tick=1e8;
 // A sparse 100,000 km plane grid, centred on Earth.
 for(let j=-5;j<=5;j++)for(const flip of [false,true]){
   const at=q=>project(flip?[tick*j,q,0]:[q,tick*j,0]);
   line(g,at(-tick*5),at(tick*5),j?'#142c40':grid,j?1.3:2.2);
 }
 ellipsis(g,angles[0],angles[2],project);
 const earth=project([0,0,0]),moon=project([DIST*cos(angles[1]),DIST*sin(angles[1]),0]);
 const path=f.path.map(s=>({...project(pos(s)),t:s.t}));
 const nearest=project(pos(f.closest));
 const origin=path[0];
 // The stems are true perpendicular offsets from the lunar orbit plane.
 for(let i=0;i<f.path.length;i+=max(1,Math.floor(f.path.length/17))){
   const s=f.path[i],floor=project([s.x,s.y,0]);
   if(hypot(path[i].x-floor.x,path[i].y-floor.y)>3)line(g,path[i],floor,'#557494',1.5,[3,4]);
 }
 dotAt(g,earth,max(RE*k,2),'#307dad');dotAt(g,earth,RE*k+5,blue,1.5);
 dotAt(g,moon,max(2.5,RM*k),violet);dotAt(g,moon,RM*k+7,violet,2);
 const used=[{l:746,r:879,y:554,h:60},{l:48,r:342,y:600,h:14}];
 marker(g,origin,ink,8);
 trajectory(g,path,f.burns,used);
 label(g,earth,w('earthBody'),blue,44,used);
 label(g,moon,w('moonBody'),violet,-36,used);
 if(f.encounter)marker(g,nearest,f.stop==='impact'?coral:mint,6);
 if(f.stop!=='entry'&&f.stop!=='impact')marker(g,path.at(-1),coral,6);
 const n=10**Math.floor(Math.log10(138/k)),len=k*n;
 const at={x:55,y:601};
 line(g,at,{x:at.x+len,y:at.y},soft,3);
 for(const dx of [0,len])line(g,{x:at.x+dx,y:595},{x:at.x+dx,y:607},soft,2);
 text(g,dist22(n),at.x+len+9,602,19,138,soft,'left',mono);
 const c={x:817,y:554},axisLabels=[];
 for(const [d,s,color] of [[[1,0,0],'X',blue],[[0,1,0],'Y',mint],[[0,0,1],'Z',amber]]){
   const p=view(d);
   if(hypot(p.x,p.y)<.16)continue;
   line(g,c,{x:c.x+34*p.x,y:c.y+34*p.y},color,2.5);
   const x=c.x+48*p.x,y=c.y+48*p.y;
   if(axisLabels.some(a=>abs(x-a.x)<23&&abs(y-a.y)<21))continue;
   axisLabels.push({x,y});
   text(g,s,x,y,18,20,color,'center',mono);
 }
}

let globe=null;
function coastlines(){
 if(globe)return globe;
 // Reuse the game's existing Earth vectors. Simplify once for this dial.
 globe=[];
 for(const ring of ringsOf(LAND)){
   if(ring.length<55)continue;
   let last=null;
   for(const [lon,lat] of ring){
     const v=spherical22(lat,lon);
     if(last&&hypot(v[0]-last[0],v[1]-last[1],v[2]-last[2])<.018)continue;
     globe.push(v);last=v;
   }
   globe.push(null);
 }
 return globe;
}
function globeView(g,l,w){
 const moon=l.page==='moon',f=l.forecast,r=moon?RM:RE,radius=moon?188:202;
 const center=moon?(l.focus==='target'?l.site:l.pass):l.ground;
 const view=axis(min(89,max(-89,center.lat+l.tilt-40)),center.lon+l.yaw-18);
 const q={x:centre[0],y:centre[1]};
 const project=v=>{const p=view(v);return {x:q.x+radius*p.x,y:q.y+radius*p.y,z:radius*p.z};};
 const visible=p=>p.z>=0||hypot(p.x-q.x,p.y-q.y)>radius;
 const face=v=>{if(!v)return null;const p=project(v);return p.z>=0?p:null;};
 const body=g.createLinearGradient(q.x-134,q.y-160,q.x+130,q.y+122);
 body.addColorStop(0,moon?'#4a6176':'#1b6386');body.addColorStop(.65,moon?'#253c52':'#103853');
 body.addColorStop(1,moon?'#122939':'#091c30');
 dotAt(g,q,radius,body);dotAt(g,q,radius+1,moon?'#acc4de':blue,2.2);
 for(let j=-5;j<=6;j++){
  const arc=[];
  for(let i=-90;i<=90;i+=3)arc.push(face(spherical22(i,j*30)));
  poly(g,arc,j?'#426077':'#678fa8',1.25);
 }
 for(let j=-60;j<=60;j+=30){
  const arc=[];
  for(let i=-180;i<=180;i+=3)arc.push(face(spherical22(j,i)));
  poly(g,arc,j?'#446176':'#86a7bf',j?1.25:1.7);
 }
 if(!moon&&l.initial.frame)poly(g,coastlines().map(face),'#7db8ae',1.65);
 const local=s=>moon?lunarFixed22(s):ground22(s,l.initial.frame);
 const around=moon?s=>abs(s.t-f.closest.t)<18*3600:s=>f.final.t-s.t<3600;
 const points=f.path.map(s=>around(s)?local(s):null);
 const track=points.map(v=>v&&face(unit(v)));
 poly(g,track,blue,3.6,[4,6]);
 const path=points.map((v,i)=>v&&hypot(...v)<7*r?{...project(scale(v,1/r)),t:f.path[i].t}:null);
 for(let i=0;i<path.length;i+=8)if(path[i]&&track[i])line(g,track[i],path[i],'#527c99',1);
 const used=[{l:55,r:365,y:602,h:16}];
 trajectory(g,path,f.burns,used,visible);
 const ref=moon?f.closest:f.final;
 const target=moon?l.site:l.initial.frame;
 const refBody=local(ref),under=project(unit(refBody)),at=project(scale(refBody,1/r));
 if(at.x>57&&at.x<850&&at.y>152&&at.y<602){
   if(under.z>=0)line(g,under,at,mint,2);
   marker(g,at,visible(at)?mint:soft);
 }
 if(under.z>=0){
   marker(g,under,blue,5);
   label(g,under,moon?w('close'):w(f.entry?'inbound':'final'),blue,-48,used);
 }
 if(target){
   const p=project(spherical22(target.lat,target.lon));
   surfaceMark(g,p,amber);
   label(g,p,moon?w('target'):'KDFW',p.z>=0?amber:soft,48,used);
   if(p.z<0)text(g,w('farHemisphere'),60,602,20,300,soft);
 }
}
function legend(g,moon,earth,w){
 const items=[[mint,w('coast')],[amber,w('fire')],moon||earth?[blue,w('track')]:[violet,w('moonBody')]];
 for(const [i,[c,t]] of items.entries()){
   const x=55+272*i;
   line(g,{x,y:659},{x:x+44,y:659},c,4,i===2&&(moon||earth)?[4,6]:[]);
   text(g,t,x+56,659,22,204,ink);
 }
}
const coordinates=p=>angle22(p.lat,4)+'  /  '+angle22(p.lon,4);
function details(g,l,w){
 const f=l.forecast,i=l.initial;
 const row=(y,key,value,color=ink)=>{
   text(g,w(key),939,y,21,438,soft);
   text(g,value,938,y+34,28,436,color,'left',mono,700);
 };
 const rule=y=>line(g,{x:938,y},{x:1376,y},edge,1.6);
 const page=l.page;
 const caution=['impact','dry','reserve','failed','noBrake','miss','limit','numeric','axisError','overlap'].includes(status22(f));
 text(g,w(status22(f)),938,132,26,439,caution?coral:f.entryStudy?mint:amber);
 rule(162);
 if(page==='system'){
   text(g,w('engine'),938,193,22,439,soft);
   for(const [j,id] of ['A','B','C'].entries()){
     const burn=f.burns.find(b=>b.id===id),y=235+j*48;
     const bad=burn&&burn.dv+1e-5<burn.command;
     box(g,938,y-16,34,32,bad?coral:burn?amber:edge,null,7);
     text(g,id,955,y+1,21,30,navy,'center',mono,800);
     if(burn){
       text(g,num22(burn.command,2),1092,y,22,108,soft,'right',mono);
       text(g,'→',1115,y,20,24,soft,'center');
       text(g,num22(burn.dv,2),1242,y,22,108,bad?coral:ink,'right',mono);
     }else{
       text(g,w(f.pending.includes(id)?'unflown':id==='C'&&i.pastBrake?'paid':'unlit'),987,y,22,256,soft);
     }
     text(g,burn?num22(burn.duration,burn.duration<1?3:1)+' s':'—',1376,y,21,119,soft,'right',mono);
   }
   rule(366);
   row(397,f.cutoff.t===f.origin.t?'initialEnergy':'energy',num22(f.cutoff.energy/1e6,4)+' MJ/kg');
   row(478,'tiltA',angle22(f.origin.inclination,3)+' → '+angle22(f.final.inclination,3),blue);
   row(558,'leftDv',num22(f.remaining,1)+' m/s',mint);
   text(g,w('noCrew'),938,657,21,442,amber);
 }else if(page==='moon'){
   row(197,'target',coordinates(l.site),amber);
   row(288,'subpoint',coordinates(l.pass),blue);
   row(379,'toSite',dist22(l.site.arc));
   row(470,l.site.visible?'visible':'hidden',angle22(l.site.elevation,2));
   const t=l.site.terrain;
   row(561,t?t.hazard||'clear':'uncharted',t?w(t.site)+'  '+angle22(t.slope/DEG,2):'—',t&&!t.hazard?mint:amber);
   text(g,w('noSite'),938,657,21,441,amber);
 }else{
   row(197,f.entry?'inbound':'final',coordinates(l.ground),blue);
   row(288,f.entry?'gate':'altitude',f.entry?num22(f.entry.earthSpeed,1)+' m/s   '+angle22(f.entry.gamma,2):dist22(f.final.earthAlt));
   if(l.ground.mapped)row(379,'arc',dist22(l.ground.arc));
   else row(379,'tiltA',angle22(f.final.inclination,3));
   const b=f.burns.find(v=>v.id==='C');
   row(470,'burnC',b?num22(b.dv,2)+' m/s':w(i.pastBrake?'paid':'unlit'),f.paid?mint:amber);
   row(561,'leftDv',num22(f.remaining,1)+' m/s',mint);
   text(g,w('noLanding'),938,657,21,442,amber);
 }
}
function render(g,l,lang,problem){
 const w=k=>say22(lang,k),i=l.initial,f=l.forecast,moon=l.page==='moon',earth=l.page==='earth';
 const bg=g.createLinearGradient(0,0,1440,840);
 bg.addColorStop(0,'#17374d');bg.addColorStop(.54,'#091828');bg.addColorStop(1,'#133346');
 box(g,2,2,1436,836,bg,'#638299',25);
 dotAt(g,{x:54,y:48},17,mint,3);dotAt(g,{x:54,y:48},5,mint);dotAt(g,{x:68,y:38},6,amber);
 text(g,w('lab')+'  /  '+w(l.page),90,47,34,595);
 box(g,1087,22,317,49,amber,null,10);
 text(g,w('forecast'),1246,48,25,295,navy,'center',sans,800);
 if(problem){text(g,w(problem),720,390,36,1280,coral,'center');return;}
 text(g,w(i.source)+'   T'+elapsed22(f.origin.t),1058,48,24,354,mint,'right');
 box(g,25,91,866,606,navy,edge);
 box(g,911,91,500,606,'#0b2031',edge);
 g.save();
 try{
   g.beginPath();g.rect(32,147,852,471);g.clip();
   if(earth||moon)globeView(g,l,w);else transfer(g,l,w);
 }finally{g.restore();}
 text(g,moon?w('moon')+'  ·  '+w('height'):earth?w(l.ground.mapped?'mapped':'grid'):w('airless'),52,122,23,521,soft);
 text(g,'↻ '+angle22(l.yaw,0)+'   ↕ '+angle22(l.tilt,0),859,122,22,258,blue,'right',mono);
 line(g,{x:49,y:627},{x:865,y:627},edge,1.8);
 legend(g,moon,earth,w);details(g,l,w);
 const cells=[[w('first'),mass22(i.fuel)],[w('left'),mass22(f.final.prop)],
   [w('margin'),mass22(f.reserveMargin)],[w('closest'),dist22(f.closest.moonAlt)],
   [w('future'),elapsed22(f.final.t-f.origin.t)]];
 for(const [j,[a,b]] of cells.entries()){
   const x=46+279*j;
   if(j)line(g,{x:x-21,y:733},{x:x-21,y:806},edge,1.5);
   text(g,a,x,748,22,244,soft);
   const c=j===2?f.reserveMargin>=0?mint:coral:j===3&&f.stop==='impact'?coral:ink;
   text(g,b,x,791,31,244,c,'left',mono,700);
 }
}

// A static chart is replayed as one image in both eyes. No timer or second
// propagation on repaint. Plain command contexts remain supported in tests.
const cache=new WeakMap();
export function paint22(g,l,lang,width,height,problem){
 const k=min(width/1440,height/840);
 g.save();
 try{
   g.clearRect(0,0,width,height);
   g.translate((width-1440*k)/2,(height-840*k)/2);g.scale(k,k);
   g.lineCap=g.lineJoin='round';g.setLineDash([]);
   const dom=g.canvas?.ownerDocument;
   if(!dom?.createElement||!g.drawImage){render(g,l,lang,problem);return;}
   let c=cache.get(l);
   const key=[lang,revision(),problem,l.page,l.yaw,l.tilt,l.focus,l.lat,l.lon].join('|');
   if(!c||c.key!==key||c.f!==l.forecast){
     const canvas=c?.canvas??dom.createElement('canvas');
     canvas.width=1440;canvas.height=840;
     const context=canvas.getContext('2d');
     context.lineCap=context.lineJoin='round';
     render(context,l,lang,problem);
     c={canvas,key,f:l.forecast};cache.set(l,c);
   }
   g.drawImage(c.canvas,0,0);
 }finally{g.restore();}
}
