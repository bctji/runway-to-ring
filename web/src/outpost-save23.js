// A single atomic row holds the surveyed world, its plant and one location.
// The parts are individually validated and their ownership is checked again.
// The previous survey format is a one-way import. It is never overwritten. MIT.
import {create21,restore21,snapshot21} from './moon21.js';
import {decode21} from './site-save21.js';
import {occupy23,distance,barrier,BOOT} from './moon21-world.js';
import {create23,restore23,snapshot23,act23} from './hab23.js';
import {walk23,transit23} from './quarters23-walk.js';
import {yard23,solids23,clear23} from './yard23.js';
const fmt='runway-to-ring/homestead-one-23',limit=500000;
const valid=site=>site==='near'||site==='far';
const close=(a,b)=>Math.abs(a-b)<1e-6;
const plain=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const plant=s=>s.builds.some(b=>b.id==='habitat')?create23({site:s.site}):null;
export function fresh23(site,prior,continuePractice=false,sameStop=false){
 if(!valid(site)||prior&&prior.s.site!==site)throw new RangeError('Mismatched site');
 if(continuePractice&&prior&&prior.s.mode!=='boarded'&&prior.s.elapsed<prior.s.limit)return prior;
 const s=create21(site,prior?.s),h=prior?.h?snapshot23(prior.h):plant(s);
 if(h){
   // A later expedition cannot inherit a second occupied chamber. Resolve
   // the old occupant's emergency departure before the next arrival.
   if(h.where!=='outside')act23(h,'escape');
   occupy23(s,solids23(yard23(s),h));
 }
 if(sameStop&&prior)for(const k of ['oxygen','power','prop','heat'])s[k]=prior.s[k];
 return {s,h,feet:null}
}
function validPose(p,h){
 if(!h||h.where==='outside')return p===null;
 if(!plain(p,['x','z','yaw'])||![p.x,p.z,p.yaw].every(Number.isFinite)||Math.abs(p.yaw)>4*Math.PI)return false;
 const q=h.where==='lock'?transit23(h):walk23(p,0,0,h);
 return close(p.x,q.x)&&close(p.z,q.z)
}
export function decode23(raw,site){
 if(!valid(site)||typeof raw!=='string'||raw.length>limit)return null;
 try{
   const v=JSON.parse(raw);
   if(v?.format!==fmt){
     const s=decode21(raw,site);
     return s?{s,h:plant(s),feet:null}:null
   }
   if(!plain(v,['format','site','survey','plant','feet'])||v.site!==site||v.survey?.site!==site||
       !Array.isArray(v.survey.builds)||v.survey.builds.length>4)return null;
   const u=v.survey,h=v.plant===null?null:restore23(v.plant);
   if(!h&&v.plant!==null||!!h!==u.builds.some(b=>b.id==='habitat')||!validPose(v.feet,h))return null;
   if(h){
     if(h.site!==site||!h.solar||!h.beacon||!h.science)return null;
     if(!u.builds.every(b=>[b.x,b.y,b.z,b.yaw].every(Number.isFinite)&&Math.hypot(b.x,b.z)<=600))return null;
     const y=yard23(u);
     if(!y||h.cargo.id>y.pads.length)return null;
     if(h.expanded||h.work==='expand'){
       const empty={...u,rover:null,x:0,z:0};
       if(!clear23(empty,y,h).annex)return null;
     }
     occupy23(u,solids23(y,h));
     if(h.where!=='outside'&&(u.mode!=='walk'||!u.grounded||distance(u,y.door)>.001||
         u.vx||u.vy||u.vz||barrier(u,u.x,u.z,BOOT)>u.y))return null;
   }
   const s=restore21(u);
   return s?{s,h,feet:v.feet}:null
 }catch{return null}
}
export function encode23(w){
 const raw=JSON.stringify({format:fmt,site:w.s.site,survey:snapshot21(w.s),plant:w.h?snapshot23(w.h):null,feet:w.feet});
 if(!decode23(raw,w.s.site))throw new Error('Invalid outpost record');
 return raw
}
export class Sites23{
 constructor(get=()=>globalThis.localStorage,scope='flight'){
   if(!['flight','practice','workshop'].includes(scope))throw new RangeError('Unknown survey');
   this.key='runway-to-ring.lunar.site.v23.'+scope+'.';
   this.old='runway-to-ring.lunar.site.v21.'+scope+'.';
   this.get=get;this.known=new Map();this.ram=new Map();this.blocked=new Set();this.dirty=new Set()
 }
 // Landing forecasts may inspect the latest site without acquiring a
 // write generation. A later landing still has to obtain its own visit.
 peek(site){
   if(!valid(site))return null;
   if(this.dirty.has(site))return decode23(this.ram.get(site),site);
   try{
     const db=this.get();
     const raw=db.getItem(this.key+site)??(this.old.includes('.workshop.')?null:db.getItem(this.old+site));
     return decode23(raw,site)
   }catch{return decode23(this.ram.get(site),site)}
 }
 read(site){
   if(!valid(site))return null;
   try{
     const db=this.get(),raw=db.getItem(this.key+site);
     if(this.dirty.has(site)){
       if(raw!==this.known.get(site))this.blocked.add(site);
       return decode23(this.ram.get(site),site)
     }
     this.known.set(site,raw);
     const inherited=raw??(this.old.includes('.workshop.')?null:db.getItem(this.old+site));
     if(inherited===null){
       this.ram.delete(site);this.blocked.delete(site);return null
     }
     const record=decode23(inherited,site);
     if(record){this.ram.set(site,inherited);this.blocked.delete(site);return record}
     this.blocked.add(site)
   }catch{this.blocked.add(site)}
   return decode23(this.ram.get(site),site)
 }
 write(w){
   try{
     const raw=encode23(w),site=w.s.site;
     this.ram.set(site,raw);this.dirty.add(site);
     if(this.blocked.has(site)||!this.known.has(site))return false;
     const db=this.get(),key=this.key+site;
     if(db.getItem(key)!==this.known.get(site)){this.blocked.add(site);return false}
     db.setItem(key,raw);this.known.set(site,raw);this.dirty.delete(site);
     return true
   }catch{return false}
 }
}
