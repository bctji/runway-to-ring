// Lunar regolith from two scales of impact gardening. One repeating field
// supplies the small scars and dust. The low resolution whole-Moon painting
// is only needed without the existing sky's Gazetteer textures. MIT.
import * as THREE from 'three';

export function drawing(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => x*x*(3-2*x);
const mix = (a,b,t) => a + (b-a)*t;
const byte = x => Math.round(255*clamp(x));

// Periodic, even across the outermost row. Filtering joins the tile there.
function mottling(w, h, rand, n, amount, field) {
  const m = n*h/w, grid = new Float32Array(n*m);
  for (let i = 0; i < grid.length; i++) grid[i] = 2*rand()-1;
  for (let y = 0; y < h; y++) {
    const v = y*m/h, j = Math.floor(v), t = ease(v-j), a = j*n, b = (j+1)%m*n;
    for (let x = 0; x < w; x++) {
      const u = x*n/w, l = Math.floor(u), r = (l+1)%n, s = ease(u-l);
      field[y*w+x] += amount*mix(mix(grid[a+l], grid[a+r], s), mix(grid[b+l], grid[b+r], s), t);
    }
  }
}

// Longitude and latitude in degrees, approximate radii in degrees of arc.
// These few overlapping washes suggest the large basalt flows when flying
// without a sky. They are an illustration, not a survey of the surface.
const SEAS = [
  [-51,16,21,28], [-42,3,16,18], [-49,-10,11,11], [-32,-20,8,7],
  [-18,33,21,17], [-7,23,8,9], [-18,-20,11,8], [-5,-13,10,10],
  [17,28,11,11], [30,9,15,12], [42,12,10,7], [59,17,9,7],
  [51,-7,11,12], [35,-15,7,6], [10,58,33,5], [-56,43,7,8],
  [87,1,8,6], [83,12,5,4], [147,27,5,5], [-129,-33,5,4], [-94,-19,5,4],
];
function basalts(w,h,noise) {
  const sea = new Float32Array(w*h);
  for (const [lon,lat,rx,ry] of SEAS) {
    const mx = w*(lon/360+.5), my = h*(.5-lat/180);
    const a = rx*w/360/Math.cos(lat*Math.PI/180), b = ry*h/180;
    for (let y = Math.max(0,Math.floor(my-1.3*b)); y <= Math.min(h-1,my+1.3*b); y++) {
      for (let x = Math.floor(mx-1.3*a); x <= mx+1.3*a; x++) {
        const i = y*w + (w+x)%w, u = (x-mx)/a, v = (y-my)/b;
        sea[i] = Math.max(sea[i], ease(clamp(2.6*(1.15-u*u-v*v + .32*noise[i]))));
      }
    }
  }
  return sea;
}

function texture(data,w,h,tile) {
  const t = new THREE.DataTexture(data,w,h,THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = t.needsUpdate = true;
  return t;
}

function paint(planet) {
  const w = planet ? 512 : 256, h = 256, n = w*h;
  const rand = drawing(planet ? 52491 : 50141), rock = new Float32Array(n);
  const levels = [8,16,32,64,128,256];
  for (const layer of levels) mottling(w,h,rand,layer,.47*(8/layer)**.32,rock);
  const sea = planet && basalts(w,h,rock), height = new Float32Array(n), reflect = new Float32Array(n);
  const width = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    width[y] = planet ? Math.max(.08,Math.sin(Math.PI*(y+.5)/h)) : 1;
    for (let i = y*w; i < y*w+w; i++) {
      const s = sea ? sea[i] : 0;
      height[i] = (.11*rock[i]+.055*(rand()-.5))*(1-.64*s);
      reflect[i] = (1-.46*s)*(1+.18*rock[i]+.11*(rand()-.5));
    }
  }

  // Older bowls have nearly filled in. Newer impacts leave a sharp wall, a
  // brighter inner lip and a fan of ejecta. Vary the rim with buried relief.
  function impact(cx,cy,r,age,rays=false) {
    const cosLat = width[Math.floor(cy)], radius = r*(rays ? 10 : 1.9);
    const halfWidth = Math.min(w/2,radius/cosLat), depth = age*r*(r>7 ? .25 : .34);
    for (let y = Math.floor(cy-radius); y <= cy+radius; y++) {
      if (planet && (y < 0 || y >= h)) continue;
      const row = (h+y)%h*w, v = (y-cy)/r;
      for (let x = Math.floor(cx-halfWidth); x <= cx+halfWidth; x++) {
        const i = row + (w+x)%w, u = (x-cx)*cosLat/r, d = Math.sqrt(u*u + v*v)*(1+.06*rock[i]);
        if (d < 1) {
          const t = d*d, floor = r>7 ? t*t + .32*Math.exp(-29*t) : t;
          height[i] += depth*(1.21*floor-1);
          reflect[i] *= 1 + age*(.31*t-.095);
        } else if (d < 1.9) {
          const ejecta = (1.9-d)/.9;
          height[i] += .21*depth*ejecta*ejecta/d;
          reflect[i] += .23*age*ejecta;
        }
        if (rays && d < 10) {
          const a = Math.atan2(v,u);
          const plume = Math.max(0,Math.cos(19*a+1.35*Math.sin(6*a)+.3*rock[i]))**6;
          reflect[i] += (.52*plume+.14)*(1-.1*d)*(.86+.26*rock[i]);
        }
      }
    }
  }
  for (let j = 0; j < (planet ? 2750 : 590); j++) {
    const x = rand()*w, y = rand()*h;
    if (planet && rand() > width[Math.floor(y)]*(1-.77*sea[Math.floor(y)*w+Math.floor(x)])) continue;
    const r = (planet ? 1.3 : 1.85)*(1 + (planet ? 3 : 6)*(rand()**11));
    impact(x,y,r,.24+.74*rand()**1.55);
  }
  if (planet) {
    for (const [lon,lat,r] of [[-11,-43,3.4],[-20,10,3.7],[-38,8,2],[46,-19,2.6]])
      impact((lon/360+.5)*w,(.5-lat/180)*h,r,1,true);
  }

  // RG describe the height change eastwards and northwards. The little tile
  // stores its own brightness in B, halving the number of texture fetches.
  const relief = new Uint8Array(4*n), paint = planet && new Uint8Array(4*n);
  for (let y=0; y<h; y++) {
    const up = planet ? Math.max(0,y-1) : (h+y-1)%h;
    const down = planet ? Math.min(h-1,y+1) : (y+1)%h;
    for (let x=0; x<w; x++) {
      const i = y*w+x, k = 4*i;
      const east = (height[y*w+(x+1)%w]-height[y*w+(x+w-1)%w])*.5/width[y];
      const north = (height[up*w+x]-height[down*w+x])*.5;
      relief[k] = byte(.5+.5*east);
      relief[k+1] = byte(.5+.5*north);
      relief[k+2] = byte(.5*reflect[i]);
      relief[k+3] = 255;
      if (paint) {
        const a = .415*reflect[i];
        paint[k] = byte(a*(1-.04*sea[i]));
        paint[k+1] = byte(a*.972);
        paint[k+2] = byte(a*(.915+.073*sea[i]));
        paint[k+3] = 255;
      }
    }
  }
  return { relief:texture(relief,w,h,!planet), albedo:paint && texture(paint,w,h,false) };
}

// The globe and the near patch can coexist. Dispose only what we made,
// leaving the sky's original textures and its asynchronous painter alone.
let fine, coarse, fineUsers=0, coarseUsers=0;
export function regolith19(sky) {
  const borrowed = sky?.uAlbedo?.value?.isTexture && sky?.uSlopes?.value?.isTexture;
  if (!borrowed) { coarse ||= paint(true); coarseUsers++; }
  fine ||= paint(false);
  fineUsers++;
  let live = true;
  return {
    uniforms: {
      uSoil19: {value:fine.relief},
      uAlbedo19: borrowed ? sky.uAlbedo : {value:coarse.albedo},
      uSlopes19: borrowed ? sky.uSlopes : {value:coarse.relief},
    },
    release() {
      if (!live) return;
      live = false;
      if (--fineUsers === 0) { fine.relief.dispose(); fine = null; }
      if (!borrowed && --coarseUsers === 0) {
        coarse.albedo.dispose();
        coarse.relief.dispose();
        coarse = null;
      }
    },
  };
}
