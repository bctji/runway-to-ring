// A snapshot belongs to one celestial site. No pilot-supplied data can write a native flight receipt.
// Use a single atomic value per site. Check identity before overwriting another open tab. MIT.
import {snapshot21,restore21} from './moon21.js';
const prefix='runway-to-ring.lunar.site.v21.',format='runway-to-ring/survey-21',limit=400000;
const validSite=s=>s==='near'||s==='far';
export function encode21(s){
 const body=snapshot21(s);
 if(!validSite(s.site)||!body||!restore21(body))throw Error('Invalid survey');
 const text=JSON.stringify({format,site:s.site,body});
 if(text.length>limit)throw Error('Oversize survey');
 return text
}
export function decode21(text,site){
 if(!validSite(site)||typeof text!=='string'||text.length>limit)return null;
 try{
  const doc=JSON.parse(text);
  if(doc?.format!==format||doc.site!==site||doc.body?.site!==site)return null;
  return restore21(doc.body)||null;
 }catch{return null}
}
export class Sites21{
 constructor(get=()=>globalThis.localStorage,scope="flight"){this.key=prefix+scope+".";this.get=get;this.known=new Map();this.ram=new Map();this.blocked=new Set();this.dirty=new Set()}
 read(site){
  if(!validSite(site))return null;
  try{
   const raw=this.get().getItem(this.key+site);
   if(this.dirty.has(site)){
    if(raw!==this.known.get(site))this.blocked.add(site);
    return decode21(this.ram.get(site),site)
   }
   this.known.set(site,raw);
   if(raw!==null&&!decode21(raw,site)){this.blocked.add(site);return decode21(this.ram.get(site),site)}
   this.blocked.delete(site);
   if(raw)this.ram.set(site,raw);else this.ram.delete(site)
  }catch{this.blocked.add(site)}
  return decode21(this.ram.get(site),site)
 }
 write(s){
  try{
   const raw=encode21(s),site=s.site;
   this.ram.set(site,raw);this.dirty.add(site);
   if(this.blocked.has(site)||!this.known.has(site))return false;
   const storage=this.get(),name=this.key+site;
   if(storage.getItem(name)!==this.known.get(site)){this.blocked.add(site);return false}
   storage.setItem(name,raw);
   this.known.set(site,raw);this.dirty.delete(site);return true;
  }catch{return false}
 }
}
