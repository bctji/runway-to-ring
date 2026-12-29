// A photo owns observations of local traffic, never slots, route cursors,
// flight permissions or inventory. The drawing pools are the original ones.
import {between29,exact29,vector29} from './memory29-world-record.js';
import {line26} from './line26.js';
import {journey26,ride26,stops26} from './line26-plan.js';
import {journey} from './transit-plan.js';
import {RingCar} from './transit-view.js';
import {DISTRICTS} from './districts.js';
import {BoosterView18} from './booster-view18.js';

const numeric=['id','livery','h','agl','heading','gear','bank','pitch','speed'];
const airKeys=[...numeric,'e','n'],shipKeys=[...numeric,'s','c','pad','work','thrust','nozzle'];
const freightKeys=['s','c','h','tiltS','tiltC','gear','thrust','payload','link','flow','clock','airDensity','clearance'];
const numbers=(keys,row)=>keys.map(key=>row[key]??0);
const fields=(keys,row)=>Object.fromEntries(keys.map((k,i)=>[k,row[i]]));
function actor(keys,a){
  return {kind:a.kind,phase:a.phase,data:numbers(keys,a)}
}
function validActor(a,ring){
  const kinds=ring?['cargo','transfer']:['jet','regional','heavy'];
  if(!exact29(a,['kind','phase','data'])||!kinds.includes(a.kind)||
    typeof a.phase!=='string'||!/^[a-z -]{1,32}$/.test(a.phase)||
    !vector29(a.data,ring?shipKeys.length:airKeys.length,1e6))return false;
  const [id,livery,,,,gear]=a.data;
  return Number.isInteger(id)&&(ring?[8,31].includes(id):id>=1501&&id<=1510)&&
    Number.isInteger(livery)&&between29(livery,0,5)&&between29(gear,0,1)
}
function cargo(q){
  return {kind:q.kind,data:numbers(freightKeys,q),damage:!!q.damage,contact:q.contact?.time??null,
    clouds:[q.surface?.waterCloud??0,q.surface?.dustCloud??0]}
}
function validCargo(q){
  if(!exact29(q,['kind','data','damage','contact','clouds'])||!['tanker','cargo'].includes(q.kind)||
     typeof q.damage!=='boolean'||!vector29(q.data,freightKeys.length,1e9)||
     !vector29(q.clouds,2,1e5)||!(q.contact===null||between29(q.contact,0,1e9)))return false;
  const a=fields(freightKeys,q.data);
  return Math.hypot(a.tiltS,a.tiltC)<Math.PI/2&&between29(a.gear,0,1)&&between29(a.thrust,0,1.001)
}
function unload(q){
  return {...fields(freightKeys,q.data),kind:q.kind,damage:q.damage,visible:true,
    contact:q.contact===null?null:{time:q.contact},surface:{waterCloud:q.clouds[0],dustCloud:q.clouds[1]}}
}

function lineState(){
  const m=line26.trip;
  return {cars:stops26.map(s=>line26.cars[s.id]),
    trip:m?[m.from.id,m.to.id,m.duration-line26.pose.remaining,!!m.held]:null}
}
function toService(line){
  if(!exact29(line,['cars','trip'])||!vector29(line.cars,stops26.length)||
     [...line.cars].sort().some((v,i)=>v!==i))return null;
  const cars=Object.fromEntries(stops26.map((s,i)=>[s.id,line.cars[i]]));
  if(line.trip===null)return {cars,active:false};
  if(!Array.isArray(line.trip)||line.trip.length!==4)return null;
  const [from,to,t,held]=line.trip;
  if(typeof from!=='string'||typeof to!=='string'||typeof held!=='boolean')return null;
  const m=journey26(from,to);
  if(!m||!between29(t,-1e-6,m.duration+.001))return null;
  return {cars,active:true,trip:{...m,car:cars[from],empty:cars[to],held},
    pose:ride26(m,t),counter:ride26(m,t,true)}
}
function expressTrip(q){
  if(!Array.isArray(q)||q.length!==4||!between29(q[2],0,Math.PI*1e4+.01)||!between29(q[3],-500,500))return null;
  const from=DISTRICTS.find(d=>d.id===q[0]);
  return from&&journey(from.s,q[1])
}

