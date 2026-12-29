// First Footprints · observer-independent site drawing. The excursion owns
// every placement, contact, clock and kit count. No WebGL state to reset. MIT.
import * as THREE from 'three';
import {sites21,height21,KIT} from './moon21-world.js';
import {enamel21,ladder21,pallet21,rover21} from './moon-art21-kit.js';
import {cache21,build21,sample21} from './moon-art21-outpost.js';
import {shade21} from './moon-art21-shade.js';
import {terrain21} from './moon-art21-ground.js';
import {stones21} from './moon-art21-stones.js';
import {prints21,dust21} from './moon-art21-trace.js';
import {lightsMaterial,lightPoints} from './glow.js';

const shipPosition=[0,3,0], daylight=[-.71,.52,-.48];
const {cos,sin,atan2,abs,hypot,max,min}=Math;
const smooth=THREE.MathUtils.smoothstep;
const ids=Object.keys(KIT);

function locate(mesh,p,y=0,yaw=0){
  mesh.position.set(p.x,p.y??y,p.z);
  mesh.rotation.y=-(p.yaw??yaw);
}

function meters(mesh,charge,speed) {
  const g=mesh.geometry,ink=g.attributes.finish;
  const count=Math.ceil(charge*12),velocity=Math.round(min(1,abs(speed)/8)*12);
  if(!mesh.userData.base)mesh.userData.base=ink.array.slice();
  if(mesh.userData.count===count&&mesh.userData.speed===velocity)return;
  mesh.userData.count=count;
  mesh.userData.speed=velocity;
  const base=mesh.userData.base;
  for(let i=0;i<ink.count;i++){
    const bar=Math.floor(24*i/ink.count),on=bar<12?bar<velocity:bar-12<count;
    const gain=on?1:.049;
    ink.setXYZW(i,base[4*i]*gain,base[4*i+1]*gain,base[4*i+2]*gain,on?base[4*i+3]:0);
  }
  ink.needsUpdate=true;
}

function drive(rover,r,site,progress) {
  const {body,wheels,bars}=rover;
  body.position.set(r.x,r.y,r.z);
  const c=cos(r.yaw),s=sin(r.yaw);
  const at=(x,z)=>height21(r.x+c*x-s*z,r.z+s*x+c*z,site);
  const pitch=atan2(at(1,0)-at(-1,0),2);
  const bank=atan2(at(0,-.85)-at(0,.85),1.7);
  body.rotation.set(bank,-r.yaw,pitch,'YZX');
  const swing=.44+.56*progress;
  for(const tire of wheels){
    const p=tire.position;
    p.z=Math.sign(p.z)*.85*swing;
    const offset=(at(p.x,p.z)-r.y)-p.x*sin(pitch)+p.z*sin(bank)*cos(pitch);
    p.y=.4+offset/(cos(pitch)*cos(bank));
    tire.rotation.z=-(r.travel||0)/.4;
  }
  meters(bars,r.power,r.speed);
}

function lamps(parent) {
  const uTime={value:0};
  const material=lightsMaterial({uTime,uPixelRatio:{value:1},uDaylight:{value:1}});
  const points=lightPoints([
    {p:[0,0,0],c:[3,1.07,.14],size:4,blink:[2.7,0,.87]},
    {p:[0,0,0],c:[.49,3,2.65],size:7,blink:[2.16,0,.4]},
    ...Array.from({length:4},()=>({p:[0,0,0],c:[2.4,1,.26],size:3})),
  ],material);
  points.name='Survey lights';
  parent.add(points);
  const p=points.geometry.attributes.position;
  function update(s,cache,samples) {
    uTime.value=s.elapsed;
    p.setXYZ(0,cache.position.x-.47,2.955,cache.position.z-.127);
    const b=s.builds.find(o=>o.id==='beacon');
    p.setXYZ(1,b?.x??0,b?b.y+2.576:-100,b?.z??0);
    for(let i=0;i<samples.length;i++){
      const {x,y,z}=samples[i].body.position;
      p.setXYZ(2+i,x,samples[i].flag.visible?y+.59:-100,z+.352);
    }
    p.needsUpdate=true;
  }
  return {points,update};
}

