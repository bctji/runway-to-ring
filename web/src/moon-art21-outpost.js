// Surface equipment is modelled with the craft's own shape kit. MIT.
import {Shape,box,rod,lathe,ball} from './craft-mesh.js';
import {kit21} from './moon-art21-kit.js';

const {X,Y,Z,sides,mesh,crate,panel,foot,dish,beam,pin,crest,serial,chalk,white,cloth,rail,
  copper,foil,dark,steel,bright,slate,glass,lit,lamp}=kit21;

// A Survey cache, with an uncrewed descent stage and a removable pallet.
// Height is 3.00 m including the mast and feet span the 1.65 m support.
export function cache21(material) {
  const a=new Shape();
  lathe(a,[0,0,0],Y,[[.31,.377],[.66,.199],[.69,.38],[.8,.433]],slate,{n:12,flat:true});
  lathe(a,[0,0,0],Y,[[.7,0],[.7,.72],[.78,.908],[1.51,.908],[1.68,.68],[1.68,0]],foil,{n:8,flat:true});
  for(const h of [.78,1.45])pin(a,[0,h,0],[0,h+.066,0],.923,rail);
  for(const i of sides){
    for(const j of sides) {
      const x=1.023*i,z=1.023*j;
      foot(a,x,z);
      beam(a,[x,.08,z],[.598*i,1.43,.598*j],.059,bright);
      beam(a,[x,.08,z],[.854*i,.592,.854*j],.08,dark);
      beam(a,[x,.13,z],[i*.09,.808,j*.707],.036,steel);
      beam(a,[x,.13,z],[i*.707,.808,j*.09],.036,steel);
      ball(a,[i*.705,1.083,j*.278],.313,white,{n:10,squash:[1,1.26,1]});
    }
    panel(a,0,1.661,1.116*i,.436,.414,.456,6,true);
    beam(a,[0,1.22,i*.62],[0,1.62,i*1.22],.06,bright);
  }
  pin(a,[0,1.62,0],[0,1.861,0],.446,steel);
  box(a,[0,1.944,0],[.293,.132,.301],chalk);
  for(const i of sides) {
    box(a,[.298,1.947,.138*i],[.028,.111,.105],slate);
    pin(a,[.311,1.95,.138*i],[.394,1.95,.138*i],.078,dark);
    pin(a,[.394,1.95,.138*i],[.399,1.95,.138*i],.052,glass);
  }
  pin(a,[0,2.04,0],[0,2.464,0],.047,bright);
  dish(a,0,2.407,0,.507);
  pin(a,[.283,1.542,.402],[.283,2.91,.402],.021,steel);
  pin(a,[.283,2.91,.402],[.283,3,.402],.047,lamp);
  // Cache faces the initial observer on the -X / +Z diagonal after yaw.
  crate(a,.911,1.045,0,.253,.277,.45,white);
  box(a,[1.184,1.059,0],[.025,.167,.339],dark);
  for(const j of sides){
    box(a,[1.215,1.059,.272*j],[.017,.131,.039],rail);
    box(a,[1.168,1.047,.405*j],[.024,.24,.024],slate);
    box(a,[1.19,1.239,.405*j],[.014,.047,.031],steel);
  }
  for(let i=0;i<4;i++)
    box(a,[1.211,1.067,(i-1.5)*.113],[.007,.083,.039],slate);
  serial(a,[1.168,.83,0],X,.068,'01',slate);
  crest(a,[.929,1.545,0],X,.096,dark);
  const body=mesh(a,'Survey cache',material);
  const ready=new Shape();
  for(let i=0;i<4;i++)box(ready,[1.222,1.067,(i-1.5)*.113],[.016,.083,.039],lit);
  const bars=mesh(ready,'Cache · available kits',material);
  body.add(bars);
  return {body,bars};
}

