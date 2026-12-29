// Cargo descent stage and pallet. All coordinates are metres above the
// centre of the foot plane. The only shared drawing code is the Web 23
// rigid geometry builder and the same enamel palette as the habitat. MIT.
import * as T from 'three';
import {Batch23,palette as p,X,Y,Z,sides,plus,ellipse,rounded} from './quarters23-material.js';
import {thrust23} from './hab23-freight.js';

export const carrier23=Object.freeze({
  radius:1.56,reserve:2.05,height:2.72,footX:.96,footZ:.91,deck:1.058,
  parcelX:-1.43,parcelHeight:.795,winch:2.097,
});
const {sin,cos,PI,hypot}=Math;
const alloy=1,foil=2,nozzle=3,position=4,port=5,starboard=6,gas=7,ready=8,optic=9,damage=10;
const command=thrust23({stage:'flight',fuelKg:60});
export const nominal23=hypot(command.x,command.y);
export const axis23=Object.freeze([command.x/nominal23,command.y/nominal23,0]);
export const lip23=Object.freeze([-(1.245-.348)*axis23[0]/axis23[1],.348,0]);

function motor(a){
  const tangent=[axis23[1],-axis23[0],0];
  const centre=x=>plus(lip23,axis23,x);
  const ring=(x,r)=>ellipse(centre(x),Z,tangent,r,r,22);
  const shell=[[.39,.122],[.228,.099],[.165,.112],[.073,.147],[0,.188]];
  for(let i=1;i<shell.length;i++)
    a.band(ring(...shell[i-1]),ring(...shell[i]),i<3?p.steel:p.blue,alloy);
  a.band(ring(0,.188),ring(-.009,.171),p.chrome,alloy);
  a.band(ring(-.009,.171),ring(.193,.083),p.black,nozzle);
  a.face(ring(.193,.083),p.sun,nozzle);
  for(const [h,r] of [[.077,.151],[.19,.117],[.301,.119]]){
    a.band(ring(h,r),ring(h+.016,r-.006),p.brass,alloy);
  }
  for(const s of sides){
    a.tube([.209,.746,s*.241],plus(centre(.154),Z,s*.099),.015,p.chrome);
    a.tube([-.301,.712,s*.212],plus(centre(.227),Z,s*.094),.025,p.steel);
  }
}

function keel(a){
  const rim=(y,w,d,r)=>rounded([0,y,0],X,Z,w,d,r);
  a.band(rim(.637,.582,.481,.131),rim(.715,.676,.519,.175),p.slate,alloy);
  a.face(rim(.637,.582,.481,.131),p.blue,alloy);
  a.plate(rim(.715,.676,.519,.175),rim(.967,.676,.519,.175),p.brass,foil);
  a.plate(rim(.962,.728,.558,.192),rim(1.009,.728,.558,.192),p.slate,alloy);
  a.plate(rim(1.009,.703,.551,.183),rim(1.044,.684,.542,.16),p.pearl);
  for(const s of sides){
    a.block([0,1.051,s*.255],[1.162,.014,.053],p.steel,alloy);
    a.block([0,1.053,s*.406],[.678,.018,.051],p.orange);
    // Radiant insulation with actual folded facets behind the stiffeners.
    for(let i=0;i<10;i++){
      const x=(i-5)*.093,edge=.522*s;
      const a0=[x,.721,edge],b=[x+.093,.721,edge],c=[x+.093,.961,edge],d=[x,.961,edge];
      const peak=[x+.049,.846+.023*sin(i),edge+s*.021];
      for(const edge of [[a0,b],[b,c],[c,d],[d,a0]])a.face([...edge,peak],p.brass,foil);
    }
    a.block([0,.855,s*.56],[.469,.206,.072],p.blue,alloy);
    for(let k=0;k<7;k++)a.block([-.162+k*.054,.854,s*.603],[.022,.148,.026],p.chrome,alloy);
    // Deck tie-downs on the outer faces.
    for(const j of sides){
      a.block([s*.656,.826,.244*j],[.048,.268,.061],p.chrome,alloy);
      a.tube([s*.666,.775,.18*j],[s*.721,.775,.18*j],.022,p.black,alloy);
    }
  }
}

