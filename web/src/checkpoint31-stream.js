// Web 31. Only public flight commands can cross the archive boundary.
// Each event starts with twice the accepted step count. Even events belong
// to that observation, odd ones are inputs after it and before the next.
// No heap addresses, dynamic function names or serialized native state.
const ops={
 controls:9,bank_step:0,step:1,auto:1,sas:1,guard:1,fd:1,fd_goal:1,hover:1,
 form_mode:2,tv:1,hands:1,wind:2,ring_wind:2,world:1,sky_set_epoch:1,
 autoland_waveoff:0,autoland_manner:1,autoland_depart:0,autoland_pad:1,undock:0,
 boom_ear:4,boom_ear_off:1,boom_air:1,stones:4,nerve:1,rdv_price:1,
 return_disturb:4,systems_enable:1,systems_action:2,touchdown17_enable:1,
 service17:1,lunar19_begin:0,lunar19_forfeit:0,lunar19_return:15,
 escape13:0,cell_blocked13:4,abandoned_hit13:1,hull25_begin:2,hull25_work:9,
 wave:1,job:1
};
export const calls=Object.keys(ops);
export const names=['pitch','roll','yaw','throttle','tx','ty','tz','gear','brake'];
export const key=name=>calls.indexOf(name);
const controls=key('controls'),bank=key('bank_step'),batch=key('step'),job=key('job');
export const maxSteps=2160000, maxBytes=24*1024*1024;
const maxEvents=1500000;
const short=[0,1,-1,.5,-0];
export const tick=x=>Number.isSafeInteger(x)&&x>=0&&x<=0x7fffffff;
export const check=(ok,why='invalid')=>{if(!ok)throw Error(why)};
export const hand=h=>({pitch:h[0],roll:h[1],yaw:h[2],throttle:h[3],tx:h[4],ty:h[5],tz:h[6],gear:!!h[7],brake:h[8]});
export const equal=(a,b)=>a&&a.length===b.length&&b.every((x,i)=>Object.is(x,a[i]));
const code=x=>x===0?Object.is(x,-0)?4:0:x===1?1:x===-1?2:x===.5?3:5;
const numeric=x=>Number.isFinite(x)&&Math.abs(x)<=1e17;
const valid=(op,x)=>{
 check(calls[op]&&x.every(numeric));
 if(op===controls){
  check(x.length===9&&x.slice(0,7).every(v=>Math.abs(v)<=4)&&(x[7]===0||x[7]===1)&&Math.abs(x[8])<=4)
 }else if(op===job){
  check(tick(x[0])&&x[0]<=12&&x.length===1+9*x[0])
 }else{
  check(x.length===ops[calls[op]]);
  if(op===batch)check(tick(x[0])&&x[0]<=maxSteps);
 }
};
export class CommandStream31{
 constructor(bytes) {
  this.length=bytes?.byteLength||0;
  this.array=new Uint8Array(Math.max(this.length,512));
  if(bytes)this.array.set(bytes);
  this.view=new DataView(this.array.buffer);
 }
 add(stamp,op,args){
  valid(op,args);
  const needed=this.length+9+8*args.length;
  check(needed<=maxBytes,'full');
  if(needed>this.array.length){
   const b=new Uint8Array(Math.min(maxBytes,Math.max(needed,this.array.length*2)));
   b.set(this.array);this.array=b;this.view=new DataView(b.buffer);
  }
  let p=this.length;
  const d=this.view;
  d.setUint32(p,stamp,true);p+=4;
  d.setUint8(p++,op);
  if(op===controls){
   const at=p;p+=4;let mask=0;
   for(let i=0;i<9;i++){
    const v=args[i],c=code(v);mask|=c<<(3*i);
    if(c===5){d.setFloat64(p,v,true);p+=8}
   }
   d.setUint32(at,mask,true);
  }else{
   for(const v of args){d.setFloat64(p,v,true);p+=8}
  }
  this.length=p;
 }
 settle(offset,stamp){
  const d=this.view;
  for(let p=offset;p<this.length;){
   const q=event(d,p);
   check(q.stamp===stamp+1);
   d.setUint32(p,stamp,true);p=q.end;
  }
 }
}
export function event(d,p) {
 const stamp=d.getUint32(p,true);p+=4;
 const op=d.getUint8(p++),x=[];
 check(op<calls.length);
 if(op===controls){
  let bits=d.getUint32(p,true);p+=4;
  for(let i=0;i<9;i++,bits>>>=3){
   const c=bits&7;
   if(c===5){x.push(d.getFloat64(p,true));p+=8}
   else x.push(short[c]);
  }
  check(bits===0)
 }else{
  let n=ops[calls[op]];
  if(op===job){const count=d.getFloat64(p,true);check(tick(count)&&count<=12);n+=9*count}
  for(let i=0;i<n;i++){x.push(d.getFloat64(p,true));p+=8}
 }
 valid(op,x);
 return {stamp,op,x,end:p}
}
// Integrity check against accidental truncation or corruption. Replay
// independently verifies the actual native state at every offered tick.
const scalar=new DataView(new ArrayBuffer(8));
export function sum(t){
 let h=2166136261;
 const word=v=>{h=Math.imul(h^v,16777619)};
 const num=v=>{scalar.setFloat64(0,v,true);word(scalar.getUint32(0,true));word(scalar.getUint32(4,true))};
 for(const key of [t.engine])for(let i=0;i<key.length;i++)word(key.charCodeAt(i));
 for(const n of [t.v,t.first,t.last,t.base,t.seed.length,...t.seed,t.data.length,t.proof.length])num(n);
 for(let i=0;i<t.data.length;i++)word(t.data[i]);
 for(let i=0;i<t.proof.length;i++)word(t.proof[i]);
 return h>>>0;
}
const indexes=new WeakMap();
export function inspect(t){
 check(t&&t.v===31&&typeof t.engine==='string'&&t.engine.length<96&&
  tick(t.first)&&tick(t.last)&&t.last>=t.first&&t.last-t.first<=maxSteps&&
  tick(t.base)&&t.base+t.last-t.first<=maxSteps&&
  t.data instanceof Uint8Array&&t.data.byteLength<=maxBytes&&
  t.proof instanceof Uint32Array&&t.proof.length===2*(t.last-t.first+1)&&
  Array.isArray(t.seed)&&t.seed.length===20&&t.seed.every(numeric));
 const [a,b,c,sky,world,scene,time,dt,alt,speed,fuel]=t.seed;
 check(Math.abs(a)<=90&&Math.abs(b)<=720&&Math.abs(c)<=720&&sky>=2415000&&sky<2490000&&
  (world===0||world===1)&&Number.isInteger(scene)&&scene>=-2&&scene<=16&&
  tick(time)&&dt>=2415000&&dt<2490000&&Math.abs(alt)<1e9&&speed>=0&&speed<1e6&&fuel>=0&&fuel<=30000);
 valid(controls,t.seed.slice(11));
 check(t.sum===sum(t),'checksum');
 const d=new DataView(t.data.buffer,t.data.byteOffset,t.data.byteLength);
 let p=0,prev=0,seen=0,next=0;const axes=[],banks=[];
 const limit=2*(t.base+t.last-t.first);
 while(p<d.byteLength){
  const q=event(d,p);
  check(q.stamp>=prev&&q.stamp>=next&&q.stamp<=limit&&++seen<=maxEvents);
  if(q.op===controls)axes.push(p);
  if(q.op===bank||q.op===batch&&q.x[0]>0){
   check((q.stamp&1)===1);
   next=q.stamp-1+2*(q.op===bank?1:q.x[0]);
   check(next<=limit);
   if(q.op===bank)banks.push(next);
   else check(next<=t.base*2);
  }
  prev=q.stamp;p=q.end;
 }
 const index={d,axes:new Uint32Array(axes),banks:new Uint32Array(banks)};
 indexes.set(t,index);
 return index;
}
function floor(a,key,value){
 let lo=0,hi=a.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(key(a[mid])<=value)lo=mid+1;else hi=mid}
 return lo-1
}
export function controls31(t,n){
 try{
  if(!tick(n)||n<t.first||n>t.last)return null;
  const {d,axes,banks}=indexes.get(t)||inspect(t);
  const v=2*(n-t.first+t.base);
  const at=floor(axes,p=>d.getUint32(p,true),v);
  const h=hand(at===-1?t.seed.slice(11):event(d,axes[at]).x);
  h.bank=banks[floor(banks,x=>x,v)]===v;
  return h
 }catch{return null}
}
