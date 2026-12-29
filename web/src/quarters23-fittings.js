// Furniture is measured against the walking clearances. Cabinets have a
// toe kick, the bench is standing height and the cartridges occupy their
// own removable slots. No scene timers or invented stock. MIT.
import {Batch23,palette as p,X,Y,Z,plus,sides,ellipse,rounded,
  METAL,CLOTH,LAMP,GUIDE,STATUS,SEAL,PUMP,HEAT,FEED} from './quarters23-material.js';
import {wheel23} from './quarters23-hull.js';

const {PI,sin,cos}=Math;
const tilt=.293,up=[0,cos(tilt),-sin(tilt)],normal=[0,sin(tilt),cos(tilt)];
export const console23={origin:[-.8,1.132,-.879],up,normal,w:.82,h:.441};
const lockHeight=.878;
export const labels23=[
  {origin:console23.origin,u:X,v:up,w:.82,h:.441,region:0},
  {origin:[1.538,lockHeight,-.947],u:X,v:Y,w:.47,h:.106,region:1},
  {origin:[1.538,lockHeight,.947],u:[-1,0,0],v:Y,w:.47,h:.106,region:1},
  {origin:[.19,.89,-.741],u:X,v:Y,w:.516,h:.116,region:2},
];

// Tapered, stitched layers and shallow channels across a quilt.
function bunk(a){
  const x=-.499,z=.781;
  a.block([x,.205,.709],[1.966,.354,.411],p.blue);
  a.block([x,.384,.761],[2.073,.045,.602],p.brass,METAL);
  for(let i=0;i<3;i++){
    const u=x+.635*(i-1);
    a.block([u,.214,.501],[.612,.274,.043],p.pearl);
    a.block([u,.234,.471],[.17,.044,.029],p.slate,METAL);
    a.block([u,.235,.451],[.131,.018,.012],p.chrome,METAL);
    a.block([u+.246,.133,.475],[.035,.035,.017],i===1?p.orange:p.pine);
  }
  const pad=(y,w,d,b=.041)=>rounded([x,y,z],X,Z,w,d,b);
  a.band(pad(.403,1.033,.304),pad(.478,1.031,.343),p.pine,CLOTH);
  a.band(pad(.478,1.031,.343),pad(.556,1.021,.339),p.ivory,CLOTH);
  a.face(pad(.556,1.021,.339),p.paper,CLOTH);
  // Nine individually lofted channels with a narrow selvedge across the foot.
  const rib=(u,h)=>{
    const shape=[[-.333,-.071],[-.308,-.012],[-.212,.012],[0,.025],[.223,.014],[.301,-.012],[.329,-.071]];
    return shape.map(([v,dy])=>[u,.585+h+dy,z+v]);
  };
  for(let i=0;i<9;i++){
    const u=-.953+i*.162,shade=i===1?p.mint:i===2?p.brass:i===7?p.pine:p.quilt;
    const low=rib(u,0),crest=rib(u+.081,.037),high=rib(u+.162,0);
    a.band(low,crest,shade,CLOTH,false);a.band(crest,high,shade,CLOTH,false);
    if(!i)a.face(low,p.pine,CLOTH);
    if(i===8)a.face(high,p.pine,CLOTH);
    for(const j of [0,6]){
      const seam=[low[j],crest[j],high[j]];
      a.band(seam,seam.map(v=>plus(v,Y,-.046)),p.pine,CLOTH,false);
    }
  }
  // A short turned-down sheet and the soft pillow at the head.
  a.block([-.956,.613,.781],[.069,.053,.622],p.ivory,CLOTH);
  const pill=(y,w,h)=>rounded([-1.231,y,.779],X,Z,w,h,.058);
  a.band(pill(.56,.194,.229),pill(.633,.22,.269),p.pearl,CLOTH);
  a.band(pill(.633,.22,.269),pill(.707,.169,.229),p.paper,CLOTH);
  a.face(pill(.707,.169,.229),p.paper,CLOTH);
  a.block([-1.469,.684,.764],[.047,.406,.545],p.blue,CLOTH);
  for(const i of sides){
    const u=x+.878*i;
    a.tube([u,.387,.501],[u,.57,.472],.015,p.chrome);
    a.tube([u,.57,.472],[u-i*.132,.57,.472],.017,p.brass);
  }
  // Reading lamp and book pocket, clear of the two side lights.
  a.tube([-1.441,1.134,1.19],[-1.356,1.052,.994],.017,p.steel);
  a.tube([-1.356,1.055,.994],[-1.3,.979,.966],.052,p.orange,METAL,10,.084);
  a.tube([-1.3,.979,.966],[-1.294,.972,.964],.068,p.sun,LAMP);
  a.block([.388,.706,1.139],[.366,.173,.086],p.pine,CLOTH);
  for(let i=0;i<3;i++){
    const u=.265+i*.077;
    a.block([u,.791,1.122],[.062,.167-i*.023,.072],i===1?p.coral:p.paper,CLOTH);
  }
}

