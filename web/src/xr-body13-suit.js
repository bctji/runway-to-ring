// Folded flight suit, lap restraint and jointed foot wells. One rigid
// assembly per moving segment. The ejection grip occupies the open gap. MIT.
import {Vector3} from 'three';
import {Shell13,fabric,fold,light,webbing,seal,heel,glove,ash,alloy,nickel,graphite,amber,mint} from './xr-body13-mesh.js';

export const KNEE13=[.190,-.570,-.378];
const up=[-Math.PI/2,0,0];
// Segment-local +Z toward the elbow for both sleeves. Extra folds overlap
// inside the elbow and behind the gauntlet for a continuous fabric surface.
export function sleeve13(upper){
  const b=new Shell13();
  if(upper){
    b.loft(fabric,[[0,0,-42,16],[0,0,-24,46],[0,0,3,59],
      [0,0,38,63,64],[0,0,68,64,64,light],[0,0,74,62,62,fabric],
      [0,0,83,63],[0,0,85,65,65,ash],[0,0,89,65,65],
      [0,0,90,65,65,webbing],[0,0,111,62],[0,0,112,63,63,heel],
      [0,0,115,62],[0,0,117,59,59,fabric],[0,0,123,61],[0,0,130,57,58,fold],
      [0,0,143,57,58,fabric],[0,0,151,60],[0,0,172,61],
      [0,0,210,55],[0,0,218,57,57,fold],[0,0,229,54,55],
      [0,0,235,58,57,fabric],[0,0,248,56],[0,0,253,49,50,fold],
      [0,0,261,53,52,webbing],[0,0,284,54],[0,0,309,51],
      [0,0,329,43],[0,0,344,24],[0,0,347,8]],14);
  }else{
    b.loft(fabric,[[0,0,-20,26],[0,0,0,34],[0,0,8,37,36,webbing],
      [0,0,12,40,39,heel],[0,0,16,40,39],[0,0,17,41,40,alloy],
      [0,0,22,41,40],[0,0,23,41,40,seal],[0,0,28,42,41],[0,0,33,37,36,fold],
      [0,0,40,41,40,light],[0,0,47,43,42,fabric],
      [0,0,52,43,42],[0,0,54,45,44,ash],[0,0,58,45,44],
      [0,0,59,46,45,glove],[0,0,65,46,45],[0,0,66,46,45,fold],
      [0,0,70,46,45],[0,0,73,44,43,fabric],
      [0,1,94,46,46],[0,0,103,44,45,fold],[0,-1,110,47,47,fabric],
      [0,0,119,49,48],[0,0,129,46,45,fold],[0,0,135,50,49,light],
      [0,0,144,52,51,fabric],[0,0,147,52,51],[0,0,149,54,53,graphite],
      [0,0,152,54,53],[0,0,154,54,53,heel],[0,0,168,55,54],
      [0,0,169,55,54,graphite],[0,0,172,55,54],[0,0,177,52,51,fabric],
      [0,0,187,49,49,fold],[0,0,193,52,51,webbing],
      [0,0,210,53,51],[0,0,219,50,50,fold],[0,0,227,52],[0,0,248,50],
      [0,0,266,41],[0,0,275,20]],16);
    // A reflective piping strip follows each sleeve along its outside,
    // crossing only the smooth part of the compression panel.
    for(const s of [-1,1]){
      b.loft(ash,[[s*25,33,73,2],[s*26,37,94,2],[s*26,35,104,2],
        [s*26,38,114,2],[s*28,36,129,2],[s*29,40,140,2],[s*30,41,169,2]],6);
    }
    b.pad(alloy,0,53,160,30,19,6,3,up);
    b.pad(webbing,0,56,160,21,13,3,2,up);
    b.pad(mint,0,58,160,11,3,1,1,up);
  }
  return b.geometry();
}

