// EM-2 · an original two-ring electromagnetic inspection camera. Its
// enclosed index collars counter-rotate around open centres. No propellers,
// combustion plume, sky sprite or simulated propulsion authority. MIT.
import * as T from 'three';
import {Case25,paint as P,X,Y,Z,sides,add,crest25} from './service25-art-kit.js';
const {cos,sin,PI}=Math;
const pitchRadius=.056;
const up=[0,0,-1],ahead=[0,0,-1];

function carrier(mat){
  const a=new Case25();
  // Leave the centre of the yoke clear for the full pitch sweep.
  a.case([0,0,.1095],[.137,.095,.096],.016,P.slate,[X,Y,Z],P.steel);
  a.case([0,.011,.107],[.143,.086,.092],.014,P.white,[X,Y,Z],P.linen);
  a.case([0,-.034,.11],[.117,.04,.107],.009,P.coal);
  a.block([0,.056,.098],[.082,.006,.059],P.coal);
  a.label([0,.0595,.099],X,up,.015,'EM-2',P.white);
  a.case([0,-.004,.16],[.114,.067,.019],.008,P.graphite);
  a.label([0,.004,.1701],X,Y,.017,'EM-2',P.linen);
  for(const s of sides){
    a.block([s*.043,.011,.17],[.009,.031,.005],P.orange);
    a.block([s*.033,-.018,.171],[.019,.004,.004],P.marker);
    a.block([s*.061,.006,.083],[.024,.105,.024],P.rail);
    // The yaw bearing is fixed to the carrier. The pitch trunnions
    // share a real axis through the camera housing.
    a.case([s*.065,-.002,.022],[.017,.036,.096],.006,P.white);
    a.pin([s*.043,0,0],[s*.081,0,0],.023,P.steel,12);
    a.pin([s*.081,0,0],[s*.084,0,0],.018,P.coal,12);
    a.pin([s*.084,0,0],[s*.086,0,0],.01,P.amber,8);
    for(const u of [-1,0,1])a.block([s*.073,.019,.106+u*.013],[.005,.037,.005],P.coal);
    a.pin([s*.041,-.039,.071],[s*.054,-.069,.101],.004,P.steel);
    a.pin([s*.041,-.039,.134],[s*.054,-.069,.132],.004,P.steel);
    a.pin([s*.054,-.069,.071],[s*.054,-.069,.153],.005,P.rubber);
    const x=s*.128,z=.073;
    a.ring([x,-.022,z],Y,.043,.055,.044,P.graphite,24);
    for(const j of sides){
      a.ring([x,.022*j,z],j>0?Y:[0,-1,0],.043,.055,.004,P.bright,24);
      a.pin([s*.058,.004,.029+j*.025],[x,.004,z+j*.045],.008,P.steel,6);
      a.pin([s*.065,.015,.127],[x,.015,z+.045],.006,P.orange,6);
      a.pin([s*.066,-.012,.123],[x,-.012,z+.041],.006,P.steel,6);
    }
    for(let j=0;j<6;j++){
      const t=j*PI/3,u=[cos(t),0,sin(t)],v=[-sin(t),0,cos(t)];
      a.block(add([x,0,z],u,.054),[.008,.037,.016],j%2?P.copper:P.slate,[u,Y,v]);
    }
    a.block([x,0,z-.054],[.03,.014,.008],P.marker);
  }
  crest25(a,[0,-.055,.109],X,Z,.021,P.linen);
  return a.mesh('EM-2 · magnetic carrier',mat);
}
function armature(mat){
  const a=new Case25();
  a.ring([0,-.013,0],Y,.028,.041,.026,P.copper,20);
  for(const s of sides){
    a.ring([0,s*.013,0],s>0?Y:[0,-1,0],.028,.032,.003,P.coal,20);
    for(let j=0;j<4;j++){
      const t=j*PI/2,u=[cos(t),0,sin(t)],v=[-sin(t),0,cos(t)];
      a.block(add([0,s*.016,0],u,.035),[.009,.006,.021],j===0?P.white:P.amber,[u,Y,v]);
    }
  }
  return a.mesh('EM-2 · induction collar',mat);
}

function camera(mat){
  const a=new Case25();
  a.case([0,0,.002],[.112,.082,.072],.014,P.white,[X,Y,Z],P.steel);
  a.case([0,0,-.032],[.099,.067,.012],.009,P.slate);
  a.pin([0,0,-.036],[0,0,-.046],.032,P.coal,20);
  a.ring([0,0,-.045],ahead,.022,.03,.008,P.steel,24);
  a.ring([0,0,-.053],ahead,.022,.026,.003,P.amber,24);
  a.pin([0,0,-.043],[0,0,-.052],.0215,P.lens,24);
  a.pin([0,0,-.052],[0,0,-.0527],.011,P.shadow,16);
  a.pin([-.005,.006,-.0527],[-.005,.006,-.0532],.003,P.aqua,8);
  for(const s of sides){
    a.case([s*.04,0,-.04],[.016,.048,.011],.004,P.rubber);
    for(let j=-1;j<=1;j++){
      a.pin([s*.04,.014*j,-.044],[s*.04,.014*j,-.048],.0057,P.light,8);
    }
    a.block([s*.027,.041,.001],[.021,.003,.039],P.rail);
    a.pin([s*.057,0,0],[s*.061,0,0],.015,P.coal,12);
  }
  return a.mesh('EM-2 · inspection optics',mat);
}

export function drone25(mat){
  const root=new T.Group(),body=new T.Group(),lens=camera(mat),loops=[];
  root.name='EM-2';root.add(body);body.add(carrier(mat),lens);
  for(const s of sides){
    const rotor=armature(mat);
    rotor.position.set(s*.128,0,.073);body.add(rotor);loops.push(rotor);
  }
  function update(p,clock,firstPerson){
    const valid=p&&[p.x,p.y,p.z,p.yaw,p.pitch].every(Number.isFinite);
    root.visible=!!valid&&!firstPerson;
    if(!valid)return;
    root.position.set(p.x,p.y,p.z);root.rotation.y=-p.yaw;
    // A rotation about the pitch bearing would otherwise move the camera
    // off its host-specified eye. Translate the yoke instead of the view.
    body.position.set(0,-pitchRadius*sin(p.pitch),pitchRadius*cos(p.pitch));
    lens.rotation.x=p.pitch;
    const phase=(p.powered??true)?clock*.108:0;
    loops[0].rotation.y=phase;loops[1].rotation.y=-phase;
  }
  return {root,body,lens,loops,update};
}
