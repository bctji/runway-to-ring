// The seat owns these two frames. Geometry and reach share the same transform,
// which never includes either eye, the camera look direction or the other hand. MIT.
const tilt=-.47, columns=[-.053,.053], rows=[.080,0,-.080];
const freeze=Object.freeze;
const bank=(side,ids)=>{
  const yaw=-side*.84, sx=Math.sin(tilt),cx=Math.cos(tilt),sy=Math.sin(yaw),cy=Math.cos(yaw);
  const origin=freeze([side*.416,-.310,-.350]);
  // Columns of Ry(yaw) Rx(tilt). Positive local Z points toward the pilot.
  const across=freeze([cy,0,-sy]),up=freeze([sy*sx,cx,cy*sx]),out=freeze([sy*cx,-sx,cy*cx]);
  const cells=ids.map((id,i)=>{
    const x=columns[i%2],y=rows[i>>1];
    const point=origin.map((p,k)=>p+x*across[k]+y*up[k]+.028*out[k]);
    return freeze({id,x,y,point:freeze(point)});
  });
  return freeze({side,origin,tilt,yaw,across,up,out,cells:freeze(cells)});
};
export const BANKS13=freeze([
  bank(-1,['gear','brake','coverL','coverR','cutL','cutR']),
  bank( 1,['crew','guard','hands','tv','fd','tie'])
]);
export const SWITCHES13=freeze(Object.fromEntries(BANKS13.flatMap(b=>b.cells.map(c=>[c.id,c.point]))));
export const HOVER13=.100, TOUCH13=.045;

// Index-pad proximity only. An untracked hand, the aim ray, and a reach
// behind the face cannot target anything. Narrow gutters separate the
// controls even at full hover distance. A trigger edge is a separate test.
export function hit13(tip) {
  if(tip?.length!==3||!Number.isFinite(tip[0])||!Number.isFinite(tip[1])||!Number.isFinite(tip[2]))return null;
  const b=BANKS13[+(tip[0]>0)];
  const x=tip[0]-b.origin[0],y=tip[1]-b.origin[1],z=tip[2]-b.origin[2];
  const project=v=>x*v[0]+y*v[1]+z*v[2];
  const depth=project(b.out)-.028;
  if(depth<-.021||depth>HOVER13+1e-9)return null;
  const u=project(b.across),v=project(b.up);
  const c=b.cells[(v>.040?0:v<-.040?4:2)+(u>0?1:0)];
  if(Math.abs(u-c.x)>.044||Math.abs(v-c.y)>.037)return null;
  const d=Math.hypot(tip[0]-c.point[0],tip[1]-c.point[1],tip[2]-c.point[2]);
  return d<=HOVER13+1e-9?{id:c.id,point:c.point,distance:d}:null;
}
