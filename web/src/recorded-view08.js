// Retain only the most recent 30 s of positional movie data. Flight Film
// interpolates these observations. The 50 Hz black box remains authoritative.
import {Film, layout} from './cinema.js';
import {DT} from './core.js';
import {gearTrack12} from './recorder12-systems.js';
const capacity=752;
export class RecordedView08 {
 constructor(c){
   this.parts=layout(c);
   this.width=this.parts.reduce((v,p)=>v+p.names.length,0);
   this.buf=new Float64Array(capacity*this.width);
   this.reset();
 }
 reset(){this.next=this.count=0;this.last=NaN;}
 take(c,h,tick,terminal=false){
   if(!this.count||tick-this.last>=2||(terminal&&tick>this.last)){
     this.store(c,h,this.buf,this.next*this.width);
     this.next=(this.next+1)%capacity;this.count=Math.min(capacity,this.count+1);this.last=tick;
   }
 }
 store(c,h,buf,offset){
   for(const part of this.parts){
     const src=part.key==='pilot'?h:c[part.key];
     for(const name of part.names)buf[offset++]=src?.[name]??0;
   }
 }
 snapshot(c,h,last){
   if(this.count<1)return;
   const extra=this.last===last?0:1;
   const n=Math.min(751-extra,this.count);
   const data=new Float64Array(this.width*(n+extra));
   const pos=(capacity+this.next-n)%capacity;
   const len=Math.min(capacity-pos,n);
   data.set(this.buf.subarray(pos*this.width,(pos+len)*this.width));
   if(len<n)data.set(this.buf.subarray(0,(n-len)*this.width),len*this.width);
   if(extra)this.store(c,h,data,n*this.width);
   const parts=this.parts.map(({key,names})=>({key,names:[...names]}));
   return {data,width:this.width,parts,world:!!c.ringAir?.open};
 }
}
export function recordedFilm08(clip,core){
 const movie=clip?.movie;if(!movie||movie.world!==!!core.ringAir?.open)return null;
 const parts=layout(core),w=parts.reduce((total,p)=>total+p.names.length,0);
 if(movie.width!==w||!(movie.data instanceof Float64Array)||movie.data.length%w!==0||
   movie.data.length>751*w||movie.data.length<2*w||JSON.stringify(parts)!==JSON.stringify(movie.parts))return null;
 const marks=[],t0=movie.data[0];
 for(let i=0;i<movie.data.length;i+=w){
   const data=movie.data.subarray(i,i+w),t=data[0];
   if(!Number.isFinite(t)||Math.round(t/DT)<clip.first||Math.round(t/DT)>clip.last||
     i&&(t<=marks.at(-1).t||t-marks.at(-1).t>2*DT+.00001))return null;
   marks.push({at:t-t0,t,data});
 }
 if(Math.round(marks.at(-1).t/DT)!==clip.last)return null;
 const arrival=clip.events.findLast(e=>e.type==='Touchdown'&&e.tick*DT>=t0);
 const film=new Film(parts,marks,arrival?{kind:'land',t:arrival.tick*DT}:null,clip.cause==='Impact'?{t:marks.at(-1).t}:null,
   gearTrack12(clip,Math.round(t0/DT),clip.last));
 const separation=clip.separatedAt13??clip.events.find(e=>e.type==='Separation')?.tick;
 if(Number.isSafeInteger(separation))film.separatedAt13=separation*DT;
 return film;
}
