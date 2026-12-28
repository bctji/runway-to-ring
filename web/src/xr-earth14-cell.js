// The emptied E-01. Local metres, +Y up, -Z out through the opening. The
// origin is the support point, 1.20 m below the pilot's recorded position.
// One assembly for the shell and fittings, one for the marker, one shadow.
import * as T from 'three';
import {Shell13,seal,pearl,webbing,nickel,alloy,graphite,heel,amber} from './xr-body13-mesh.js';

export const CELL_RADIUS14=.75;
const fire=0xf66328,red=0xbb3823,ivory=0xf2eed7,seat=0x233449,felt=0x42586a;
const pi=Math.PI;

// Raised stencil on front and back. Keep the lettering in the same draw
// and depth buffer as the casing. It can be read from either approach.
function number(g,y,z,front){
  g.mount([0,y,z],[0,front?pi:0,0],()=>{
    g.pad(seal,0,0,0,418,130,15,22);
    const rows=['111 000 111 010','100 000 101 110','111 111 101 010','100 000 101 010','111 000 111 111'];
    for(const [j,row] of rows.entries()){
      for(let i=0;i<row.length;i++)if(row[i]==='1'){
        g.pad(ivory,(i-7)*21,(2-j)*19,9,21,19,3,1);
      }
    }
    for(const d of [-1,1])g.pad(amber,d*186,0,9,9,72,3,2);
  });
}

function assembly(opened){
  const g=new Shell13();
  // Flattened shock pan, sacrificial band and raised nose fairing.
  g.loft(heel,[[0,10,-8,352,420],[0,52,-8,403,464],[0,197,-8,445,500],
    [0,211,-8,444,500,graphite],[0,251,-8,448,509],[0,258,-8,445,502,seal],
    [0,265,-8,450,507,fire],[0,374,-8,455,515],[0,393,-8,449,501,pearl],
    [0,411,-8,438,487],[0,418,-8,427,473,seal]],28,[1,0,0],.55);
  g.pad(pearl,0,446,-503,705,247,103,70,[-.11,0,0]);
  g.pad(graphite,0,559,-500,699,36,106,16);
  number(g,443,-571,true);
  // Seat and integrated pressure bulkhead.
  g.pad(graphite,0,1001,306,856,1290,313,173,[-.09,0,0]);
  g.pad(pearl,0,1192,440,688,806,139,112,[-.09,0,0]);
  g.pad(fire,0,1494,466,534,171,92,62);
  number(g,1489,518,false);
  g.pad(seal,0,936,157,678,998,197,129,[-.12,0,0]);
  g.pad(seat,0,543,-89,676,188,622,79,[.06,0,0]);
  for(let k=0;k<4;k++){
    g.pad(felt,0,721+k*127,34+15*k,479,121,109,48,[-.12,0,0]);
    g.pad(felt,0,643,-291+98*k,500,39,89,14);
  }
  g.pad(seat,0,1379,101,459,348,171,84,[-.08,0,0]);
  g.pad(felt,0,1393,14,342,193,78,47,[-.08,0,0]);
  for(const d of [-1,1]){
    // Twin side pods, suspension pads and landing skids.
    g.pad(heel,360*d,45,-24,141,90,821,39);
    g.pad(nickel,360*d,89,-24,129,32,797,14);
    for(const z of [-334,307])g.loft(graphite,[[367*d,89,z,49],[421*d,303,z,61]],9);
    g.pad(pearl,d*389,630,-61,182,545,759,82,[.21,0,0]);
    g.pad(seal,d*403,891,-117,142,42,684,20,[.21,0,0]);
    g.pad(fire,d*458,638,-99,59,241,691,22,[.21,0,0]);
    g.pad(seal,d*490,604,-245,13,119,204,6,[.21,0,0]);
    for(let k=0;k<5;k++)g.pad(alloy,d*498,562+21*k,-241+5*k,9,8,150,3,[.21,0,0]);
    g.loft(nickel,[[372*d,365,358,83],[372*d,423,358,102],[372*d,1099,358,102],
      [372*d,1161,358,80],[372*d,1178,358,37,37,seal]],16);
    for(const y of [561,972])g.loft(graphite,[[372*d,y,358,108],[372*d,y+49,358,108]],16);
    // The same two protective arches the seated pilot could see.
    const arc=[[d*359,834,-311,35],[d*438,1082,-360,33],[d*432,1403,-342,33],
      [d*314,1614,-226,31],[d*184,1668,74,30],[d*166,1628,350,32]];
    g.loft(graphite,arc,12);
    g.loft(nickel,arc.map(([x,y,z])=>[x+d*26,y,z,8]),7);
    g.loft(amber,arc.slice(1,3).map(([x,y,z])=>[x,y,z-32,7]),7);
    // Shoulder webbing drapes over the sides of the unoccupied seat.
    g.loft(webbing,[[d*255,1333,94,39,11],[d*247,1257,-36,39,12],
      [d*308,961,-95,39,11],[d*337,801,-174,39,11],[d*293,724,-246,39,10]],8,[1,0,0],.42);
    g.pad(nickel,d*297,731,-252,98,86,22,13,[.27,0,0]);
    g.pad(red,d*297,731,-269,59,49,10,9,[.27,0,0]);
    g.pad(amber,d*371,844,-421,52,93,39,10);
    for(let k=0;k<3;k++)g.pad(seal,d*371,821+25*k,-444,54,12,8,2,[0,0,-.31]);
    // Used risers stay bundled against the shell, inside its footprint.
    if(opened)for(let k=0;k<6;k++){
      const x=(76+k*58)*d,z=566-9*k;
      g.loft(k%3===0?fire:ivory,[[x,196,z,43,40],[x+d*15,246,z+13,54,61],
        [x-d*17,385,z+10,64,70],[x+d*11,522,z+7,54,55],
        [x,664,z,32,37],[x*.87,704,z-61,18,21]],10,[1,0,0],.82);
    }
  }
  // Raised loop between the knees, pull cables and short locator mast.
  g.pad(heel,0,606,-434,182,126,123,22);
  for(const d of [-1,1])g.loft(alloy,[[d*43,653,-434,5],[d*43,766,-434,5]],7);
  g.loft(amber,[[-43,763,-434,12],[-54,790,-434,12],[-33,806,-434,12,12,seal],
    [0,808,-434,12,12,amber],[33,806,-434,12,12,seal],[54,790,-434,12,12,amber],[43,763,-434,12]],9);
  g.loft(seal,[[0,1511,321,149],[0,1695,321,108],[0,1717,321,48,48,nickel],
    [0,1844,321,27],[0,1852,321,64,64,seal],[0,1877,321,64]],16);
  return g.geometry();
}