function vessel(a,x,z){
  const at=y=>[x,y,z];
  a.tube(at(.692),at(.771),.086,p.pearl,alloy,10,.152);
  a.tube(at(.771),at(1.263),.152,p.ivory,0,12);
  a.tube(at(1.263),at(1.356),.152,p.ivory,0,12,.089);
  a.tube(at(1.356),at(1.42),.045,p.steel);
  for(const h of [.794,1.191])a.tube(at(h),at(h+.046),.158,p.slate,alloy,12);
  a.tube(at(.88),at(.949),.154,x<0?p.orange:p.pine,0,12);
  a.tube(at(1.417),[x,1.417,z*.741],.018,p.brass);
  const s=Math.sign(z);
  a.block([x,1.059,z+.154*s],[.091,.154,.009],p.blue);
  a.block([x,1.059,z+.16*s],[.039,.124,.008],p.ice,gas);
}

function yoke(a,s){
  const z=.45*s;
  // Two parallel box beams. A rigid key on the hoist grips the top of the
  // parcel before the carriage translates. The cables lower it at rest.
  for(const i of sides){
    const x=i*.532;
    a.block([x,1.624,z+s*.018],[.074,1.187,.064],p.ivory);
    a.block([x,1.604,z+s*.053],[.035,.973,.017],p.slate,alloy);
    a.block([x,1.17,z+s*.035],[.108,.226,.099],p.orange);
    a.tube([x,1.843,z],[i*.318,2.207,z],.019,p.chrome);
  }
  a.block([-.023,2.226,z],[1.198,.136,.126],p.slate,alloy);
  a.block([-.011,2.244,z+s*.063],[1.126,.055,.018],p.orange);
  for(let j=0;j<8;j++)a.block([-.526+.145*j,2.243,z+s*.074],[.061,.033,.008],p.paper);
  a.block([-.624,2.226,z],[.039,.158,.158],p.pearl);
  a.block([-.646,2.226,z],[.006,.089,.113],p.black);
  // Narrow photovoltaic wings leave the payload and antenna unobstructed.
  const up=[0,.766,.643*s],across=[0,-.643,.766*s],axes=[X,up,across];
  const centre=[0,1.704,.748*s];
  a.block(centre,[1.131,.047,.62],p.chrome,alloy,axes);
  a.block(plus(centre,up,.027),[1.09,.011,.582],0x153969,optic,axes);
  for(let j=0;j<8;j++)a.block(plus(plus(centre,up,.035),X,(j-3.5)*.132),
    [.006,.003,.581],p.steel,alloy,axes);
  for(const j of [-1,0,1])a.block(plus(plus(centre,up,.036),across,j*.151),
    [1.093,.002,.006],p.chrome,alloy,axes);
  for(const i of sides){
    a.tube([i*.484,1.158,z],[i*.484,1.594,s*.861],.018,p.steel);
    a.tube([i*.484,1.838,z],[i*.484,1.801,s*.591],.022,p.chrome);
  }
  // Coding on opposite beam tips and the centre line remain independent
  // of station power and of the cargo-ready indicator.
  a.block([.571,2.287,z],[.12,.057,.107],s>0?p.ice:p.red,s>0?starboard:port);
  a.block([-.59,2.31,z],[.091,.061,.081],p.sun,position);
}

function antenna(a){
  // Dish on the aft equipment post. A separate optical head looks forward.
  const n=[.6,.8,0],v=[-.8,.6,0],pole=[.558,2.378,.028];
  const dish=(h,r)=>ellipse(plus(pole,n,h),Z,v,r,r,16);
  a.block([.528,2.222,0],[.087,.079,.912],p.pearl);
  a.tube([.533,2.256,0],pole,.036,p.steel);
  a.band(dish(-.039,.044),dish(.034,.201),p.pearl);
  a.band(dish(.034,.201),dish(.071,.208),p.ivory);
  a.band(dish(.071,.208),dish(.043,.191),p.brass,alloy);
  a.band(dish(.043,.191),dish(-.014,.051),p.paper);
  a.face(dish(-.014,.051),p.steel);
  a.tube(pole,plus(pole,n,.172),.013,p.slate);
  a.tube(plus(pole,n,.163),plus(pole,n,.202),.034,p.orange);
  a.tube([.523,2.204,-.402],[.523,2.581,-.402],.012,p.steel);
  a.tube([.523,2.58,-.402],[.523,2.656,-.402],.031,p.sun,position);
  a.block([.626,1.443,0],[.165,.672,.435],p.ivory);
  for(const s of sides){
    a.tube([.675,1.502,s*.113],[.762,1.502,s*.113],.081,p.black);
    a.tube([.762,1.502,s*.113],[.775,1.502,s*.113],.059,0x1b5875,optic,12);
    a.block([.709,1.217,s*.113],[.03,.107,.148],p.steel,alloy);
  }
}

