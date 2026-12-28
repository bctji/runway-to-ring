import {ink20} from './xr-text20.js';
import {revision} from './i18n/index.js';
// Emergency hardware is bolted to the seat. Nothing here moves the eyes.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LOOP13,THROW13 } from './xr-touch13.js';
import {drawWarning14} from './xr-warning14-draw.js';

const V=T.Vector3;
const TAU=Math.PI*2;
const mat=color=>new T.MeshBasicMaterial({color,toneMapped:false});
function add(g,geo,m,pos){
 const mesh=new T.Mesh(geo,m);mesh.position.set(...pos);
 g.add(mesh);return mesh;
}
function label(g,w,h,px,pos,rx=0){
 const canvas=document.createElement('canvas');canvas.width=px;canvas.height=Math.round(px*h/w);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const plane=add(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}),pos);
 plane.rotation.x=rx;
 return {g:canvas.getContext('2d'),map,mesh:plane,stamp:null};
}
function surface(a,key,fn){
 key=revision()+'|'+key;
 if(key===a.stamp)return;
 const g=a.g,w=g.canvas.width,h=g.canvas.height;
 g.fillStyle='#0b1520';g.fillRect(0,0,w,h);
 g.textAlign='center';g.textBaseline='middle';fn(g,w,h);
 a.map.needsUpdate=true;a.stamp=key;
}
function rail(g,coords,r,col){
 return add(g,new T.TubeGeometry(new T.CatmullRomCurve3(coords.map(v=>new V(...v))),28,r,8,false),mat(col),[0,0,0]);
}
function ripcord(g){
 const points=[[-.042,-.038,0],[-.058,-.016,0],[-.055,0,0],[-.036,.009,0],[0,.009,0],[.036,.009,0],[.055,0,0],[.058,-.016,0],[.042,-.038,0]];
 const shape=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new V(...v))),120,.011,12,false);
 const cols=[];
 const uv=shape.getAttribute('uv');
 const mark=new T.Color();
 for(let i=0;i<uv.count;i++){
    const a=TAU*uv.getY(i);
    const band=Math.cos(uv.getX(i)*TAU*10+1.8*Math.sin(a))>0;
    mark.set(band?0xffc63c:0x1b2027).multiplyScalar(.73+.24*Math.sin(a)+.19*Math.max(0,Math.cos(a))**7);
    cols.push(mark.r,mark.g,mark.b);
 }
 shape.setAttribute('color',new T.Float32BufferAttribute(cols,3));
 return add(g,shape,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),[0,0,0]);
}
function canopy(g){
 const group=new T.Group();g.add(group);
 const pts=[],colors=[],a=new T.Color();
 const p=(u,v,j)=>{
   const angle=(j+u)*TAU/18,r=3.42*Math.sin(1.37*v);
   return [r*Math.sin(angle),6.15-1.44*(1-Math.cos(1.37*v))+.075*Math.sin(Math.PI*u)*v,r*Math.cos(angle)];
 };
 const lines=[];
 for(let j=0;j<18;j++){
    for(let k=0;k<9;k++)for(let m=0;m<5;m++){
      for(const [u,v] of [[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]]){
        const x=(m+u)/5,y=(k+v)/9;
        const shade=.63+.34*Math.sin(Math.PI*x)+.1*Math.cos(j*TAU/18)-.22*y;
        a.set(j%6<2?0xff703b:0xeae7d4).multiplyScalar(shade);
        pts.push(...p(x,y,j));colors.push(a.r,a.g,a.b);
      }
    }
    const end=p(0,1,j),from=[Math.sign(end[0]||1)*.28,-.27,Math.sign(end[2]||1)*.12];
    lines.push(...from,...end);
    for(let k=1;k<=9;k++)lines.push(...p(0,(k-1)/9,j),...p(0,k/9,j));
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 add(group,geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,toneMapped:false}),[0,0,0]);
 const wire=new T.BufferGeometry();wire.setAttribute('position',new T.Float32BufferAttribute(lines,3));
 group.add(new T.LineSegments(wire,new T.LineBasicMaterial({color:0x75614c,toneMapped:false})));
 return group;
}

