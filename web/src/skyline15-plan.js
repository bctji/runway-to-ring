// Landmarks in the 17C tangent frame. All lengths are metres. The original
// native skyline, the city streets and this survey share a single projection.
// No render state, random consumption, visibility or time enters the survey. MIT.
import data from '../data/skyline15.json' with { type: 'json' };
import { START } from './core.js';
import { RE } from './frames.js';
import { DOWNTOWNS, towers } from './earth-lights.js';
import { makeLandmark15 } from './skyline15-shapes.js';

const K = 111195, east = K * Math.cos(START.lat * Math.PI/180);
const project = (lat,lon) => [(lon-START.lon)*east,(lat-START.lat)*K];
const floor = (e,n) => -(e*e+n*n)/(2*RE);
const slug = name => name.toLowerCase().replace(/\s+/g,'-');
const locals = place => towers({...place,lat0:START.lat,lon0:START.lon});
const [dallas] = DOWNTOWNS, turn = locals(dallas)[0].turn;

function site(name,city,x,y,angle,w,d,h,style,roof=h) {
  return {id:'dfw-'+slug(city)+'-'+slug(name),name,city,x,y,angle,w,d,h,style,roof,base:floor(x,y)};
}

// The two secondary surveys give centres, radii, counts and a height range.
// Choose *empty* blocks in the existing street grids. A local score selects
// varied parcels while avoiding adjacent identical towers or undrawn suburbs.
function district([name,lat,lon,radius,count,low,high]) {
  const place=DOWNTOWNS.find(t=>t.name===name), old=locals(place);
  const angle=old[0].turn, c=Math.cos(angle),s=Math.sin(angle);
  const [X,Y]=project(place.lat,place.lon), [cx,cy]=project(lat,lon);
  const pool=[], out=[];
  const limit=Math.floor((place.wide+200)/95);
  for(let i=-limit;i<=limit;i++)for(let j=-limit;j<=limit;j++){
    const x=X+95*(i*c-j*s), y=Y+95*(j*c+i*s);
    const range=Math.hypot(x-cx,y-cy);
    if(range>radius-38 || Math.hypot(x-X,y-Y)>place.wide+195)continue;
    if(old.some(p=>Math.hypot(x-p.x,y-p.y)<90))continue;
    const key=Math.imul(i+31,17191)^Math.imul(j+41,57737);
    const seed=(Math.imul(key,712103761)>>>0)/4294967296;
    pool.push({x,y,seed,score:range+seed*radius*.64});
  }
  pool.sort((a,b)=>a.score-b.score);
  const fort=name==='Fort Worth';
  const designs=fort?['lantern','steps','bronze','crown','glass']:['sail','gold','glass','gable','prism'];
  for(const {x,y,seed} of pool.slice(0,count)){
    const i=out.length, style=designs[i%designs.length];
    const h=i===0?high:Math.round(low+(high-low)*(.3+.7*seed)*(1-.55*i/count));
    const w=i===0?55:34+Math.round(13*seed), d=i===0?46:32+Math.round(12*(1-seed));
    out.push(site('block-'+(i+1),name,x,y,angle,w,d,h,style));
  }
  if(out.length!==count)throw new Error('Insufficient open skyline lots in '+name);
  return out;
}

export const SKYLINE15=Object.freeze([
  ...data.dallas.map(([name,lat,lon,h,w,d,style,roof])=>{
    const [x,y]=project(lat,lon);
    return {...site(name,dallas.name,x,y,turn,w,d,h,style,roof),lat,lon};
  }),
  ...data.districts.flatMap(district),
].map(Object.freeze));

// Each site's mesh is laid out in its own (east, north, up) street frame.
// Contact triangles and display vertices come from exactly the same facets.
export function world15(q,x,y,z) {
  const c=Math.cos(q.angle), s=Math.sin(q.angle);
  return [q.x+x*c-y*s,q.y+x*s+y*c,q.base+z];
}

let sites;
export function skylineSites15(){
  if(!sites)sites=SKYLINE15.map(q=>{
    const {positions}=makeLandmark15(q);
    const triangles=new Float32Array(positions.length);
    let l=0,w=0,bottom=Infinity,h=-Infinity;
    for(let i=0;i<positions.length;i+=3){
      const x=positions[i],y=positions[i+1],z=positions[i+2];
      triangles.set(world15(q,x,y,z),i);
      l=Math.max(l,Math.abs(x));w=Math.max(w,Math.abs(y));
      bottom=Math.min(bottom,triangles[i+2]);h=Math.max(h,triangles[i+2]);
    }
    // The broad phase stores centres in float32. Allow for conversion at
    // 30 km. Physical contact still requires an actual triangle.
    return {id:q.id,name:q.name,kind:'landmark',zone:'DFW',s:q.x,c:q.y,angle:q.angle,
      l:2*l+.02,w:2*w+.02,bottom:bottom-.01,h:h+.01,proxy:false,triangles};
  });
  return sites;
}
