// Generate an offline, dependency-free view of a single journey07 telemetry export.
// Run with node.exe make-review07.mjs recording.json review.html
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const [source,destination] = process.argv.slice(2);
if (!source || !destination || resolve(source)===resolve(destination))
  throw Error('Use node.exe make-review07.mjs input.json output.html with separate file names.');
const input=JSON.parse(readFileSync(source,'utf8').replace(/^\uFEFF/,''));
if(!Array.isArray(input.rows) || input.rows.length<2) throw Error('The recording needs at least two samples.');
const phases=new Set(['launch','transfer','intercept','sweep','final','parked']);
const rows=[];
for (const [i,r] of input.rows.entries()){
  if(!Array.isArray(r) || r.length<17 || !phases.has(r[1]) ||
     !r.slice(0,17).every((v,j)=>j===1 || Number.isFinite(v) || [13,14,15,16].includes(j)&&typeof v==='boolean') ||
     r[0]<0 || r[0]<(rows.at(-1)?.[0]??0))
    throw Error('Missing or out-of-order telemetry at sample '+(i+1)+'.');
  rows.push([...r.slice(0,17),Number.isFinite(r[17])?r[17]:null]);
}
if(rows.at(-1)[0]===rows[0][0]) throw Error('Sample times do not advance.');
const summary={};
for(const key of ['minSpeed','maxSpin','sink','offset','pad','finished','lead','delay','saves','takes','armed','verdict','crash']){
  const v=input.summary?.[key];
  if(typeof v==='boolean' || Number.isFinite(v)) summary[key]=v;
}
const serialized=JSON.stringify({rows,summary}).replaceAll('<','\\u003c');

