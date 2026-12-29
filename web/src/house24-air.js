// Conservative model-flight enclosure, independent of door and eye
// positions. The house and both porches are off-limits to the RC model.
// Roof slopes use actual inclined planes, leaving the sky lane open. MIT.
const {hypot,max,min}=Math;
const forms=[];
function protect(x0,x1,z0,z1,y0,y1,ridge=null){
  const planes=[[1,0,0,x1],[-1,0,0,-x0],[0,0,1,z1],[0,0,-1,-z0],[0,1,0,y1],[0,-1,0,-y0]];
  if(ridge){
    const [axis,center,pitch]=ridge;
    for(const sign of [-1,1]){
      const n=sign*pitch;
      planes.push([axis==='x'?n:0,1,axis==='z'?n:0,y1+center*n]);
    }
  }
  forms.push(planes.map(([x,y,z,d])=>[x,y,z,d,hypot(x,y,z)]));
}
protect(-8.52,2.22,-10.505,.178,0,6.37);
protect(-8.57,-3.416,-.11,1.537,0,6.38);
protect(1.77,8.54,-6.452,2.512,0,3.49);
protect(-3.779,2.43,-.14,2.464,0,3.911);
protect(-1.913,.817,2.285,2.591,0,.222);
protect(-6.166,1.26,-13.439,-10.27,0,4.56);
protect(-5.68,-4.151,-12.922,-11.363,4.51,5.49);
protect(-2.34,.36,-14.022,-13.433,0,.234);
protect(-9.018,2.719,-10.914,.583,6.106,9.481,['z',-5.17,2.91/5.61]);
protect(-9.037,-2.979,-4.479,1.761,6.011,9.171,['x',-6,2.68/2.88]);
protect(1.319,8.965,-6.663,2.484,3.143,6.511,['x',5.14,2.906/3.7035]);
protect(-7.855,-6.463,-6.739,-5.68,6.334,9.837);

export function sweepHouse24(ax,ay,az,bx,by,bz,r=.28){
  if(![ax,ay,az,bx,by,bz,r].every(Number.isFinite)||r<0)return {kind:'invalid',t:0};
  if(min(ay,by)>9.84+r||min(ax,bx)>9+r||max(ax,bx)<-9.04-r||
    min(az,bz)>2.6+r||max(az,bz)<-14.03-r)return null;
  const dx=bx-ax,dy=by-ay,dz=bz-az;
  let first=Infinity;
  for(const planes of forms){
    let start=0,end=1;
    for(const [x,y,z,d,size] of planes){
      const rate=x*dx+y*dy+z*dz,gap=d+size*r-(x*ax+y*ay+z*az);
      if(rate>1e-12)end=min(end,gap/rate);
      else if(rate< -1e-12)start=max(start,gap/rate);
      else if(gap<0){start=2;break}
      if(start>end)break;
    }
    if(start<=end)first=min(first,start);
  }
  return first===Infinity?null:{kind:'house',t:first};
}
