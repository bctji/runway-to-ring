// Right glove patterns. Mirror the assembly about x for the left hand.
// A hand has two independent motions, the grip and the index. MIT.
import {Shell13,fabric,fold,light,seal,heel,glove,pearl,alloy,nickel,graphite,amber,mint} from './xr-body13-mesh.js';

function palm(b,walk){
  // Wrist and pleated gas seal. The flight sleeve picks up under the
  // locking ring, the short walking sleeve finishes in a soft hem.
  const end=walk?145:108;
  b.loft(fabric,[[0,-2,32,29,27],[1,-2,47,33,30],[1,-3,63,34,32],
    [1,-3,94,35,34],[0,-4,end-8,37,35],[0,-4,end,33,31]],16);
  for(const z of [42,49,96,102]){
    const r=z<60?35:38;
    b.loft(heel,[[0,-3,z-2,r-3,r-5],[0,-3,z,r,r-2],[0,-3,z+2,r,r-2,fold],
      [0,-3,z+4,r-3,r-5,seal]],16);
  }
  if(walk)b.loft(fold,[[0,-4,129,38,36],[0,-4,134,40,38,fabric],
    [0,-4,139,40,38,alloy],[0,-4,143,37,35,fold]],16);
  b.loft(seal,[[0,-3,53,34,33],[0,-3,55,39,37],[0,-3,57,40,38,nickel],
    [0,-3,60,40,38,pearl],[0,-3,66,40,38],[0,-3,67,39,37,graphite],
    [0,-3,69,39,37,seal],[0,-3,82,40,38],[0,-3,83,40,38,alloy],
    [0,-3,84,41,39,mint],[0,-3,88,41,39],[0,-3,89,41,39,pearl],
    [0,-3,92,41,39],[0,-3,94,38,36,graphite],[0,-3,95,35,33,seal]],20);
  b.pad(heel,37,-3,75,26,26,8,5,[0,Math.PI/2,0]);
  b.pad(alloy,41,-3,75,20,18,5,3,[0,Math.PI/2,0]);
  b.pad(amber,44,-3,75,11,11,2,1.5,[0,Math.PI/2,0]);
  // Palm heel, palm pad and shaped dorsal shell. The knuckles fan out
  // slightly across the four metacarpals, away from the heel of the hand.
  b.loft(glove,[[0,-2,42,29,26],[3,-3,32,34,26],[7,-3,12,42,24],
    [8,-2,-10,45,21],[9,-1,-23,44,17],[10,0,-32,36,12]],16,undefined,.82);
  b.loft(heel,[[-15,-5,32,18,8],[-14,-4,21,30,10],[-10,-5,4,35,8],
    [-7,-3,-14,38,6],[-5,-2,-26,31,5]],14,undefined,.8);
  b.loft(fold,[[25,-1,31,22,5],[28,-1,21,34,7],[28,-2,2,39,7],
    [25,-2,-17,40,6],[19,-2,-24,36,4]],16,undefined,.74);
  const back=[0,Math.PI/2,0];
  b.pad(pearl,33,0,3,43,60,9,9,back);
  b.pad(graphite,37.5,0,3,31,43,3,5,back);
  b.pad(seal,39,0,3,27,39,2,4,back);
  for(const y of [-6,5])b.pad(mint,40,y,3,17,4,1.4,1,back);
  for(const y of [-24,24])b.pad(alloy,38,y,3,14,2,1.5,.8,back);
}