const shell=String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';img-src data:;base-uri 'none';form-action 'none'">
<title>17C to Pad 2 · Runway to Ring</title>
<style>
:root{color-scheme:dark;--bg:#080f19;--fg:#ebf3fb;--dim:#9aacc1;--line:#24364b;--aqua:#6bf0d1;--gold:#ffca73;--ice:#a3c5ff;--panel:#0e1a2b;--mono:Consolas,"SFMono-Regular","Liberation Mono",monospace}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.45 "Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums}main{width:min(1450px,96%);margin:0 auto;padding:clamp(12px,2vh,28px) 0 9px}
h1,h2,p,dl,dd{margin:0}header,.hstack,.tools,.nav,.group,.legend,.caption,.playback,.meta,.left,.right,.mode,.stat h2{display:flex;align-items:center}header,.nav,.tools,.meta,.caption,.playback,.stat h2{justify-content:space-between}header{gap:14px;padding:0 5px 17px}.brand{width:52px;height:52px;flex:none;margin-right:14px}
.kicker,.tag,dt,.stamp,.unit,.cap,.stat h2{font:600 10.5px/1.4 "Segoe UI",Arial,sans-serif;text-transform:uppercase;letter-spacing:1.65px;color:var(--dim)}h1{font-size:clamp(22px,2.2vw,32px);line-height:1.15;font-weight:600;letter-spacing:-.75px;margin-top:3px}h1 span{color:#657c95;font-weight:400;margin:0 .2em}.summary{text-align:right}.owner{color:var(--aqua);font-size:14px;font-weight:600;display:inline-flex;align-items:center;gap:8px}.owner:before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor;box-shadow:0 0 10px currentColor}.summary p,.instruction,.fine{color:var(--dim);font-size:12px}.summary p{margin-top:3px}
.workspace{display:grid;grid-template-columns:minmax(0,1fr) clamp(225px,21%,280px);grid-template-areas:"map data" "play play";background:var(--panel);border:1px solid var(--line);border-radius:16px;overflow:hidden;box-shadow:0 14px 45px #0002}
.map{grid-area:map;min-width:0;background:radial-gradient(ellipse at 62% 45%,#122740 0,#0c192a 48%,#091522 100%);position:relative;display:flex;flex-direction:column}.tools{padding:14px 18px 0;gap:12px}.group{background:#081422;border:1px solid #273b50;padding:3px;border-radius:9px;gap:2px}button,select{color:#bfd1e5;border:1px solid transparent;border-radius:6px;font:600 13px/1.1 "Segoe UI",Arial,sans-serif;padding:9px 13px;background:transparent;cursor:pointer;white-space:nowrap}button:hover,select:hover{color:white;background:#1b3049}button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--aqua);outline-offset:3px}button[aria-pressed=true]{color:white;background:#233b56;box-shadow:0 1px 3px #0003}button svg{width:16px;height:16px;vertical-align:middle;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linejoin:round;stroke-linecap:round}.mode{gap:9px}.subtle{padding:8px 10px}.subtle svg{margin-right:6px}
.field{position:relative;flex:1;min-height:clamp(320px,calc(100svh - 393px),670px)}canvas{display:block;width:100%;height:100%}#map{position:absolute;inset:0;cursor:grab;touch-action:none}#map.drag{cursor:grabbing}.caption{padding:4px 20px 15px;gap:12px;flex-wrap:wrap}.legend{gap:16px;color:#b1c3d8;font-size:12px}.legend>span{display:inline-flex;gap:7px;align-items:center}.key{display:inline-block;width:20px;border-top:2px solid var(--aqua)}.key.future{border-top:2px dashed #85aabf;opacity:.85}.key.join,.key.pad{border:1px solid var(--ice);border-radius:50%;width:9px;height:9px}.key.pad{border:0;background:var(--gold);border-radius:1px;transform:rotate(45deg)}.key.gold{border-color:var(--gold)}.stat{grid-area:data;border-left:1px solid var(--line);padding:18px 20px;display:flex;flex-direction:column;justify-content:space-between;gap:13px}.stat h2{color:#adbed3}.stamp{font:12px var(--mono);letter-spacing:.15px;text-transform:none}.stage{font-weight:600;font-size:22px;letter-spacing:-.4px;margin-top:5px;color:var(--aqua)}.metrics{display:grid;grid-template-columns:1fr 1fr;gap:15px 10px;border-bottom:1px solid var(--line);border-top:1px solid var(--line);padding:17px 0}dt{font-size:10.5px;letter-spacing:.85px}dd{font-size:clamp(17px,1.48vw,22px);line-height:1.15;font-weight:500;letter-spacing:-.35px;margin-top:5px;white-space:nowrap}dd small{font-size:12px;color:#a3b9ce;font-weight:400;letter-spacing:0;margin-left:3px}.metric{grid-column:span 2}.metric dd{font-size:clamp(27px,2.15vw,34px)}.metric dd small{font-size:14px}.note{display:grid;gap:7px}.note div{display:flex;justify-content:space-between;align-items:center;gap:6px;color:var(--dim);font-size:12px}.note b{font:13px var(--mono);color:#e0ebf7}.claim{border-top:1px solid var(--line);padding-top:13px;color:#a8b9ce;font-size:12px}.claim strong{color:white;font-weight:600}
.transport{grid-area:play;background:#0b1626;padding:12px 20px 16px;border-top:1px solid var(--line)}.nav{gap:12px}.left,.right{gap:6px}.play{background:var(--aqua);color:#052523;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:92px;font-size:14px;font-weight:700;padding:10px 15px}.play:hover{background:#a3ffe6;color:#07382c}.play svg{width:14px;height:14px;stroke:currentColor;fill:currentColor}.time{font:15px/1.2 var(--mono);margin-left:8px;white-space:nowrap}.muted{color:var(--dim)}select{border-color:#293d54;background:#112238;padding:9px 6px}.right button{padding:8px 11px}.right button[aria-current=true]{color:var(--aqua);background:#102e32}.timeline{position:relative;margin:8px 0 0;height:62px;display:flex;align-items:center;isolation:isolate}.timeline canvas{position:absolute;left:9px;width:calc(100% - 18px);height:48px;top:0}.timeline input{cursor:pointer;width:100%;margin:0;appearance:none;-webkit-appearance:none;background:transparent;height:100%;z-index:1}.timeline input::-webkit-slider-runnable-track{height:2px;border-radius:2px;background:transparent}.timeline input::-moz-range-track{height:2px;background:transparent}.timeline input::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border:3px solid #0a1a25;border-radius:100%;background:var(--aqua);box-shadow:0 0 0 1px #61ceb9;margin-top:7px}.timeline input::-moz-range-thumb{width:12px;height:12px;border:2px solid #0a1a25;border-radius:100%;background:var(--aqua);transform:translateY(14px)}.meta{color:var(--dim);padding:0 8px;font-size:12px;gap:12px}.meta span{display:inline-flex;align-items:center;gap:7px}.tiny{margin-right:3px;width:12px}.clock{font:12px var(--mono)}footer{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;padding:11px 4px;color:var(--dim);font-size:12px}footer span:last-child{text-align:right}.warn{color:var(--gold)}
@media(max-height:820px) and (min-width:850px){.field{min-height:clamp(320px,calc(100svh - 370px),670px)}.stat{padding:13px 18px;gap:10px}.metrics{padding:11px 0;gap:10px}.metric dd{font-size:26px}.note{gap:4px}.claim{padding-top:8px}.transport{padding-top:10px;padding-bottom:12px}.caption{padding-bottom:10px}.stage{font-size:20px}header{padding-bottom:12px}}
@media(max-width:1000px){.instruction{display:none}.stat{padding:14px}.right{gap:3px}.right button{padding:8px}.caption{padding-inline:15px}.nav{flex-wrap:wrap}.right{flex-wrap:wrap}.transport{padding-inline:14px}.cap{letter-spacing:.8px}}
@media(max-width:820px){main{width:96%;padding-top:12px}header{padding:0 3px 12px;gap:8px}.brand{width:40px;height:40px;margin-right:9px}.summary p{max-width:200px}.workspace{grid-template-columns:1fr;grid-template-areas:"map" "play" "data"}.field{min-height:clamp(300px,43svh,435px)}.stat{border-left:0;border-top:1px solid var(--line);gap:10px}.stat>div:first-child{display:flex;align-items:center;gap:15px;justify-content:space-between}.stage{margin:0;font-size:19px}.stat h2{gap:12px}.metrics{grid-template-columns:repeat(5,1fr);gap:8px;padding:12px 0}.metric{grid-column:auto}.metric dd,dd{font-size:18px}.metric dd small{font-size:12px}.note{display:flex;justify-content:space-between;flex-wrap:wrap;gap:5px 15px}.note div{gap:8px}.right{flex:auto;justify-content:center}.nav{gap:9px}.tools{padding:10px 12px 0}.caption{justify-content:center;padding-bottom:10px}.claim{padding-top:8px}.legend{gap:12px}.left{justify-content:center;flex:auto}.transport{padding:10px 12px}.kicker{letter-spacing:1px;font-size:10px}.play{min-width:85px}.time{font-size:14px}.right button{font-size:12px}.summary{font-size:12px}.timeline{margin-top:3px}footer{display:block}footer span{display:block}footer span:last-child{text-align:left;margin-top:4px}.tag{display:none}}
@media(max-width:540px){header{align-items:center}.brand{display:none}.summary p{font-size:10px;line-height:1.2;max-width:130px}.summary .owner{font-size:12px}.group button{font-size:12px;padding:8px}.tools{gap:5px;padding-inline:8px}.mode{gap:3px}.subtle{padding:6px}.subtle svg{margin:0}.subtle span{display:none}.legend{font-size:11px;gap:9px}.key{width:14px}.caption{padding-inline:6px}.field{min-height:clamp(254px,38svh,360px)}.metrics{grid-template-columns:repeat(3,minmax(0,1fr));gap:11px 8px}.metrics dd{font-size:17px}.metrics dt{font-size:10px}.meta{padding:0 3px;font-size:11px}.meta .clock{font-size:10px}.meta span{gap:3px}.play{min-width:73px;padding-inline:9px}.time{margin-left:2px;font-size:13px}.left{gap:5px}.right button{padding:7px 6px}.nav{gap:5px}.transport{padding:10px 6px}.note{gap:5px 8px}.stat{padding:12px}.workspace{border-radius:12px}.stage{font-size:17px}.cap,.stat h2{font-size:10px;letter-spacing:.7px}.stamp{font-size:11px}.kicker{font-size:9px}h1{font-size:21px}.owner:before{width:5px;height:5px}.meta .key{width:10px}}
@media(max-width:360px){.tools{padding:8px 5px 0;gap:3px}.group{padding:2px;gap:1px}.group button{font-size:11px;padding:8px 5px}.subtle{padding:3px}.summary p{max-width:108px}.legend{gap:6px}.brand{display:none}}
</style>
</head>
<body>
<main>
<header>
 <div class="hstack"><svg class="brand" aria-hidden="true" viewBox="0 0 52 52"><g transform="rotate(-37 26 26)" fill="none"><circle cx="26" cy="26" r="16" stroke="#375472" stroke-width="1.2"/><ellipse cx="26" cy="26" rx="27" ry="9" stroke="#7696b9" stroke-width="1.5" stroke-dasharray="6 2"/><path d="M1 26 Q11 38 39 33" stroke="#6bf0d1" stroke-width="2.4" stroke-linecap="round"/><path d="M46 31l-8-2 2 7z" fill="#6bf0d1"/><circle cx="19" cy="17.3" r="2.6" fill="#ffca73"/></g></svg>
 <div><div class="kicker">Runway to Ring &nbsp; / &nbsp; Web 10.1</div><h1>DFW 17C <span>→</span> Pad 2</h1></div></div>
 <div class="summary"><div class="owner" id="owner"></div><p id="ownership"></p></div>
</header>
<div class="workspace">
 <section class="map" aria-label="Three-dimensional flight path">
  <div class="tools">
   <div class="mode"><div class="group" aria-label="Reference frame" role="group">
    <button id="hub" aria-pressed="true">Hub view</button><button id="pad" aria-pressed="false">Ride Pad 2</button>
   </div><button class="subtle" id="reset" aria-label="Reset view" title="Reset view"><svg viewBox="0 0 24 24"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/></svg><span>Reset</span></button></div>
   <div class="group" aria-label="Playback range" role="group"><button id="arrival" aria-pressed="true">Arrival</button><button id="all" aria-pressed="false">Full flight</button></div>
  </div>
  <div class="field"><canvas id="map" tabindex="0" role="img" aria-label="Flight path. Drag or use the arrow keys to rotate, plus and minus to zoom, and zero to reset."></canvas></div>
  <div class="caption"><div class="legend"><span><i class="key"></i>Flown</span><span><i class="key future"></i>Ahead</span><span><i class="key join"></i>Join final</span><span><i class="key pad"></i>Pad 2</span></div><div class="instruction">Drag to orbit · Scroll to zoom</div></div>
 </section>
 <section class="stat" aria-label="Flight data">
  <div><h2>Flight phase <span class="stamp" title="Recorded sample time since mission start" id="stamp"></span></h2><p class="stage" id="stage"></p></div>
  <dl class="metrics">
   <div class="metric"><dt>Speed vs. hub</dt><dd id="speed"></dd></div>
   <div><dt id="lblSpeed">Deck speed</dt><dd id="deckSpeed"></dd></div>
   <div title="Radial distance from the ship’s center to the floor radius during entry, and altitude over Earth earlier."><dt id="lblHeight">Deck height</dt><dd id="height"></dd></div>
   <div><dt>Hub range</dt><dd id="range"></dd></div>
   <div><dt>Fuel</dt><dd id="fuel"></dd></div>
  </dl>
  <div class="note">
   <div><span id="labelArc" title="Signed arc around the floor from Pad 2 to the ship">Pad arc offset</span><b id="arc"></b></div>
   <div><span>Axial offset</span><b id="across"></b></div>
   <div><span>Nozzle angle</span><b id="jet"></b></div>
  </div>
  <div class="claim" id="claim"></div>
 </section>
 <section class="transport" aria-label="Recording playback">
  <div class="nav">
   <div class="left"><button id="play" class="play"></button><select id="rate" aria-label="Playback speed"><option value="1">1×</option><option value="5">5×</option><option selected value="10">10×</option><option value="20">20×</option><option value="40">40×</option></select>
    <span class="time"><span id="elapsed"></span> <span class="muted">/ <span id="duration"></span></span></span></div>
   <div id="marks" class="right" role="group" aria-label="Jump to a flight phase"></div>
  </div>
  <div class="timeline"><canvas id="plot" aria-hidden="true"></canvas><input type="range" id="slider" step="0.01" aria-label="Time within playback range"></div>
  <div class="meta"><span class="clock" id="begin"></span><span><i class="key tiny"></i>Speed relative to hub</span><span class="clock" id="end"></span></div>
 </section>
</div>
<footer><span id="description"></span><span id="trial">Recorded simulation · Software pilot · No human trial</span></footer>
</main>
<script id="data" type="application/json">TELEMETRY_ARRAY</script>
<script>
(()=>{
'use strict';
const $=name=>document.getElementById(name);
const {rows,summary}=JSON.parse($('data').textContent);
const pi=Math.PI,tau=pi*2,W=.0443,R=5000,padZero=pi/6;
const top=rows.length-1,start=rows[0][0],end=rows[top][0];
const clip=(v,a,b)=>Math.min(b,Math.max(a,v));
const fmt=(n,d=1)=>n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const dist=n=>Math.abs(n)<1000?fmt(n,Math.abs(n)<10?2:0)+' m':fmt(n/1000,Math.abs(n)<100000?2:0)+' km';
const speed=r=>Math.hypot(r[5],r[6],r[7]);
const clock=(t,part=false)=>{
 const n=Math.max(0,Math.round(t*(part?10:1))), seconds=part?Math.floor(n/10):n;
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')+(part?'.'+(n%10):'');
};
const allPhases={launch:'Launch',transfer:'Transfer',intercept:'Intercept',sweep:'Curved entry',final:'Final approach',parked:'Parked'};
const phases=Object.create(null),names=Object.create(null);
let slewMin=Infinity,crew=false,turnRange=Infinity;
for (const [i,r] of rows.entries()) {
 if (phases[r[1]]===undefined) phases[r[1]]=i;
 if (r[1]==='sweep'){
   slewMin=Math.min(slewMin,speed(r));
   turnRange=Math.min(turnRange,Math.hypot(r[2],r[3],r[4]));
 }
 crew=crew||!!r[13];
}
const cuts=Object.values(phases),join=phases.final,approach=phases.sweep??phases.intercept??0;
let arrival=approach<top?approach:0;
while(arrival>0 && rows[arrival-1][1]==='intercept' && rows[approach][0]-rows[arrival-1][0]<=85)arrival--;
const finalAt=rows[join??top][0];
const minSpeed=summary.minSpeed??slewMin;
const closest=rows[join??top];
const home=Math.atan2(closest[2],closest[4])-1.32;
const blue='#a4c7ff',green='#6bf0d1',gold='#ffca73';
let ride=false,whole=arrival===0,view=.64,tilt=0,zoom=1;
let time=rows[approach][0]+.695*(finalAt-rows[approach][0]);
let index=0,lo=arrival,going=false,request=0,last=0,drag=null;
const map=$('map'),plot=$('plot'),slider=$('slider');
const upper=now=>{
 let l=0,h=rows.length;
 while(l<h){const m=(l+h)>>1;if(rows[m][0]<=now) l=m+1;else h=m;}
 return Math.max(l-1,0);
};
function configure(c) {
 const w=c.clientWidth,h=c.clientHeight,d=Math.min(devicePixelRatio||1,2.5);
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d);}
 const g=c.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,w,h);
 g.lineJoin='round';g.lineCap='round'; return [g,w,h];
}
function line(c,pts,color,weight=1,dash=[]) {
 c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
 for(let i=1;i<pts.length;i++) c.lineTo(pts[i][0],pts[i][1]);
 c.strokeStyle=color;c.lineWidth=weight;c.setLineDash(dash);c.stroke();c.setLineDash([]);
}
function face(c,pts,fill,edge=null,width=1){
 c.beginPath();c.moveTo(...pts[0].slice(0,2));
 for(let i=1;i<pts.length;i++) c.lineTo(pts[i][0],pts[i][1]);c.closePath();
 c.fillStyle=fill;c.fill();
 if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke();}
}
function dot(c,[x,y],r,fill,edge=null,w=1) {
 c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill();
 if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke();}
}
const sampleIndices=(i,n)=>{
 const set=new Set([i,top,...cuts.filter(x=>x>=i)]),skip=Math.max(1,Math.ceil((top-i)/n));
 for(let j=i;j<=top;j+=skip)set.add(j);
 return [...set].sort((a,b)=>a-b);
};
// Keep the instrument readings on the recorded sample. Only animated
// markers use the endpoint positions and velocities between two samples.
function marker(){
 const a=rows[index],b=rows[index+1];
 if(!going||!b)return a;
 const dt=b[0]-a[0];
 if(dt<=0 || dt>1.1)return a;
 const u=clip((time-a[0])/dt,0,1),v=1-u,r=a.slice();
 r[0]=time;
 for(let i=2;i<=4;i++){
   r[i]=(1+2*u)*v*v*a[i]+(1+2*v)*u*u*b[i]+dt*u*v*(v*a[i+3]-u*b[i+3]);
   r[i+3]=a[i+3]*v+b[i+3]*u;
 }
 return r;
}
function draw(){
 const [g,w,h]=configure(map);if(w<50||h<50)return;
 const small=w<500, shot=marker(), spin=W*shot[0];
 const beta=(ride?padZero-2.37:home)+tilt,sa=Math.sin(view),ca=Math.cos(view);
 const project=(x,y,z,angle)=>{
   const v=angle-beta,s=Math.sin(v),c=Math.cos(v);
   const q=x*c+z*s;
   return [sa*q+ca*y,x*s-z*c,ca*q-sa*y];
 };
 const raw=r=>project(r[2],r[3],r[4],ride?-W*r[0]:0);
 const ringAngle=ride?0:spin;
 const ring=(angle,y=0,r=R)=>project(r*Math.sin(angle),y,r*Math.cos(angle),ringAngle);
 const visible=pathRows;
 const xs=visible.map(i=>raw(rows[i]));
 // The entire arrival uses one scale. Long-range playback follows the
 // approach inward, fitting the remaining trip and a minute of history.
 const edge=ca*500+sa*5050;
 let l=-edge,r=edge,u=-5100,b=5100;
 for(let j=0;j<visible.length;j++){
   const x=visible[j];
   if (whole && rows[x][0]<time-60 && x<arrival)continue;
   const [a,v]=xs[j];l=Math.min(l,a);r=Math.max(r,a);u=Math.min(u,v);b=Math.max(b,v);
 }
 const scale=Math.min((w-(small?43:108))/Math.max(1,r-l),(h-(small?42:58))/(b-u))*zoom;
 const cx=w/2-scale*(l+r)/2,cy=h/2-scale*(u+b)/2;
 const pt=p=>[cx+scale*p[0],cy+scale*p[1],p[2]];
 const P=(...args)=>pt(ring(...args)),ship=pt(raw(shot)),origin=pt([0,0,0]);
 const path=xs.map(pt),pixels=scale*R;
 // A sparse background grid, fixed in screen space.
 const grid=small?32:48;
 for(let x=w/2%grid;x<w;x+=grid)for(let y=h/2%grid;y<h;y+=grid){
   g.fillStyle='#87b0d029';g.fillRect(x,y,1.2,1.2);
 }
 const axisEnd=pt(project(0,6000,0,0)),axisStart=pt(project(0,-18000,0,0));
 line(g,[axisStart,axisEnd],'#7b9abc50',1,[2,6]);
 const loop=(a,e,y,r,n=48)=>Array.from({length:n+1},(_,i)=>P(a+(e-a)*i/n,y,r));
 // A true three-dimensional cylindrical band. Draw both sides, its six
 // rotating spokes and yokes, and a fixed central reference in depth order.
 if(pixels>11) {
   const segments=144,panels=[[],[]];
   for(let j=0;j<segments;j++){
     const a=tau*j/segments,d=a+tau/segments;
     panels[Number(P((a+d)*.5)[2]>0)].push({a,d,j});
   }
   const side=near=>{
     for(const {a,d,j} of panels[+near]){
       const far0=P(a,500),far1=P(d,500),front0=P(a,-500),front1=P(d,-500);
       const rim0=P(a,-500,4670),rim1=P(d,-500,4670);
       face(g,[far0,far1,front1,front0],j%4===0?'#4777a65a':near?'#315c805c':'#4779ab38');
       face(g,[front0,front1,rim1,rim0],near?'#42668950':'#48648d44');
       line(g,[far0,far1],near?'#74a3cd93':'#769fc8af',1.2);
       line(g,[front0,front1],near?'#95c1e1ca':'#7097bba9',1.4);
       line(g,[rim0,rim1],'#537eaa9e',.8);
       if(j%2===0)line(g,[far0,front0,rim0],j%6===0?'#a3c8ea6e':'#749bbe38',j%6? .6:1.1);
       if(j%3===0)dot(g,front0,j%12?1:1.5,'#b9def4ba');
       line(g,[P(a),P(d)],'#8db1cf60',.72,[3,4]);
     }
   };
   side(false);
   for(let i=0;i<6;i++){
     const a=tau*i/6;
     line(g,[P(a,0,160),P(a,0,4660)],'#0d1d34',Math.max(3.6,pixels*.019));
     line(g,[P(a,0,160),P(a,0,4660)],'#4d7292c9',Math.max(1.6,pixels*.011));
     line(g,[P(a,-500,4660),P(a,500,4660)],'#96adcead',2.1);
     for(const s of [-1,1])line(g,[P(a,0,3920),P(a,s*500,4660),P(a,s*500,5000)],'#6e91b581',1.2);
     dot(g,P(a,0,4660),1.8,'#9bb9da');
   }
   side(true);
   for(const y of [-215,215]) line(g,loop(padZero-.15,padZero+.15,y,R,20),'#ffc36a70',1);
   line(g,loop(padZero-.15,padZero+.15,0,R,24),'#f6af3999',Math.max(5,pixels*.034));
   line(g,loop(padZero-.15,padZero+.15,0,R,24),gold,1.8);
   for(const j of [-1,1])dot(g,P(padZero+.08*j),2,gold);
 }
 const hubRadius=clip(pixels*.036,3.5,14);
 dot(g,origin,hubRadius+2,'#0d1826','#84a4c4cc',1.25);
 dot(g,origin,hubRadius*.55,'#95b3d0');
 // Samples stay in their own frame. In Ride mode every historical point
 // is independently unspun at its own recorded timestamp.
 const pre=[],post=[];
 for (let j=0;j<path.length;j++) {
   if (visible[j]<index)pre.push(path[j]);
   else if(visible[j]>index)post.push(path[j]);
 }
 pre.push(ship);post.unshift(ship);
 if(post.length>1){line(g,post,'#091523b3',4);line(g,post,'#a2cadbe8',small?1.45:1.9,[5,5]);}
 if(pre.length>1){
   line(g,pre,'#0b2636',small?4.4:6);
   line(g,pre,'#44e7ca27',small?6:10);line(g,pre,green,small?2.2:2.9);
 }
 const pad=P(padZero),final=join!==undefined?pt(raw(rows[join])):null;
 const nearHub=pixels<22;
 const radius=small?5:6;
 if(final&&!nearHub)dot(g,final,radius-1,'#10243a',blue,2);
 if(!nearHub)face(g,[[pad[0],pad[1]-radius-1],[pad[0]+radius+1,pad[1]],[pad[0],pad[1]+radius+1],[pad[0]-radius-1,pad[1]]],gold,'#392e1c',1.7);
 const arrow=project(shot[5]-(ride?W*shot[4]:0),shot[6],shot[7]+(ride?W*shot[2]:0),ride?-spin:0);
 const still=Math.hypot(arrow[0],arrow[1])<.15;
 g.save();g.translate(ship[0],ship[1]);g.rotate(Math.atan2(arrow[1],arrow[0]));
 dot(g,[0,0],small?11:14,'#47e8b829','#6df3ce85',1);
 if(still)dot(g,[0,0],4.5,green,'#091f25',1.7);
 else {
  const s=small?.82:1;
  g.scale(s,s);
  face(g,[[12,0],[-8,-8],[-4,-2.5],[-8,0],[-4,2.5],[-8,8]],'#92ffe6','#0a2a2c',1.45);
 }
 g.restore();
 // Place labels outside the markers, and move them apart when the pilot
 // catches the rotating pad. Keep text upright during camera rotation.
 const points=[ship,origin,pad,final].filter(Boolean);
 const rects=points.map(([a,b])=>[a-10,b-10,a+10,b+10]);
 const collides=(a,b)=>a[0]<b[2]+3&&b[0]<a[2]+3&&a[1]<b[3]+3&&b[1]<a[3]+3;
 g.font='600 '+(small?10:12)+'px "Segoe UI",Arial';
 g.textBaseline='middle';
 const tag=(p,label,color,side=1)=>{
   if(p[0]<0||p[0]>w||p[1]<0||p[1]>h)return;
   const tw=g.measureText(label).width+12,th=small?18:21;
   const span=small?13:20;
   for(const dy of [-1,1,-2,2,0,-3,3])for(const dx of [side,-side]){
     const x=p[0]+dx*span-(dx<0?tw:0),y=p[1]+span*dy-th*.5;
     const box=[x,y,x+tw,y+th];
     if(x<3||x+tw>w-3||y<1||y+th>h-1||rects.some(q=>collides(q,box)))continue;
     rects.push(box);const e=[dx<0?x+tw:x,y+th/2];
     line(g,[[p[0]+dx*6,p[1]+Math.sign(dy)*5],e],color+'7a',.8);
     g.fillStyle='#091623e8';g.beginPath();g.roundRect(x,y,tw,th,4);g.fill();
     g.fillStyle=color;g.fillText(label,x+6,e[1]);return;
   }
 };
 const landed=shot[1]==='parked';
 if(!nearHub)tag(pad,landed?'On Pad 2':'Pad 2',gold,pad[0]>origin[0]?1:-1);
 if(!landed)tag(ship,index===join?'Ship · Join final':'Ship',green,-1);
 if(final&&!nearHub&&Math.hypot(final[0]-ship[0],final[1]-ship[1])>16)tag(final,'Join final',blue);
 tag(origin,nearHub?'Ring':'Hub','#b4cce4',-1);
 if(w>430) {
   const width=clip(w*.1,45,78),u=width/scale,pow=10**Math.floor(Math.log10(u));
   const size=([5,2,1].find(n=>u>=pow*n)||1)*pow,len=scale*size;
   const x=20,y=h-13;
   line(g,[[x,y-4],[x,y],[x+len,y],[x+len,y-4]],'#8da7c0',1.2);
   g.font='11px Consolas,monospace';g.fillStyle='#94a9c2';g.fillText(dist(size),x+len+8,y-2);
 }
}

let profile=[],pathRows=[],highest;
function chart() {
 const [g,w,h]=configure(plot);
 if(!w||!h)return;
 const t0=rows[lo][0], x=t=>w*(t-t0)/(end-t0), y=v=>h-3-(h-8)*v/highest;
 const active=x(time),points=profile.map(([s,v])=>[x(s),y(v)]);
 const grad=g.createLinearGradient(0,3,0,h);
 grad.addColorStop(0,'#61f8d538');grad.addColorStop(1,'#61f8d503');
 face(g,[[0,h],...points,[w,h]],grad);
 line(g,points,'#507088',1.4);
 g.save();g.beginPath();g.rect(0,0,active,h);g.clip();line(g,points,green,1.8);g.restore();
 line(g,[[0,h-2],[w,h-2]],'#32465c',2);
 line(g,[[0,h-2],[active,h-2]],green,2);
 for(const i of cuts){
   const x0=x(rows[i][0]);
   if(i>=lo){line(g,[[x0,3],[x0,h]],'#97adc382',1,[2,3]);dot(g,[x0,h-2],2,'#c8dff3');}
 }
 line(g,[[active,0],[active,h]],'#dffff4',1);
 dot(g,[active,y(speed(rows[index]))],2.8,'#e0fff5');
}
function number(name,v,unit,d){
 $(name).innerHTML=fmt(v,d)+'<small>'+unit+'</small>';
}
function distance(name,v) {
 if(Math.abs(v)<1000)number(name,v,'m',Math.abs(v)<10?2:1);
 else number(name,v/1000,'km',Math.abs(v)<100000?2:0);
}
function data() {
 const row=rows[index],phase=row[1],local=phase==='sweep'||phase==='final'||phase==='parked';
 const station=Math.hypot(row[2],row[3],row[4]),deck=Math.hypot(row[5]-W*row[4],row[6],row[7]+W*row[2]);
 const watch=!!row[14],owner=row[13]?'Crew control':'Software pilot';
 $('owner').textContent=owner;
 $('owner').classList.toggle('warn',!!row[13]);
 $('ownership').textContent='Guard '+(watch?'armed':'off')+' · '+row[15]+' save'+(row[15]===1?'':'s')+' · '+row[16]+' takeover'+(row[16]===1?'':'s');
 $('stage').textContent=allPhases[phase];
 $('stamp').textContent='T+ '+clock(row[0],true);
 number('speed',speed(row),'m/s',speed(row)>1000?0:1);
 $('lblSpeed').textContent=local?'Vs. deck':'Closing';
 if(local)number('deckSpeed',deck,'m/s',deck<10?2:1);
 else number('deckSpeed',-(row[2]*row[5]+row[3]*row[6]+row[4]*row[7])/Math.max(1,station),'m/s',0);
 $('lblHeight').textContent=local?'Above floor':'Earth altitude';
 if(local||row[17]!==null)distance('height',local?row[10]:row[17]);else $('height').textContent='—';
 distance('range',station);number('fuel',row[8],'kg',0);
 $('arc').textContent=local?dist(row[9]):'—';
 $('across').textContent=dist(row[11]);
 $('jet').textContent=fmt(row[12],1)+'°';
 let claim=Number.isFinite(minSpeed)?'Lowest turn speed <strong>'+fmt(minSpeed,2)+' m/s</strong> relative to the hub.':'Hub speed is measured in the nonspinning station frame.';
 if(Number.isFinite(turnRange)&&turnRange>1000&&minSpeed>1)claim='<strong>No hub stop</strong><br>Slowest turn speed '+fmt(minSpeed,2)+' m/s<br>Closest pass '+fmt(turnRange/1000,2)+' km from hub';
 if(phase==='parked'&&summary.finished&&summary.pad===2&&Number.isFinite(summary.offset))
   claim='Stopped <strong>'+fmt(summary.offset,2)+' m</strong> from center. Height is measured to the ship’s center.';
 else if(!local)claim='The hub is the origin. Positive closing speed means the ship is moving toward it.';
 $('claim').innerHTML=claim;
 const t0=rows[lo][0];
 $('elapsed').textContent=clock((going?time:row[0])-t0,true);slider.value=time;
 slider.setAttribute('aria-valuetext',clock(row[0],true)+' mission time, '+allPhases[phase]);
 for(const k of Object.keys(names))names[k].setAttribute('aria-current',k===phase?'true':'false');
}
function refresh(){
 index=upper(time);
 draw();chart();data();
}
function pause(){
 going=false;cancelAnimationFrame(request);
 $('play').innerHTML='<svg viewBox="0 0 16 16"><path d="M4 2L14 8L4 14Z"/></svg>'+(time>=end?'Replay':'Play');
}
function seek(t){
 time=clip(t,rows[lo][0],end);
 pause();refresh();
}
function play(){
 if(going){pause();refresh();return;}
 if(time>=end)time=rows[lo][0];
 last=performance.now();going=true;
 $('play').innerHTML='<svg viewBox="0 0 16 16"><path d="M4 2h2v12H4zM10 2h2v12h-2z"/></svg>Pause';
 const tick=ms=>{
   if(!going)return;
   time=Math.min(end,time+Math.max(0,ms-last)*.001*Number($('rate').value));last=ms;
   refresh();
   if(time>=end)pause();else request=requestAnimationFrame(tick);
 };
 request=requestAnimationFrame(tick);
}
const press=(name,on)=>$(name).setAttribute('aria-pressed',String(on));
function setup(full) {
 whole=full;lo=whole?0:arrival;
 const t0=rows[lo][0];
 slider.min=t0;slider.max=end;
 $('duration').textContent=clock(end-t0,true);
 $('begin').textContent='T+ '+clock(t0);
 $('end').textContent='T+ '+clock(end);
 press('arrival',!whole);press('all',whole);
 $('marks').replaceChildren();
 for(const i of [...new Set([lo,...cuts])]) {
   if(i<lo)continue;
   const phase=rows[i][1],next=cuts[cuts.indexOf(i)+1];
   if(phase==='transfer'&&next!==undefined&&rows[next][0]-rows[i][0]<2)continue;
   const b=document.createElement('button');names[phase]=b;
   b.textContent=({sweep:'Start turn',final:'Join final',parked:'Parked'})[phase]||allPhases[phase];
   b.title='T+ '+clock(rows[i][0],true);
   b.onclick=()=>seek(rows[i][0]);
   $('marks').append(b);
 }
 pathRows=sampleIndices(lo,1750);
 profile=sampleIndices(lo,1900).map(i=>[rows[i][0],speed(rows[i])]);
 highest=Math.max(1,...profile.map(v=>v[1]));
 seek(whole?start:Math.max(t0,time));
}
function camera(flag) {
 ride=flag;press('hub',!ride);press('pad',ride);
 $('description').textContent=ride?'Pad 2 stays fixed. Each point uses the deck angle at its sample time.':'The hub stays fixed. The Ring turns once every '+fmt(tau/W,1)+' s.';
 draw();
}
function reset(){view=.64;tilt=0;zoom=1;draw();}
$('reset').onclick=reset;
$('pad').onclick=()=>camera(true);
$('hub').onclick=()=>camera(false);
$('all').onclick=()=>{zoom=1;setup(true);camera(false);};
$('arrival').onclick=()=>{zoom=1;time=rows[arrival][0];setup(false);};
$('play').onclick=play;
slider.oninput=()=>seek(Number(slider.value));
slider.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
 e.preventDefault();
 const sign=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:1;
 seek(e.shiftKey?time+sign:rows[clip(index+sign,lo,top)][0]);
};
map.onpointerdown=e=>{
 if(!e.isPrimary)return;
 drag=[e.clientX,e.clientY,view,tilt];
 map.classList.add('drag');map.setPointerCapture(e.pointerId);
};
map.onpointermove=e=>{
 if(!drag||!e.isPrimary)return;
 view=clip(drag[2]+.006*(e.clientX-drag[0]),.08,pi/2);
 tilt=drag[3]+.007*(e.clientY-drag[1]);draw();
};
map.onlostpointercapture=()=>{drag=null;map.classList.remove('drag');};
map.onwheel=e=>{e.preventDefault();zoom=clip(zoom*Math.exp(-.0015*e.deltaY),.56,2.6);draw();};
map.onkeydown=e=>{
 const k=e.key;
 if(k==='ArrowLeft'||k==='ArrowRight')view=clip(view+(k==='ArrowLeft'?-.1:.1),.08,pi/2);
 else if(k==='ArrowUp'||k==='ArrowDown')tilt+=k==='ArrowUp'?-.1:.1;
 else if(k==='+'||k==='='||k==='-')zoom=clip(zoom*(k==='-'?.9:1.1),.56,2.6);
 else if(k==='0')reset();
 else return;
 e.preventDefault();draw();
};
document.addEventListener('keydown',e=>{
 if(e.code==='Space'&&!e.repeat&&e.target.tagName!=='BUTTON'&&e.target.tagName!=='SELECT'){
   e.preventDefault();play();
 }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
if(crew)$('trial').textContent='Recorded simulation · Includes crew control · No human trial';
$('arrival').disabled=arrival===0;
setup(whole);camera(false);
const watch=new ResizeObserver(()=>{draw();chart();});
watch.observe(map);watch.observe(plot);
})();
</script>
</body>
</html>`;
const html=shell.replace('TELEMETRY_ARRAY',()=>serialized);
writeFileSync(destination,html,'utf8');
console.log(rows.length+' samples · '+(Buffer.byteLength(html)/1024).toFixed(0)+' KiB · '+resolve(destination));
