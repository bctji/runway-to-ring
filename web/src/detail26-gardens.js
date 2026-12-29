// Living detail grows from the original stems and surveyed flower beds.
// A tree keeps its own crown, shade, footprint and position at all ranges.
// The only motion here is light flex at the tips on the station clock. MIT.
import {Vector3,Quaternion} from 'three';
import {Y,add,mix,stain,tau,sides} from './detail26-mesh.js';
import {home24,offset24,trees24,beds24,court24Surface} from './court24-plan.js';
import {grove24} from './district24-wood.js';
import {avenue24} from './site24-plan.js';
import {stream24} from './court24-textures.js';
import {pots24} from './riviera24-plan.js';
const {cos,sin,floor,atan2,PI}=Math;

// Each blade has two differently lit faces, bent along a raised vein.
// One endpoint is fixed. Both halves share the same moving tip.
function blade(g,p,a,rise,len,w,c,gust){
  const u=[cos(a),0,sin(a)],v=[-sin(a),0,cos(a)];
  const q=add(add(p,u,len),Y,rise),mid=add(mix(p,q,.54),Y,.41*w);
  const edge=add(mid,Y,-.37*w);
  for(const s of sides){
    g.leaflet(p,mid,q,add(edge,v,w*s),s>0?c:stain(c,.77),gust);
  }
}
// One folded, pointed pair of triangles per leaf half. The root is
// inserted in the actual parent, right at the existing twig.
function sprig(g,p,a,r){
  const q=add(p,[.229*cos(a),.067+r()*.112,.229*sin(a)]);
  g.rod(p,q,.006,0x715434,0,4,.0024,false);
  for(let j=0;j<(g.compact?4:7);j++){
    const t=1-j*.123,angle=a+(j%2?1:-1)*(.44+.823*r());
    const color=[0x6a8e34,0x739638,0x597c35,0x92a948][floor(r()*4)];
    blade(g,mix(p,q,t),angle,.081*r()-.026,.064+.054*r(),.019+.012*r(),color,.012);
  }
}
function bark(g,[x,z,h,near],r){
  // Use the exact rings of the tapered lower trunk in tree24. Each
  // raised fleck stays on one bark facet as it approaches a knot.
  const a=[x,-.04,z],b=[x+.011*h,.147*h,z-.008*h],c=[x+.022*h,.323*h,z+.005*h];
  for(const [lo,hi,r0,r1] of [[a,b,.042*h,.026*h],[b,c,.027*h,.019*h]]){
    const up=new Vector3(0,1,0);
    const rot=new Quaternion().setFromUnitVectors(up,new Vector3(...add(hi,lo,-1)).normalize());
    const n=near?10:6;
    const radial=j=>new Vector3(sin(tau*j/n),0,cos(tau*j/n)).applyQuaternion(rot).toArray();
    for(let i=0;i<(g.compact?11:19);i++){
      const j=floor(r()*n),v=.15+.71*r(),t=.12+.68*r();
      const l=t+.053+.112*r(),w=.031+.087*r();
      const pt=(s,u)=>add(mix(lo,hi,s),mix(radial(j),radial(j+1),u),r0+(r1-r0)*s+.003);
      g.strip(pt(t,v),pt(l,v+.033),pt(l,v+.033+w*.64),pt(t,v+w),
        [0x684e3a,0x514030,0x947558,0x8d7157][floor(r()*4)],radial(j));
    }
  }
}
function grove(id,group,batch){
  const trees=id==='homestead'?[...trees24,...grove24().trees]:avenue24.map(p=>[p.x,p.z,5.48]);
  const oak=group.getObjectByName('Cedar and bark');
  // Read the existing wood batch once. Choose actual near-side branch
  // vertices in a low whorl. No second random tree generator or trunk.
  const bins=new Map(),cells=new Map(),pos=oak.geometry.attributes.position;
  const slot=(x,z)=>128*floor(x/6)+floor(z/6);
  const push=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v)};
  for(const [id,t] of trees.entries()){
    const [x,z]=t,record={id,t,arms:new Array(8)};
    // A few indexed plots bound draw calls. The original wood remains
    // in place even when the entire plot of fine blades tapers out.
    push(cells,slot((x+22)/8,(z+22)/8),record);
    for(let dx=-6;dx<=6;dx+=6)for(let dz=-6;dz<=6;dz+=6)
      push(bins,slot(x+dx,z+dz),record);
  }
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i);if(y<2.16)continue;
    const x=pos.getX(i),z=pos.getZ(i),entries=bins.get(slot(x,z));
    if(!entries)continue;
    for(const {t,arms} of entries){
      const h=t[2];
      if(y<h*.417||y>h*.655)continue;
      const u=x-t[0],v=z-t[1],d=u*u+v*v;
      if(d<.01*h*h||d>.063*h*h)continue;
      const a=atan2(v,u),k=(floor(a*8/tau+.5)+8)%8;
      if(!arms[k]||d>arms[k].d)arms[k]={d,a,p:[x,y,z]};
    }
  }
  for(const [cell,entries] of cells){
    batch(oak.parent,'Bark and sprigs · '+cell,.008,'leaf',g=>{
      for(const {id,t,arms} of entries){
        const random=stream24(26611+id*71);
        bark(g,t,random);
        for(const arm of arms){
          if(!arm)continue;
          sprig(g,arm.p,arm.a,random);
        }
      }
    });
  }
}

