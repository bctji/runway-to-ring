// A Moon-fixed survey patch. The local surface is shared by boot and wheel
// contact, construction, the collision proxies and visual geometry. SI. MIT.
import { MM, RM } from './lunar-dynamics19.js';

export const G = MM / (RM * RM), RANGE = 600, APRON = 24;
export const BOOT = .36, CAR = 1.76;
export const KIT = Object.freeze({
  science: {r:.85,h:1.2}, solar: {r:1.75,h:2}, beacon: {r:.45,h:2.8}, habitat: {r:2.8,h:3.2},
});
export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
const ease = x => x*x*(3-2*x);
const ramp = (x,a,b) => ease(clamp((x-a)/(b-a),0,1));

function layout(far) {
  const rocks = [[21,-18],[10,-65],...(far ? [[-110,-64],[91,-132]] : [[-91,-89],[115,-140]])];
  return Object.freeze({
    ladder:Object.freeze({x:10,z:-4}),
    cache:Object.freeze({x:16,z:-12,r:1.65,h:3}),
    garage:Object.freeze({x:10,z:-14,r:1.35,h:1.15}),
    rocks:Object.freeze(rocks.map(([x,z],i) => Object.freeze({id:'r'+i,x,z,r:.5,h:.6}))),
  });
}
const near = layout(false), far = layout(true);
export const sites21 = site => site === 'far' ? far : near;

function seed(value) {
  return () => ((value = (Math.imul(value,1664525)+1013904223) >>> 0) / 4294967296);
}

// Coherent relief, a locally level landing pad and raised crater rims.
// A fixed set of impacts makes the player able to learn the routes.
function relief(other) {
  const random = seed(other ? 21172 : 21171);
  const table = Float32Array.from({length:16384},() => 2*random()-1);
  function noise(x,z) {
    const i = Math.floor(x), j = Math.floor(z), a = ease(x-i), b = ease(z-j);
    const l = i&127, r = (i+1)&127, m = (j&127)<<7, n = ((j+1)&127)<<7;
    return (1-b)*((1-a)*table[m+l]+a*table[m+r])+b*((1-a)*table[n+l]+a*table[n+r]);
  }
  const bowls = [
    [81,-47,24],[-92,52,32],[212,95,76],[-294,-398,176],[540,-480,246],
    [-36,-35,12],[58,12,10],[19,73,19],[-116,-174,46],[225,-156,60],
    [-308,136,73],[85,349,134],[-640,490,195],[-990,358,373],[1250,880,530],
  ].map(([x,z,r]) => ({
    x:other ? -x*.82 : x, z:other ? z*1.17 : z, r, depth:r*(.105+.055*random()),
  }));
  return (x,z) => {
    const d2 = x*x+z*z;
    if (d2 <= APRON*APRON) return 0;
    const d = Math.sqrt(d2);
    let h = .065*noise(x/7,z/7)+.37*noise((x-z)/31,(z+x)/31)
          + 1.7*noise(x/86,z/86)+5.7*noise((x+z)/320,(z-x)/320);
    h *= ramp(d,APRON,125);
    if (d > 320) {
      const ridge = 1-Math.abs(noise(z/510,x/510));
      h += ramp(d,320,1490)*(125*ridge*ridge + 25*noise(x/230,z/230));
    }
    for (const c of bowls) {
      const dx = x-c.x, dz = z-c.z, q = (dx*dx+dz*dz)/(c.r*c.r);
      if (q >= 2.25) continue;
      const u = Math.sqrt(q);
      h += c.depth*(u <= 1 ? 1.2*ease(u)-1 : .2*(1-ramp(u,1,1.5)));
    }
    return (h-d2/(2*RM))*ramp(d,APRON,36);
  };
}
// Keep both sites out of the ordinary flight's startup work. Each field
// is generated once on first request, independent of the graphics tier.
let nearHeight, farHeight;
export function height21(x,z,site='near') {
  const sample=site==='far' ? (farHeight??=relief(true)) : (nearHeight??=relief(false));
  return sample(x,z);
}