// The right flap carries a sewn delta and orbital arc. Two pencils ride
// under the left pocket's elastic. Nothing here is an interactive control.
function pocket(b,s){
  b.mount([187*s,-503,-239],[-1.39,0,.12*s],()=>{
    b.pad(fold,0,0,0,109,127,17,16);
    b.pad(light,0,0,9,98,111,8,12);
    b.pad(webbing,0,-3,14,91,93,6,9);
    b.pad(ash,0,31,19,82,26,8,6);
    b.pad(heel,14*s,31,24,30,19,7,4);
    b.pad(s<0?amber:mint,14*s,31,28,20,6,3,2);
    for(const x of [-39,39])b.pad(fabric,x,-14,17,4,55,3,1);
    if(s>0){
      b.loft(ash,[[0,-15,16,29],[0,-15,19,29],[0,-15,19.5,26,26,seal]],20);
      b.loft(mint,[[-23,-25,20,1.4],[-10,-20,20,1.4],[10,-17,20,1.4],[23,-17,20,1.4]],6);
      for(const k of [-1,1])b.pad(glove,8*k,-12,21,6,32,2,2,[0,0,k*.58]);
      b.loft(amber,[[12,-1,19,4],[12,-1,21,4]],8);
    }else{
      for(const k of [-1,1]){
        const x=13*k;
        b.loft(k<0?amber:ash,[[x,-40,24,5],[x,4,24,5],[x,5,24,5,5,alloy],
          [x,11,24,5],[x,14,24,4,4,seal]],8,[1,0,0]);
      }
      b.pad(fold,0,-19,27,59,21,7,4);
      b.pad(light,0,-19,31,49,7,2,2);
    }
  });
}

const rubber=0x090e14,edge=0x343e48,shell=0x202935,lining=0x141b25;
const leather=0x16191d,quarter=0x20252a,welt=0x3f4345,lace=0x6c706e,eyelet=0x8d9390;
function kneeCap(b,side){
  b.mount([190*side,-507,-384],[-1.55,0,.065*side],()=>{
    // Wide elastic wings follow the knee back under the leg. Keeper,
    // webbing and stud sit together on a slightly canted tangent.
    for(const x of [-1,1])for(const y of [-1,1]){
      const h=y*34;
      b.loft(lining,[[x*38,h,4,14,5],[x*56,h,3,14,6],[x*67,h,-6,14,6],
        [x*73,h,-30,13,5],[x*74,h,-61,12,5],[x*62,h,-96,12,4]],8,undefined,.54);
      b.mount([x*60,h,3],[0,x*.58,y*x*.09],()=>{
        b.pad(edge,0,0,0,15,28,5,3);
        b.pad(rubber,0,0,2,10,22,3,2);
        b.loft(alloy,[[0,0,3,3],[0,0,5,3]],7);
      });
    }
    // Successive elliptical sections form the padded gasket, rolled lip,
    // recessed return and continuously domed front of the graphite cup.
    b.loft(rubber,[[0,0,-23,73,64],[0,0,-12,80,70,lining],
      [0,0,-4,80,70],[0,0,2,76,67,edge],[0,0,5,72,63,rubber],
      [0,0,7,70,62],[0,0,10,70,62,edge],[0,0,12,68,60,0x55606a],
      [0,0,13,65,57,lining],[0,0,13.5,63,55,rubber],[0,0,16,62,54,shell],
      [0,0,23,55,49],[0,0,30,45,41],[0,0,35,34,32],
      [0,0,38,21,19],[0,0,39,10,9]],24);
  });
}

