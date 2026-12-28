import { words20 } from './i18n/canvas20.js';
import { fontStack, revision, t } from './i18n/index.js';
// Gateway Lookout. All the architecture lives in the flight scene itself. The
// lobby, glass lift and panorama deck are the same meshes at every eye height.
import * as THREE from 'three';
import { Folk } from './folk.js';
import { RING_LIGHT } from './ring-light.js';
import { GATEWAY as G, HALL as B, CAR as L, VIEW as V, FOUND, STRUCTURE, local } from './visit-plan.js';

const s = Math.sin(G.s / 5000), c = Math.cos(G.s / 5000);
const anchor = new THREE.Vector3(5000 * s, G.c, 5000 * c);
const basis = new THREE.Matrix3().set(c, -s, 0, 0, 0, 1, -s, -c, 0);
const steel = 0x283842, bronze = 0xbc7846, copper = 0xeaa362, stone = 0xd9d5ca;
const ice = 0xb2dbe6, pearl = 0xffe4b0, wood = 0xc69058, amber = 0xffb34b, pine = 0x20535a;
const floor = 1, grain = 2, glass = 3, sign = 4, metal = 5;
const colors = new Map();
function tint(hex) {
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex).toArray());
  return colors.get(hex);
}

const vertexShader = /* glsl */ `
  ${RING_LIGHT}
  attribute vec3 aMove;  // lift travels vertically, the two landing gates slide horizontally
  attribute vec3 aTint;
  attribute vec2 aKind;
  uniform mat3 uFrame;
  uniform vec3 uAt, uCar;
  varying vec2 vKind, vUV;
  varying vec3 vTint, vRoom, vN, vRay;
  varying float vSun, vMist;
  void main() {
    vec3 p = position + vec3(dot(aMove.yz, uCar.yz), aMove.x * uCar.x, 0.);
    vec3 site = uAt + uFrame * p;
    vRay = uEye - site;
    vN = uFrame * normal;
    vKind = aKind;
    vUV = uv;
    vTint = aTint;
    vRoom = p;
    vSun = sunReach(site, EDGE);
    // Soft haze on the silhouette from across the valley.
    vMist = smoothstep(240., 3600., length(vRay)) * 0.48;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uSun, uSunLight, uEarthLight, uLamp, uGlow;
  uniform sampler2D uSigns;
  varying vec2 vKind, vUV;
  varying vec3 vTint, vRoom, vN, vRay;
  varying float vSun, vMist;
  void main() {
    vec3 p = vRoom, n = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
    vec3 view = normalize(vRay);
    float fresnel = pow(clamp(1.0 - abs(dot(view, n)), 0., 1.), 3.);
    float inside = step(abs(p.x), 16.6) * step(abs(p.z), 8.5) * step(p.y, 23.40);
    float level = p.y < 6.0 ? p.y : p.y - 18.0;
    float shade = inside * (1. - smoothstep(5.7, 7.7, abs(p.z))) * (1. - smoothstep(13.0, 16.5, abs(p.x)));
    vec3 fill = uLamp * 1.9 + 0.6 * uEarthLight + vec3(0.11,0.15,0.21);
    fill += inside * vec3(0.36, 0.245, 0.145) * (0.4 + 0.6 * smoothstep(0., 3., level));
    vec3 direct = uSunLight * (vSun * max(0., dot(n, uSun)) * (1. - 0.8 * shade));
    vec3 base = vTint;
    float kind = vKind.x, alpha = 1.0;
    if (kind > 0.5 && kind < 1.5) {
      vec2 tile = p.xz / vec2(1.5, 0.75);
      vec2 edge = min(fract(tile), 1. - fract(tile));
      vec2 seam = smoothstep(vec2(0.), vec2(0.009, 0.016) + fwidth(tile), edge);
      float wear = 1. - smoothstep(.08,.32, max(fwidth(tile.x), fwidth(tile.y)));
      float batch = fract(dot(floor(tile),vec2(.75488,.28413)));
      base *= 0.97 + wear * (.067 * batch - .30 * (1. - seam.x * seam.y));
      // Pools from the ceiling lights and the warm path inset.
      vec2 bay = (fract((p.xz + vec2(1.5, 1.0)) / vec2(3., 4.)) - 0.5) * vec2(3., 4.);
      fill += vec3(.19, .15, .10) * exp(-dot(bay,bay) * .7);
      fill += vec3(.13,.067,.018) * exp(-abs(abs(p.x-3.)-1.48) * 4.);
      base *= .82 + .18 * smoothstep(0., .5, abs(p.z + 2.2));
    }
    if (kind > 1.5 && kind < 2.5) {
      float timber = dot(p,vec3(.37,1.8,4.2));
      base *= .96 + .04 * sin(timber * 21. + sin(timber*3.));
    }
    vec3 colour = base * (direct + fill) + base * vKind.y;
    if (kind > 2.5 && kind < 3.5) {
      colour = vec3(.13,.25,.33) + .28 * direct + vec3(.27,.29,.31) * fresnel;
      float decals = (1. - smoothstep(.024,.032,abs(p.y-1.25))) * (1.-smoothstep(.18,.25,abs(fract(p.x*2.)-.5)));
      alpha = .075 + .40 * fresnel + .28 * decals;
    } else if (kind > 3.5 && kind < 4.5) {
      colour = texture2D(uSigns, vUV).rgb * (1.35 + .28 * uSunLight.x);
    } else if (kind > 4.5) {
      float glint = pow(max(dot(reflect(-uSun, n), view), 0.), 40.);
      colour += uSunLight * vSun * (0.22 * glint) + vec3(.095,.12,.15) * fresnel;
    }
    colour = mix(colour, vec3(.17,.22,.30) * (.3 + .7*uSunLight.r),vMist);
    gl_FragColor = vec4(colour, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// One locally lettered atlas, shared by the boards, the marquee and the two stops.
function paintWayfinding(g) {
  const rows = [
    ['02', 'GATEWAY'], ['↑', 'LOOKOUT'], ['18 m', 'PANORAMA'], ['↓', 'PAD  2'],
    ['01', 'ARRIVALS'], ['02', 'SHIP VIEW'], ['↗', 'PAD  2'], ['02', 'LIFT']
  ];
  g.fillStyle = '#102733'; g.fillRect(0, 0, 1024, 1024);
  g.textBaseline = 'middle';
  rows.forEach(([no, name], i) => {
    const y = 128 * i;
    g.fillStyle = '#ffb968'; g.fillRect(5, y + 5, 192, 118);
    g.fillStyle = '#102733'; g.textAlign = 'center'; g.font = '700 92px "Segoe UI", Arial, sans-serif';
    words20(g,'fillText',no, 100, y + 59, 175);
    g.fillStyle = '#fff9ee'; g.font = '650 92px "Segoe UI", Arial, sans-serif';
    // Resolve the complete place name before spacing any letters. Keep the
    // original tracking for unchanged names and natural spacing for translations.
    const label = t(name, 'walk');
    if (label !== name) {
      const family = fontStack('"Segoe UI", Arial, sans-serif');
      g.font = '650 92px ' + family;
      const width = words20(g,'measureText',label).width;
      if (width > 722) g.font = '650 ' + Math.floor(92 * 722 / width) + 'px ' + family;
      words20(g,'fillText',label,605,y + 60,722);
      return;
    }
    const letters = [...name], widths = letters.map((ch) => words20(g,'measureText',ch).width);
    const space = (722 - widths.reduce((a, b) => a + b, 0)) / (letters.length - 1);
    let x = 244;
    letters.forEach((ch,j) => { words20(g,'fillText',ch, x + widths[j] / 2, y + 60); x += widths[j] + space; });
  });
}
function wayfinding() {
  if (typeof document === 'undefined') return new THREE.Texture();
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 1024;
  const g = cv.getContext('2d');
  if (!g) return new THREE.Texture();
  paintWayfinding(g);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const still = [0, 0, 0], car = [1, 0, 0];
const point = (x,y,z) => new THREE.Vector3(x,y,z);
class Batch {
  constructor() {
    this.pos = []; this.col = []; this.fx = []; this.motion = []; this.uv = []; this.index = [];
  }
  face(vertices, color, kind = 0, glow = 0, motion = still, row = 0) {
    const i = this.pos.length / 3, rgb = tint(color);
    for (const p of vertices) {
      this.pos.push(...p); this.col.push(...rgb); this.fx.push(kind, glow); this.motion.push(...motion);
    }
    const y = 1 - (row + .02) / 8, bottom = 1 - (row + .98) / 8;
    this.uv.push(0, bottom, 1, bottom, 1, y, 0, y);
    this.index.push(i, i+1, i+2, i, i+2, i+3);
  }
  // Half extents along three local axes. Faces have separate vertices for crisp normals.
  block(centre, a, b, d, ...style) {
    const pts = [];
    for (const k of [-1,1]) for (const j of [-1,1]) for (const i of [-1,1]) {
      pts.push(centre.clone().addScaledVector(a,i).addScaledVector(b,j).addScaledVector(d,k).toArray());
    }
    for (const face of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]]) this.face(face.map((n) => pts[n]), ...style);
  }
  box(x, y, z, l, h, w, ...style) {
    this.block(point(x,y,z),point(l/2,0,0),point(0,h/2,0),point(0,0,w/2),...style);
  }
  beam(a, b, breadth, depth, ...style) {
    const from = point(...a), dir = point(...b).sub(from).multiplyScalar(.5);
    const other = Math.abs(dir.y) > .94 * dir.length() ? point(0,0,1) : point(0,1,0);
    const side = other.cross(dir).normalize().multiplyScalar(breadth/2);
    const up = dir.clone().cross(side).normalize().multiplyScalar(depth/2);
    this.block(from.add(dir),dir,side,up,...style);
  }
  // Front faces -c. Looking at it, increasing x goes left. From inside,
  // the +c face and the sign towards the parked ship need opposite lettering.
  board(x,y,z,w,row,normal = 'front') {
    const a = normal === 'side' ? [0,0,-1] : [normal === 'back' ? 1 : -1,0,0];
    const p = (u,v) => [x + a[0] * u * w, y + v * w / 8, z + a[2] * u * w];
    this.face([p(-.5,-.5),p(.5,-.5),p(.5,.5),p(-.5,.5)],stone,sign,0,still,row);
  }
  mesh(material, name) {
    const g = new THREE.BufferGeometry();
    for (const [id, values, n] of [['position',this.pos,3],['aTint',this.col,3],['aKind',this.fx,2],['aMove',this.motion,3],['uv',this.uv,2]]) g.setAttribute(id, new THREE.Float32BufferAttribute(values, n));
    g.setIndex(this.index); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.name = 'gateway.' + name;
    return m;
  }
}

// Panes are single sheets between pressure rails. The centre of the viewing bay
// stays completely clear above the handrail, including for a seated player.
function panes(frame, panes, x, y, z, l, h, w, rail) {
  const along = l > w, length = along ? l : w, count = Math.ceil(length / (rail ? 4.5 : 3.1));
  const corner = (q,b) => [x + (along ? q : 0), y + b, z + (along ? 0 : q)];
  const d = length / 2, m = h / 2;
  panes.face([corner(-d,-m),corner(d,-m),corner(d,m),corner(-d,m)],ice,glass);
  // Laminated, base-clamped glazing wraps the entire lookout corner.
  // Rail and uprights terminate together at the last post before the view.
  // The clear structural glass still extends to the full collision height.
  const shipSide = rail && along && z < 0;
  const wing = rail && !along && x > 0;
  const last = shipSide ? count-2 : count, first = wing ? 2 : 0;
  for (let i = first; i <= last; i++) {
    const p = corner(i * length / count - d,0);
    frame.box(...p,0.085,h,0.085,steel,metal);
  }
  for (const sign of [-1,1]) {
    const top = sign > 0 && rail, trim = top ? .052 : .16;
    const span = top ? length * (last-first)/count : length;
    const shift = top ? ((first+last)/count - 1)*d : 0;
    frame.box(...corner(shift,sign*(m-trim/2)),along ? span : .12,trim,along ? .12 : span, rail ? bronze : steel,metal);
  }
}

function plant(detail, x, y, z, index) {
  detail.box(x, y+.36, z, 1.22,.72,1.26,stone);
  detail.box(x, y+.705, z, 1.26,.075,1.3,steel);
  for (let j = 0; j < 32; j++) {
    const theta = index + j * 2.4, h = .42 + (j % 7) * .145;
    const dx = Math.cos(theta), dz = Math.sin(theta), bend = .34 + (j%5)*.075;
    const root = [x+dx*.15,y+.72,z+dz*.15];
    const tip = [x + dx*bend, y+.7+h,z+dz*bend];
    const mid = [x+dx*bend*.55, y+.82+h*.7,z+dz*bend*.55];
    detail.face([root,[mid[0]+dz*.092,mid[1],mid[2]-dx*.092],tip,[mid[0]-dz*.092,mid[1],mid[2]+dx*.092]], [0x3d7955,0x71925d,0x8ba758,0x316442][j%4]);
  }
}

function building(main, detail, pane) {
  for (const part of STRUCTURE) {
    const {x,z} = local(part), {l,w,h0,h1,kind} = part, y = (h1+h0)/2, h = h1-h0;
    if (kind === 'gate' || kind === 'lift') continue;  // moving parts below
    if (kind === 'parapet' || kind === 'face' || kind === 'wall' || kind === 'shaft' || kind === 'head') {
      panes(main, pane, x,y,z,l,h,w,kind === 'parapet');
    } else if (kind === 'bench') {
      detail.box(x, h0+.20, z, l-.26,.40,w-.16,steel);
      detail.box(x, h0+.42, z, l,.14,w,wood,grain);
      detail.box(x, h0+.72, z+.34, l,.48,.15,pine);
      for (let i=-2; i<=2; i++) detail.box(x+i*.83, h0+.52, z-.05, .78,.11,.57,pine);
    } else if (kind === 'desk') {
      detail.box(x, h0+.48, z, l-.15,.96,w-.1,pine);
      detail.box(x, h0+1.02,z,l,.12,w,wood,grain);
      for (const k of [-1,1]) detail.box(x+k, h0+1.31,z,.55,.34,.045,steel,metal);
      detail.board(x, h0+.63, z-w*.5+.043, 2.9, h0 > 1 ? 5 : 0);
    } else if (kind === 'planter') plant(detail,x,h0,z,x+z);
    else if (kind === 'column') {
      main.box(x,y,z,l,h,w,steel,metal);
      for (const k of [-1,1]) {
        main.box(x,y,z+k*(w*.5+.015),.62,h,.04,wood,grain);
        detail.box(x-.38,y,z+k*(w*.5+.025),.025,h,.032,pearl,0,1.5);
      }
    } else if (kind === 'post') main.box(x,y,z,l,h,w,bronze,metal);
    else if (kind === 'roof' || kind === 'ceiling') main.box(x,y,z,l,h,w,wood,grain);
    else main.box(x,y,z,l,h,w,kind === 'lobby' ? 0xb2b9b8 : 0xc6bdb2,floor);
  }

  // Thermal covers with bronze reveals and continuous, recessed lighting.
  for (const [y, x, a, b] of [[5.2,17.3,-9.7,9.1],[17.32,18.34,-9.87,9.3],[23.74,18.71,-10.08,9.8]]) {
    for (const [h, th, color, light] of [[-.43,.15,bronze,0],[-.275,.12,pearl,1.1],[.075,.58,stone,0],[.45,.16,steel,0]]) {
      for (const z of [a,b]) main.box(0,y+h,z,x*2,th,.28,color,metal,light);
      for (const side of [-1,1]) main.box(side*x,y+h,(a+b)/2,.25,th,b-a,color,metal,light);
    }
  }
  // Shut the roof overhangs while leaving an open, glazed prospect at the rail.
  main.box(0,23.87,-.14,37.3,.27,19.7,stone);
  for (let j = 0; j < 4; j++) {
    const x = j*8.8 - 13.2;
    main.box(x,24.04,0,8.35,.09,15,steel,metal);
    for (let i=-5; i<=5; i++) main.box(x,24.11,i*1.31,8.12,.07,1.2,0x28485b,metal);
  }
  // An open storey of paired V trusses holds the lounge over the arrivals hall.
  for (const side of [-1,1]) {
    for (const x of [-12,-5,10.8]) {
      for (const d of [-1,1]) {
        const far = x + d*3.65;
        main.beam([x,5.44,side*5.8],[far,17.2,side*8.8],.57,.91,stone,metal);
        main.beam([x,5.44,side*6.32],[far,17.2,side*9.32],.18,.10,bronze,metal);
      }
    }
    main.beam([side*13,5.44,-5.8],[side*17.7,17.15,1],.66,.88,stone,metal);
    main.beam([side*13,5.44,6.8],[side*17.7,17.15,1],.66,.88,stone,metal);
  }
  // Service spine behind the glass lift, with alternating fins, vents and warm windows.
  main.box(-2.8,11.25,5.38,23.6,11.52,5.55,steel,metal);
  for (let i=0; i<3; i++) {
    const y = 7.35 + i*3.79;
    main.box(-2.8,y-1.56,5.36,24.1,.4,5.88,stone,metal);
    for (let j=0; j<14; j++) {
      const x = -13.55 + j*1.66;
      main.box(x,y,2.551,1.53,2.67,.11,(i*5+j*3)%8<5 ? 0x375163 : 0xc48e58,metal,(j+i*2)%4===0 ? .88 : .16);
      main.box(x-.75,y,2.3,.125,2.87,.56,bronze,metal);
    }
    for (let j=0; j<3; j++) main.box(9.06,y,3.5+j*1.76,.12,2.65,1.6,pearl,0,.32+.14*((i*j)%3));
  }
  // Prominent identifiers readable from the apron and the approach.
  main.box(-4.2,15.79,-9.35,14.2,1.94,.34,steel);
  main.board(-4.2,15.79,-9.536,13.8,0);
  main.box(17.88,15.76,-.35,.31,2.0,14.1,steel);
  main.board(18.052,15.76,-.35,13.75,1,'side');
  main.box(3,4,-7.95,8.3,1.18,.39,steel);
  main.board(3,4,-8.16,8,1);
  main.board(3,4,-7.745,8,3,'back');
  for (const k of [-1,1]) {
    main.box(3+k*3.73,2.14,-7.99,.28,4.24,.36,amber,metal,.85);
    main.box(3+k*1.49,B.floor+.006,-5,.105,.009,5.55,amber,0,.6);
    for (let z=-8; z>=-10; z--) detail.box(3+k*1.49,0.043,z,.18,.054,.5,amber,0,.8);
    // Top bay, sloping guide inlaid in the terrazzo floor.
    detail.beam([3+k*.7,V.floor+.012,-4.25],[12+k*.7,V.floor+.012,-7.65],.06,.012,bronze,metal,.5);
  }
  // Coffered ceiling and light wells over the waiting area. Never span the car.
  for (const level of [B.ceiling, V.roof]) {
    for (let i=-16; i<=16; i++) {
      if (level === B.ceiling && i>=0 && i<=6) continue;
      detail.box(i,level-.12,0,.125,.24,15.35,wood,grain);
      if (i%3===0) detail.box(i,level-.26,0,.09,.04,14.9,pearl,0,1.3);
    }
    for (const z of [-5.25,4.3]) {
      detail.box(0,level-.38,z,29,.23,.23,steel,metal);
      detail.box(0,level-.51,z,28.8,.04,.135,pearl,0,2);
    }
  }
  // The fluted rear guide passes behind the glass as the cabin climbs. Warm
  // markers on the stationary rail make the travel apparent even facing in.
  for (const side of [-1,1]) {
    main.box(L.x+1.46*side,11.6,L.back+.19,.16,23,.16,steel,metal);
    for (let y=0; y<=22; y++) detail.box(L.x+1.46*side,y+.44,L.back+.08,.14,.075,.04,amber,0,.85);
  }
  // Cabin door lintels, sign boards and glass leaves. Three telescoping panels
  // on each side retract into a single jamb without crossing into the lounge.
  for (const [j,y] of [B.floor,V.floor].entries()) {
    // The station number is read close-up from inside the cabin. Keep it
    // below eye level and leave the rest of the glass open to the apron.
    main.box(L.x,y+1.38,L.back-.025,1.23,.22,.2,steel,metal);
    main.board(L.x,y+1.38,L.back-.14,1.15,j ? 5 : 4);
    main.box(L.x,y+3.04,L.front-.22,4.5,.8,.28,steel,metal);
    main.board(L.x,y+3.04,L.front-.37,4.23,j ? 3 : 1);
    main.box(L.x,y+3.04,L.front+.17,4.48,.73,.15,steel);
    main.board(L.x,y+3.04,L.front+.26,4.23,j ? 5 : 0,'back');
    for (const side of [-1,1]) {
      main.box(L.x+side*1.75,y+1.38,L.front-.17,.058,2.67,.05,amber,0,1.4);
      for (let i=0; i<3; i++) {
        const w=L.halfDoor/3, x=L.x+side*(i+.5)*w, z=L.front-.07+i*.05;
        const motion = [0,0,0]; motion[j+1] = side*w*(3-i);
        main.box(x,y+1.32,z,w-.016,2.64,.04,0x285467,metal,.15,motion);
        detail.box(x,y+1.1,z-.024,w-.03,.054,.01,amber,0,.65,motion);
        if (!i) main.box(x-side*w*.45,y+1.32,z,.035,2.54,.065,pearl,0,.8,motion);
      }
    }
  }
  main.box(L.x,-.116,-.3,L.half*2,.232,3.9,steel,metal,0,car);
  main.box(L.x,L.h-.14,-.3,L.half*2,.22,3.9,wood,grain,0,car);
  main.box(L.x,L.h-.265,-.3,2.8,.06,2.5,pearl,0,1.35,car);
  for (const k of [-1,1]) {
    main.box(L.x+k*2.055,1.02,-.25,.068,.075,3.46,bronze,metal,0,car);
    main.box(L.x+k*1.88,.016,-.3,.06,.01,3.75,amber,0,.7,car);
    for (const z of [L.front+.18, L.back-.18]) main.box(L.x+k*2.12,1.61,z,.095,3.22,.10,steel,metal,0,car);
  }
  main.box(L.x,1.02,L.back-.22,4.13,.075,.068,bronze,metal,0,car);
  for (let i=0; i<=12; i++) {
    const h = i*1.45+.2;
    for (const k of [-1,1]) main.box(L.x+k*2.39,h,.06,.19,.12,4.4,i%4===0 ? amber : steel,metal,i%4===0 ? .5 : 0);
  }
  // Clear span above the lounge faces, down to a thin perimeter handrail.
  for (const [x,z] of [[14,-5.3],[-11,-5.3]]) {
    detail.box(x,20.87,z,4.5,.71,.16,steel,metal);
    detail.board(x,20.87,z+.085,4.25,5,'back');
    for (const d of [-1,1]) detail.box(x+d*1.96,22.28,z,.036,2.15,.036,steel);
  }
}

const toLocal = basis.clone().transpose();
function guests(t) {
  const people = [];
  for (const deck of [B.floor, V.floor]) {
    const high = deck === V.floor;
    people.push({ kind:'shirt', at:[-9,deck,-.17], way:[0,0,-1], does:'stand', since:t, own:high ? .57 : .26 });
    const phase = t * .19 + (high ? .7 : 0);
    // Walk a short, closed path on the quiet side of the lift.
    const v = [Math.cos(phase)*4.8,0,-Math.sin(phase)*1.22];
    people.push({ kind:'shirt', at:[-8 + Math.sin(phase)*4.8,deck,5.35 + Math.cos(phase)*1.22],
      way:v, does:'walk', since:t, pace:.86, own:high ? .32 : .76 });
  }
  people.push({ kind:'shirt', at:[-1.6,18,-8.45], way:[.7,0,-.65], does:'stand', since:t, own:.83 });
  people.push({ kind:'shirt', at:[-2.45,18,-8.15], way:[.96,0,-.22], does:'stand', since:t, own:.17 });
  return people;
}

export class Gateway {
  constructor(light, tier) {
    this.group = new THREE.Group();
    this.group.name = 'Gateway Lookout';
    this.group.matrixAutoUpdate = false;
    this.group.matrix.setFromMatrix3(basis).setPosition(anchor);
    this.group.matrixWorldNeedsUpdate = true;
    this.light = light;
    this.car = new THREE.Vector3();
    this.atlas = wayfinding();
    this.signRevision = revision();
    const uniforms = { ...light, uFrame:{value:basis}, uAt:{value:anchor}, uCar:{value:this.car}, uSigns:{value:this.atlas} };
    const parts = { uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide };
    this.opaque = new THREE.ShaderMaterial(parts);
    this.glass = new THREE.ShaderMaterial({...parts, transparent:true, depthWrite:false, forceSinglePass:true});
    const main = new Batch(), detail = new Batch(), pane = new Batch();
    building(main,detail,pane);
    this.structure = main.mesh(this.opaque,'structure');
    this.detail = detail.mesh(this.opaque,'fittings');
    this.glazing = pane.mesh(this.glass,'glass');
    this.glazing.renderOrder = 1;
    this.group.add(this.structure,this.detail,this.glazing);
    this.visitors = new THREE.Group();
    this.group.add(this.visitors);
    this.tier = tier;
    this.folk = new Folk(this.visitors,{ most: 8, fine: [.78,.36,.18], near: [14,38], shadows:false });
    this.last = -1;
    this.eye = new THREE.Vector3();
    this.sun = new THREE.Vector3();
  }
  refresh(eye, t) {
    const range = this.eye.copy(eye).sub(anchor).length();
    this.group.visible = range < 5600;
    if (!this.group.visible) return;
    if (this.signRevision !== revision() && this.atlas.image) {
      paintWayfinding(this.atlas.image.getContext('2d'));
      this.atlas.needsUpdate = true;
      this.signRevision = revision();
    }
    this.car.set(FOUND.height, FOUND.ground, FOUND.gallery);
    this.detail.visible = range < (this.tier ? 375 : 170);
    this.glazing.visible = range < 1250;
    this.visitors.visible = range < (this.tier ? 160 : 100);
    if (this.visitors.visible && this.last !== t) {
      this.last = t;
      this.sun.copy(this.light.uSun.value).applyMatrix3(toLocal);
      const day = Math.max(0,this.sun.y) * this.light.uSunLight.value.x;
      const room = { sky:[.31,.36,.44], ground:[.16,.14,.12], sun:this.sun.toArray(),
        sunLight:[day*.48,day*.41,day*.31], lamp:[.34,.23,.13] };
      this.folk.put(guests(t),room,this.eye.applyMatrix3(toLocal).toArray(),t);
    }
  }
  dispose() {
    this.folk.dispose();
    for (const m of [this.structure,this.detail,this.glazing]) m.geometry.dispose();
    this.atlas.dispose();
    this.glass.dispose();
    this.opaque.dispose();
    this.group.parent?.remove(this.group);
  }
}
