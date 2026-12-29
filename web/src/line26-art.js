// Procedural cabin, platform, gantry and guideway details. +x spinward,
// +z along the Ring axis, y measured from the floor of each assembly.
import * as T from 'three';
import {RING} from './core.js';
import {GUIDE26} from './line26-plan.js';
import {Trim26,colors,metal,timber,tile,glass,cloth,rubber} from './line26-paint.js';

const {carbon,steel,blue,ink,aluminum,gold,cream,teal,porcelain,oak,stone,light}=colors;
const {platform,deck,returnDeck,c:line,span,bays}=GUIDE26;
const sides=[-1,1];

export function lineFrame26(s,c,h=0){
  const th=s/RING.floor,co=Math.cos(th),sn=Math.sin(th),r=RING.floor-h;
  return new T.Matrix4().set(co,-sn,0,r*sn,0,0,1,c,-sn,-co,0,r*co,0,0,0,1);
}
function glazing(g,x,y,z,length,height,end=false){
  const point=(a,b)=>[x+(end?0:a),y+b,z+(end?a:0)];
  const d=length/2,k=height/2;
  g.panel(point(-d,-k),point(d,-k),point(d,k),point(-d,k),teal,glass);
}

// Positions of the four moving leaves are changed only when the interlock
// moves. Keep their normals, colour, indexing and bounds in one draw batch.
function leaves(body,pane){
  const ranges=[];
  for(const face of sides)for(const side of sides){
    const offset=body.position.length,glassAt=pane.position.length;
    const w=GUIDE26.halfDoor,x=side*w/2,z=face*1.947;
    const sideCap=side*(w-.035),seam=side*.016;
    body.box(x,.26,z,w-.012,.49,.075,blue,metal);
    body.box(x,.077,z,w-.012,.09,.083,ink,rubber);
    body.box(x,.46,z,w-.01,.04,.08,gold,metal,.36);
    body.box(x,2.258,z,w-.012,.156,.076,steel,metal);
    body.box(x,2.203,z,w-.013,.034,.087,cream,metal,1.15);
    body.box(sideCap,1.365,z,.059,1.7,.072,carbon,metal);
    body.box(seam,1.35,z,.032,1.71,.05,ink,rubber);
    body.box(seam,.293,z,.032,.48,.083,carbon,rubber);
    body.box(x,.50,z,w-.012,.052,.077,aluminum,metal);
    // Grip strips on the glass sit well below the horizon.
    body.box(side*.185,.727,z-face*.036,.21,.044,.016,aluminum,metal,.25);
    for(let i=0;i<6;i++)body.box(side*(.118+i*.03),.727,z-face*.046,.012,.025,.007,ink);
    glazing(pane,x,1.35,z,w-.02,1.7);
    ranges.push({face,side,offset,end:body.position.length,glassAt,last:pane.position.length});
  }
  return ranges;
}