function science(a) {
  for(let i=0;i<3;i++){
    const t=i*Math.PI*2/3, x=.64*Math.cos(t), z=.64*Math.sin(t);
    foot(a,x,z,-.04);
    beam(a,[x,.027,z],[0,.689,0],.041,bright);
    beam(a,[x*.87,.121,z*.87],[0,.24,0],.019,slate);
  }
  pin(a,[0,.377,0],[0,.673,0],.319,foil);
  pin(a,[0,.678,0],[0,.728,0],.339,chalk);
  box(a,[0,.804,0],[.196,.082,.199],cloth);
  for(const i of sides){
    pin(a,[.176,.799,i*.099],[.261,.799,i*.099],.067,dark);
    pin(a,[.26,.799,i*.099],[.271,.799,i*.099],.051,glass);
  }
  pin(a,[0,.88,0],[0,1.1,0],.038,rail);
  pin(a,[0,1.105,0],[0,1.189,0],.097,lit);
  panel(a,-.175,.943,-.434,.28,.216,.21,6);
}
function solar(a) {
  for(const i of sides){
    for(const j of sides){
      foot(a,.507*i,.707*j,-.084);
      beam(a,[.507*i,0,.707*j],[0,.707,0],.048,steel);
    }
    panel(a,0,1.43,.78*i,.711,.728,.627,10,true);
    for(const j of sides)beam(a,[0,.82,0],[.372*j,1.31+.277*j,.967*i],.034,steel);
    pin(a,[0,1.295,.018*i],[0,1.352,i*1.36],.067,bright);
  }
  pin(a,[0,.071,0],[0,1.326,0],.119,bright);
  pin(a,[0,1.252,0],[0,1.453,0],.151,rail);
  crate(a,0,.302,0,.291,.205,.43,white);
  box(a,[.298,.339,0],[.014,.046,.164],lit);
}
function beacon(a) {
  pin(a,[0,-.097,0],[0,.203,0],.369,steel);
  pin(a,[0,.202,0],[0,.514,0],.228,foil);
  for(const i of sides)beam(a,[0,.14,.313*i],[0,.922,0],.029,slate);
  for(let j=0;j<4;j++)pin(a,[0,.458+j*.472,0],[0,.931+j*.472,0],.093-j*.009,j%2?rail:chalk);
  pin(a,[0,2.278,0],[0,2.38,0],.21,dark);
  pin(a,[0,2.383,0],[0,2.655,0],.149,lit);
  pin(a,[0,2.66,0],[0,2.739,0],.207,rail);
  pin(a,[0,2.74,0],[0,2.8,0],.093,lamp);
}
function habitat(a) {
  // Rigid core, ribbed pressure envelope, end docking ring and sample bay.
  for(const i of sides)for(const j of sides){
    const x=i*1.42,z=j*1.105;
    foot(a,x,z,-.145);
    beam(a,[x,-.191,z],[x,.93,z],.093,bright);
    beam(a,[x,.16,z],[i*.957,1.13,z],.047,slate);
  }
  const h=1.653, center=[0,h,0];
  const profile=[[-2.115,0],[-2.115,.843],[-1.84,1.235],[-1.478,1.404]];
  for(let k=0;k<8;k++)profile.push([-1.4+k*.4,1.401],[-1.2+k*.4,1.496]);
  profile.push([1.728,1.375],[1.96,1.228],[2.109,.997],[2.109,0]);
  lathe(a,center,X,profile,chalk,{n:24});
  for(const i of sides) {
    const d=[i,0,0];
    lathe(a,center,d,[[1.326,1.481],[1.365,1.527],[1.443,1.527],[1.495,1.416]],slate,{n:24,flat:true});
    lathe(a,center,d,[[1.688,1.4],[1.785,1.388],[1.971,1.247]],copper,{n:24});
    // Side inspection ports and a recessed thermal radiator.
    for(const k of [-.749,.122,.911]){
      pin(a,[k,1.74,i*1.366],[k,1.74,i*1.503],.264,slate);
      pin(a,[k,1.74,i*1.502],[k,1.74,i*1.524],.196,glass);
    }
    box(a,[0,.82,i*1.19],[1.15,.252,.074],cloth);
    for(let k=0;k<6;k++)box(a,[0,.642+.067*k,i*1.27],[1.093,.013,.055],steel);
  }
  pin(a,[2.03,h,0],[2.17,h,0],1.016,dark);
  pin(a,[2.17,h,0],[2.239,h,0],.941,rail);
  pin(a,[2.238,h,0],[2.25,h,0],.847,slate);
  pin(a,[2.25,h,0],[2.273,h,0],.77,white);
  pin(a,[2.271,h+.249,0],[2.31,h+.249,0],.304,steel);
  pin(a,[2.309,h+.249,0],[2.318,h+.249,0],.258,glass);
  box(a,[2.309,h-.304,0],[.044,.041,.204],rail);
  crest(a,[2.28,h-.129,0],X,.071);
  serial(a,[2.28,h-.538,0],X,.137,'01',dark);
  crest(a,[-2.122,h,0],[-1,0,0],.521);
  for(const i of sides){
    pin(a,[2.299,h-.41,i*.546],[2.299,h+.23,i*.546],.04,steel);
    box(a,[2.236,h+.603,i*.677],[.039,.059,.086],lit);
    beam(a,[2.411,.201,i*.499],[2.138,1.01,i*.499],.055,bright);
  }
  for(let i=0;i<4;i++)box(a,[2.53-i*.107,.158+i*.191,0],[.132,.031,.478],i?steel:rail);
}

export function build21(id,material) {
  const a=new Shape();
  ({science,solar,beacon,habitat})[id](a);
  return mesh(a,id,material);
}

export function sample21(material) {
  const a=new Shape();
  // Surveyor's witness stake. The rock stays in place after sampling.
  pin(a,[0,-.093,.352],[0,.526,.352],.023,bright);
  pin(a,[0,.474,.352],[0,.578,.352],.059,rail);
  const body=mesh(a,'Witness stake',material), cap=new Shape();
  pin(cap,[0,.511,.352],[0,.603,.352],.073,lamp);
  const flag=mesh(cap,'Sample · uncollected',material);
  body.add(flag);
  return {body,flag};
}
