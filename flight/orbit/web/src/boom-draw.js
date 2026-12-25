// boom-draw.js — the sound barrier, drawn: the disc of cloud that Mach 1 is gone through in and the flash that lights it; the two
// shells thrown out from it, the nose's and the tail's, and the blow each is to the eye as it goes over; the calm after,
// the shock fronts standing on the craft as thin sheets of glass; and the dust and the line of pressure that race over the
// ground. boom-math.js has the sums; boom-view.js says when. Nothing here is drawn, or costs anything, but in the seconds
// it is there. MIT.
//
// The sheets are drawn last, over the finished picture: a copy of it is taken, and each piece of a front shows that copy moved
// a little, the way the front's own density step turns the light that crosses it (Snell's law for a thin step: the step in the
// index times the tangent of the angle), MAGNIFIED times over, and shaded as a shadowgraph has it. So a front shows as such
// pictures show it: a line that stands on the craft where the eye looks along the sheet, and nothing at all where it is faced
// square. That is why a shock is seen best at the very moment it is about to go over the eye: then the eye is in its plane.

import * as THREE from 'three';
import { MAGNIFIED, NOSE, SECTIONS, SHOCKS, SHOULDER, TABLE, TAIL, draw, frontGrid, lineSeen, mistTable, sections, strikes } from './boom-math.js';
import { RE, length, sub, three } from './frames.js';
import { CraftDepth, RAY, Volume, noiseBlock } from './fx-volume.js';