function galley(a){
  // Lockers have an inset plinth so boots clear the worktop.
  a.block([-.351,.407,-.869],[2.076,.754,.408],p.slate);
  a.block([-.343,.809,-.915],[2.135,.052,.616],p.pearl);
  a.block([-.343,.776,-.619],[2.121,.022,.019],p.brass,METAL);
  a.block([-.846,.422,-.644],[1.008,.641,.024],p.black);
  for(let i=0;i<3;i++){
    const y=.221+i*.205;
    a.block([-.846,y,-.626],[.963,.183,.017],p.ivory);
    a.block([-.824,y+.019,-.612],[.663,.047,.009],p.steel,METAL);
    a.block([-1.231,y+.011,-.611],[.063,.093,.009],i===2?p.orange:p.pine);
    a.block([-.824,y+.028,-.605],[.584,.012,.006],p.seal);
  }
  // Seven bays match the initial cartridge and the three possible pairs.
  for(let i=0;i<7;i++){
    const u=-.171+.115*i;
    a.block([u,.554,-.659],[.101,.284,.013],p.black);
    a.block([u,.374,-.637],[.014,.029,.051],p.brass,METAL);
  }
  a.block([.178,.198,-.638],[.871,.266,.038],p.pearl);
  for(let i=0;i<3;i++)a.block([-.088+.267*i,.195,-.615],[.223,.066,.013],p.black);
  // Finite gas manifold and its isolating lever.
  for(const i of sides){
    const x=.184+i*.169,col=i<0?p.ice:p.brass;
    a.tube([x,.842,-1.119],[x,1.017,-1.119],.091,p.chrome,METAL,12);
    a.tube([x,1.017,-1.119],[x,1.081,-1.119],.091,p.steel,METAL,12,.036);
    a.tube([x,1.081,-1.119],[x,1.139,-1.119],.023,p.brass);
    a.tube([x,1.092,-1.119],[x,1.107,-1.119],.061,col);
    a.tube([x,1.139,-1.119],[.184,1.139,-1.119],.014,p.steel);
  }
  // Seal fault flag above the removable cartridge bay.
  a.block([.19,.892,-.786],[.583,.168,.079],p.blue);
  a.block([.516,.893,-.779],[.033,.121,.058],p.red,SEAL);
  a.block([.184,1.137,-1.092],[.136,.074,.05],p.black,METAL);
  a.block([.184,1.137,-1.064],[.107,.022,.009],p.ice,FEED);
}