export function cabin26(paint,id){
  const a=new Trim26(),b=new Trim26(),p=new Trim26(),move=new Trim26(),panes=new Trim26();
  const group=new T.Group();
  group.name='line26.car.'+id;
  a.box(0,-.076,0,6.56,.148,4.05,ink,metal);
  a.box(0,-.022,0,6.46,.044,4.02,0x344955,rubber);
  a.box(0,2.83,0,6.61,.353,4.04,porcelain,metal);
  a.box(0,3.008,0,6.1,.034,3.74,carbon,metal);
  a.box(0,2.654,0,6.08,.046,3.62,0xdac9ac);
  for(let i=-9;i<=9;i++){
    b.box(i*.313,2.614,0,.031,.036,3.2,i%3===0?carbon:0xab9077,metal);
    b.box(i*.313,.002,0,.009,.004,3.46,steel);
  }
  for(const k of sides){
    // Pressure sills, perforated diffusers and continuous recessed luminaires.
    a.box(0,2.585,k*.71,5.91,.055,.24,light,metal,1.52);
    a.box(0,2.52,k*1.857,6.42,.358,.23,carbon,metal);
    a.box(0,2.55,k*1.742,6.3,.04,.063,gold,metal,.72);
    a.box(0,2.392,k*1.72,2.64,.524,.082,ink,metal);
    a.board(0,2.393,k*1.672,2.59,-k);
    a.box(0,2.084,k*1.78,2.54,.037,.14,teal,metal,1.15);
    a.box(0,2.705,k*2.02,6.45,.064,.033,teal,metal,.88);
    a.box(0,.012,k*1.659,2.45,.02,.097,gold,metal,.28);
    a.box(0,.009,k*1.815,2.45,.016,.17,steel,metal);
    b.box(0,.019,k*1.85,2.46,.006,.013,ink,rubber);
    for(let i=-13;i<=13;i++)b.box(i*.20,2.567,k*1.182,.13,.045,.098,steel,metal);
    // Wide end lights, with toe guards and a gently rounded laminated sill.
    const x=k*3.18;
    a.box(x,.297,0,.205,.603,3.74,carbon,metal);
    a.box(x,2.51,0,.212,.437,3.74,blue,metal);
    a.box(x,2.306,0,.236,.079,3.74,gold,metal,.58);
    a.box(k*3.116,.588,0,.27,.09,3.51,oak,timber);
    b.box(k*3.01,.55,0,.043,.084,3.38,aluminum,metal);
    b.box(k*3.061,.392,0,.028,.044,3.47,teal,metal,.44);
    glazing(p,x,1.44,0,3.71,1.70,true);
    for(const j of sides){
      // Protective rim, wind seals and end uprights. Keep all four folding
      // handholds outboard of the checked boarding rectangle.
      a.box(x,1.406,j*1.788,.221,2.782,.226,steel,metal);
      a.box(k*3.075,1.439,j*1.686,.148,2.34,.164,porcelain);
      a.box(k*2.944,1.356,j*1.523,.052,2.021,.049,aluminum,metal);
      for(const y of [.41,2.303])b.box(k*3.02,y,j*1.614,.185,.071,.22,carbon,metal);
      a.box(k*2.21,.296,j*1.861,1.946,.596,.16,blue,metal);
      a.box(k*2.16,.587,j*1.809,1.78,.092,.197,oak,timber);
      a.box(k*2.22,.354,j*1.774,1.927,.022,.031,aluminum,metal);
      a.box(k*2.08,2.361,j*1.861,1.72,.173,.155,blue,metal);
      a.box(k*1.27,1.339,j*1.856,.091,2.65,.137,steel,metal);
      a.box(k*1.273,1.335,j*1.781,.044,2.085,.027,teal,metal,.75);
      glazing(p,k*2.215,1.435,j*1.87,1.821,1.712);
      // Rooftop pickup shoes for the cross guide at the top of the lift.
      a.box(k*2.43,3.121,j*1.05,.36,.24,.65,steel,metal);
      a.box(k*2.43,3.216,j*1.05,.526,.081,.74,aluminum,metal);
      b.box(k*3.296,1.14,j*1.71,.105,1.64,.193,ink,rubber);
      for(let n=0;n<10;n++)
        b.box(k*(1.439+n*.152),.639,j*1.788,.093,.006,.028,carbon,metal);
    }
  }
  const ranges=leaves(move,panes);
  const structure=a.mesh(paint.opaque,'cabin'),detail=b.mesh(paint.opaque,'trim');
  const windows=p.mesh(paint.clear,'windows');
  const doors=move.mesh(paint.opaque,'doors'),sheets=panes.mesh(paint.clear,'door-glass');
  windows.renderOrder=sheets.renderOrder=2;
  for(const mesh of [doors,sheets]){
    mesh.geometry.boundingSphere.radius+=1.29;
    mesh.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
  }
  group.add(structure,detail,windows,doors,sheets);
  let was;
  function slide(face,open){
    const k=face*open;
    if(k===was)return;
    was=k;
    const inner=doors.geometry.attributes.position,outer=sheets.geometry.attributes.position;
    for(const q of ranges){
      const dx=q.face===face?q.side*1.265*open:0;
      for(let i=q.offset;i<q.end;i+=3)inner.array[i]=move.position[i]+dx;
      for(let i=q.glassAt;i<q.last;i+=3)outer.array[i]=panes.position[i]+dx;
    }
    inner.needsUpdate=outer.needsUpdate=true;
  }
  return {group,detail,slide};
}