const NOISE = /* glsl */ `
  float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

// ---- the picture so far, as a texture ----------------------------------------------------------------

// A copy of what has been drawn: straight from the canvas where the tier draws on it (already as the screen has it), from the
// pipeline's own target where there is one (in light, before the glow and the tone curve).
export class FrameCopy {
  constructor() { this.canvas = null; this.target = null; this.quad = null; }

  take(renderer, pipeline) {
    const w = renderer.domElement.width, h = renderer.domElement.height;
    if (!pipeline.target) {
      if (!this.canvas || this.canvas.image.width !== w || this.canvas.image.height !== h) {
        this.canvas?.dispose();
        this.canvas = new THREE.FramebufferTexture(w, h);
        this.canvas.minFilter = this.canvas.magFilter = THREE.LinearFilter;
      }
      renderer.copyFramebufferToTexture(this.canvas);
      return this.canvas;
    }
    if (!this.target) this.target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    this.prepare();
    this.quad.material.uniforms.t.value = pipeline.target.texture;
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.eye);
    renderer.setRenderTarget(pipeline.target);
    return this.target.texture;
  }

  // The pass it copies by, where there is a target to copy; and that for warm.js: [scene, camera].
  prepare() {
    if (!this.quad) {
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D t; varying vec2 u; void main() { gl_FragColor = texture2D(t, u); }',
      }));
      this.quad.frustumCulled = false;
      this.scene = new THREE.Scene();
      this.scene.add(this.quad);
      this.eye = new THREE.Camera();
    }
  }
  asides(pipeline) { if (!pipeline.target) return []; this.prepare(); return [[this.scene, this.eye]]; }

  dispose() { this.canvas?.dispose(); this.target?.dispose(); this.canvas = this.target = null; }
}

// ---- the fronts --------------------------------------------------------------------------------------

const SHEET_VERT = /* glsl */ `
  attribute vec3 nor;
  attribute float dp;
  attribute float age;
  attribute float high;
  attribute float here;
  varying vec3 vN;
  varying vec3 vP;
  varying vec3 vW;
  varying float vDp;
  varying float vAge;
  varying float vHigh;
  varying float vHere;
  varying float vSide;
  uniform vec3 uGoing;       // the craft's way
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * nor;
    vP = mv.xyz;
    vW = position;
    vDp = dp;
    vAge = age;
    vHigh = high;
    vHere = here;
    // how far round toward the eye, or away from it, this piece of the ring lies
    vec3 o = nor - uGoing * dot(nor, uGoing), e = position - uGoing * dot(position, uGoing);
    vSide = abs(dot(normalize(o + vec3(1e-6)), normalize(e + vec3(1e-6))));
    gl_Position = projectionMatrix * mv;
  }`;
const SHEET_FRAG = /* glsl */ `
  uniform sampler2D uFrame;
  uniform vec2 uSize;
  uniform float uFocal;      // pixels per radian at the middle of the picture
  uniform float uIndex;      // the index's step per pascal, times how much stronger than life it is drawn
  uniform float uFade;
  uniform vec3 uWhite;       // what white is in the picture: about 1 on the canvas, more in light, and less of it, and gold, at dawn
  uniform float uHard;       // how plainly the light and shade are drawn
  uniform float uOpen;       // 1 where the far and the near side of a front are left out
  uniform vec3 uDrift;
  uniform vec3 uSun;         // toward the Sun, in the eye's axes
  varying vec3 vN;
  varying vec3 vP;
  varying vec3 vW;
  varying float vDp;
  varying float vAge;
  varying float vHigh;
  varying float vHere;
  varying float vSide;
  ${NOISE}
  void main() {
    vec3 n = normalize(vN), v = normalize(-vP);
    float far = length(vP), c = dot(n, v), unit = uSize.y / 450.0, edge = abs(c), wide = max(fwidth(c) * unit, 1e-6), most = 0.007 * uSize.y;
    float seen = uFade * vHere * smoothstep(0.0, 3.0, vHigh) * smoothstep(1.0, 6.0, far) * (1.0 - uOpen * smoothstep(0.45, 0.85, vSide));
    // A sheet is seen only near where the eye looks along it. Most of it lies square on, four of them one behind another over half the
    // picture, and shows nothing: that is known here, before the air is worked out (the breath below ends at 0.42, and the light is bent
    // by less than the 0.6 of a pixel that counts).
    if (vHigh < 0.0 || seen < 0.004 || (edge > 0.42 && edge - 0.006 > wide * max(8.0, 9.0 * log(max(most / 0.6, 1.0))))) discard;
    // the air it runs through is never quite even: the sheet is a little rough, so its edge shimmers
    float rough = noise3((vW + uDrift) * 0.11) - 0.5 + 0.5 * (noise3((vW + uDrift) * 0.37) - 0.5);
    // how far on the screen from where the eye looks along the sheet, in pixels of a picture 450 high
    float off = abs(c + 0.008 * rough) / wide;
    vec2 way = n.xy * sign(c);
    way /= max(length(way), 1e-4);
    float slant = min(sqrt(max(0.0, 1.0 - c * c)) / max(edge, 0.02), 30.0);
    float px = most * (1.0 - exp(-uIndex * vDp * slant * uFocal / most)) * exp(-off / 9.0);   // as far as the light is bent, as drawn
    // Edge on, and only there, the light that crosses it is turned enough to leave a dark line where the shock is and a bright one
    // just within, which is what a shadowgraph shows; about them the sheet is a breath on the picture, and square on it is nothing.
    float dark = exp(-off * off / 1.6), light = exp(-(off - 2.5) * (off - 2.5) / 1.7), breath = 0.11 * (1.0 - smoothstep(0.0, 0.42, edge)) * (1.0 - 0.5 * dark);
    float hard = uHard * sqrt(clamp(vDp / 1300.0, 0.0, 1.0)) * (1.0 + 0.7 * rough) * exp(-vAge * 0.10);
    float shade = hard * (0.50 * light + breath - 0.62 * dark);
    float shown = seen * clamp(5.0 * abs(shade) + 0.5 * smoothstep(0.6, 2.0, px), 0.0, 1.0);
    if (shown < 0.004) discard;
    vec3 col = texture2D(uFrame, clamp((gl_FragCoord.xy + way * px) / uSize, vec2(0.001), vec2(0.999))).rgb;
    // toward the Sun the bright line takes its light
    float glint = pow(max(0.0, dot(-v, uSun)), 20.0);
    col = col * max(0.12, 1.0 + shade) + uWhite * hard * light * (0.03 + 0.35 * glint);
    gl_FragColor = vec4(col, shown);
  }`;

export class Fronts {
  constructor({ rings = 44, around = 49 } = {}) {
    Object.assign(this, { rings, around });
    const n = rings * around;
    this.scene = new THREE.Scene();
    this.uniforms = {
      uFrame: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uFocal: { value: 1000 }, uIndex: { value: 0 }, uFade: { value: 1 }, uWhite: { value: new THREE.Vector3(1, 1, 1) }, uHard: { value: 1 }, uOpen: { value: 1 }, uGoing: { value: new THREE.Vector3(1, 0, 0) },
      uDrift: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 0, -1) },
    };
    this.square = new Float32Array(n);   // for each point of a sheet: how squarely the eye looks at it there, -1 to 1,
    this.aside = new Float32Array(n);    // and how far round toward the eye it lies (SHEET_VERT, vSide)
    this.sheets = Object.keys(SHOCKS).map((which, i) => {
      const g = new THREE.BufferGeometry(), data = { pos: new Float32Array(3 * n), nor: new Float32Array(3 * n), dp: new Float32Array(n), age: new Float32Array(n), high: new Float32Array(n), here: new Float32Array(n) };
      const attr = (name, array, size) => { const a = new THREE.BufferAttribute(array, size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); };
      attr('position', data.pos, 3); attr('nor', data.nor, 3); attr('dp', data.dp, 1); attr('age', data.age, 1); attr('high', data.high, 1); attr('here', data.here, 1);
      const index = new THREE.BufferAttribute(new Uint16Array(6 * (rings - 1) * (around - 1)), 1);   // of the cells that can be seen (cells)
      index.setUsage(THREE.DynamicDrawUsage);
      g.setIndex(index);
      const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SHEET_VERT, fragmentShader: SHEET_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = i;
      this.scene.add(mesh);
      return { which, data, g, mesh };
    });
  }

  // The cells of a sheet that can be seen, into its index. Square on it shows nothing (SHEET_FRAG, whose own test this is, a little on the safe
  // side), nor where it is under the ground, or left out round toward the eye: most of four sheets, each over half of the picture, was sent
  // to the card to be thrown away there. going: the craft's way; focal: pixels a radian in a picture 450 high; open: as draw()'s.
  cells({ pos, nor, high, here }, geometry, going, focal, open) {
    const { rings, around, square, aside } = this, index = geometry.index.array;
    for (let i = 0; i < rings * around; i++) {
      const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2], u = nor[3 * i], v = nor[3 * i + 1], w = nor[3 * i + 2], far = Math.hypot(x, y, z) || 1;
      square[i] = -(x * u + y * v + z * w) / (far * (Math.hypot(u, v, w) || 1));
      const p = x * going[0] + y * going[1] + z * going[2], n = u * going[0] + v * going[1] + w * going[2];
      const ex = x - going[0] * p, ey = y - going[1] * p, ez = z - going[2] * p, ox = u - going[0] * n, oy = v - going[1] * n, oz = w - going[2] * n;
      aside[i] = Math.abs(ex * ox + ey * oy + ez * oz) / ((Math.hypot(ex, ey, ez) || 1) * (Math.hypot(ox, oy, oz) || 1));
    }
    let k = 0;
    for (let r = 0; r < rings - 1; r++) for (let j = 0; j < around - 1; j++) {
      const a = r * around + j, b = a + 1, c = a + around, d = c + 1;
      if (high[a] < 0 && high[b] < 0 && high[c] < 0 && high[d] < 0) continue;
      if (here[a] <= 0.004 && here[b] <= 0.004 && here[c] <= 0.004 && here[d] <= 0.004) continue;
      if (open && aside[a] > 0.86 && aside[b] > 0.86 && aside[c] > 0.86 && aside[d] > 0.86) continue;
      const lo = Math.min(square[a], square[b], square[c], square[d]), hi = Math.max(square[a], square[b], square[c], square[d]), least = lo > 0 ? lo : hi < 0 ? -hi : 0;
      if (least > 0.46) {
        // and it is large enough in the picture for its line, if it had one, to end within it
        const wide = Math.min(this.apart(pos, a, b), this.apart(pos, a, c), this.apart(pos, b, d), this.apart(pos, c, d)) * focal * 0.46;
        if ((least - 0.006) * wide > 30 * (hi - lo)) continue;
      }
      index[k++] = a; index[k++] = c; index[k++] = b; index[k++] = b; index[k++] = c; index[k++] = d;
    }
    geometry.setDrawRange(0, k);
    geometry.index.needsUpdate = true;
    return k;
  }
  // how far apart two points of a sheet are, as an angle at the eye
  apart(pos, a, b) {
    const x = pos[3 * a], y = pos[3 * a + 1], z = pos[3 * a + 2];
    return Math.hypot(x - pos[3 * b], y - pos[3 * b + 1], z - pos[3 * b + 2]) / Math.max(1, Math.hypot(x, y, z));
  }

  // Set the fronts of now, seen from cam (site frame) through a lens of fov degrees; going: the craft's way, three.js's axes. Returns whether
  // there is anything to draw.
  set(flown, t, near, up, cam, { going, fov, open = true }) {
    let any = false;
    for (const s of this.sheets) {
      const got = frontGrid(flown, t, s.which, near, up, cam, this.rings, this.around, s.data);
      s.mesh.visible = got > 0;
      if (!got) continue;
      any = true;
      const { pos, nor, high } = s.data;
      for (let i = 0; i < high.length; i++) {   // site axes to three.js's, and each point's height over the ground
        const e = pos[3 * i], n = pos[3 * i + 1], u = pos[3 * i + 2], x = e + cam[0], y = n + cam[1];
        high[i] = u + cam[2] + (x * x + y * y) / (2 * RE);
        pos[3 * i + 1] = u; pos[3 * i + 2] = -n;
        const nn = nor[3 * i + 1];
        nor[3 * i + 1] = nor[3 * i + 2]; nor[3 * i + 2] = -nn;
      }
      for (const a of Object.values(s.g.attributes)) a.needsUpdate = true;
      if (!this.cells(s.data, s.g, going, 225 / Math.tan((fov * Math.PI) / 360), open)) s.mesh.visible = false;
    }
    return any;
  }

  draw(renderer, camera, frame, { index, fade, white, hard = 1, open = true, going, drift, sun }) {
    const u = this.uniforms, w = renderer.domElement.width, h = renderer.domElement.height;
    u.uFrame.value = frame;
    u.uSize.value.set(w, h);
    u.uFocal.value = (0.5 * h) / Math.tan((camera.fov * Math.PI) / 360);
    u.uIndex.value = index * MAGNIFIED;
    u.uFade.value = fade;
    u.uWhite.value.set(...white);
    u.uHard.value = hard;
    // A shock just made is a flat disc, and its line runs up from the craft, round, and back past the eye: a hoop. From beside the
    // craft only what stands up and down from it is drawn, and fades where it would turn (chosen: a hoop is not what a shock is).
    u.uOpen.value = open ? 1 : 0;
    u.uGoing.value.set(...going);
    u.uDrift.value.set(...drift);
    u.uSun.value.set(...sun).applyQuaternion(camera.quaternion.clone().invert());
    renderer.render(this.scene, camera);
  }
}

// ---- the calm -----------------------------------------------------------------------------------------

// Where the cloud was when the last of it has cleared: the two shocks that stand on the craft from now on, the nose's and the tail's, as
// cones of glass. What is seen through one is bent a little, and only its edge, where the eye looks along it, takes the light: a straight
// line out and back from its point, that fades as it goes. There is no hoop at its end (it was taken for a bubble), and from straight
// behind, inside it, nothing to see. They stand for some seconds (chosen, and their lean, that of Mach 1.5: just past Mach 1 they lie nearly
// flat across a craft's way, and no eye sees them).
const LEAN = 0.73, REACH = [46, 34];   // radians from the axis; and how far down its side each is drawn, m
export class Glass {
  constructor() {
    this.uniforms = { uFrame: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uK: { value: 0 }, uWhite: { value: new THREE.Vector3(1, 1, 1) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uAt: { value: new THREE.Vector3() }, uX: { value: new THREE.Vector3(1, 0, 0) }, uY: { value: new THREE.Vector3(0, 1, 0) }, uZ: { value: new THREE.Vector3(0, 0, 1) } };
    this.scene = new THREE.Scene();
    for (const [i, from] of [NOSE, TAIL].entries()) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 128, 6), new THREE.ShaderMaterial({
        uniforms: { ...this.uniforms, uFrom: { value: from }, uReach: { value: REACH[i] } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false,
        vertexShader: /* glsl */ `
          uniform float uFrom, uReach;
          uniform vec3 uAt, uX, uY, uZ;
          varying vec3 vN, vP;
          varying float vU;
          void main() {
            float a = (position.x + 0.5) * 6.2831853, u = position.y + 0.5;
            vec3 e = uY * cos(a) + uZ * sin(a);
            vP = uAt + uX * (uFrom - uReach * u * ${Math.cos(LEAN).toFixed(4)}) + e * (uReach * u * ${Math.sin(LEAN).toFixed(4)}) + uY * 0.35;
            vN = e * ${Math.cos(LEAN).toFixed(4)} + uX * ${Math.sin(LEAN).toFixed(4)};
            vU = u;
            gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
            vN = (viewMatrix * vec4(vN, 0.0)).xyz;
            vP = (viewMatrix * vec4(vP, 1.0)).xyz;
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uFrame;
          uniform vec2 uSize;
          uniform float uK;
          uniform vec3 uWhite;
          uniform vec3 uSun;
          varying vec3 vN, vP;
          varying float vU;
          void main() {
            vec3 n = normalize(vN), v = normalize(-vP);
            float c = abs(dot(n, v)), edge = pow(max(1.0 - c, 0.0), 7.0), sunny = 0.5 + 0.5 * dot(n, uSun), a = uK * smoothstep(0.0, 0.06, vU) * (1.0 - smoothstep(0.30, 1.0, vU)) * clamp(0.02 + edge, 0.0, 1.0);
            if (a < 0.004) discard;
            vec3 col = textureLod(uFrame, clamp(gl_FragCoord.xy / uSize + n.xy * (0.010 + 0.045 * edge), vec2(0.001), vec2(0.999)), 0.0).rgb;
            gl_FragColor = vec4(col * 1.05 + vec3(0.86, 0.94, 1.0) * uWhite * edge * (0.22 + 0.22 * sunny), a);
          }`,
      }));
      m.frustumCulled = false;
      this.scene.add(m);
    }
  }

  // at: the craft from the eye; fwd, up, right its axes, or its way's; three.js's. k: how much of it, 0 to 1
  draw(renderer, camera, frame, { at, fwd, up, right, sun, k, white }) {
    const u = this.uniforms;
    u.uSun.value.set(...sun).applyQuaternion(camera.quaternion.clone().invert());
    u.uFrame.value = frame; u.uSize.value.set(renderer.domElement.width, renderer.domElement.height); u.uK.value = k; u.uWhite.value.set(...white);
    u.uAt.value.set(...at); u.uX.value.set(...fwd); u.uY.value.set(...up); u.uZ.value.set(...right);
    renderer.render(this.scene, camera);
  }
}

// ---- the blow -----------------------------------------------------------------------------------------

// The moment itself, over the finished picture. Three things in one pass, and none of them but for the second or so that it lasts:
// the two shells of the boom, which bend what is seen through them hardest where the eye looks along them, at their rims;
// the flash; and what a shell does to the picture as it goes over the eye: it is kicked outward from where the blow came from,
// drawn out in streaks, split into its colours, and whitened by the veil that follows the shell. hits: { x, y (where it came from, the
// picture's own axes, its half height 1), age (s), k (how hard, 0 to 1) }; shells: { at (its middle
// from the eye, m), way (the craft's as it was let go), r (m), over (its middle's height, m), k }.
export class Blow {
  constructor(taps = 14) {
    const v4 = () => new THREE.Vector4(0, 0, -1, 0);
    this.uniforms = {
      uFrame: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uTan: { value: 0.577 }, uHits: { value: [v4(), v4()] }, uShells: { value: [v4(), v4()] }, uWays: { value: [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -1)] }, uHard: { value: new THREE.Vector2() }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uOver: { value: new THREE.Vector2(1e5, 1e5) },
      uFlash: { value: new THREE.Vector3(0, 0, 0) }, uWhite: { value: new THREE.Vector3(1, 1, 1) }, uLinear: { value: 0 }, uBlind: { value: 1 }, uSun: { value: new THREE.Vector3(0, 1, 0) },
    };
    this.scene = new THREE.Scene();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, defines: { TAPS: taps }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D uFrame;
        uniform vec2 uSize, uHard, uOver;
        uniform float uTan, uLinear, uBlind;   // uLinear: whether the picture is still in light, or on the canvas; uBlind: how much of the blow's glare there is, 1 out in the air
        uniform vec3 uUp, uSun, uWhite;
        uniform vec4 uHits[2], uShells[2];
        uniform vec3 uWays[2];
        uniform vec3 uFlash;
        varying vec2 u;
        ${NOISE}
        // (where the picture is still in light, it is put together as the eye will have it, or the brightest thing in a streak would bleach it)
        vec3 seen(vec2 at) { vec3 c = textureLod(uFrame, clamp(at, vec2(0.001), vec2(0.999)), 0.0).rgb; return uLinear > 0.5 ? c / (0.6 + c) : c; }
        void main() {
          vec2 wide = vec2(uSize.x / uSize.y, 1.0), p = (u * 2.0 - 1.0) * wide, off = vec2(0.0);
          vec3 d = normalize(vec3(p * uTan, -1.0));
          float line = 0.0;
          for (int i = 0; i < 2; i++) {
            vec4 s = uShells[i];
            float k = i == 0 ? uHard.x : uHard.y;
            if (s.w <= 0.0 || k <= 0.0) continue;
            float m = dot(s.xyz, d), cc = dot(s.xyz, s.xyz), b2 = max(cc - m * m, 0.0), in_ = step(cc, s.w * s.w), b = sqrt(b2);
            if (m < 0.0 && in_ < 0.5) continue;
            vec3 q = d * m - s.xyz, e = q / max(b, 1e-3);            // from its middle to where the ray comes nearest it
            // the air it runs out through is not even: its rim is torn, more as it grows
            float torn = abs(b / s.w - 1.0) < 0.02 ? noise3(e * 9.0 + float(i) * 7.0) - 0.5 : 0.0, R = s.w * (1.0 + 0.016 * torn * smoothstep(20.0, 160.0, s.w));
            if (b >= R) continue;
            float h = sqrt(R * R - b2), t = b / h, g = min(t, 9.0) / 9.0;
            vec3 out3 = (in_ > 0.5 ? d * (m + h) - s.xyz : q) / R;   // where on it that is: hardest square across the craft's way, where the shock stands at Mach 1
            k *= smoothstep(-2.0, 4.0, (i == 0 ? uOver.x : uOver.y) + R * dot(out3, uUp));   // and none of it under the ground
            float belt = dot(out3, uWays[i]);
            k *= 0.06 + 0.94 * exp(-belt * belt * 11.0);
            vec2 way = q.xy / max(length(q.xy), 1e-4);
            float x = (R - b) / (0.026 * s.w + 0.6);                 // in from the rim, in widths of it
            k *= smoothstep(18.0, 60.0, s.w);
            off += way * k * (0.10 * g * mix(smoothstep(0.5, 3.0, x), 1.0, in_) + (0.24 * smoothstep(0.0, 2.5, x) * exp(-x * 0.26) - 0.10 * exp(-(x - 8.0) * (x - 8.0) * 0.08)) * (1.0 - in_));
            line += k * (1.0 - in_) * (0.30 * exp(-(x - 1.0) * (x - 1.0) * 0.9) - 0.32 * exp(-(x - 3.0) * (x - 3.0) * 0.35));
          }
          float blur = 0.0, kick = 0.0, veil = 0.0;
          vec2 from = vec2(0.0);
          for (int i = 0; i < 2; i++) {
            vec4 h = uHits[i];
            if (h.z < 0.0 || h.w <= 0.0) continue;
            float e = h.w * exp(-h.z / 0.050);
            if (e > blur) { blur = e; from = h.xy; }
            kick += h.w * exp(-h.z / 0.075) * cos(h.z * 34.0);
            veil += h.w * exp(-h.z / 0.030);
          }
          vec2 out_ = p - from;
          float far = length(out_);
          // the ring of the blow itself, running out over the picture
          for (int i = 0; i < 2; i++) {
            vec4 h = uHits[i];
            if (h.z < 0.0 || h.w <= 0.0) continue;
            float x = (length(p - h.xy) - 0.1 - h.z * 11.0) * 4.0;
            off += ((p - h.xy) / max(length(p - h.xy), 1e-3)) * -x * exp(-x * x) * h.w * 0.10 * exp(-h.z * 6.0);
          }
          vec2 at = p + off - out_ * 0.075 * kick;
          vec3 c;
          if (blur > 0.02) {
            // drawn out along the way the blow runs, each colour from its own part of the way
            float n = hash3(vec3(gl_FragCoord.xy, 1.0));
            // further along some lines than others: a blow, not a blur
            vec2 e = out_ / max(far, 1e-3);
            float spike = noise3(vec3(e * 22.0, 3.0)), run = blur * (0.12 + 0.62 * spike * spike) * smoothstep(0.26, 0.95, far);
            vec3 sum = vec3(0.0), all = vec3(0.0);
            for (int i = 0; i < TAPS; i++) {
              float x = (float(i) + n) / float(TAPS);
              vec3 w = vec3(max(0.0, 1.0 - abs(x - 0.34) * 2.0), max(0.0, 1.0 - abs(x - 0.50) * 2.0), max(0.0, 1.0 - abs(x - 0.66) * 2.0)) + 0.20;
              vec2 q = at - out_ * (x - 0.25) * run;
              sum += seen(q / wide * 0.5 + 0.5) * w;
              all += w;
            }
            c = sum / all;
            c = clamp(mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), c, 1.0 + 0.35 * blur) * (1.0 + 0.55 * blur * smoothstep(0.35, 0.95, far) * (spike - 0.42)), 0.0, uLinear > 0.5 ? 0.97 : 1.0);
          } else {
            vec2 split = off * 0.035 + out_ * 0.012 * kick;
            c = vec3(seen((at + split) / wide * 0.5 + 0.5).r, seen(at / wide * 0.5 + 0.5).g, seen((at - split) / wide * 0.5 + 0.5).b);
          }
          if (uLinear > 0.5) c = 0.6 * c / max(vec3(0.02), 1.0 - c);
          // overexposed for a moment, most in the middle and at the edges: what is dark stays dark, and is no fog
          c *= 1.0 + uBlind * (1.1 * blur * exp(-far * 1.3) + 0.55 * min(veil, 1.5) * smoothstep(0.7, 2.1, far));
          c += uWhite * uBlind * pow(clamp(blur, 0.0, 1.0), 5.0) * 0.55 * exp(-far * far * 3.6);   // (for its first instant only: a little of it over a dark sky is a brown haze)
          c *= max(0.30, 1.0 + min(line, 0.0) * 0.8);
          c *= 1.0 + max(line, 0.0);
          // the flash: the picture is overexposed by it, which keeps its colours, and only its middle is white of its own (in light the
          // glow, pipeline.js, spreads it further by itself)
          float r = length(p - uFlash.xy);
          c *= 1.0 + uFlash.z * (uLinear > 0.5 ? 0.9 : 0.45) * exp(-r * 0.9);
          c += uWhite * uFlash.z * (vec3(1.0, 0.92, 0.80) * 0.16 * exp(-r * r * 2.2) + (uLinear > 0.5 ? 0.05 : 0.30) * exp(-r * 1.5));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    m.frustumCulled = false;
    this.scene.add(m);
    this.eye = new THREE.Camera();
  }

  draw(renderer, camera, frame, { hits = [], shells = [], up = [0, 1, 0], sun = [0, 1, 0], flash = null, white = [1, 1, 1], linear = false, blind = 1 }) {
    const u = this.uniforms, back = camera.quaternion.clone().invert(), v = new THREE.Vector3();
    u.uFrame.value = frame;
    u.uSize.value.set(renderer.domElement.width, renderer.domElement.height);
    u.uTan.value = Math.tan((camera.fov * Math.PI) / 360);
    u.uWhite.value.set(...white);
    u.uLinear.value = linear ? 1 : 0;
    u.uBlind.value = blind;
    u.uHits.value.forEach((q, i) => { const h = hits[i]; if (h) q.set(h.x, h.y, h.age, h.k); else q.set(0, 0, -1, 0); });
    u.uShells.value.forEach((q, i) => { const h = shells[i]; if (h) { v.set(...h.at).applyQuaternion(back); q.set(v.x, v.y, v.z, h.r); u.uWays.value[i].set(...h.way).applyQuaternion(back); } else q.set(0, 0, 0, 0); });
    u.uHard.value.set(shells[0] ? shells[0].k : 0, shells[1] ? shells[1].k : 0);
    u.uOver.value.set(shells[0] ? shells[0].over : 1e5, shells[1] ? shells[1].over : 1e5);
    u.uUp.value.set(...up).applyQuaternion(back);
    u.uFlash.value.set(flash ? flash.x : 0, flash ? flash.y : 0, flash ? flash.k : 0);
    u.uSun.value.set(...sun).applyQuaternion(back);
    renderer.render(this.scene, this.eye);
  }
}

// ---- the shells ---------------------------------------------------------------------------------------

// The torn cloud behind each of the two shells: what a blast in damp air draws behind it, white where the pressure has fallen under
// what it was before; most of it square across the craft's way: a ring that bursts outward. Each is part of a ball, seen by its near
// face and its far one, so that the craft stands before the one and behind the other by the picture's own depth. How far a ray goes in
// it is worked out, and looked at in four places.
export class Shells {
  constructor(fine = true) {
    const ball = new THREE.SphereGeometry(1.012, 72, 14, 0, 2 * Math.PI, Math.PI / 2 - 0.66, 1.32);   // the belt of it through which any of its cloud is seen, about the way: wider than the cloud, which is deep (narrower, it cut corners off the ring)
    this.group = new THREE.Group();
    this.shells = [0, 1].map((i) => {
      const uniforms = {
        uAt: { value: new THREE.Vector3() }, uR: { value: 1 }, uW: { value: 1 }, uK: { value: 0 }, uTear: { value: 0 }, uSeed: { value: 0.37 * (i + 1) }, uWay: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uOver: { value: 1e5 },
        uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunLight: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(0.3, 0.4, 0.5) }, uNoise: { value: noiseBlock() },
      };
      const face = (side, near) => {
        const m = new THREE.Mesh(ball, new THREE.ShaderMaterial({
          uniforms, defines: { NEAR: near ? 1 : 0, LOOKS: fine ? 4 : 3, FINE: fine ? 1 : 0 }, side, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
          vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',   // from the eye, which is at nought
          fragmentShader: /* glsl */ `
            precision highp sampler3D;
            uniform vec3 uAt, uWay, uUp, uSun, uSunLight, uSky;
            uniform float uR, uW, uK, uTear, uSeed, uOver;
            uniform sampler3D uNoise;
            varying vec3 vP;
            void main() {
              vec3 d = normalize(vP);
              float m = dot(uAt, d), b2 = dot(uAt, uAt) - m * m, R2 = uR * uR;
              if (b2 >= R2) discard;
              float ri = max(uR - uW, 0.0), h = sqrt(R2 - b2), hi = sqrt(max(ri * ri - b2, 0.0));
              float s0 = NEAR == 1 ? m - h : m + hi, s1 = NEAR == 1 ? m - hi : m + h, tau = 0.0, lit = 0.0;
              s0 = max(s0, 0.0);
              if (s1 <= s0) discard;
              for (int i = 0; i < LOOKS; i++) {
                vec3 p = d * mix(s0, s1, (float(i) + 0.5) / float(LOOKS)) - uAt;
                float r = length(p), x = clamp((r - ri) / uW, 0.0, 1.0), high = uOver + dot(p, uUp);
                if (high < 0.0) continue;
                // most of it square across the craft's way, where the shock stands at Mach 1: a ring, and only a breath of the rest of the ball
                vec3 q = p / uR;
                float along = dot(q, uWay), belt = exp(-along * along * 34.0);
                vec3 e = normalize(q - uWay * along);
                float gone = uTear + 0.42 * (1.0 - belt) + 0.20 * (1.0 - x) + 0.16 * smoothstep(0.55, 1.0, x);
                float sway = textureLod(uNoise, q * 0.9 + uSeed * 3.0, 0.0).r - 0.5, thread = textureLod(uNoise, e * 2.6 + sway * vec3(0.10, -0.09, 0.09) + vec3(uSeed, along * 0.8, r * 0.006), 0.0).r;   // (they waver, or beside the eye they are the rungs of a ladder)
                if (thread * 0.55 + 0.36 < gone) continue;   // what else is in it never makes up for that
                vec3 z = q * 0.60 + uSeed;
                float big = textureLod(uNoise, z, 0.0).r, n = thread * 0.55 + big * 0.25 + (FINE == 1 ? textureLod(uNoise, z * 5.1, 0.0).r * 0.20 : 0.10), some = smoothstep(gone - 0.08, gone + 0.34, n) * (1.0 - smoothstep(0.50, 1.0, x)) * smoothstep(0.0, 5.0, high);   // its outline is eaten by its own folds
                // its folds, in the Sun and out of it; and the side of the ring that is toward the Sun
                float fold = n - 0.25 - 0.5 * textureLod(uNoise, (q + uSun * 0.10) * 0.60 + uSeed, 0.0).r;
                tau += some;
                lit += some * clamp(0.62 + 0.30 * dot(q, uSun) + 3.4 * fold, 0.14, 1.35);
              }
              lit /= max(tau, 1e-4);
              tau *= uK * (s1 - s0) / float(LOOKS);
              float a = 1.0 - exp(-tau);
              if (a < 0.003) discard;
              gl_FragColor = vec4(uSunLight * lit * (1.0 + 1.2 * pow(max(dot(d, uSun), 0.0), 7.0)) + uSky, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
              gl_FragColor = vec4(gl_FragColor.rgb * a, a);
            }`,
        }));
        m.frustumCulled = false;
        m.renderOrder = near ? 7 + 0.1 * i : 1.5 + 0.1 * i;
        this.group.add(m);
        return m;
      };
      return { uniforms, near: face(THREE.FrontSide, true), far: face(THREE.BackSide, false) };
    });
    this.group.visible = false;
  }

  // shells: { at (its middle from the eye), way (the craft's as it was let go), r, w (how thick its veil is, m), k (what a metre of it hides), tear (0 whole, 1 gone), over (its middle's height) }
  set(shells, { up, sun, light, sky }) {
    this.group.visible = shells.some((s) => s && s.k > 1e-5);
    this.shells.forEach(({ uniforms: u, near, far }, i) => {
      const s = shells[i], on = Boolean(s && s.k > 1e-5 && s.r > 0.5);
      near.visible = far.visible = on;
      if (!on) return;
      for (const m of [near, far]) { m.position.set(...s.at); m.scale.setScalar(s.r); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...s.way)); }
      u.uAt.value.set(...s.at); u.uWay.value.set(...s.way); u.uR.value = s.r; u.uW.value = Math.min(s.w, s.r); u.uK.value = s.k; u.uTear.value = s.tear; u.uOver.value = s.over;
      u.uUp.value.set(...up); u.uSun.value.set(...sun); u.uSunLight.value.setRGB(...light); u.uSky.value.setRGB(...sky);
      near.visible = Math.hypot(...s.at) > s.r;   // from inside there is only the far face
    });
  }
}

// ---- the vapour --------------------------------------------------------------------------------------

// The cloud of the passage, looked through pixel by pixel in the craft's own frame (x forward, y up, z right): the air tearing
// white off the shoulders of the wing and off the canopy, a collar, and at Mach 1 a disc of it wider than the craft is long, that
// ends at the shock's flat face. It is drawn out along the way and out from the craft, ragged at its rim. At Mach 1 it is lit
// from inside, lets go of the craft, and is left behind in the air: a ring that opens, tears and is gone in half a second. The light that a
// drop of each size sends the eye's way is boom-math.js's table; how thick the cloud is, and how wide, is chosen. The craft stands
// in it as it is drawn, by its own depth (fx-volume.js).
const MID = 0.35;    // m: the cloud's own axis, above the craft's
export class Vapour {
  constructor(steps = 14, depth = null) {
    this.own = !depth;
    this.depth = depth || new CraftDepth();
    this.table = mistTable({ liquid: 0 }, 1e-5, 0.04);
    this.drops = new THREE.DataTexture(new Uint16Array(this.table.length), TABLE.across, TABLE.up, THREE.RGBAFormat, THREE.HalfFloatType);
    this.drops.minFilter = this.drops.magFilter = THREE.LinearFilter;
    this.made = null;
    this.uniforms = {
      ...this.depth.uniforms, uNoise: { value: noiseBlock() }, uClock: { value: 0 }, uDrops: { value: this.drops }, uLow: { value: new THREE.Vector3(-20, -14, -14) }, uHigh: { value: new THREE.Vector3(12, 14, 14) },
      uThick: { value: 0 }, uReach: { value: 15 }, uWide: { value: 12 }, uBell: { value: 1 }, uSweep: { value: 0.1 }, uShock: { value: -9 }, uRag: { value: 1 }, uRun: { value: 0 }, uCollar: { value: 0 }, uWall: { value: 0.5 }, uTear: { value: 0 }, uHole: { value: 0 }, uAlone: { value: 0 }, uFlash: { value: 0 },
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunLight: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(0.3, 0.4, 0.55) }, uGlare: { value: new THREE.Color(1, 0.93, 0.82) },
      uShape: { value: sections().map((v) => new THREE.Vector3(...v)) },
    };
    const n1 = (x) => x.toFixed(2);
    this.volume = new Volume(new THREE.BoxGeometry(1, 1, 1), {
      uniforms: this.uniforms, defines: { STEPS: steps, FINE: steps > 20 ? 1 : 0 }, blending: THREE.CustomBlending, premultipliedAlpha: true, order: 6,
      vertexShader: /* glsl */ `
        uniform vec3 uLow, uHigh;
        varying vec3 vHere;
        varying vec3 vView;
        flat varying vec3 vEye;
        void main() {
          vHere = mix(uLow, uHigh, position + 0.5);
          vec4 mv = modelViewMatrix * vec4(vHere, 1.0);
          vView = mv.xyz;
          vEye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        ${RAY}
        uniform sampler2D uDrops;
        uniform vec3 uLow, uHigh;
        uniform float uThick, uReach, uWide, uBell, uSweep, uShock, uRag, uRun, uCollar, uWall, uTear, uHole, uAlone, uFlash;
        uniform vec3 uSun, uSunLight, uSky, uGlare;
        uniform vec3 uShape[${SECTIONS}];
        vec3 craft(float x) { float s = clamp(${n1(NOSE)} - x, 0.0, ${(SECTIONS - 1.001).toFixed(3)}); int i = int(s); return mix(uShape[i], uShape[i + 1], s - float(i)); }
        // the cloud at q: how much of its full thickness (x), how far from the shoulder to the shock (y), and how far out its flank is (z)
        float fold_, streak_;   // the big folds' own noise, and the streaks', where they were last looked up
        float slab_ = 0.1;      // how far along the craft one step of the march goes, m: the cloud's back is a knife's edge, and a step counts by the part of it that is inside (all or nothing, it was a speckle)
        vec3 cloud(vec3 q) {
          vec2 a = vec2(q.y - ${n1(MID)}, q.z);
          float r = length(a), x = r / uWide;
          // where there can be none of it, nothing is looked up: most of a ray's way is there
          float u0 = (${n1(SHOULDER)} - q.x) / (${n1(SHOULDER)} - uShock + uSweep * r);
          bool here = u0 > 0.0 && q.x > uShock - uSweep * r - uRag * (0.10 + x) * 2.6 - 0.5 * slab_ && r < 3.6 + (uReach - 2.6) * pow(clamp(u0 * 1.12 + 0.03, 0.0, 1.0), uBell), first_ = uCollar > 0.01 && q.x > 5.6 && r < 3.6 + 5.0 * uCollar;
          if ((!here && !first_) || (uAlone > 0.5 && r < uHole - 7.6)) return vec3(0.0);
          vec3 h = craft(q.x);
          vec2 b = vec2(q.y - h.x, q.z);
          float skin = (r / max(length(b / max(h.yz, vec2(0.05))), 1e-3)) * (1.0 - uAlone);
          // big folds along the way, and streaks that run out from the craft
          vec2 n = textureLod(uNoise, vec3((q.x + uRun) * 0.011, a * 0.030), 0.0).rg, s = textureLod(uNoise, vec3(a / max(r, 0.6) * 0.95, (r * 0.30 - uRun * 0.5) * 0.014), 0.0).rg;
          float fine = textureLod(uNoise, vec3(a / max(r, 0.6) * 2.9, (r * 0.22 - uRun * 0.5) * 0.017), 0.0).r, thread = mix(fine, s.x, 0.30 + 0.70 * uTear);
          float face = uShock - uSweep * r + uRag * (0.10 + x) * 5.0 * (n.x - 0.5);
          float u = min((${n1(SHOULDER)} - q.x) / (${n1(SHOULDER)} - face), 1.0), back = clamp((q.x - face) / max(slab_, 0.05) + 0.5, 0.0, 1.0);
          float some = 0.0;
          if (u > 0.0 && back > 0.0) {
            float rim = uWide * (1.0 + (0.05 + 0.41 * uTear) * (thread - 0.5) + 0.08 * uRag * (n.y - 0.5)), flank = skin + 0.4 + max(rim - skin, 0.0) * pow(max(u, 0.0), uBell), out_ = (r - skin) / max(flank - skin, 0.3);
            some = (1.0 - smoothstep(0.80, 1.01, out_)) * smoothstep(0.0, 0.10, u) * mix(0.11, 0.44, smoothstep(0.10, 0.95, u));
            // most of it is in its wall, so that the craft is seen through it
            some *= mix(uWall, 1.0, smoothstep(0.35, 0.85, out_));
            // and just ahead of the shock's face, where the air is coldest, a plate of it out to the rim, that goes to streaks there
            float plate = (1.0 - smoothstep(1.2, 1.2 + 2.6 * uBell, q.x - face)) * (1.0 - smoothstep(0.90, 1.0, r / max(rim, 1.0))) * smoothstep(0.8, 1.25, uBell);
            some = max(some, plate * mix(uWall, 1.0, smoothstep(0.35, 0.80, x)) * mix(1.0, smoothstep(0.24, 0.58, thread), smoothstep(0.55, 1.0, x)));
            some *= mix(1.0, smoothstep(0.18, 0.66, thread + 0.25 * (u - 0.5)) + 0.12, smoothstep(0.08, 0.40, x));   // rays of it, out from the craft and back
            some *= back;
          }
          // the canopy's own, smaller and ahead of it
          float v = (10.8 - q.x) / 5.2;
          if (uCollar > 0.01 && v > 0.0 && v < 1.0) {
            float flank = skin + 0.25 + (3.8 * uCollar) * pow(max(v, 0.0), 0.9) * (1.0 + 0.4 * (thread - 0.5));
            some = max(some, 0.34 * uCollar * (1.0 - smoothstep(0.55, 1.0, (r - skin) / max(flank - skin, 0.2))) * smoothstep(0.0, 0.2, v) * (1.0 - smoothstep(0.86, 1.0, v)));
          }
          some *= smoothstep(uHole - 3.0, uHole + 4.0, r + 9.0 * (thread - 0.5));
          float f = FINE == 1 ? textureLod(uNoise, vec3((q.x + uRun) * 0.050, a * 0.120), 0.0).r : n.y, grain_ = 0.52 * n.x + 0.48 * f, e = 0.04 + 0.78 * uTear;
          fold_ = n.x;
          streak_ = thread;
          return vec3(some * mix(1.0, smoothstep(e, e + 0.26, grain_ + 0.10), 0.35 + 0.65 * smoothstep(0.0, 0.3, uTear)), clamp(u, 0.0, 1.0), uWide);
        }
        void main() {
          vec3 o = vEye, d = normalize(vHere - o), inv = 1.0 / (d + vec3(equal(d, vec3(0.0))) * 1e-6), ta = (uLow - o) * inv, tb = (uHigh - o) * inv, lo = min(ta, tb), hi = max(ta, tb);
          float t0 = max(0.0, max(lo.x, max(lo.y, lo.z))), t1 = min(hi.x, min(hi.y, hi.z));
          // no wider than the rim
          vec2 o2 = vec2(o.y - ${n1(MID)}, o.z), d2 = d.yz;
          float R = uReach + 0.5, A = max(dot(d2, d2), 1e-6), B = dot(o2, d2), D = B * B - A * (dot(o2, o2) - R * R);
          if (D <= 0.0) discard;
          float w = sqrt(D);
          t0 = max(t0, (-B - w) / A);
          float hull = toCraft();
          t1 = min(t1, (-B + w) / A);
          float through = hull < t1 ? 0.26 : 1.0;   // what is in front of the craft hides it by half and no more (chosen: or its tail is a thing by itself)
          t1 = min(t1, hull);
          if (t1 <= t0) discard;
          // through the hole in what is left behind, all the way: nothing (the farthest from the axis a straight way is, is at one of its ends)
          vec2 at0 = o2 + d2 * t0, at1 = o2 + d2 * t1;
          float in_ = uHole - 7.6;
          if (uAlone > 0.5 && in_ > 0.0 && max(dot(at0, at0), dot(at1, at1)) < in_ * in_) discard;
          float dt = (t1 - t0) / float(STEPS), t = t0 + dt * (0.36 + 0.28 * speck()), clear = 1.0, tau = 0.0;
          slab_ = dt * abs(d.x);
          float row = (sqrt(acos(clamp(dot(d, uSun), -1.0, 1.0)) / 3.14159265) * ${(TABLE.up - 1).toFixed(1)} + 0.5) / ${TABLE.up.toFixed(1)}, s2 = max(dot(uSun.yz, uSun.yz), 0.05);
          vec3 sum = vec3(0.0);
          for (int i = 0; i < STEPS; i++, t += dt) {
            vec3 q = o + d * t, c = cloud(q);
            if (c.x < 0.004) continue;
            vec3 drop = textureLod(uDrops, vec2((c.y * ${(TABLE.across - 1).toFixed(1)} + 0.5) / ${TABLE.across.toFixed(1)}, row), 0.0).rgb;
            float k = uThick * c.x * through, take = 1.0 - exp(-k * dt), r = length(vec2(q.y - ${n1(MID)}, q.z));
            // how much cloud is between it and the Sun: along the chord of a round as wide as the cloud there; and its own folds' light and shade
            vec2 a = vec2(q.y - ${n1(MID)}, q.z);
            float b = dot(a, uSun.yz), deep = 0.22 * uThick * (sqrt(max(0.0, b * b + s2 * max(0.0, c.z * c.z - dot(a, a)))) - b) / s2;
            float fold = fold_ - textureLod(uNoise, vec3((q.x + 3.0 * uSun.x + uRun) * 0.011, (a + 3.0 * uSun.yz) * 0.030), 0.0).r;
            vec3 lit = mix(vec3(0.86), drop, exp(-0.55 * (deep + tau))) / (1.0 + 0.30 * min(deep, 9.0)) * clamp(1.0 + (1.5 + 3.0 * uTear) * fold, 0.30, 1.8);
            float comb = mix(0.78, 1.16, smoothstep(0.28, 0.68, streak_));   // combed, finely: its thick threads white, and the air between them less
            lit *= comb * mix(0.62, 1.16, 0.5 + 0.5 * dot(a, uSun.yz) / max(r, 0.5));   // and the side of it that is toward the Sun is the brighter
            vec3 glow = uFlash * uGlare * (0.26 + 1.5 * exp(-sq((r - 0.84 * uWide) / (0.20 * uWide))));
            sum += clear * take * (uSunLight * lit + uSky * (0.4 + 0.6 * comb) + glow);
            clear *= 1.0 - take;
            tau += k * dt;
            if (clear < 0.03) { clear = 0.0; break; }
          }
          float alpha = 1.0 - clear;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(sum / alpha, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
        }`,
    });
    for (const m of [this.volume.outside, this.volume.inside]) Object.assign(m, { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.mesh = this.volume.mesh;
  }

  // Hide it: nothing is drawn, and the craft's depth is not either.
  none() { this.mesh.visible = false; }

  // at: its frame's middle from the eye; fwd, up, right the frame's axes; all three.js's. mist: { liquid, D (the vapour's diffusion),
  // seconds }: the drops, for their colours; look: boom-math.js's discOf; run: how far the air has gone by, m; sun toward it; light and sky,
  // what falls on it; alone: it has let go of the craft.
  set(ctx, { at, fwd, up, right, mist, look, run, sun, light, sky, glare = [1, 1, 1], alone }) {
    this.mesh.visible = look.thick > 0.004;
    if (!this.mesh.visible) return;
    const x = new THREE.Vector3(...fwd), y = new THREE.Vector3(...up), z = new THREE.Vector3(...right), u = this.uniforms;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.matrix.makeBasis(x, y, z).setPosition(...at);
    this.mesh.matrixWorldNeedsUpdate = true;
    const body = (v) => new THREE.Vector3(v.dot(x), v.dot(y), v.dot(z)), eye = body(ctx.camera.position.clone().sub(new THREE.Vector3(...at)));
    const m = this.made, off = (a, b) => Math.abs(a - b) > 0.02 * b;
    if (!m || off(mist.liquid, m.liquid) || off(mist.seconds, m.seconds) || off(mist.D, m.D)) {
      this.made = { ...mist };
      mistTable(mist, mist.D, mist.seconds, this.table);
      const to = this.drops.image.data;
      for (let i = 0; i < to.length; i++) to[i] = THREE.DataUtils.toHalfFloat(this.table[i]);
      this.drops.needsUpdate = true;
    }
    const R = look.wide * (1.09 + 0.17 * look.tear + 0.05 * look.rag);   // as far as its ragged rim can come
    u.uSun.value.copy(body(new THREE.Vector3(...sun)));
    for (const [k, v] of [['uThick', look.thick], ['uReach', R], ['uWide', look.wide], ['uBell', look.bell], ['uSweep', look.sweep], ['uShock', look.shock], ['uRag', look.rag], ['uCollar', look.collar], ['uWall', look.wall], ['uTear', look.tear], ['uHole', look.hole], ['uFlash', look.flash], ['uAlone', alone ? 1 : 0], ['uRun', run % 4000]]) u[k].value = v;
    u.uLow.value.set(look.shock - look.sweep * R - 3.5 * look.rag * 1.3 - 0.5, MID - R, -R);
    u.uHigh.value.set(look.collar > 0.01 ? 11 : alone ? Math.min(SHOULDER, look.shock + 5.5) : SHOULDER, MID + R, R);   // (of what is left behind there is only its back plate to see)
    u.uSunLight.value.setRGB(...light);
    u.uSky.value.setRGB(...sky);
    u.uGlare.value.setRGB(glare[0], 0.93 * glare[1], 0.82 * glare[2]);
    const lo = u.uLow.value, hi = u.uHigh.value;
    this.volume.within(eye.x > lo.x - 0.8 && eye.x < hi.x + 0.8 && eye.y > lo.y - 0.8 && eye.y < hi.y + 0.8 && eye.z > lo.z - 0.8 && eye.z < hi.z + 0.8);
    // the exhaust is behind the cloud: seen from behind it is in front of it, and drawn after
    this.mesh.renderOrder = !alone && eye.x < look.shock - look.sweep * 6 ? 2.5 : 6;
    if (this.own) this.depth.draw(ctx.renderer, ctx.craft, ctx.camera, ctx.renderer.domElement.width, ctx.renderer.domElement.height);
  }

  dispose() { this.volume.dispose(); if (this.own) this.depth.dispose(); this.drops.dispose(); }
}

// ---- from the seat --------------------------------------------------------------------------------------

// What the crew sees of the cloud: the air going white past the canopy, in streaks away from where the craft is going. A tube of it
// round the way, outside the glass, so that the cabin's own things stand before it.
export class Stream {
  constructor() {
    this.uniforms = { uK: { value: 0 }, uRun: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) }, uFlash: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 1, 48, 24, true), new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vQ; void main() { vQ = vec3(normalize(position.xz), position.y); float z = 1.5 + 70.0 * (position.y + 0.5) * (position.y + 0.5); vQ.z = z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, z, position.z, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform float uK, uRun, uFlash;
        uniform vec3 uLight;
        varying vec3 vQ;
        ${NOISE}
        void main() {
          vec2 e = normalize(vQ.xy);
          float z = (vQ.z + uRun) * 0.085, n = noise3(vec3(e * 3.4, z)) * 0.55 + noise3(vec3(e * 9.0, z * 1.7)) * 0.30 + noise3(vec3(e * 24.0, z * 2.6)) * 0.15;
          float a = clamp(smoothstep(0.74 - 0.52 * uK, 0.92 - 0.40 * uK, n) * (0.35 + 0.85 * uK), 0.0, 0.97) * (1.0 - smoothstep(20.0, 60.0, vQ.z));
          if (a < 0.004) discard;
          gl_FragColor = vec4(uLight * (0.55 + 0.9 * n + uFlash), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.a = a;
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }

  // k: how thick, 0 to 1; way: where the craft goes, three.js's axes; run: how far the air has gone by, m; light on it; flash in it
  set(k, way, run, light, flash) {
    this.mesh.visible = k > 0.01;
    if (!this.mesh.visible) return;
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...way));
    this.uniforms.uK.value = k; this.uniforms.uRun.value = run % 4000; this.uniforms.uFlash.value = flash; this.uniforms.uLight.value.setRGB(...light);
  }
}

// ---- the ground ---------------------------------------------------------------------------------------

// What the shocks do where they strike the ground: a jump of a kilopascal or two and a gust of a few metres a second, a twentieth
// of a second long, shake a skin of dust loose behind the line, a man's height at most and gone in seconds; and the line itself,
// bright and then dark, the shadow the bent light throws. Each patch lies where one of the craft's rays came down, from when it
// did; they are drawn from the seed as the craft flies on, so the same flight raises the same dust.
const PUFFS = 2600, LIFE = 5.5;
export class Ground {
  constructor() {
    const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    this.where = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3);   // from this.home, three.js's axes
    this.when = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4);    // from this.t0: struck, s; how hard, 0..1; two draws
    this.where.setUsage(THREE.DynamicDrawUsage);
    this.when.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('where', this.where);
    g.setAttribute('when', this.when);
    g.instanceCount = PUFFS;
    this.uniforms = { uNow: { value: 0 }, uHome: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uColour: { value: new THREE.Color(0.5, 0.42, 0.3) }, uLight: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 where;
        attribute vec4 when;
        uniform float uNow;
        uniform vec3 uHome, uUp;
        varying vec2 vQ;
        varying float vA, vSeed;
        void main() {
          float age = uNow - when.x, k = when.y;
          vQ = position.xy * 2.0;
          vSeed = when.z;
          if (age < 0.0 || age > ${LIFE.toFixed(1)} || k <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vA = 0.0; return; }
          // a skin of dust shaken loose, far wider than it is high: seen as such a flat thing is, on edge from the ground and
          // spread out from above
          float wide = (20.0 + 34.0 * when.w) * (0.55 + 0.6 * (1.0 - exp(-age))), tall = (1.1 + 2.9 * k * when.w) * (1.0 - exp(-age * 5.0)) + 0.45 * age;
          vec3 at = uHome + where + uUp * (tall * 0.42), to = normalize(at), side = normalize(cross(to, uUp) + vec3(1e-5, 0.0, 0.0)), over = cross(side, to);
          float down = dot(to, uUp), high = sqrt(tall * tall * (1.0 - down * down) + 0.36 * wide * wide * down * down);
          vec4 mv = viewMatrix * vec4(at + side * position.x * wide + over * position.y * high, 1.0);
          vA = k * smoothstep(0.0, 0.05, age) * exp(-age * 0.55);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour;
        uniform float uLight;
        varying vec2 vQ;
        varying float vA, vSeed;
        ${NOISE}
        void main() {
          float r = length(vQ), n = noise3(vec3(vQ.x * 3.4, vQ.y * 1.6, vSeed * 40.0)) * 0.6 + noise3(vec3(vQ.x * 8.0, vQ.y * 3.0, vSeed * 71.0)) * 0.4;
          float a = 1.15 * vA * (1.0 - smoothstep(0.1, 1.0, r + 0.6 * (n - 0.5))) * (0.25 + 1.0 * n);
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColour * uLight * (0.75 + 0.35 * vQ.y), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.a = min(a, 0.72);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    this.clear();
  }

  clear() { this.home = null; this.t0 = 0; this.made = 0; this.next = 0; this.lastStrike = -1e9; this.upTo = null; this.when.array.fill(0); this.when.needsUpdate = true; }

  // Puffs for the way flown from t0 to t1, h over the ground, where the shock strikes harder than it takes to lift dust.
  // over: how high a place is over what is struck, whose own height is `floor`; back: 2 where the wave comes back off it
  raise(flown, t0, t1, near, up, over, seed, floor = 0, back = 2) {
    if (t1 < this.lastT) this.clear();
    this.lastT = t1;
    const rate = 460, n0 = Math.ceil(t0 * rate), n1 = Math.floor(t1 * rate);
    if (n1 - n0 > 4 * rate) return;
    for (let i = n0; i <= n1; i++) {
      const s = flown.at(i / rate);
      if (!s || s.mach <= 1.001) continue;
      const h = over(s.P);
      if (h > 2500) continue;
      const side = draw(seed, i, 1) * 2 - 1, around = side * Math.abs(side) ** 0.5 * 1.45, k = strikes(s, h, around, up);
      if (!k) continue;
      const pa = back * near.at(k.way * Math.sqrt(1 - 1 / (s.mach * s.mach))).dp, hard = Math.min(1, Math.max(0, (pa - 250) / 2600));
      if (hard <= 0 || k.way > 4000) continue;
      if (!this.home) { this.home = [k.p[0], k.p[1], 0]; this.t0 = s.t; }
      const d = [k.p[0] - this.home[0] + (draw(seed, i, 2) - 0.5) * 6, k.p[1] - this.home[1] + (draw(seed, i, 3) - 0.5) * 6];
      const ground = floor - (k.p[0] * k.p[0] + k.p[1] * k.p[1]) / (2 * RE);
      const j = this.next;
      this.next = (this.next + 1) % PUFFS;
      this.where.array.set([d[0], ground, -d[1]], 3 * j);
      this.when.array.set([k.t - this.t0, 0.25 + 0.75 * hard, draw(seed, i, 4), draw(seed, i, 5)], 4 * j);
      this.lastStrike = Math.max(this.lastStrike, k.t);
      this.where.needsUpdate = this.when.needsUpdate = true;
    }
  }

  set({ t, cam, up, colour, light }) {
    this.mesh.visible = this.home !== null && t < this.lastStrike + LIFE;
    if (!this.mesh.visible) return;
    const u = this.uniforms;
    u.uNow.value = t - this.t0;
    u.uHome.value.set(...three(sub(this.home, cam)));
    u.uUp.value.set(...three(up));
    u.uColour.value.setRGB(...colour);
    u.uLight.value = light;
  }
}

// The line itself, where the fronts meet the ground now: a ribbon laid along it.
export const LINE_N = 122;   // two halves, one after the other: the leading one from side to side, and the trailing one back
export class GroundLine {
  constructor() {
    const g = new THREE.BufferGeometry(), n = LINE_N * 4;
    this.pos = new Float32Array(n * 3);
    this.a = new Float32Array(n * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('a', new THREE.BufferAttribute(this.a, 2).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < LINE_N - 1; i++) for (let k = 0; k < 3; k++) { const p = i * 4 + k, q = p + 4; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    g.setIndex(idx);
    this.uniforms = { uLight: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec2 a; varying vec2 v; void main() { v = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform float uLight;
        varying vec2 v;
        void main() {   // across it: bright ahead, dark behind, as a shadowgraph's shock is
          float a = (v.x - 0.35) * 5.5, b = (v.x + 0.15) * 4.0, up = exp(-a * a), down = exp(-b * b);
          vec3 c = vec3(1.0) * uLight * up;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.a = v.y * max(0.55 * up, 0.42 * down);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  // points: along the line, { p (site), f (which way it runs, unit, level), k (how hard, 0..1) }, or null for a gap; wide: m; pixels: of the picture, for a
  // tangent of one: where the line would be a hairline to the eye it is not drawn (boom-math.js, lineSeen)
  set(points, cam, wide, light, floor = 0, pixels = 600) {
    this.mesh.visible = points.some(Boolean);
    if (!this.mesh.visible) return;
    let last = points.find(Boolean);
    for (let i = 0; i < LINE_N; i++) {
      const q = points[i] || null;
      if (q) last = q;   // a gap folds up on the point before it, unseen
      for (let k = 0; k < 4; k++) {
        const x = [-1, -0.33, 0.33, 1][k], j = 4 * i + k;
        this.pos.set(three(sub([last.p[0] + last.f[0] * x * wide, last.p[1] + last.f[1] * x * wide, floor + 0.15 - (last.p[0] ** 2 + last.p[1] ** 2) / (2 * RE)], cam)), 3 * j);
        this.a.set([x, q ? q.k * lineSeen(wide, Math.hypot(q.p[0] - cam[0], q.p[1] - cam[1], floor - cam[2]), pixels) : 0], 2 * j);
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.a.needsUpdate = true;
    this.uniforms.uLight.value = light;
  }
}

// Under the feet of whoever stands on the ground, as the shock comes over the field to them, by the core's own hour, from the side
// it comes from: the grit jumps off the ground and falls back, and a thin skin of dust stands up behind it. Everything here
// is a function of the time since the shock was at their feet (before it, that much is still to come).
const GRIT = 1500, SKIN = 190;
export class Struck {
  constructor() {
    this.group = new THREE.Group();
    this.uniforms = {
      uAge: { value: -9 }, uWay: { value: new THREE.Vector3(1, 0, 0) }, uSpeed: { value: 400 }, uAt: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uHard: { value: 0 },
      uColour: { value: new THREE.Color(0.5, 0.42, 0.3) }, uLight: { value: 1 }, uPixels: { value: 600 },
    };
    const place = (i, from, to, seed) => { const a = 2 * Math.PI * draw(1947, i, seed), d = from + (to - from) * draw(1947, i, seed + 1) ** 1.6; return [d * Math.cos(a), 0, d * Math.sin(a)]; };
    const grit = new THREE.BufferGeometry();
    grit.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Array.from({ length: GRIT }, (_, i) => place(i, 6, 75, 30)).flat()), 3));
    grit.setAttribute('go', new THREE.BufferAttribute(new Float32Array(Array.from({ length: GRIT }, (_, i) => [draw(1947, i, 33) - 0.5, 0.25 + draw(1947, i, 34) ** 2, draw(1947, i, 35) - 0.5, draw(1947, i, 36)]).flat()), 4));
    this.grit = new THREE.Points(grit, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 go;
        uniform float uAge, uSpeed, uHard, uPixels;
        uniform vec3 uWay, uAt, uUp;
        varying float vShade;
        void main() {
          float t = uAge - dot(position, uWay) / uSpeed, up = 2.6 * uHard * go.y, h = up * t - 4.9 * t * t;
          vShade = 0.30 + 0.85 * go.x + 0.45 * go.w;
          if (t <= 0.0 || h < 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
          vec4 mv = viewMatrix * vec4(uAt + position + uUp * (h + 0.01) + (uWay * 0.5 + go.xyz * vec3(1.0, 0.0, 1.0)) * uHard * t, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((0.016 + 0.045 * go.w * go.w) * uPixels / max(0.5, -mv.z), 1.2, 7.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour;
        uniform float uLight;
        varying float vShade;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          if (dot(p, p) > 1.0) discard;
          gl_FragColor = vec4(uColour * uLight * vShade, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    const quad = new THREE.PlaneGeometry(1, 1), skin = new THREE.InstancedBufferGeometry();
    skin.index = quad.index;
    skin.setAttribute('position', quad.getAttribute('position'));
    skin.setAttribute('where', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: SKIN }, (_, i) => place(i, 9, 320, 40)).flat()), 3));
    skin.setAttribute('is', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: SKIN }, (_, i) => [draw(1947, i, 43), draw(1947, i, 44)]).flat()), 2));
    skin.instanceCount = SKIN;
    this.skin = new THREE.Mesh(skin, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 where;
        attribute vec2 is;
        uniform float uAge, uSpeed, uHard;
        uniform vec3 uWay, uAt, uUp;
        varying vec2 vQ;
        varying float vA, vSeed;
        void main() {
          float t = uAge - dot(where, uWay) / uSpeed, d = length(where);
          vQ = position.xy * 2.0;
          vSeed = is.x;
          if (t <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vA = 0.0; return; }
          float wide = (4.0 + 0.14 * d) * (1.0 + is.y) * (1.0 + 0.5 * (1.0 - exp(-t))), tall = uHard * (0.45 + 1.5 * is.y * is.y) * (1.0 - exp(-t * 6.0)) + 0.30 * t;
          vec3 at = uAt + where + uWay * (0.9 * uHard * (1.0 - exp(-t * 2.0))) + uUp * tall * 0.45, side = normalize(cross(at, uUp) + vec3(1e-5, 0.0, 0.0));
          vA = uHard * smoothstep(0.0, 0.06, t) * exp(-t * 0.6) * smoothstep(4.0, 9.0, d);
          gl_Position = projectionMatrix * viewMatrix * vec4(at + side * position.x * wide + uUp * position.y * tall, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour;
        uniform float uLight;
        varying vec2 vQ;
        varying float vA, vSeed;
        ${NOISE}
        void main() {
          float n = noise3(vec3(vQ.x * 3.0, vQ.y * 1.4, vSeed * 40.0)) * 0.6 + noise3(vec3(vQ.x * 9.0, vQ.y * 3.0, vSeed * 71.0)) * 0.4;
          float a = 0.80 * vA * (1.0 - smoothstep(0.15, 1.0, length(vQ) + 0.7 * (n - 0.5))) * (0.2 + 1.1 * n);
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColour * uLight * (0.8 + 0.3 * vQ.y), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.a = a;
        }`,
    }));
    for (const m of [this.grit, this.skin]) { m.frustumCulled = false; m.renderOrder = 4; this.group.add(m); }
    this.group.visible = false;
  }

  // h: { age (s since the shock was here), az, el (where it came from, degrees), dp (Pa), a (sound's speed), at (the feet, from the
  // eye), up, colour, light, pixels (to a radian) }, or null for none.
  set(h) {
    this.group.visible = Boolean(h);
    if (!h) return;
    const u = this.uniforms, az = (h.az * Math.PI) / 180, el = (h.el * Math.PI) / 180;
    u.uAge.value = h.age;
    u.uWay.value.set(-Math.sin(az), 0, Math.cos(az));            // three.js's axes: east, up, south
    u.uSpeed.value = h.a / Math.max(Math.cos(el), 0.02);         // along the ground a front from above runs faster than sound
    u.uAt.value.set(...h.at);
    u.uUp.value.set(...h.up);
    u.uHard.value = Math.min(1.3, Math.sqrt(h.dp / 1500));
    u.uColour.value.setRGB(...h.colour);
    u.uLight.value = h.light;
    u.uPixels.value = h.pixels;
  }
}
