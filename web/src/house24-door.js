// Hinges, sliding glass and a five-section overhead door. The panel pins
// ride a curved track at a fixed pitch, preserving panel dimensions in the
// bend. Collision and visuals consume the same normalized travel. MIT.
import {Mason24,X,Y,Z,sides,mul,add,C,F} from './house24-mesh.js';
import {portals24 as doors} from './house24-plan.js';
import {leaf24,open24} from './house24-walk.js';

function hinge(id,addMesh){
  const front=id==='front',d=doors[id],u=front?X:Z,n=front?Z:X;
  const a=new Mason24(),paint=front?C.sage:C.cream,tag=front?F.paint:0;
  const center=(x,y,z)=>add(add(mul(u,x),Y,y),n,z);
  const box=(x,y,z,w,h,l,c,f=0)=>a.box(center(x,y,z),[w,h,l],c,f,[u,Y,n]);
  const w=d.w,h=d.h;
  box(w/2,h/2,0,w-.014,h-.017,.069,paint,tag);
  for(const s of sides){
    for(const x of [.277,w-.277])for(const y of [.541,h-.524]){
      box(x,y,.037*s,.434,.821,.009,front?0x182f30:C.soffit);
      box(x,y,.046*s,.376,.758,.02,paint,tag);
    }
    // Keep the escutcheon on the flat rail, clear of the raised panels.
    const handle=w-.124;
    box(handle,1.089,s*.039,.092,.203,.015,C.brass);
    a.rod(center(handle,1.04,s*.042),center(handle,1.04,s*.091),.022,C.bronze);
    a.ball(center(handle,1.04,s*.099),[.042,.042,.042],C.brass,0,12);
    a.rod(center(handle,1.142,s*.046),center(handle,1.142,s*.055),.025,C.bronze,0,12);
    a.rod(center(handle,1.142,s*.055),center(handle,1.142,s*.058),.021,C.brass,0,12);
    box(handle,1.142,s*.059,.004,.021,.004,C.bronze);
    if(front){
      a.rod(center(.558,1.563,s*.029),center(.558,1.563,s*.047),.016,C.brass,0,12);
      a.rod(center(.558,1.563,s*.046),center(.558,1.563,s*.049),.009,C.black,0,12);
    }
  }
  for(const y of [.219,1.091,h-.245])
    a.rod(center(.008,y,-.034),center(.008,y+.134,-.034),.012,C.brass);
  const m=addMesh(a,id+' · raised panels','exterior');
  return h=>{
    const l=leaf24(id,h.travel[id]);
    m.position.set(l.x,d.y,l.z);m.rotation.y=l.a;
  };
}
function slider(id,addMesh){
  const d=doors[id],w=d.w,h=d.h;
  const a=new Mason24(),glass=new Mason24();
  for(const s of sides){
    a.b(s*(w/2-.043),h/2,0,.081,h,.052,C.trim);
    a.b(0,h/2+s*(h/2-.047),0,w,.092,.056,C.trim);
    a.b(-.466,1.122,.061*s,.027,.36,.029,C.brass);
    for(const y of [.963,1.281])a.b(-.466,y,s*.037,.036,.029,.064,C.bronze);
  }
  a.b(0,1.103,0,w,.036,.041,C.trim);
  a.b(0,h/2,0,.026,h,.036,C.trim);
  const b=w/2-.073;
  glass.face([[-b,.081,0],[b,.081,0],[b,h-.082,0],[-b,h-.082,0]],0xffffff,0,[0,0,-1]);
  const m=addMesh(a,id+' · sash','exterior'),v=addMesh(glass,id+' · pane','glass');
  return h=>{
    const l=leaf24(id,h.travel[id]);
    m.position.set(l.x+w/2,d.y,l.z);v.position.copy(m.position);
  };
}