// Seven segments give the site a stable physical identifier for each slot.
function markings(a,x){
  const s=Math.sign(x);
  a.block([x,.842,0],[.035,.227,.407],p.ivory);
  a.block([x+s*.026,.843,-.164*s],[.019,.181,.022],p.orange);
  const r=ellipse([x+s*.022,.842,.114*s],Z,Y,.043,.074,12);
  a.band(r,ellipse([x+s*.022,.842,.114*s],Z,Y,.025,.055,12),p.slate);
  // Bit masks select the bars for 1, 2 and 3 in the shader.
  const segments=[[0,1,6],[0,0,6],[0,-1,6],[-1,-.5,2],[1,.5,7],[1,-.5,5]];
  for(const [u,v,bits] of segments){
    a.block([x+.022*s,.842+.063*v,-s*(.031+.035*u)],
      [.006,u?.063:.016,u?.017:.084],p.slate,16+bits);
  }
}

export function frame23(mat){
  const a=new Batch23();
  motor(a);keel(a);antenna(a);
  for(const s of sides){
    yoke(a,s);markings(a,s*.694);
    for(const j of sides){
      vessel(a,j*.376,s*.636);
      const x=carrier23.footX*j,z=carrier23.footZ*s;
      // A wide triangulated A-frame supporting a sliding shock sleeve.
      a.tube([x,.355,z],[x,.557,z],.071,p.slate);
      a.tube([x,.364,z],[x,.404,z],.074,p.orange);
      a.tube([x,.527,z],[.58*j,.965,.318*s],.042,p.chrome);
      a.tube([x,.498,z],[.18*j,.883,.522*s],.029,p.steel);
      a.tube([x,.425,z],[.584*j,.697,.218*s],.022,p.brass);
      a.tube([x,.518,z],[x,.546,z],.082,p.ivory);
      for(let i=0;i<3;i++)a.block([x*.948,.454+.032*i,z+.024*s],[.021,.009,.041],p.red,damage);
    }
  }
  return a.mesh('Freight · landing frame',mat);
}

export function pads23(mat){
  const a=new Batch23(),feet=[];
  for(const i of sides)for(const j of sides){
    const x=i*carrier23.footX,z=j*carrier23.footZ;
    const start=a.points.length/3;
    a.tube([x,0,z],[x,.031,z],.148,p.black,alloy,12);
    a.tube([x,.031,z],[x,.082,z],.146,p.chrome,alloy,12,.068);
    a.tube([x,.082,z],[x,.136,z],.055,p.brass);
    a.tube([x,.129,z],[x,.493,z],.039,p.chrome);
    const end=a.points.length/3;
    feet.push({x,z,start,end});
  }
  const mesh=a.mesh('Freight · telescopic feet',mat);
  const pos=mesh.geometry.attributes.position,base=pos.array.slice();
  pos.setUsage(T.DynamicDrawUsage);
  mesh.geometry.boundingSphere.radius+=.4;
  // Lower shoes follow the contact patch. The end of each piston remains
  // captured in the upper sleeve, including on a collapsed frame.
  function adjust(shoes,rig){
    rig.updateMatrix();
    const top=new T.Vector3();
    for(let j=0;j<feet.length;j++){
      const {x,z,start,end}=feet[j];
      top.set(x,.493,z).applyMatrix4(rig.matrix);
      for(let k=start;k<end;k++){
        const y=base[k*3+1];
        if(y>.49)pos.setXYZ(k,top.x,top.y,top.z);
        else pos.setXYZ(k,base[k*3],y+shoes[j],base[k*3+2]);
      }
    }
    pos.needsUpdate=true;
  }
  return {mesh,feet,adjust};
}