export class CellView13{
 constructor(scene){
   const mount=this.mount=new T.Group(),shell=this.shell=new T.Group();
   scene.add(mount,shell);
   mount.position.fromArray(LOOP13);
   const trim=mat(0x304050),dark=mat(0x101823),steel=mat(0x94a9b3);
   add(mount,new RoundedBoxGeometry(.158,.082,.09,2,.012),trim,[0,-.108,0]);
   add(mount,new RoundedBoxGeometry(.147,.062,.084,2,.01),dark,[0,-.087,0]);
   this.grab=ripcord(mount);
   this.cords=[];
   for(const side of [-1,1]){
      add(mount,new T.CylinderGeometry(.014,.016,.017,10),steel,[.042*side,-.057,0]);
      this.cords.push(add(mount,new T.CylinderGeometry(.006,.006,1,8),dark,[.042*side,0,0]));
      const arch=[[.31,-.46,-.26],[.46,-.14,-.37],[.45,.20,-.35],[.29,.44,-.25],[.15,.45,.17]];
      rail(shell,arch.map(([x,y,z])=>[x*side,y,z]),.016,0x162232);
      rail(shell,arch.map(([x,y,z])=>[x*side*.975,y+.009,z+.009]),.003,0xa5bbc1);
      rail(shell,[[.32*side,-.425,-.78],[.395*side,-.39,-.33],[.345*side,-.31,.21]],.041,0x1b2a39);
      for(let i=0;i<3;i++)add(shell,new RoundedBoxGeometry(.045,.016,.027,1,.004),mat(i===0?0xe28e52:0xb4d5d8),[side*.37,-.363,-.45+.043*i]);
   }
   this.strip=add(mount,new RoundedBoxGeometry(.136,.007,.014,2,.003),mat(0xc54431),[0,-.045,.021]);
   // Both lines sit beyond the projected loop even at a shallow glance.
   add(mount,new RoundedBoxGeometry(.15,.09,.025,1,.007),dark,[0,-.10,-.085]);
   this.plate=label(mount,.17,.052,512,[0,-.057,-.106],-1.13);
   // A seat-fixed repeater above the knees. The hand often covers the
   // small plate as it takes hold. Both eyes use this one frozen reading.
   const advisory=this.advisory14=new T.Group();
   advisory.name='E-01 · projected path';
   mount.add(advisory);
   advisory.position.set(0,.024,-.271);
   advisory.rotation.x=-.62;
   add(advisory,new RoundedBoxGeometry(.445,.137,.020,2,.009),trim,[0,0,-.012]);
   add(advisory,new RoundedBoxGeometry(.437,.129,.013,2,.006),dark,[0,0,-.005]);
   this.warning14=label(advisory,.426,.120,960,[0,0,.003]);
   // The guided panel paints over cockpit surfaces. Keep the estimate
   // above its lower edge, with normal occlusion by real hand geometry.
   this.warning14.mesh.material.transparent=true;
   this.warning14.mesh.material.depthWrite=false;
   this.warning14.mesh.renderOrder=8;
   this.info=label(shell,.62,.113,896,[0,-.297,-.795],-.29);
   this.sail=canopy(shell);
   this.shroud=add(shell,new T.PlaneGeometry(3,3),
     new T.MeshBasicMaterial({color:0xefe3c8,transparent:true,opacity:0,depthWrite:false,depthTest:false,toneMapped:false}),[0,0,-.38]);
   this.shroud.renderOrder=13;
   this.hide();
 }
 hide(){this.mount.visible=this.shell.visible=false;}
 draw(ctx,xr,f){
   const cell=xr.escape?.current;
   this.mount.visible=!cell;this.shell.visible=!!cell;
   const estimate=xr.warning14;
   this.advisory14.visible=!!(!cell&&estimate&&(f.nearLoop||f.pull));
   if(!cell){
     const dy=f.pull*THROW13;
     this.grab.position.y=dy;
     for(const c of this.cords){c.position.y=-.046+dy/2;c.scale.y=.033+dy;}
     this.strip.material.color.set(f.pull?0xd0faff:f.armed?0x7decf2:f.nearLoop?0xffc040:0xdc493a);
     const prompt=f.pull?'PULL UP':f.armed?'GRIP + PULL':f.nearLoop?'HOLD NEAR':'EJECT';
     if(this.advisory14.visible){
       const pull=Math.round(f.pull*20)/20;
       const key=[estimate.level,estimate.label,estimate.seconds,prompt,pull].join('|');
       surface(this.warning14,key,(g,w,h)=>drawWarning14(g,w,h,estimate,prompt,pull));
     }
     surface(this.plate,prompt,(g,w,h)=>{
       g.fillStyle='#f1b643';g.fillRect(4,4,w-8,6);
       g.font='800 58px Arial';g.fillStyle='#ffdb92';ink20(g,prompt,w/2,56,w-12);
       g.font='bold 33px Consolas';g.fillStyle='#fff';ink20(g,f.armed?'LIFT  12.5 cm':'LOOK  •  GRIP  •  LIFT',w/2,115,w-15);
     });
     return;
   }
   this.shroud.visible=cell.age<.24;
   this.shroud.material.opacity=.5*Math.max(0,1-cell.age/.24);
   this.sail.visible=cell.canopy>.01&&!cell.terminal;
   const amount=.05+.95*cell.canopy;
   this.sail.scale.set(amount,Math.min(1,.35+amount),amount);
   const metres=x=>Math.abs(x)>9999?(x/1000).toFixed(1)+' km':Math.round(x)+' m';
   const a=cell.status.toUpperCase(),b=metres(cell.height)+'    '+cell.vertical.toFixed(1)+' m/s    '+Math.ceil(cell.reserve)+' s';
   const c='SHIP  '+(ctx.s.crashed||ctx.cityGuard?.hit?'IMPACT':metres(cell.range))+'    B  PANEL';
   surface(this.info,a+b+c,(g,w,h)=>{
      g.fillStyle='#82d7c5';g.fillRect(0,0,w,6);
      g.fillStyle='#274255';g.fillRect(0,67,w,2);
      g.textAlign='left';g.fillStyle='#89e6d5';g.font='600 33px Consolas';ink20(g,'E-01',22,32,118);
      g.font='700 37px Arial';g.fillStyle=cell.phase===6?'#ff9974':'#f4f7f8';ink20(g,a,146,32,w-180);
      g.font='600 33px Consolas';g.fillStyle='#d1ebf2';ink20(g,b,22,94,w-208);
      g.fillStyle='#ffce78';g.font='600 30px Consolas';ink20(g,c,22,136,w-160);
      g.fillStyle='#283c4c';g.fillRect(w-145,96,116,14);g.fillStyle='#82d7c5';g.fillRect(w-145,96,116*cell.reserve/900,14);
   });
 }
 dispose(){
   const resources=new Set();
   for(const group of [this.mount,this.shell]){
      group.removeFromParent();
      group.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material)resources.add(o.material);});
   }
   for(const m of resources)m.dispose();
   this.plate.map.dispose();this.info.map.dispose();this.warning14.map.dispose();
 }
}