const G=doors.garage,run=G.h/5,radius=.322,bend=2.728,top=bend+radius*Math.PI*.5;
function track(t){
  if(t<bend)return [t,G.z];
  if(t>=top)return [bend+radius,G.z-radius-(t-top)];
  const a=(t-bend)/radius;
  return [bend+radius*Math.sin(a),G.z-radius*(1-Math.cos(a))];
}
function hinges(travel){
  let t=G.y+open24(travel)*(top-G.y+.048);
  const points=[track(t)];
  for(let i=0;i<5;i++){
    const [y,z]=points[i];
    if(t>=top||t+run<=bend)t+=run;
    else{
      let lo=t+run,hi=lo+.42;
      for(let j=0;j<20;j++){
        const f=(lo+hi)/2,[a,b]=track(f);
        if(Math.hypot(a-y,b-z)<run)lo=f;else hi=f;
      }
      t=(lo+hi)/2;
    }
    points.push(track(t));
  }
  return points;
}
function overhead(addMesh){
  const a=new Mason24(),glass=new Mason24(),ends=[],w=G.w,s=w/8;
  for(let i=0;i<5;i++){
    const low=G.y+i*run,mid=low+run*.5;
    if(i<4)a.b(G.x,mid,G.z,w,run-.008,.062,0xc5b599);
    else for(const j of sides)a.b(G.x,mid+j*.207,G.z,w,.118,.074,0xd5c5a6);
    for(let k=0;k<8;k++){
      const x=G.x+(k-3.5)*s;
      if(i===4){
        for(const j of sides)a.b(x+j*(s/2-.039),mid,G.z,.079,.321,.068,C.trim);
        const panel=(dx,y)=>[x+dx,mid+y,G.z];
        glass.face([panel(-.276,-.158),panel(.276,-.158),panel(.276,.158),panel(-.276,.158)],0xffffff,0,Z);
        a.b(x,mid,G.z,.026,.32,.035,C.trim);
        a.b(x,mid,G.z,.575,.029,.035,C.trim);
      }else{
        a.b(x,mid,G.z+.043,s-.027,run-.047,.026,0xe5d7b8);
        a.b(x,mid,G.z+.065,s-.138,run-.186,.022,0xbda98a);
        a.b(x,mid,G.z+.083,s-.21,run-.248,.026,0xeaddc6);
      }
      if(k%2===0)a.b(x-s*.376,mid,G.z-.04,.04,.458,.017,C.steel);
    }
    for(const x of [G.x-w/2+.06,G.x,G.x+w/2-.06])
      a.b(x,low+.061,G.z-.053,.097,.106,.037,C.zinc);
    ends.push(a.count);
  }
  const mk=(a,name,mat,counts)=>{
    const m=addMesh(a,name,mat),g=m.geometry;
    const p=g.attributes.position,n=g.attributes.normal;
    const rest=p.array.slice(),normal=n.array.slice();
    g.boundingSphere.radius+=3.6;
    return path=>{
      let start=0;
      for(let i=0;i<5;i++){
        const [y,z]=path[i],next=path[i+1];
        const c=(next[0]-y)/run,s=(next[1]-z)/run;
        for(let k=start;k<counts[i];k++){
          const u=rest[k*3+1]-G.y-run*i,v=rest[k*3+2]-G.z;
          p.setY(k,y+u*c-v*s);p.setZ(k,z+u*s+v*c);
          const ny=normal[k*3+1],nz=normal[k*3+2];
          n.array[k*3+1]=Math.round(c*ny-s*nz);
          n.array[k*3+2]=Math.round(s*ny+c*nz);
        }
        start=counts[i];
      }
      p.needsUpdate=true;n.needsUpdate=true;
    };
  };
  const panel=mk(a,'Garage · overhead sections','exterior',ends);
  const windows=mk(glass,'Garage · clerestory','glass',[0,0,0,0,glass.count]);
  let last=NaN;
  return h=>{
    if(last===h.travel.garage)return;
    last=h.travel.garage;
    const path=hinges(last);panel(path);windows(path);
  };
}

export function tracks24(a){
  for(const s of sides){
    const x=G.x+s*2.839;
    const pin=t=>[x,...track(t)];
    const path=[G.y,bend,...Array.from({length:8},(_,i)=>bend+radius*(i+1)*Math.PI/16),top+2.962];
    for(let k=1;k<path.length;k++)a.rod(pin(path[k-1]),pin(path[k]),.022,C.steel,F.metal,6);
    for(const z of [.72,-.866])a.b(x,3.19,z,.046,.247,.038,C.steel,F.metal);
  }
  a.b(G.x,3.216,.112,.056,.054,3.414,C.steel,F.metal);
  a.b(G.x,3.131,-1.816,.453,.242,.618,C.sand);
  a.b(G.x,3.072,-1.514,.387,.114,.041,C.warm,F.light);
  a.rod([G.x,3.176,-1.178],[G.x,2.289,-1.178],.006,C.red,F.cloth,5);
  a.b(G.x,2.275,-1.178,.138,.038,.034,C.red);
}
export function doors24(addMesh){
  const update=[hinge('front',addMesh),hinge('utility',addMesh),slider('back',addMesh),
    slider('balcony',addMesh),overhead(addMesh)];
  return h=>{for(const draw of update)draw(h)};
}