function instruments(a){
  const {origin:o}=console23;
  const frame=(wd,ht,r,depth)=>rounded(plus(o,normal,depth),X,up,wd/2,ht/2,r);
  a.block([-.8,.941,-1.039],[.213,.222,.134],p.blue,METAL);
  a.block([-.8,.853,-.965],[.608,.036,.307],p.slate,METAL);
  a.plate(frame(.955,.563,.047,-.097),frame(.955,.563,.047,-.029),p.black,METAL);
  a.band(frame(.955,.563,.047,-.029),frame(.915,.523,.031,-.018),p.brass,METAL);
  a.face(frame(.915,.523,.031,-.018),p.seal);
  a.block(plus(o,normal,-.009),[.846,.467,.011],p.black,0,[X,up,normal]);
  for(const s of sides){
    for(const j of sides){
      const q=plus(plus(o,X,.436*s),up,.207*j);
      a.tube(plus(q,normal,-.019),plus(q,normal,-.009),.01,p.steel,METAL,6);
    }
  }
  const flags=[PUMP,HEAT,FEED,GUIDE,STATUS,SEAL];
  for(let i=0;i<6;i++){
    const x=-1.068+i*.109;
    a.block([x,.848,-.695],[.083,.022,.092],p.slate);
    a.block([x,.873,-.694],[.065,.033,.069],i===5?p.orange:i<2?p.pine:p.pearl);
    a.block([x,.891,-.706],[.044,.002,.012],i===1?p.sun:p.ice,flags[i]);
  }
  // Two knurled selectors flank the key bank.
  for(const i of sides){
    const x=-.796+i*.414;
    a.tube([x,.836,-.696],[x,.902,-.696],.053,p.black,METAL,12);
    a.tube([x,.899,-.696],[x,.913,-.696],.049,p.steel,METAL,12);
    a.block([x,.914,-.721],[.009,.002,.035],p.orange);
  }
  // Bar grips, gas couplings and mirrored chamber pressure strips.
  for(const s of sides){
    const z=s*.951;
    a.block([1.538,lockHeight,s*1.023],[.556,.206,.135],p.blue);
    a.block([1.538,lockHeight,z+s*.004],[.511,.15,.008],p.black);
    a.tube([1.536,.325,s*.859],[1.536,.709,s*.859],.151,p.steel,METAL,12);
    for(const h of [.36,.656])a.tube([1.536,h,s*.859],[1.536,h+.044,s*.859],.159,p.orange);
    a.tube([1.535,.711,s*.859],[1.534,.8,s*.953],.039,p.chrome);
    a.tube([1.266,.52,s*.661],[1.819,.52,s*.661],.018,p.brass);
    for(const u of [1.266,1.819]){
      a.tube([u,.52,s*.661],[u,.52,s*1.11],.016,p.steel);
      a.tube([u,.859,s*1.014],[u,1.01,s*1.173],.022,p.chrome);
    }
  }
}

export function inventory23(){
  const a=new Batch23();
  // Index the kits backwards, then the modules forwards, so both lists
  // can grow from one common boundary with a single contiguous draw.
  for(let i=6;i>=0;i--){
    const u=-.171+.115*i;
    a.block([u,.551,-.633],[.076,.237,.037],p.orange);
    a.block([u,.496,-.612],[.059,.063,.008],p.paper);
    a.block([u,.626,-.616],[.074,.039,.017],p.chrome,METAL);
  }
  const boundary=a.idx.length;
  for(let i=0;i<3;i++)a.block([-.088+.267*i,.195,-.609],[.194,.044,.009],p.mint);
  return {batch:a,boundary,perKit:boundary/7,perModule:(a.idx.length-boundary)/3};
}

