// Relief impressions use local metres and bearings from the suit and tyre
// contacts. Dust is a finite pool of free-flight grains, with no air drag. MIT.
import * as THREE from 'three';
import {drawing} from './selenography19-paint.js';
import {G} from './moon21-world.js';

function tread21(){
  // Boot sole on the left, paired chevron tyre lugs on the right.
  const w=128,h=256,bytes=new Uint8Array(2*w*h*4),rand=drawing(21534);
  for(let j=0;j<h;j++)for(let i=0;i<2*w;i++){
    const wheel=i>=w;
    const u=(i%w+.5)/w*2-1,v=(j+.5)/h*2-1;
    const r=Math.abs(u), edge=wheel?r-.932:
        Math.hypot(Math.max(0,r-.362),Math.max(0,Math.abs(v)-.547)*1.93)
        -.523+.083*Math.sin(7*v+u*1.3);
    const pattern=wheel?Math.cos(v*3*Math.PI-3.15*r):
        Math.cos(v*11.6*Math.PI+1.41*r);
    const channel=wheel?r>.709&&r<.782:Math.abs(v+.313)<.047;
    const rim=edge>-.116;
    const value=edge>-.04?(edge>0?220:26):rim||channel?25:pattern>.125?146:45;
    const lum=value*(.71+.39*rand()),k=(i+j*2*w)*4;
    bytes[k]=lum;bytes[k+1]=lum;bytes[k+2]=lum;
    bytes[k+3]=Math.round((edge<.045?.9:0)*(1-THREE.MathUtils.smoothstep(edge,-.025,.054))*226);
  }
  const map=new THREE.DataTexture(bytes,2*w,h);
  map.colorSpace=THREE.SRGBColorSpace;
  map.generateMipmaps=true;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.anisotropy=4;map.needsUpdate=true;
  return map;
}