export function lap13(){
  const b=new Shell13();
  // Taper away behind the eye. The shoulder and head space stays open
  // even on a look back through the canopy.
  b.loft(webbing,[[0,-705,37,124,94],[0,-657,23,159,115,fabric],
    [0,-582,32,157,106],[0,-534,42,149,110],[0,-507,48,155,102],
    [0,-487,65,151,102],[0,-452,88,152,98],[0,-397,117,151,87,fold],
    [0,-376,149,134,54]],18,[1,0,0],.77);
  for(const s of [-1,1]){
    // 184 mm clear at the emergency pull even with both knee pads on.
    b.loft(fabric,[[99*s,-661,69,86,91],[106*s,-649,13,91,90],
      [134*s,-625,-67,89,87],[161*s,-611,-113,89,85],[174*s,-606,-134,84,82,fold],
      [176*s,-605,-139,86,82,webbing],[177*s,-604,-141,89,85],
      [181*s,-599,-165,90,84],[181*s,-599,-166,91,85,ash],
      [181*s,-598,-170,91,85],[181*s,-598,-171,89,84,fold],
      [181*s,-596,-175,86,80,fabric],[182*s,-593,-193,86,79],
      [185*s,-582,-241,81,74],[187*s,-579,-280,79,70],
      [186*s,-577,-307,76,68,fold],[187*s,-576,-314,79,68,fabric],
      [190*s,-573,-351,76,66],[190*s,-570,-378,70,65],
      [188*s,-574,-408,61,61],[187*s,-581,-435,45,50,fold],
      [184*s,-589,-448,26,32]],16,undefined,.83);
    // Reinforced outer seam.
    b.loft(light,[[204*s,-546,-93,3.5],[232*s,-532,-162,3.3],
      [235*s,-526,-220,3],[232*s,-519,-270,3],[231*s,-524,-307,3]],7);
    pocket(b,s);
    kneeCap(b,s);
    // Hip belt webbing feeds into the central quarter-turn buckle.
    b.loft(seal,[[s*183,-604,18,20,31],[s*151,-559,-32,19,31],
      [s*96,-536,-72,14,30],[s*43,-528,-87,13,30],[s*23,-528,-88,13,27]],10,[0,1,0],.45);
    b.pad(alloy,s*116,-529,-68,28,60,11,5,[-1.07,-.5*s,-.16*s]);
    b.pad(webbing,s*116,-523,-69,17,49,7,3,[-1.07,-.5*s,-.16*s]);
    b.loft(webbing,[[s*45,-531,-73,21,12],[s*61,-498,-45,22,12],
      [s*90,-457,-17,22,13],[s*108,-415,16,23,13],[s*120,-390,52,23,12]],10,[1,0,0],.52);
  }
  b.loft(heel,[[0,-543,-86,45],[0,-525,-89,50],[0,-513,-92,48,48,alloy],
    [0,-506,-94,45,45,nickel],[0,-504,-94,37,37,seal],[0,-499,-96,34]],20,[1,0,0]);
  b.pad(graphite,0,-497,-95,57,39,11,9,[-1.33,0,.25]);
  b.pad(amber,0,-490,-96,38,12,5,4,[-1.33,0,.25]);
  return b.geometry();
}

export function shin13(){
  const b=new Shell13();
  b.loft(fold,[[0,8,-8,60,62],[0,-59,-63,68,61,fabric],
    [0,-74,-78,62,59,fold],[0,-88,-93,66,61,fabric],
    [0,-128,-133,65,61],[0,-161,-162,61,57],[0,-175,-173,54,54,fold],
    [0,-184,-181,57,56,fabric],[0,-211,-205,58,55],[0,-238,-227,53,53,webbing],
    [0,-295,-271,52,51],[0,-333,-291,48,47]],14,[1,0,0]);
  b.loft(heel,[[0,-197,-195,60,56],[0,-214,-207,60,57],[0,-216,-209,59,57,alloy],
    [0,-225,-216,58,56]],14,[1,0,0]);
  return b.geometry();
}

// A right boot last. Local +Y runs heel to toe, +Z is up from the sole.
// Each station specifies fore/aft, lateral offset, half-width, crown height
// and arch lift. The medial arch and swept outer toe mirror at the ankle.
const last=[
  [-125,0,15,51,5],[-121,0,34,74,3],[-108,0,45,93,1],[-83,1,48,102,0],
  [-51,2,48,113,0],[-34,3,46,129,3],[-20,5,44,136,12],[-2,6,45,129,14],
  [14,6,47,113,10],[33,5,51,103,4],[53,4,54,94,1],[69,2,56,87,0],
  [85,1,57,80,0],[98,0,57,77,0],[102,-1,57,76,0],[106,-1,57,77,1],
  [127,-5,54,73,3],[142,-8,46,67,5],[154,-12,35,57,8],[161,-16,23,47,10],
  [164,-17,9,38,13]
];
function bootLast(b){
  const start=b.p.length/3,p=new Vector3();
  // Sole lugs, the double welt, rubber rand and leather upper share a
  // continuous outline so the layers stay crisp when the foot pivots.
  const section=[
    [1,20,rubber],[1,14,welt],[1,12,edge],[.99,10,rubber],[.97,2,rubber],
    [.90,0,rubber],[0,0,rubber],[-.90,0,rubber],[-.97,2,rubber],[-.99,10,rubber],
    [-1,12,edge],[-1,14,welt],[-1,20,rubber],
    [-.97,.00,quarter],[-.95,.40,leather],[-.84,.71,quarter],
    [-.65,.89,leather],[-.4,.97,leather],[0,1,leather],[.4,.97,leather],
    [.65,.89,leather],[.84,.71,quarter],[.95,.4,leather],[.97,.00,quarter]
  ];
  for(const [y,c,w,h,lift] of last){
    for(const [x,z,material] of section){
      const upper=z<=1&&material!==rubber;
      const height=upper?lift+20+z*(h-lift-20):z+lift;
      const c1=upper&&y===102?rubber:upper&&y===106?welt:material;
      b.vertex(p.set(c+w*x,y,height),c1);
    }
  }
  b.close(start,section.length,last.length,new Vector3(0,-125,29),new Vector3(-17,164,33),rubber,leather);
  // Deep tread shows at the two heel edges and the ball of the foot.
  for(const [y,x,w] of [[-98,0,94],[-70,1,97],[-47,2,94],[54,4,109],[82,0,116],[112,-2,115],[136,-7,99]]){
    b.loft(rubber,[[x-w/2,y,8,8,6],[x+w/2,y,8,8,6]],6,undefined,.56);
  }
}

