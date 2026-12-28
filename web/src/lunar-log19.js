import { words20 } from './i18n/canvas20.js';
// A flight log is temporary, like the open planner. Only fixes that the
// solver accepted appear here. No event is painted from a forecast. MIT.
import {elapsed19,EVENTS19,ROUTES19} from './expedition19.js';
const kg=v=>Number.isFinite(v)?Math.round(v).toLocaleString('en-US')+' kg':'—';
const km=v=>Number.isFinite(v)?(v/1000).toFixed(1)+' km':'—';
const legName=k=>EVENTS19[k]||k;
export function fixes19(m){
 const r=m.result;
 if(!r||!m.window)return [];
 const t0=m.departureT;
 const events=[
   {name:m.liftSpent>0?'Deck departure':'Hold point',t:0,prop:m.departureProp,detail:'Initial load'},
   ...(m.liftSpent>0?[{name:'Port hold',t:m.started-t0,prop:m.paid,detail:kg(m.liftSpent)+' lift'}]:[])];
 for(const q of r.events||[]){
    const moon=q.moonAlt<65000000;
    const detail=q.kind==='touchdown'&&Number.isFinite(q.sink)?q.sink.toFixed(2)+' m/s sink':
      q.kind==='entry'?Math.round(Math.hypot(q.vx,q.vy))+' m/s ECI':
      moon?'Moon '+km(q.moonAlt):'Earth '+km(q.earthAlt);
    events.push({name:legName(q.kind),t:m.window.epoch-t0+q.t,prop:q.prop,detail});
 }
 const last=m.log.at(-1);
 if(last&&last.terminal){
    const verdict=last.stopped?'Stopped on 17C':last.event;
    events.push({name:verdict,t:last.t-t0,prop:last.prop,detail:last.stopped?Math.round(last.distance)+' m along':'End of guidance'});
 }
 return events;
}
export function drawLog19(g,{m,width=1440,height=840}){
 const events=fixes19(m),last=m.log.at(-1),done=last?.terminal,ret=m.core.ret;
 const time=done?last.t:m.returning?m.s.t:m.result.absoluteTime;
 const remaining=done?last.prop:m.returning?m.s.prop:m.result.prop;
 const peak=done?last.heat:m.returning?ret?.heatPeak:null;
 const mint='#7ee3cc',gold='#ffd27f',frost='#acc9d8',white='#f4fbff';
 function text(x,y,s,size,col=white,space=500,right=false){
   g.font='600 '+size+'px Consolas,monospace';
   g.textAlign=right?'right':'left';g.textBaseline='middle';g.fillStyle=col;words20(g,'fillText',s,x,y,space);
 }
 const k=Math.min(width/1440,height/840);
 g.save();
 try{
   g.clearRect(0,0,width,height);g.translate((width-1440*k)/2,(height-840*k)/2);g.scale(k,k);
   g.fillStyle='#081725';g.fillRect(0,0,1440,840);
   text(36,46,'ZERO-ONE    /    FLIGHT LOG',30,mint,730);text(1404,46,ROUTES19[m.route],31,white,610,true);
   text(36,97,'Observed events   ·   time since departure   ·   remaining propellant',23,frost,1330);
   const n=Math.max(7,Math.ceil(events.length/2)),step=Math.min(63,542/n);
   for(let i=0;i<2;i++){
     const x=34+699*i;
     text(x,149,'EVENT',21,gold);text(x+350,149,'H:MM:SS',21,gold,160,true);
     text(x+488,149,'TANK',21,gold,120,true);text(x+665,149,'AT FIX',21,gold,168,true);
   }
   events.forEach((e,i)=>{
     const x=34+699*Math.floor(i/n),y=184+step*(i%n);
     g.fillStyle=i%2?'#10273a':'#0c2032';g.fillRect(x-7,y-step*.46,681,step*.92);
     text(x,y,e.name,22,i===events.length-1?mint:white,212);
     text(x+350,y,elapsed19(e.t),21,frost,128,true);
     text(x+488,y,kg(e.prop),21,white,127,true);
     text(x+665,y,e.detail,20,frost,164,true);
   });
   g.fillStyle='#133245';g.fillRect(0,726,1440,114);
   const rows=[['ELAPSED',elapsed19(time-m.departureT)],['BURNED',kg(m.departureProp-remaining)],['ABOARD',kg(remaining)],
     ['PEAK HEAT',Number.isFinite(peak)?Math.round(peak/1000)+' kW/m²':'—'],['17C SINK',last?.touched?last.sink.toFixed(2)+' m/s':'—']];
   rows.forEach(([head,v],i)=>{const x=42+i*283;text(x,758,head,20,mint);text(x,802,v,30,white,255);});
 }finally{g.restore();}
}