export function prints21(parent,ground) {
  const geometry=new THREE.BufferGeometry();
  const position=new THREE.BufferAttribute(new Float32Array(320*4*3),3);
  const uv=new THREE.BufferAttribute(new Float32Array(320*4*2),2);
  const index=[];
  for(let i=0;i<320*4;i+=4)index.push(i,i+1,i+2,i+1,i+3,i+2);
  geometry.setIndex(index);
  geometry.setAttribute('position',position.setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv',uv.setUsage(THREE.DynamicDrawUsage));
  geometry.setDrawRange(0,0);
  const material=new THREE.MeshBasicMaterial({map:tread21(),transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Boot and wheel impressions';
  mesh.frustumCulled=false;
  parent.add(mesh);
  let last=null,count=-1;
  function update(tracks,terrainChanged,seek){
    const mark=tracks.at(-1);
    if(!terrainChanged&&!seek&&last===mark&&count===tracks.length)return;
    last=mark;
    count=tracks.length;
    let i=0;
    for(const t of tracks){
      const wheel=t.id==='wheel', c=Math.cos(t.yaw),s=Math.sin(t.yaw);
      for(let j=0;j<4;j++){
        const a=j>>1,b=j&1;
        const u=(2*a-1)*(wheel?.235:.211),v=(2*b-1)*(wheel?.163:.105);
        const x=t.x+u*c-v*s,z=t.z+u*s+v*c;
        position.setXYZ(i,x,ground.y(x,z)+.006,z);
        uv.setXY(i++,(+wheel+(t.id==='left'?1-b:b))*.5,a);
      }
    }
    geometry.setDrawRange(0,6*count);
    mesh.visible=count>0;
    uv.needsUpdate=position.needsUpdate=true;
  }
  return {mesh,update};
}

export function dust21(parent,ground) {
  const max=432,geometry=new THREE.BufferGeometry();
  const position=new THREE.BufferAttribute(new Float32Array(6*max),3);
  const color=new THREE.BufferAttribute(new Float32Array(8*max),4);
  geometry.setAttribute('position',position.setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',color.setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.LineBasicMaterial({transparent:true,vertexColors:true,depthWrite:false});
  const mesh=new THREE.LineSegments(geometry,material);
  mesh.name='Ballistic spindrift';
  mesh.frustumCulled=false;
  parent.add(mesh);
  const grains=Array.from({length:max},()=>({alive:false}));
  let cursor=0, previous=-1;
  function update(s,seek,low,options){
    const time=s.elapsed, rover=s.mode==='rover', speed=Math.hypot(s.vx,s.vz);
    const gap=Math.max(0,s.y-ground.y(s.x,s.z));
    const jet=s.mode==='jet'&&s.thrust>0&&gap<3;
    // Discard any motion from a different branch or prior playback.
    if(seek||time-previous>.4){
      for(const g of grains)g.alive=false;
      previous=time;
    }
    const first=Math.floor(previous*30)+1, end=Math.floor(time*30);
    if(jet||(gap<.125&&speed>.15&&s.grounded))for(let frame=first;frame<=end;frame++){
      const rand=drawing((frame*938119)>>>0);
      const amount=jet?4+12*s.thrust:rover?Math.min(10,1+speed*1.25):Math.min(4,speed);
      for(let i=0;i<amount*(low?.6:1);i++){
        const g=grains[cursor++%max];
        const radius=jet?.11+gap*.27:0, theta=rand()*Math.PI*2;
        const side=(i%2?1:-1)*(rover?.85:.12), f=rover?-Math.sign(s.rover.speed):0;
        const c=Math.cos(s.yaw),u=Math.sin(s.yaw), delay=time-frame/30;
        g.x=s.x-s.vx*delay+f*c-side*u+radius*Math.cos(theta);
        g.z=s.z-s.vz*delay+f*u+side*c+radius*Math.sin(theta);
        g.y=ground.y(g.x,g.z)+.018;
        const radial=(.27+rand())*(jet?4.7:rover?1.47:.53);
        g.vx=radial*Math.cos(theta)-(jet?0:s.vx*.19);
        g.vz=radial*Math.sin(theta)-(jet?0:s.vz*.19);
        g.vy=(.26+rand())*(jet?.71:rover?.68:.44);
        g.at=frame/30;g.alive=true;
      }
    }
    // A private replay replaces the parked model. Its three impingement
    // fans are drawing only. Grains retain their launch position and drift
    // ballistically after cutoff. There is no extra suit or engine input.
    const ship=ground.aircraft;
    if(options.replay&&options.plume>0&&ship.y<24){
      const angle=ship.w, c=Math.cos(angle), u=Math.sin(angle);
      const nozzle=options.nozzle??Math.PI/2;
      const fade=1-THREE.MathUtils.smoothstep(ship.y,3,24);
      const density=fade*Math.min(1,options.plume*10);
      for(let frame=first;frame<=end;frame++){
        const rand=drawing((frame*3177191)>>>0);
        for(let i=0;i<Math.round((low?8:13)*density);i++){
          const g=grains[cursor++%max];
          const j=i%3, x=j?-16.5:6.48, y=j?-2.2:-1;
          const height=Math.max(.05,ship.y+u*x+c*y);
          const theta=rand()*Math.PI*2;
          const drift=j?Math.tan(nozzle+angle-Math.PI/2):Math.tan(angle);
          g.x=ship.x+x*c-y*u+height*drift+.41*Math.cos(theta);
          g.z=ship.z+(j===0?0:j===1?-1.35:1.35)+.41*Math.sin(theta);
          g.y=ground.y(g.x,g.z)+.029;
          const speed=(5.2+12*rand())*(.55+.45*density);
          g.vx=speed*Math.cos(theta);
          g.vz=speed*Math.sin(theta);
          g.vy=.19+rand()*.88;
          g.at=frame/30;
          g.alive=true;
        }
      }
    }
    previous=time;
    let i=0;
    for(const g of grains)if(g.alive){
      const t=time-g.at,x=g.x+t*g.vx,z=g.z+t*g.vz,y=g.y+t*(g.vy-.5*G*t);
      if(t>2.1||y<ground.y(x,z)){g.alive=false;continue;}
      position.setXYZ(i,x,y,z);
      color.setXYZW(i++,.77,.735,.69,.61);
      position.setXYZ(i,x-.018*g.vx,y-.018*(g.vy-G*t),z-.018*g.vz);
      color.setXYZW(i++,.39,.34,.32,.04);
    }
    mesh.visible=i>0;
    geometry.setDrawRange(0,i);
    color.needsUpdate=position.needsUpdate=true;
  }
  return {mesh,update};
}