export function terminal26(b,paint){
  const a=new Trim26(),d=new Trim26(),group=new T.Group(),f=b.face;
  group.name='line26.station.'+b.id;
  const accent=new T.Color(b.color).getHex();
  a.box(0,-.094,3.02*f,8,.378,1.96,stone,tile);
  a.box(0,-.094,5.05*f,b.width,.378,2.10,stone,tile);
  a.box(0,-.209,0,7.8,.293,4.08,steel,metal);
  const edge=(x,z,h)=>[x,h,f*z];
  const half=b.width/2;
  a.panel(edge(-half,6.1,platform),edge(-half,6.6,.035),edge(half,6.6,.035),edge(half,6.1,platform),stone,tile);
  // Sign boards on the outer fascia, a second one above the roofline. Both
  // remain part of the stop when its vehicle has gone up the mast.
  a.box(0,3.493,3.43*f,8.8,.34,2.62,blue,metal);
  a.box(0,3.294,3.45*f,8.56,.081,2.46,porcelain);
  a.box(0,3.543,4.734*f,8.76,.074,.041,accent,metal,1);
  a.box(0,3.228,3.348*f,5.15,.05,.327,cream,metal,1.35);
  a.box(0,2.78,2.38*f,4.35,.86,.183,ink,metal);
  a.board(0,2.781,2.483*f,4.186,f);
  for(const j of sides)a.box(j*1.812,3.248,2.38*f,.118,.119,.123,aluminum,metal);
  a.box(0,3.153,4.51*f,6.12,.178,.163,carbon,metal);
  a.box(0,3.133,4.606*f,6.08,.054,.058,teal,metal,.98);
  for(let n=-12;n<=12;n++)d.box(n*.319,3.241,3.45*f,.046,.05,2.34,oak,timber);
  for(const j of sides){
    a.box(j*3.75,1.681,b.post*f,.235,3.36,.235,blue,metal);
    a.box(j*3.75,1.82,(b.post+.126)*f,.097,2.49,.024,accent,metal,.69);
    a.box(j*3.75,.215,b.post*f,.312,.39,.321,carbon,metal);
    a.box(j*3.31,3.194,3.287*f,.18,.116,2.048,steel,metal);
    // Raised slatted waiting seats. Cast end frames expose the space
    // underneath, leaving the tactile strip and threshold completely free.
    for(const q of sides){
      a.box(j*3.16,.303,(3.25+.538*q)*f,.705,.41,.116,carbon,metal);
      d.box(j*3.16,.688,(3.25+.562*q)*f,.82,.075,.082,aluminum,metal);
      d.box(j*2.867,.565,(3.25+.562*q)*f,.045,.256,.082,aluminum,metal);
    }
    a.box(j*3.109,.49,3.25*f,.805,.162,1.35,0x1f7373,cloth);
    a.box(j*3.479,.751,3.25*f,.117,.716,1.355,0x205066,cloth);
    for(let k=0;k<6;k++)d.box(j*3.403,.585+k*.086,3.25*f,.046,.042,1.34,oak,timber);
    a.box(j*1.395,.103,4.142*f,.091,.013,3.78,teal,metal,.64);
    a.box(j*1.224,.105,4.142*f,.055,.015,3.78,carbon,metal);
    if(half>3.5)a.box(j*2.918,.11,4.893*f,.83,.021,.048,gold,metal,.34);
    for(const q of sides){
      const x=j*3.71,z=q*2.21;
      a.box(x,32.91,z,.47,66,.47,steel,metal);
      a.box(x-j*.246,32.984,z,.054,65.91,.323,aluminum,metal);
      a.box(x,32.95,z+q*.245,.174,65.87,.061,blue,metal);
      a.box(x,1.291,z,.549,2.72,.549,carbon,metal);
      a.box(x,2.52,z,.558,.114,.558,gold,metal,.62);
      for(let y=5;y<58;y+=4){
        a.box(x,y,z,.544,.152,.544,carbon,metal);
        d.box(x-j*.28,y,z,.021,.096,.425,y%12===5?gold:cream,metal,.78);
      }
    }
    // Tension diagonals on the narrow ends only. Cross-transfer levels
    // are open faces. The two guide beams stop at the shaft itself.
    for(let i=0;i<10;i++){
      const u=j*3.724,y=3.62+5.059*i,q=i%2?1:-1;
      a.beam([u,y,-q*2.18],[u,y+5.059,q*2.18],.14,.141,blue,metal);
    }
    a.box(j*3.71,65.518,0,.55,.785,4.826,carbon,metal);
    const start=2.35,end=line-b.c+2.03,len=end-start;
    for(const y of [deck,returnDeck]){
      const x=j*2.43,z=(start+end)/2;
      a.box(x,y+3.977,z,.624,.924,len,steel,metal);
      a.box(x,y+3.421,z,.784,.169,len,carbon,metal);
      a.box(x,y+3.352,z,.319,.113,len,aluminum,metal);
      a.box(x,y+4.071,z,.662,.077,len,teal,metal,.473);
      for(let n=5;n<len;n+=12)d.box(x,y+3.343,n+start,.664,.046,.873,gold,metal,.94);
    }
  }
  // Fixed joinery at sill, safety marking and raised studs.
  a.box(0,.082,f*2.04,2.54,.063,.051,aluminum,metal);
  a.box(0,.103,f*2.381,5.228,.011,.196,0xfdc254,metal,.28);
  for(let n=-23;n<=23;n++)for(const q of sides)
    d.box(n*.108,.115,(2.381+.043*q)*f,.042,.017,.045,cream,metal,.15);
  for(const q of sides){
    a.box(0,65.519,q*2.21,7.45,.772,.434,blue,metal);
    a.box(0,65.405,q*2.447,6.943,.107,.041,accent,metal,1.32);
  }
  const detail=d.mesh(paint.opaque,'furniture');
  group.add(a.mesh(paint.opaque,'platform'),detail);
  return {group,detail};
}