export class MoonArt21 {
  constructor(){
    this.group=new THREE.Group();
    this.group.name='First Footprints';
    this.sun=new THREE.Vector3();
    this.site=null;
  }
  make(site){
    const group=this.group, layout=sites21(site);
    this.site=site;
    this.shade=shade21();
    this.ground=terrain21(group,site,this.shade.texture,this.shade.vehicle,this.sun);
    const material=enamel21(this.ground.paint);
    this.stones=stones21(group,site,this.sun);
    this.prints=prints21(group,this.ground);
    this.dust=dust21(group,this.ground);
    this.lamps=lamps(group);
    this.ladder=ladder21(material);
    locate(this.ladder,layout.ladder);
    this.cache=cache21(material);
    locate(this.cache.body,layout.cache,0,Math.atan2(5,-6));
    this.pallet=pallet21(material);
    locate(this.pallet,layout.garage);
    this.rover=rover21(material);
    group.add(this.ladder,this.cache.body,this.pallet,this.rover.body);
    this.samples=layout.rocks.map(rock=>{
      const object=sample21(material);
      locate(object.body,rock,height21(rock.x,rock.z,site));
      object.id=rock.id;
      group.add(object.body);
      return object;
    });
    this.structures=ids.map(id=>{
      const obj=build21(id,material);
      group.add(obj);
      return obj;
    });
    this.previous=null;
    this.replay=false;
  }
  update(s,time,options={}){
    const ray=options.sun??daylight;
    if(ray.isVector3)this.sun.copy(ray);else this.sun.fromArray(ray);
    if(this.sun.y<=0)this.sun.fromArray(daylight);
    this.sun.normalize();
    if(this.site!==s.site){
      if(this.site)this.dispose();
      this.make(s.site);
    }
    const eye=options.eye??[s.x,s.y+1.68,s.z];
    const replay=!!options.replay;
    const changed=this.ground.update(s,eye.isVector3?eye.toArray():eye,this.sun,options.occupied23);
    if(changed)this.stones.adjust(this.ground.y);
    const p=this.previous;
    const seek=!p||s.elapsed<p.t||hypot(s.x-p.x,s.z-p.z)>2;
    this.previous={t:s.elapsed,x:s.x,z:s.z};
    this.replay=replay;
    const origin=options.ship??shipPosition;
    const [x,y,z]=origin.isVector3?origin.toArray():origin;
    this.ground.aircraft.set(x,y,z,options.pitch??0);
    this.ground.aircraftPresent.value=options.vacant?0:1;
    this.ground.attitude.set(options.yaw??0,options.roll??0);
    this.ladder.visible=!replay&&!options.vacant;
    const open=s.grounded&&s.mode==='walk'&&Math.abs(s.x-10)<.46&&s.z> -4.1&&s.z< -2.2;
    this.ladder.children[0].position.x=open?-1.06*smooth(s.y,.25,1.51):0;
    this.prints.update(s.tracks,changed,seek);
    this.dust.update(s,seek,!!(options.low||options.immersive),options);
    this.pallet.visible=!s.rover;
    this.rover.body.visible=!!s.rover;
    // Deployment motions follow the recorded notice clock. A restored
    // installation or another visit starts at its completed size.
    const progress=id=>s.note===id?smooth(s.elapsed-s.noticeUntil+3.5,0,1.12):1;
    if(s.rover){
      drive(this.rover,s.rover,s.site,progress('deploy'));
      this.shade.roll(this.sun,this.rover);
    }
    this.cache.bars.visible=s.inspected&&s.builds.length<4;
    this.cache.bars.geometry.setDrawRange(0,36*(4-s.builds.length));
    for(const sample of this.samples)sample.flag.visible=!s.picked.includes(sample.id);
    for(const m of this.structures){
      const b=s.builds.find(v=>v.id===m.name);
      m.visible=!!b;
      if(b){
        locate(m,b);
        m.scale.y=1;
      }
    }
    let casters=this.structures;
    const i=casters.findIndex(o=>o.name==='habitat'),proxy=options.shadow23;
    if(i>=0){
      if(proxy!==this.lastProxy23)this.ground.plots[i].w=0;
      this.lastProxy23=proxy;
      if(proxy){
        const orig=casters[i];
        proxy.position.copy(orig.position);proxy.rotation.copy(orig.rotation);
        proxy.visible=orig.visible;casters=casters.slice();casters[i]=proxy
      }
    }
    this.shade.update(this.sun,this.ladder,this.cache.body,this.pallet,this.ground.plots,casters);
    for(const m of this.structures)if(m.visible)m.scale.y=.18+.82*progress(m.name);
    this.lamps.update(s,this.cache.body,this.samples);
    this.group.visible=s.mode!=='boarded';
  }
  dispose(){
    if(!this.site)return;
    const release=new Set();
    this.group.traverse(obj=>{
      if(obj.geometry)release.add(obj.geometry);
      if(obj.material)release.add(obj.material);
      if(obj.material?.map)release.add(obj.material.map);
    });
    for(const item of release)item.dispose();
    this.shade.texture.dispose();
    this.shade.vehicle.dispose();
    this.ground.release();
    this.group.clear();
    for(const key of ['ground','shade','stones','prints','dust','lamps','ladder',
      'pallet','rover','cache','samples','structures','previous'])this[key]=null;
    this.site=null;
  }
}