export function validTraffic29(q){
  const list=(a,n,check,key)=>Array.isArray(a)&&a.length<=n&&Object.keys(a).length===a.length&&
    a.every(check)&&new Set(a.map(key)).size===a.length;
  return exact29(q,['enabled','air','ships','freight','line','express'])&&typeof q.enabled==='boolean'&&
    list(q.air,10,a=>validActor(a,false),a=>a.data[0])&&list(q.ships,2,a=>validActor(a,true),a=>a.data[0])&&
    list(q.freight,2,validCargo,a=>a.kind)&&!!toService(q.line)&&(q.express===null||!!expressTrip(q.express))
}

export function traffic29(ctx,frame,eye,walk){
  const f=ctx.traffic15,{s,deck}=ctx.core,t=s.t;
  const enabled=!!f?.enabled;
  const dfw=enabled&&frame==='earth'&&Math.hypot(...eye)<36000;
  const ring=enabled&&frame==='ring'&&Math.hypot(...eye)<18000;
  const express=walk&&ctx.walk?.ringLine?.trip;
  // preview() works on copies. It never accepts a clearance.
  const air=dfw?(f.et===t?f.air:f.airport.preview(t,s)):[];
  const ships=ring?(f.rt===t?f.ships:f.station.preview(t,deck,s)):[];
  return {enabled,air:air.map(a=>actor(airKeys,a)),ships:ships.map(a=>actor(shipKeys,a)),
    freight:ring&&f.freight?.enabled?f.freight.actors.filter(q=>q.visible).map(cargo):[],
    line:lineState(),express:express?[express.from.id,express.to.id,walk.o.s,walk.o.c]:null}
}

// The original pool can draw at a supplied timestamp with no sampling when
// both observation stamps match. Pin traffic to the shutter while the
// aircraft's independently recorded marked interval plays.
export class WorldTraffic29{
  constructor(ctx,q,boosterView=null){
    this.ctx=ctx;
    this.service=toService(q.line);
    this.state=q;
    this.fleet=Object.create(ctx.traffic15||null);
    const f=this.fleet;
    f.enabled=q.enabled;
    f.air=q.air.map(a=>({...fields(airKeys,a.data),kind:a.kind,phase:a.phase,callsign:String(a.data[0])}));
    f.ships=q.ships.map(a=>({...fields(shipKeys,a.data),kind:a.kind,phase:a.phase,callsign:String(a.data[0])}));
    this.freight=q.freight.map(unload);
    if(f.freight?.enabled||this.freight.length||boosterView){
      this.ownView=!boosterView&&!f.freight?.view;
      this.boosters=boosterView??f.freight?.view??new BoosterView18();
      f.freight={view:this.boosters,draw:(frame,parent,eye)=>
        this.boosters.draw(parent,this.freight,eye,frame.quality?.craft?.detail??1)}
    }else f.freight=null;
    // A remote observer at Gateway sees local traffic even when the
    // current aircraft is still on Earth. Do not move that aircraft.
    if(ctx.traffic15)f.draw=(frame,day,film)=>{
      ctx.traffic15.draw.call(f,frame,day,film);
      const {s,ring}=frame;
      if(f.enabled&&ring.group.visible&&s.ringRange>=18000&&frame.core.ringAir.open&&
         ring.group.position.length()<18000){
        const eye=ring.group.position.clone().negate().applyQuaternion(ring.group.quaternion.clone().invert());
        f.drawStation(frame,ring.spin,eye.toArray())
      }
    }
  }
  present(then,t,path=null){
    const {ctx,fleet:f,state:q}=this,rail=ctx.ring.open?.line26;
    this.boosters?.hide();
    if(rail&&then){
      rail.service=this.service;
      const service=this.service,m=service.trip;
      if(m){
        const time=path?.ride??q.line.trip[2];
        m.held=path?.held??q.line.trip[3];
        service.pose=ride26(m,time);
        service.counter=ride26(m,time,true)
      }
    }
    if(q.express){
      if(!this.car){
        this.car=new RingCar({ctx26:ctx,stage:{scene:ctx.ring.spin}},expressTrip(q.express));
      }
      const s=path?.o.s??q.express[2],c=path?.o.c??q.express[3];
      this.car.place({s,c,theta:s/5000});
      this.car.group.visible=then
    }
    f.rt=f.et=t;
    return f
  }
  dispose(){
    this.car?.dispose();
    if(this.ownView)this.boosters?.dispose()
  }
}
