// The authored floors are flat, tangent to the Ring at the two surveyed
// addresses. They lie just below the cylindrical turf towards their edges.
// Match the detailed meshes only while the host is actually drawing them.
import {PATH_BLADES26} from './path26.js';
import {patch24,turn24} from './court24-plan.js';
import {siteFrame24} from './site24-plan.js';

export const siteSurfaces24=Object.freeze({
  homestead:Object.freeze({...patch24,grade:turn24.road}),
  // tower24's first landscaping slab, centre (-5,-.206,-4), size (82,.317,91).
  riviera:Object.freeze({left:-46,right:36,back:-49.5,front:41.5,grade:-.206+.317/2}),
});

// Generate the constants from the same basis as the detailed models. All
// inputs are in the Ring's frame, including on a camera-relative flyby.
const f=x=>x.toFixed(10);
const vec=a=>'vec'+a.length+'('+a.map(f).join(',')+')';
function parcel(id,component){
  const {O,Y,Z}=siteFrame24(id);
  const {left,right,back,front,grade}=siteSurfaces24[id];
  const mid=[(left+right)/2,(back+front)/2],span=[(right-left)/2,(front-back)/2];
  return `
    if(uVisit24.${component}>.5&&abs(p.y-${f(O[1]+mid[0])})<${f(span[0])}){
      vec3 w=p-${vec(O)};
      vec2 up=${vec([Y[0],Y[2]])},axis=${vec([Z[0],Z[2]])};
      vec2 at=vec2(w.y,dot(w.xz,axis))-${vec(mid)};
      float h=dot(w.xz,up);
      if(abs(h)<5.&&abs(at.y)<${f(span[1])}){
        if(blades)return true;
        vec3 ray=p-eye;
        float drop=-dot(ray.xz,up);
        if(drop>.001){
          vec2 slope=vec2(ray.y,dot(ray.xz,axis));
          float fall=max(0.,h-(${f(grade)}));
          // The pixel must have a replacement behind it. Leave a narrow
          // overlap at grazing views, including the two headset eyes.
          vec2 hit=at+slope*(fall/drop);
          if(all(lessThan(abs(hit),${vec(span)}-vec2(.085))))return true;
        }
      }
    }`;
}

export const SITE_CLIP24=/* glsl */`
  uniform vec2 uVisit24;
  bool coveredBySite24(vec3 p,vec3 eye,bool blades){
    ${PATH_BLADES26}
    if(max(uVisit24.x,uVisit24.y)<.5)return false;
    ${parcel('homestead','x')}
    ${parcel('riviera','y')}
    return false;
  }
`;