export function parcel23(mat){
  const a=new Batch23();
  a.block([0,.37,0],[.621,.615,.668],p.ivory);
  a.block([0,.086,0],[.676,.052,.717],p.blue,alloy);
  a.block([0,.683,0],[.673,.048,.703],p.slate,alloy);
  a.block([0,.716,0],[.638,.024,.668],p.pearl);
  for(const s of sides){
    a.block([0,.061,.266*s],[.642,.032,.076],p.slate,alloy);
    for(const j of sides)a.block([.264*j,.023,.266*s],[.112,.046,.076],p.black);
    a.block([s*.318,.38,0],[.031,.253,.531],p.pine);
    a.block([s*.335,.375,0],[.011,.175,.349],p.blue);
    a.block([s*.344,.375,0],[.009,.034,.235],p.ice,ready);
    a.block([s*.344,.375,0],[.01,.126,.035],p.ice,ready);
    for(const j of sides){
      a.block([s*.316,.403,j*.311],[.041,.609,.059],p.chrome,alloy);
      a.block([s*.245,.382,j*.345],[.063,.575,.03],p.orange);
      a.block([s*.244,.623,j*.366],[.084,.061,.018],p.slate);
      a.tube([.231*j,.727,s*.227],[.231*j,.793,s*.227],.021,p.steel);
    }
    a.block([s*.241,.741,0],[.061,.027,.695],p.orange);
    a.block([0,.401,s*.342],[.371,.301,.013],p.blue,alloy);
    // A captive pair of pressure bottles under the straps.
    for(const i of sides){
      const x=i*.074,z=.364*s;
      a.tube([x,.253,z],[x,.528,z],.051,p.pearl);
      a.tube([x,.487,z],[x,.536,z],.052,i>0?p.orange:p.pine);
      a.tube([x,.53,z],[x,.581,z],.023,p.brass);
    }
    a.block([0,.315,s*.402],[.299,.043,.024],p.steel,alloy);
  }
  const mesh=a.mesh('Freight · 120 kg pallet',mat);
  const pos=mesh.geometry.attributes.position;
  const contacts=new Map();
  for(let i=0;i<pos.count;i++){
    if(pos.getY(i)>.001)continue;
    const x=pos.getX(i),z=pos.getZ(i),key=x+' '+z;
    if(!contacts.has(key))contacts.set(key,{x,z,indices:[]});
    contacts.get(key).indices.push(i);
  }
  mesh.geometry.boundingSphere.radius+=.04;
  // Four compliant pads take up the last few centimetres of grade.
  // The pallet and upper sling remain level on their keyed vertical hoist.
  function settle(v,ground){
    let blend=0,base=0;
    if(v.slide===carrier23.parcelX){
      base=ground(v.x+v.slide,0);
      blend=Math.max(0,Math.min(1,1-(v.bottom+v.y-base)/.05));
    }
    let dirty=false;
    for(const {x,z,indices} of contacts.values()){
      const offset=blend?Math.max(-.04,Math.min(.04,ground(v.x+v.slide+x,z)-base))*blend:0;
      if(pos.getY(indices[0])===Math.fround(offset))continue;
      for(const k of indices)pos.setY(k,offset);
      dirty=true;
    }
    if(dirty)pos.needsUpdate=true;
  }
  return {mesh,settle};
}

export function lift23(mat){
  const a=new Batch23(),segments=[];
  function section(type,draw){
    const start=a.points.length/3;
    draw();
    segments.push({type,start,end:a.points.length/3});
  }
  section('rails',()=>{
    for(const s of sides){
      a.block([-.121,2.218,.45*s],[1.137,.081,.086],p.chrome,alloy);
      a.block([-.672,2.218,.45*s],[.051,.105,.107],p.orange);
    }
  });
  section('trolley',()=>{
    a.block([0,2.108,0],[.183,.066,.982],p.slate,alloy);
    for(const s of sides){
      a.block([0,2.148,.45*s],[.232,.046,.118],p.ivory);
      a.block([0,2.136,.507*s],[.124,.029,.013],p.ice,ready);
      a.block([0,2.046,.228*s],[.543,.067,.078],p.steel,alloy);
      for(const i of sides)a.tube([.231*i,2.071,.192*s],[.231*i,2.071,.261*s],.061,p.orange);
    }
  });
  section('cables',()=>{
    for(const s of sides)for(const i of sides)
      a.tube([.231*i,0,.227*s],[.231*i,carrier23.winch,.227*s],.007,p.chrome,alloy,5);
  });
  section('claw',()=>{
    a.block([0,.027,0],[.062,.049,.523],p.slate,alloy);
    for(const s of sides){
      a.block([0,.027,s*.227],[.527,.05,.052],p.orange);
      for(const i of sides)a.block([i*.231,.014,s*.227],[.056,.061,.064],p.steel,alloy);
    }
  });
  const mesh=a.mesh('Freight · keyed hoist',mat);
  const pos=mesh.geometry.attributes.position,base=pos.array.slice();
  pos.setUsage(T.DynamicDrawUsage);
  mesh.geometry.boundingSphere.radius+=1.6;
  function adjust(x,y){
    for(const {type,start,end} of segments){
      const dx=type==='rails'?Math.min(0,x+.51):x;
      for(let k=start;k<end;k++){
        const v=base[k*3+1],dy=type==='claw'||(type==='cables'&&v<.001)?y:0;
        pos.setXYZ(k,base[k*3]+dx,v+dy,base[k*3+2]);
      }
    }
    pos.needsUpdate=true;
  }
  return {mesh,adjust};
}