function worktop(a){
  a.block([-5.544,.407,0],[.426,.777,1.454],p.slate);
  a.block([-5.528,.81,0],[.509,.044,1.734],p.ivory);
  a.block([-5.269,.798,0],[.022,.038,1.724],p.brass,METAL);
  for(const i of sides){
    for(let j=0;j<3;j++){
      a.block([-5.318,.182+.22*j,.348*i],[.041,.193,.645],p.pearl);
      a.block([-5.29,.221+.22*j,.348*i],[.018,.034,.228],p.blue);
    }
  }
  // A microscope and a slide carriage.
  a.block([-5.508,.856,-.53],[.279,.045,.241],p.black);
  a.tube([-5.594,.872,-.561],[-5.654,1.142,-.561],.035,p.steel);
  a.tube([-5.654,1.142,-.561],[-5.476,1.238,-.505],.045,p.ivory);
  a.tube([-5.476,1.238,-.505],[-5.403,1.353,-.473],.04,p.slate);
  a.tube([-5.403,1.353,-.473],[-5.374,1.391,-.452],.057,p.black);
  a.tube([-5.476,1.221,-.505],[-5.474,1.037,-.505],.046,p.chrome);
  a.tube([-5.474,1.037,-.505],[-5.474,.993,-.505],.028,p.brass);
  a.block([-5.506,.933,-.512],[.144,.02,.191],p.steel,METAL);
  a.block([-5.49,.95,-.471],[.081,.008,.177],p.mint);
  // Dry mineral coupons in a sealed split rack.
  a.block([-5.455,.861,.534],[.187,.056,.409],p.black);
  for(let i=0;i<4;i++){
    const z=.39+i*.096;
    a.tube([-5.456,.887,z],[-5.456,1.025,z],.034,i%2?p.steel:p.ivory);
    a.tube([-5.456,1.025,z],[-5.456,1.052,z],.037,i===2?p.coral:p.pine);
  }
  a.block([-5.484,.847,0],[.304,.022,.226],p.pine);
  a.block([-5.48,.863,0],[.283,.011,.207],p.paper);
  for(let j=0;j<4;j++)a.block([-5.572+.02*j,.869,0],[.005,.001,.14],p.steel);
  a.tube([-5.588,.884,.131],[-5.371,.884,.131],.012,p.orange);
}

function lab23(a){
  worktop(a);
  // A pinned folding seat opposite a narrow observation counter.
  a.block([-3.518,.325,.962],[.723,.547,.181],p.slate);
  a.block([-3.518,.512,.915],[.644,.133,.331],p.coral,CLOTH);
  a.block([-3.518,.779,1.069],[.633,.427,.113],p.blue,CLOTH);
  for(const i of sides){
    const x=-3.518+i*.329;
    a.tube([x,.506,.782],[x,.506,1.041],.026,p.chrome);
    a.tube([x,.517,.769],[x,.232,1.021],.023,p.brass);
    a.tube([x,.641,.784],[x,.641,1.092],.025,p.chrome);
  }
  a.block([-3.993,.712,-.997],[2.311,.061,.443],p.pearl);
  a.block([-3.993,.676,-.789],[2.301,.034,.026],p.brass,METAL);
  for(const i of sides){
    const x=-3.993+i*.938;
    a.tube([x,.682,-.816],[x,.314,-.934],.022,p.steel);
    a.block([x,.821,-.996],[.236,.157,.282],p.blue,CLOTH);
    a.block([x,.82,-.85],[.159,.043,.013],p.ivory);
  }
  // Field binoculars in their yoke, aimed toward the side window.
  a.tube([-4.532,.745,-.966],[-4.532,1.083,-.966],.036,p.slate);
  a.block([-4.532,1.071,-.966],[.273,.083,.082],p.steel,METAL);
  for(const i of sides){
    const x=-4.532+i*.065;
    a.tube([x,1.137,-.812],[x,1.159,-1.107],.048,p.black);
    a.tube([x,1.157,-1.025],[x,1.162,-1.108],.065,p.brass);
  }
  // A thermal flask in a fitted cup holder.
  a.tube([-3.854,.744,-.908],[-3.854,.802,-.908],.073,p.slate);
  a.tube([-3.854,.793,-.908],[-3.854,.969,-.908],.056,p.coral);
  a.tube([-3.854,.964,-.908],[-3.854,1.001,-.908],.058,p.chrome);
  wheel23(a,-5.286,.403,0,.092,p.brass);
}

export function fittings23(a,lab){
  if(lab)lab23(a);
  else{bunk(a);galley(a);instruments(a)}
}