// Every guideway joint is integral on the same 512-bay survey used by the
// express. End faces meet across spoke zero, with no camera-relative motion.
export function track26(material){
  const group=new T.Group();group.name='line26.track';
  const at=(s,c,h)=>{
    const t=s/RING.floor,r=RING.floor-h;
    return [r*Math.sin(t),c,r*Math.cos(t)];
  };
  // Chord members need only their long faces. The extrusion joins are
  // shared with the next bay. Chunking preserves normal frustum rejection.
  for(let start=0;start<bays;start+=32){
    const a=new Trim26();
    function strip(s,t,c0,c1,y0,y1,...style){
      a.panel(at(s,c0,y0),at(s,c1,y1),at(t,c1,y1),at(t,c0,y0),...style);
    }
    for(let i=start;i<start+32;i++){
      const s=i*span,t=s+span;
      for(const y of [deck,returnDeck]){
        strip(s,t,line-2.29,line+2.29,y-.377,y-.377,blue,metal);
        strip(s,t,line+2.29,line-2.29,y-1.096,y-1.096,carbon,metal);
        for(const q of sides){
          const z=line+2.29*q;
          strip(s,t,z,z,y-.377,y-1.096,steel,metal);
          strip(s,t,z+q*.017,z+q*.017,y-.51,y-.627,teal,metal,.526);
          strip(s,t,line+q*.855,line+q*1.11,y-.271,y-.271,aluminum,metal);
          strip(s,s+2,z+q*.022,z+q*.022,y-.72,y-.903,gold,metal,1.14);
        }
      }
      // Keep the cantilever's section radial even at a quarter turn.
      // A generic "up" chosen in scene axes would roll the girder.
      const sn=Math.sin(s/RING.floor),co=Math.cos(s/RING.floor);
      const beam=(c,h,l,depth,w,color)=>a.block(new T.Vector3(...at(s,c,h)),
        new T.Vector3(co*l/2,0,-sn*l/2),new T.Vector3(-sn*depth/2,0,-co*depth/2),
        new T.Vector3(0,w/2,0),color,metal);
      beam((line-2.24+500)/2,returnDeck-1.54,1.07,.9,500-line+2.24,steel);
      beam(line+2.56,(returnDeck-1.58+deck-.457)/2,.562,deck-.457-returnDeck+1.58,.567,blue);
    }
    group.add(a.mesh(material,'rail.'+start));
  }
  return group;
}