function bloom(g,p,a,r){
  const h=.218+.19*r(),q=add(p,[.061*cos(a),h,.061*sin(a)]);
  g.rod(p,q,.003,0x6a8537,0,4,.002,false);
  const c=[0xffb542,0xe77445,0xffd366,0xffecc2][floor(r()*4)];
  for(let j=0;j<3;j++)
    blade(g,mix(p,q,.2+j*.19),a+2.21*j,.041+r()*.048,.088+.051*r(),.023,0x659833,.011);
  const out=[0,.76,.65];
  const petal=(t,w)=>[w*cos(t),w*.75*sin(t),-w*.65*sin(t)];
  for(let j=0;j<7;j++){
    const t=tau*j/7;
    const tip=k=>add(q,petal(t+k,.043));
    g.strip(add(q,petal(t-.44,.009)),tip(-.27),tip(.27),add(q,petal(t+.44,.009)),c,out,0,.002);
  }
  g.rod(q,add(q,out,.009),.013,0x8f4926,0,7,.009);
}
function frontBeds(g){
  for(const [k,[x,z,w,d]] of beds24.slice(0,4).entries()){
    const r=stream24(22875+k);
    for(let j=0;j<w*5;j++){
      const p=[x-w*.5+.19+(w-.38)*r(),.079,z+d*.5-.082-.083*r()];
      bloom(g,p,tau*r(),r);
      for(let i=0;i<4;i++)blade(g,p,tau*r(),.092+.122*r(),.124*r(),.016,0x89a142,.016);
    }
  }
  // A narrow fringe outside the graded walk. Stop at each paving edge.
  for(const s of sides)for(let j=0;j<(g.compact?54:102);j++){
    const r=stream24(85209+j*18517+s);
    const x=-.54+s*(.935+.124*r()),z=3.43+.042*j*(g.compact?1.82:1);
    if(court24Surface(...offset24(home24,x,z))!=='grass')continue;
    for(let i=0;i<4;i++)blade(g,[x,0,z],tau*r(),.034+.063*r(),.019+.025*r(),.007,
      [0x99ae46,0x7c9836,0xa2b457,0x5a7835][i],.007);
  }
}
function palms(g,room,k){
  // Read the edges of the original folded fronds. A narrow blade
  // branches at an existing vertex on each side of the midrib.
  const pos=room.getObjectByName('Riviera · '+k+' / leaf').geometry.attributes.position;
  const pt=i=>[pos.getX(i),pos.getY(i),pos.getZ(i)];
  const r=stream24(83576);
  for(let i=0;i<pos.count;i+=4){
    const j=(i/4)%5;
    if(j===0||j===4||g.compact&&j!==2)continue;
    const a=pt(i),b=pt(i+1),c=pt(i+2),d=pt(i+3);
    const mid=mix(a,b,.64),edge=mix(d,c,.62),dir=add(edge,mid,-1);
    const az=atan2(dir[2],dir[0]);
    const p=mix(mid,edge,.74);
    blade(g,p,az,-.053-.071*r(),.086+.073*r(),.018+.009*r(),
      [0x70954d,0x4f853c,0x468853,0x35724c][floor(r()*4)],.011);
  }
  for(const [x,z] of pots24[k]){
    for(let i=0;i<12;i++){
      const a=tau*i/12;
      const p=[x+.084+.023*sin(a),1.587,z+.023*cos(a)];
      blade(g,p,a,.211+.453*r(),.131+.197*r(),.036,0x708d3e,.019);
    }
  }
}
export function gardens26(id,group,batch){
  grove(id,group,batch);
  if(id==='homestead'){
    batch(group.getObjectByName('Brookhaven · 1999'),'Walk · grass and flowers',.012,'leaf',frontBeds);
  }else for(const k of Object.keys(pots24)){
    const room=group.getObjectByName('Riviera · '+k);
    const source=k==='suite'?room.getObjectByName('Riviera · suite / solid').material:null;
    batch(room,'Palm tips · '+k,.012,'leaf',g=>palms(g,room,k),source);
  }
}
