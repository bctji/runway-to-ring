// baker.js — in a browser: the page's own paint for the craft (web/src/craft-skin.js), run once over a sheet instead of over the
// screen, so that it can be kept as pictures. The shader is the page's, whole, as the page would compile it; what is changed is
// where a corner is put (at its place on the sheet) and which of the numbers it works out is written. bake.mjs starts it. MIT.

import * as THREE from 'three';
import { PanelScreens } from '/src/craft-panel.js';
import { craftMaterial } from '/src/craft-skin.js';

const TILE = 2048, OVER = 2;   // texels to a tile's side; and each is the mean of four

// What each of the glows is lit with (web/src/fx.js, update: the tints), the brakes' and the cabin's apart: those are coloured by their heat, and by what they light
const TINTS = [[1, 1, 1], [1.0, 0.72, 0.52], [1.0, 0.66, 0.42], [1.0, 0.6, 0.35], [1, 1, 1], [1, 1, 1], [1, 0.95, 0.86], [0.62, 1.0, 0.55]];

const swap = (text, at, by) => { if (!text.includes(at)) throw new Error(`the page's shader has changed: "${at}" is not in it`); return text.replace(at, by); };

function material(detail) {
  const { material: m, uniforms } = craftMaterial(detail), own = { uOut: { value: 0 }, uPlace: { value: new THREE.Vector4() } }, paint = m.onBeforeCompile;
  uniforms.uGlow.value.fill(1);
  TINTS.forEach((t, i) => uniforms.uGlowTint.value[i].set(...t));
  m.onBeforeCompile = (shader) => {
    paint(shader);
    Object.assign(shader.uniforms, own);
    let v = swap(shader.vertexShader, 'mat4 bone = getBoneMatrix( skinIndex.x );', 'mat4 bone = mat4(1.0);');
    v = swap(v, '#include <common>', '#include <common>\nattribute vec2 sheetAt;\nattribute vec3 along;\nvarying vec3 vAlong;\nuniform vec4 uPlace;');
    v = swap(v, '#include <project_vertex>', '#include <project_vertex>\nvAlong = along;\ngl_Position = vec4((sheetAt * uPlace.z - uPlace.xy) * 2.0 - 1.0, 0.0, 1.0);\ngl_Position.y = -gl_Position.y;');
    shader.vertexShader = v;
    let f = swap(shader.fragmentShader, '#include <common>', '#include <common>\nvarying vec3 vAlong;\nuniform int uOut;\nfloat heatOut = 0.0;');
    f = swap(f, 'totalEmissiveRadiance += 4.0 * hotLight(T);', 'heatOut = T;');
    f = swap(f, '#include <opaque_fragment>', `
      vec3 o = paint;
      if (uOut == 1) o = vec3(1.0, roughnessFactor, metalnessFactor);
      if (uOut == 2) {
        vec3 n = normalize(vNormal), t = normalize(vAlong - n * dot(vAlong, n)), b = cross(n, t);
        o = vec3(dot(normal, t), dot(normal, b), dot(normal, n));
      }
      if (uOut == 3) o = vSurf.z >= 1.0 && vZone != 8 ? totalEmissiveRadiance : vec3(0.0);
      if (uOut == 4) o = vec3(heatOut);
      gl_FragColor = vec4(o, 1.0);`);
    shader.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `bake-${detail}`;
  m.toneMapped = false;
  return { m, uniforms, own };
}

const QUAD = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const down = new THREE.ShaderMaterial({
  uniforms: { uFrom: { value: null }, uHow: { value: 0 } }, vertexShader: QUAD, depthTest: false, depthWrite: false, toneMapped: false,
  fragmentShader: `
    uniform highp sampler2D uFrom;
    uniform int uHow;
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy) * ${OVER};
      vec4 s = vec4(0.0);
      for (int j = 0; j < ${OVER}; j++) for (int i = 0; i < ${OVER}; i++) { vec4 c = texelFetch(uFrom, p + ivec2(i, j), 0); s += vec4(c.rgb * c.a, c.a); }
      if (s.a <= 0.0) { gl_FragColor = vec4(0.0); return; }
      vec3 c = s.rgb / s.a;
      if (uHow == 0) c = mix(12.92 * c, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));   // sRGB, as colours are kept
      if (uHow == 2) c = normalize(c) * 0.5 + 0.5;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
});

const attribute = (a, n) => new THREE.BufferAttribute(a, n);
const get = async (name, Type) => new Type(await (await fetch(`/data/${name}`)).arrayBuffer());
const put = async (name, bytes) => { const r = await fetch(`/put/${name}`, { method: 'POST', body: bytes }); if (!r.ok) throw new Error(`${name} was not taken`); };

let renderer = null;
function begin() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false });
  if (!renderer.extensions.get('EXT_color_buffer_float')) throw new Error('no float targets here');
  renderer.autoClear = true;
  renderer.setClearColor(0x000000, 0);
}
const target = (size, type, extra = {}) => new THREE.WebGLRenderTarget(size, size, { type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false, ...extra });
const eye = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), down), flat = new THREE.Scene();
quad.frustumCulled = false;
flat.add(quad);

/** One sheet of one level: { detail, sheet, size }. Its corners are at /data/<sheet>-*. */
window.paint = async ({ detail, sheet, size, pictures }) => {
  begin();
  const g = new THREE.BufferGeometry(), { m, uniforms, own } = material(detail);
  for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2], ['tone', 4], ['surf', 3], ['mark', 2], ['sheetAt', 2], ['along', 3]]) g.setAttribute(name, attribute(await get(`${sheet}-${name}`, Float32Array), n));
  g.setIndex(attribute(await get(`${sheet}-index`, Uint32Array), 1));
  const mesh = new THREE.Mesh(g, m), scene = new THREE.Scene();
  mesh.frustumCulled = false;
  scene.add(mesh);
  const big = target(TILE * OVER, THREE.HalfFloatType), small = target(TILE, THREE.UnsignedByteType), bytes = new Uint8Array(TILE * TILE * 4);
  const tiles = Math.ceil(size / TILE);
  for (const { name, out, how, hot } of pictures) {
    own.uOut.value = out;
    down.uniforms.uHow.value = how;
    uniforms.uHot.value.set(...(hot ?? [0, 0, 0]));
    for (let ty = 0; ty < tiles; ++ty) for (let tx = 0; tx < tiles; ++tx) {
      own.uPlace.value.set(tx, ty, size / TILE, 0);
      renderer.setRenderTarget(big);
      renderer.render(scene, eye);
      down.uniforms.uFrom.value = big.texture;
      quad.material = down;
      renderer.setRenderTarget(small);
      renderer.render(flat, eye);
      renderer.readRenderTargetPixels(small, 0, 0, TILE, TILE, bytes);
      await put(`${sheet}-${name}-${tx}-${ty}`, bytes);
    }
  }
  const lost = renderer.getContext().getError();
  g.dispose(); m.dispose(); big.dispose(); small.dispose();
  if (lost) throw new Error(`the painting failed: ${lost}`);
};

// ---- the shade ----
// How much of the light from all round a surface gets past the rest of the craft: the craft looked at from `ways` directions, and a
// point counted lit from each it is seen from, by the cosine to it.

const FAR = 21;   // m: nothing of the craft is further from its middle
const depth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float vZ; void main() { vec4 p = projectionMatrix * viewMatrix * vec4(position, 1.0); vZ = p.z; gl_Position = p; }', fragmentShader: 'varying float vZ; void main() { gl_FragColor = vec4(vZ, 0.0, 0.0, 1.0); }' });
const lit = new THREE.ShaderMaterial({
  uniforms: { uSeen: { value: null }, uFrom: { value: new THREE.Matrix4() }, uWay: { value: new THREE.Vector3() } }, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
  vertexShader: `
    attribute vec2 sheetAt; varying vec3 vP, vN;
    void main() { vP = position; vN = normal; gl_Position = vec4(sheetAt * 2.0 - 1.0, 0.0, 1.0); }`,
  fragmentShader: `
    uniform highp sampler2D uSeen; uniform mat4 uFrom; uniform vec3 uWay; varying vec3 vP, vN;
    void main() {
      vec3 n = normalize(vN); float c = dot(n, uWay);
      if (c <= 0.0) { gl_FragColor = vec4(0.0); return; }
      vec4 p = uFrom * vec4(vP + n * 0.03 + uWay * 0.02, 1.0);
      float open = 0.0; vec2 at = p.xy * 0.5 + 0.5;
      for (int k = 0; k < 4; k++) { vec2 o = (vec2(float(k & 1), float(k >> 1)) - 0.5) / 2048.0; open += p.z <= texture2D(uSeen, at + o).r ? 0.25 : 0.0; }
      gl_FragColor = vec4(c * open, c, 0.0, 1.0);
    }`,
});
const mean = new THREE.ShaderMaterial({ uniforms: { uFrom: { value: null } }, vertexShader: QUAD, depthTest: false, depthWrite: false, fragmentShader: 'uniform highp sampler2D uFrom; void main() { vec4 s = texelFetch(uFrom, ivec2(gl_FragCoord.xy), 0); gl_FragColor = s.g > 0.0 ? vec4(vec3(s.r / s.g), 1.0) : vec4(0.0); }' });

window.shade = async ({ sheet, size, ways }) => {
  begin();
  const all = new THREE.BufferGeometry(), mine = new THREE.BufferGeometry();
  all.setAttribute('position', attribute(await get(`${sheet}-allposed`, Float32Array), 3));
  all.setIndex(attribute(await get('all-index', Uint32Array), 1));
  mine.setAttribute('position', attribute(await get(`${sheet}-posed`, Float32Array), 3));
  mine.setAttribute('normal', attribute(await get(`${sheet}-posedup`, Float32Array), 3));
  mine.setAttribute('sheetAt', attribute(await get(`${sheet}-sheetAt`, Float32Array), 2));
  mine.setIndex(attribute(await get(`${sheet}-index`, Uint32Array), 1));
  const a = new THREE.Mesh(all, depth), b = new THREE.Mesh(mine, lit), A = new THREE.Scene(), B = new THREE.Scene();
  a.frustumCulled = b.frustumCulled = false;
  A.add(a); B.add(b);
  const seen = target(2048, THREE.FloatType, { depthBuffer: true }), sum = target(size, THREE.HalfFloatType), out = target(size, THREE.UnsignedByteType);
  const cam = new THREE.OrthographicCamera(-FAR, FAR, FAR, -FAR, 0, 2 * FAR), golden = Math.PI * (3 - Math.sqrt(5));
  renderer.setRenderTarget(sum); renderer.clear();
  for (let i = 0; i < ways; ++i) {
    const y = 1 - (2 * i + 1) / ways, r = Math.sqrt(1 - y * y), way = new THREE.Vector3(r * Math.cos(golden * i), y, r * Math.sin(golden * i));
    cam.position.copy(way).multiplyScalar(FAR); cam.up.set(...(Math.abs(way.y) < 0.9 ? [0, 1, 0] : [1, 0, 0])); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
    renderer.setClearColor(0xffffff, 1); renderer.setRenderTarget(seen); renderer.render(A, cam); renderer.setClearColor(0x000000, 0);
    lit.uniforms.uSeen.value = seen.texture; lit.uniforms.uWay.value.copy(way); lit.uniforms.uFrom.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    renderer.autoClear = false; renderer.setRenderTarget(sum); renderer.render(B, eye); renderer.autoClear = true;
  }
  mean.uniforms.uFrom.value = sum.texture;
  quad.material = mean;
  renderer.setRenderTarget(out);
  renderer.render(flat, eye);
  const bytes = new Uint8Array(size * size * 4);
  renderer.readRenderTargetPixels(out, 0, 0, size, size, bytes);
  await put(`${sheet}-shade`, bytes);
  for (const x of [seen, sum, out]) x.dispose();
};
// The cockpit's three displays as the page paints them, for one moment of a flight. The page's picture is as wide as they are together, and no power of two
// high: an engine makes no smaller ones of such a picture for the distance, nor presses it. So it is drawn a third larger and brought to one that is; its corners stay the picture's.
window.displays = async (moment) => {
  const p = new PanelScreens(4096), to = Object.assign(document.createElement('canvas'), { width: 4096, height: 1024 }), g = to.getContext('2d');
  p.update(1, 0, moment, {});
  g.imageSmoothingQuality = 'high';
  g.drawImage(p.canvas, 0, 0, to.width, to.height);
  await put('screens', await new Promise((r) => to.toBlob(r, 'image/png')));
};
window.ready = true;