export function recoveryCell14(cell){
  const group=new T.Group();
  group.name='E-01 · Recovery cell';
  const shell=new T.Mesh(assembly(cell?.canopy>.01),
    new T.MeshPhongMaterial({vertexColors:true,shininess:37,specular:0x303c47,emissive:0x111720}));
  shell.name='E-01 · Empty seat';
  const marker=new T.Mesh(new T.CylinderGeometry(.045,.055,.089,16),
    new T.MeshBasicMaterial({toneMapped:false}));
  marker.name='E-01 · Locator';
  marker.position.set(0,1.919,.321);
  const shade=new T.Mesh(new T.PlaneGeometry(1.48,1.48),
    new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying vec2 p;
        void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 p;
        void main(){gl_FragColor=vec4(.013,.016,.023,.57*(1.-smoothstep(.42,1.,length(p))));}`
    }));
  shade.name='E-01 · Contact';shade.rotation.x=-pi/2;shade.position.y=.061;
  group.add(shade,shell,marker);
  for(const mesh of [shell,marker,shade])mesh.material.userData.must=true;
  const update=now=>{
    const a=Math.max(0,Math.cos((now||0)*.0043))**8;
    marker.material.color.setRGB(.91+.09*a,.19+.64*a,.028+.36*a);
  };
  update(0);
  return {group,shade,update,dispose(){
    group.removeFromParent();
    for(const m of [shade,shell,marker]){m.geometry.dispose();m.material.dispose();}
    group.clear();
  }};
}