function scatter(site) {
  const other = site === 'far', random = seed(other ? 21372 : 21371), list = [];
  const {rocks} = sites21(site);
  // A few recognisable markers just outside the apron. Keep a clear path
  // from the pallet to the first two sample sites.
  function place(x,z,r) {
    if (Math.hypot(x,z) <= APRON+4+r || (Math.abs(x-10)<7+r && z<0 && z>-76)) return;
    const p = {x,z,r,h:r*(.55+random()*.92)};
    if (rocks.some(a => distance(a,p)<r+14) || list.some(a => distance(a,p)<a.r+r+.1)) return;
    list.push(Object.freeze(p));
  }
  place(-17,-28,1.2); place(-19,-30,.57); place(32,4,1.55); place(31,7,.81);
  for (let i=0;i<192;i++) {
    const d = 30+585*random()**2, a = random()*Math.PI*2;
    const r = .38+(.9+d*.004)*random()**2;
    place(d*Math.cos(a),d*Math.sin(a),r);
  }
  return Object.freeze(list);
}
let nearObstacles, farObstacles;
export const obstacles21 = site => site === 'far' ? (farObstacles??=scatter('far')) : (nearObstacles??=scatter('near'));

// The ship uses a conservative fuselage and wing envelope, including its
// undercarriage. A jet can pass above this envelope. Heights are absolute.
function ship(x,z,r) {
  const a = Math.abs(z)-r;
  if (x < -17-r || x > 17+r || a > 9.35) return -Infinity;
  if (a < 2.28) return x < -8 ? 9.6 : 5.75;
  if (x < 9.5+r && a < Math.min(9.35,2.28+.39*(9.5-x+r))) return x < -9 ? 7.5 : 3.95;
  return -Infinity;
}
function nearObject(x,z,p,r) {
  const dx=x-p.x, dz=z-p.z;
  return dx*dx+dz*dz < r*r;
}
function solids(site) {
  const {cache,rocks} = sites21(site);
  return [cache,...rocks,...obstacles21(site)].map(p => ({...p,top:p.h+height21(p.x,p.z,site)}));
}
let nearSolids, farSolids;
// The live outpost owns these footprints. Keep derived surfaces out of
// both the Web 21 JSON wire format and the immutable site generator.
const installations=new WeakMap();
export function occupy23(s,solids){
  if(solids?.length)installations.set(s,solids);else installations.delete(s);
}
export function attached23(s){return installations.get(s)||[]}
export function barrier(s,x,z,r,driving=false) {
  let top = ship(x,z,r);
  const rocks=s.site==='far' ? (farSolids??=solids('far')) : (nearSolids??=solids('near'));
  for (const p of rocks) {
    if (nearObject(x,z,p,p.r+r)) top = Math.max(top,p.top);
  }
  const extras=installations.get(s);
  if(extras)for(const p of extras)if(nearObject(x,z,p,p.r+r)){
    if(p.reserved){
      if(driving)return Infinity;
    }else top=Math.max(top,p.y+p.h)
  }
  for (const p of s.builds) {
    const k = KIT[p.id];
    if (nearObject(x,z,p,k.r+r)) top = Math.max(top,p.y+k.h);
  }
  if (!driving) {
    const p = s.rover || sites21(s.site).garage;
    if (nearObject(x,z,p,r+(s.rover ? CAR : p.r))) top = Math.max(top,s.rover ? p.y+1.35 : p.h);
  } else if (nearObject(x,z,{x:10,z:-5.5},r+2.05)) {
    // The emergency retrieval point and the ladder must remain usable.
    top = Infinity;
  }
  return top;
}
// The sloping ladder runs up the port chine. Walking follows the tread
// envelope while jet and rover contact remain subject to the ship keep-out.
export const ladderHeight21=(x,z)=>Math.abs(x-10)<=.445&&z>=-4&&z< -2.20?Math.min(2.63,1.315*(z+4)):0;
export function support(s,x,z) {
  return Math.max(height21(x,z,s.site),barrier(s,x,z,BOOT),ladderHeight21(x,z)||-Infinity);
}