// Longitudinal creases follow their own phalanges as they curl. The broad
// contrast patch at the end of the free index meets fingerTip11's contact
// at the cap center. The remaining fingers are relaxed at rest.
function digits(b,held,index){
  b.loft(glove,[
    [9,30,-17,13.5,13.5],[8,33,-31,13.1,13.6],[5,34,-42,12,12.8],
    [4,34,-44,12,13,fold],
    ...(index?[
      [-2,34,-50,11.6,12],[-7,34,-52,11.6,12,glove],
      [-19,34,-53,11.5,11.8],[-24,34,-52,11.6,12,heel],
      [-32,34,-48,11.5,11.3],[-37,34,-43,11.1,11,amber],
      [-42,34,-34,10.7],[-43,34,-28,8],[-43,34,-25,1.5]
    ]:[
      [1,34,-51,11.6,12],[.3,34,-53,11.6,12,glove],
      [-9,35,-73,11.3,11.8],[-10,35,-75,11.6,12,heel],
      [-16,35,-88,11.3,11.6],[-16.5,35,-89.5,11.1,11,amber],
      [-19,35,-97,10.6],[-20,35,-103,7],[-20,35,-105,1.5]
    ])
  ],14);
  b.pad(pearl,19,33,-33,21,17,8,5,[0,1.29,0]);
  for(let i=0;i<3;i++){
    const y=10-21*i,r=11.2-.7*i,k=3*i;
    b.loft(glove,[
      [12,y,-19+k,r+1,r+2],[12,y,-32+k,r+.8,r+1.7],
      [10,y,-43+k,r+.6,r+1],[9,y,-45+k,r+.6,r+1,fold],
      ...(held?[
        [3,y,-49+k,r+.2,r+.5], [1,y,-50+k,r,r+.5,glove],
        [-13,y,-52+k,r],[-19,y,-51+k,r,r+.2,heel],
        [-30,y,-47+k,r],[-38,y,-39+k,r],[-43,y,-28+k,r],
        [-43,y,-22+k,r,r,light],[-42,y,-16+k,r*.83],[-39,y,-13+k,r*.35]
      ]:[
        [7,y,-51+k,r+.2,r+.5],[6,y,-53+k,r,r+.5,glove],
        [0,y,-63+k,r],[-4,y,-66+k,r,r+.2,heel],
        [-12,y,-70+k,r],[-21,y,-70+k,r],[-30,y,-65+k,r],
        [-34,y,-59+k,r,r,light],[-36,y,-54+k,r*.83],[-36,y,-51+k,r*.35]
      ])
    ],12);
    b.pad(pearl,22,y,-31+k,21,16-i,8,5,[0,1.43,0]);
  }
  b.loft(glove,[
    [-8,16,23,19,16],[-15,23,14,18,17],[-22,25,5,16,15],
    [-23,25,4,15,15,fold],
    ...(held?[
      [-30,23,-2,14,14],[-32,23,-3,14,14,glove],[-40,21,-6,13,13],
      [-44,20,-8,12,13,heel],[-48,19,-14,11],[-49,19,-20,8],[-49,19,-23,3]
    ]:[
      [-28,28,0,14,14],[-30,29,-1,14,14,glove],[-38,33,-4,13,13],
      [-41,34,-6,12,13,heel],[-45,35,-13,11],[-46,35,-19,8],[-46,35,-22,3]
    ])
  ],14);
}

export function glove13(walking=false){
  const make=(held,index)=>{
    const b=new Shell13();
    palm(b,walking);digits(b,held,index);
    return b.geometry();
  };
  const g=make(false,false);
  // Separate targets affect disjoint digits. A squeeze never prevents an
  // extended index from reaching the lift call button during a walk.
  for(const [held,index] of (walking?[[true,false]]:[[true,false],[false,true]])){
    const curled=make(held,index);
    for(const key of ['position','normal'])(g.morphAttributes[key]??=[]).push(curled.attributes[key]);
    curled.dispose();
  }
  g.computeBoundingSphere();
  return g;
}

// Removable palm grips, carried with the actual controller. Their broad
// end caps separate the power lever by feel and colour from the stick.
export function grip13(lever){
  const b=new Shell13();
  b.loft(heel,[[-18,-67,-19,14,13],[-18,-65,-19,18,17,alloy],
    [-18,-61,-19,19,18,seal],[-18,-48,-19,18,17],
    [-18,34,-22,16,14],[-18,47,-22,19,17,graphite],
    [-18,50,-22,20,18,seal]],14,[1,0,0]);
  b.pad(lever?amber:graphite,-18,54,-22,lever?68:44,43,19,8,[-Math.PI/2,0,0]);
  b.pad(heel,-18,64,-22,lever?52:36,32,4,5,[-Math.PI/2,0,0]);
  if(lever){
    for(const x of [-35,-18,-1])b.pad(nickel,x,66,-22,6,21,2,2,[-Math.PI/2,0,0]);
  }else{
    b.loft(alloy,[[-21,65,-25,11],[-21,69,-25,10],[-21,70,-25,9,9,mint],[-21,72,-25,8]],12,[1,0,0]);
    b.pad(amber,-5,66,-16,5,12,3,1,[-Math.PI/2,0,0]);
  }
  return b.geometry();
}