function lacing(b){
  // Gusseted tongue and two quarters. The cord crosses over and under
  // alternate eyelets, then climbs a pair of hooks at the ankle.
  const rows=[[2,131],[18,115],[36,104],[53,96],[70,89],[87,82]];
  b.loft(rubber,rows.map(([y,z])=>[2,y,z-5,28,6]),8,[1,0,0],.64);
  for(const k of [-1,1]){
    b.loft(quarter,rows.map(([y,z])=>[2+30*k,y,z-9,13,8]),8,[1,0,0],.76);
    for(let i=0;i<rows.length;i++){
      const [y,z]=rows[i],x=2+24*k;
      b.loft(eyelet,[[x,y,z-8,5],[x,y,z,5]],6);
      if(!i)continue;
      const [prev,h]=rows[i-1],over=(i%2?1:-1)*k;
      b.loft(lace,[[2-24*k,prev,h,2.9],[2,(prev+y)/2,(h+z)/2+5+over*2.2,2.9],
        [x,y,z,2.9]],6,[0,0,1]);
    }
  }
}

export function boot13(){
  const b=new Shell13();
  bootLast(b);
  // Reinforced heel counter and ankle, padded collar and folded tongue.
  b.loft(leather,[[0,-65,41,56,46],[0,-63,84,61,52],
    [0,-57,112,65,53],[0,-56,127,65,54,quarter],[0,-54,136,63,51,leather],
    [0,-55,147,65,53],[0,-54,157,62,52,rubber],[0,-55,165,64,54,quarter],
    [0,-57,179,65,55],[0,-58,188,67,57,rubber],[0,-58,192,67,57,welt],
    [0,-60,196,65,56,leather],[0,-61,202,64,54],[0,-62,207,58,49,rubber]],14,undefined,.82);
  b.loft(rubber,[[0,-60,18,53,46],[0,-65,34,58,49],[0,-66,57,58,49],
    [0,-66,63,57,49,welt],[0,-67,66,55,48,leather]],12,undefined,.65);
  for(const k of [-1,1]){
    // Stitched quarters sweep from instep toward the heel counter.
    b.loft(welt,[[k*47,-90,78,1.9],[k*51,-65,99,1.9],[k*49,-35,109,1.9],
      [k*38,6,111,1.9],[k*36,38,94,1.9],[k*39,80,76,1.9]],6);
    b.loft(edge,[[k*44,-24,122,4],[k*48,-23,143,4],[k*48,-26,177,4]],6);
    b.loft(quarter,[[k*25,3,123,10,6],[k*25,4,157,12,7],[k*26,2,181,11,6]],8,[1,0,0]);
  }
  lacing(b);
  return b.geometry();
}

export function pedal13(){
  const b=new Shell13();
  // The rudder bar lies across the ball of the foot. A scalloped heel
  // stop and side brackets leave the boot silhouette visible from above.
  b.loft(graphite,[[-78,63,-10,21,9],[-72,63,-10,24,10,alloy],
    [72,63,-10,24,10],[78,63,-10,21,9,graphite]],8,undefined,.58);
  for(const s of [-1,1]){
    b.loft(heel,[[s*67,62,-9,16,9],[s*56,-53,-15,12,8],[s*45,-109,-9,10,8]],8,[1,0,0]);
    b.loft(alloy,[[s*70,63,-12,10],[s*70,63,4,10],[s*70,63,5,6,6,heel]],8);
  }
  b.loft(graphite,[[-46,-102,-7,10],[-34,-126,-5,11],[0,-133,-2,12],
    [34,-126,-5,11],[46,-102,-7,10]],8,[0,0,1]);
  b.loft(alloy,[[0,63,-13,19],[0,46,-84,17],[0,0,-126,15]],8);
  return b.geometry();
}
