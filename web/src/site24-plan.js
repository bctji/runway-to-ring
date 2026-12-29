// Shared tangent stations. This module is safe in a worker and has no dependency
// on rendering, game state, city-plan, core, or the collision engine. MIT.
import {home24,homes24,trees24,fences24,offset24,car24} from './court24-plan.js';
import {roof24,lobby24,levels24,elevator24,umbrellas24,pots24} from './riviera24-plan.js';

const {cos,sin,abs,atan2,max,min}=Math;
const R=5000;
export const sites24=Object.freeze({
  homestead:Object.freeze({s:29431,c:306}),
  riviera:Object.freeze({s:7516,c:270})
});

// +x is across, +y inward and -z spinward. Use a tangent point even at
// the edges of the court. This is the same rigid transform as the visit.
export function siteFrame24(id,radius=R){
  const {s,c}=sites24[id],a=s/radius,u=sin(a),v=cos(a);
  return {O:[radius*u,c,radius*v],X:[0,1,0],Y:[-u,0,-v],Z:[-v,0,u]};
}

const items=[];
const flat={x:0,z:0,yaw:0};
function place(zone,id,kind,q,x,z,width,depth,base,top,tree=false){
  const [X,Z]=offset24(q,x,z),a=q.yaw;
  const centre=(base+top)/2,da=atan2(-Z,R-centre);
  const ca=cos(da),sa=sin(da);
  // Each Airspace box has its own tangent. Project all eight corners into
  // it so a turning eave and the high side of a slab are never clipped.
  let l=0,w=0,bottom=Infinity,h=-Infinity;
  for(const dx of [-width/2,width/2])for(const dz of [-depth/2,depth/2]){
    const u=dx*cos(a)+dz*sin(a),v=Z-dx*sin(a)+dz*cos(a);
    for(const y of [base,top]){
      const along=-v*ca-(R-y)*sa,up=R+v*sa-(R-y)*ca;
      l=max(l,abs(along*cos(a)-u*sin(a)));
      w=max(w,abs(along*sin(a)+u*cos(a)));
      bottom=min(bottom,up);h=max(h,up);
    }
  }
  const site=sites24[zone];
  items.push(Object.freeze({id:'site24-'+id,zone,kind,s:site.s+R*da,c:site.c+X,
    angle:-a,l:2*l+.01,w:2*w+.01,bottom:bottom-.005,h:h+.005,proxy:true,tree}));
}

const court=(...row)=>place('homestead',...row);
const hotel=(...row)=>place('riviera',...row);
const house=(id,kind,x0,x1,z0,z1,base,top)=>
  court(id,kind,home24,(x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,base,top);
// house24-air: independent masses leave the recess behind the garage open.
house('brookhaven','house',-9.018,2.719,-10.914,.583,-.15,9.481);
house('bay','house',-9.037,-2.979,-4.479,1.761,-.15,9.171);
house('garage','garage',1.319,8.965,-6.663,2.512,-.15,6.511);
house('front','porch',-3.779,2.43,-.14,2.591,-.15,3.911);
house('balcony','balcony',-6.166,1.26,-13.439,-10.27,-.15,4.56);
house('garden-step','step',-2.34,.36,-14.022,-13.433,-.15,.234);
house('flue','chimney',-7.855,-6.463,-6.739,-5.68,6.334,9.837);
for(const [i,q] of homes24.entries()){
  court('house-'+i,'house',q,0,-4.6,14.45,10.45,-.65,q.h+2.415);
  court('porch-'+i,'porch',q,-.88,.86,4.1,1.98,-.65,q.h>5?3.66:3.24);
  if(i%3!==2)court('chimney-'+i,'chimney',q,i%2?3.679:-4.366,-5.986,1.39,.97,q.h,q.h+3.11);
}
for(const [i,[x,z,h]] of trees24.entries()){
  const grade=R-Math.sqrt(R*R-z*z);
  court('tree-'+i,'tree',flat,x,z,h*.721,h*.721,grade-.017,grade+h*1.064,true);
}
for(const [i,[q,x,z,u,v]] of fences24.entries())
  court('fence-'+i,'fence',q,(x+u)/2,(z+v)/2,abs(u-x)+.142,abs(v-z)+.142,-.2,1.81);
court('wagon','wagon',car24,0,0,4.921,2.01,-.08,1.69);
court('mast','windsock',flat,-13.25,11.8,.14,.14,0,3.4);
court('sock','windsock',flat,-13.25,11.8,2.46,2.46,2.18,3.41);

const L=lobby24,P=roof24,E=elevator24;
hotel('riviera','hotel',flat,(L.x0+L.x1)/2,(L.z0+L.z1)/2,L.x1-L.x0+.62,L.z1-L.z0+1.2,-.2,69.95);
hotel('lift','lift',flat,E.x,9.35,3.84,3.32,-.2,75.3);
hotel('terrace','terrace',flat,0,(P.z0+P.z1)/2,P.x1-P.x0+.22,P.z1-P.z0+.24,69.74,levels24.roof+1.13);
hotel('pergola','pergola',flat,-10.83,8.42,8.04,6.6,72,75.47);
hotel('canopy','canopy',flat,-.83,-12.52,18.7,5.5,0,3.54);
hotel('stop','shelter',flat,-.852,-18.391,10.13,3.56,0,3.31);
for(const side of [-1,1]){
  hotel('bed-'+side,'planter',flat,side*13.34,-.963,1.41,32,-.04,.71);
  for(const end of [-1,1])hotel('post-'+side+'-'+end,'lamp',flat,side*14.32,
    -.98+end*14.79,.116,.116,0,2.56);
}
for(const [i,[x,z]] of pots24.roof.entries())hotel('palm-'+i,'palm',flat,x,z,2.91,2.91,72,75.8);
for(const [i,[x,z]] of umbrellas24.entries())hotel('parasol-'+i,'parasol',flat,x,z,3.8,3.8,72,75.1);
// Original avenue from tower24, with the same exclusions as the rendered trees.
export const avenue24=[];
for(let i=0;i<27;i++){
  const a=i*2*Math.PI/27,x=22.1*cos(a)-3,z=19.32*sin(a)+1;
  if(z< -13&&abs(x+1.4)<9)continue;
  avenue24.push(Object.freeze({x,z}));
  hotel('avenue-'+i,'tree',flat,x,z,3.85,3.85,0,5.88,true);
}
Object.freeze(avenue24);
export const siteBoxes24=Object.freeze(items);

// The regular tree shader and the near walking renderer use the same
// rooted positions as the physical register. Keep the original stand IDs.
export const siteTrees24=Object.freeze(items.filter(b=>b.tree).map((b,i)=>Object.freeze({
  id:2000000+i,zone:b.zone,s:b.s,c:b.c,g:Math.max(0,b.bottom),h:b.h,
  kind:[0,1,4,0,1][i%5],own:.44+.55*((i*.61803398875+.13)%1)
})));
