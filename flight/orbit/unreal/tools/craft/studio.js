// studio.js — in a browser: pictures of the craft, from the files that are given away and nothing else. The file is read by
// three.js's own reader of glTF, its parts are moved by what the file says of them (rig.mjs), and it is lit as in a photographer's
// studio: a pale room, one lamp that throws a shadow, a floor. bake.mjs's pictures are its paint. pictures.mjs starts it. MIT.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { localsBy } from '/tools/rig.mjs';

const REST = { aboard: 0, stick: [0, 0], lever: 0, gear: 1, compress: [0, 0, 0], spin: [0, 0, 0], steer: 0, elevon: [0, 0, 0, 0], rudder: [0, 0], swivel: 0, gimbalPitch: 0, gimbalYaw: 0, gimbalRoll: 0, jet: 0, probe: 0 };
let renderer = null, scene = null, sun = null, floor = null;
const loaded = new Map();

function begin(width, height) {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    document.body.append(renderer.domElement);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0.60, 0.63, 0.66);
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environmentIntensity = 0.72;
    sun = new THREE.DirectionalLight(0xfff4e4, 2.1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
    floor = new THREE.Mesh(new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9da1a4, roughness: 0.95, metalness: 0 }));
    floor.receiveShadow = true;
    scene.fog = new THREE.Fog(scene.background, 70, 260);
    scene.add(sun, sun.target, floor);
  }
  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
}

async function craftOf(file) {
  if (loaded.has(file)) return loaded.get(file);
  for (const c of loaded.values()) { scene.remove(c.root); c.root.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); } }); }
  loaded.clear();   // one at a time: its sheets are large
  const { scene: root } = await new GLTFLoader().loadAsync(`/files/${file}`), parts = [], nodes = {};
  root.traverse((o) => {
    if (o.userData.hinge) { nodes[o.name] = o; parts.push({ name: o.name, parent: o.parent?.userData.hinge ? o.parent.name : null, pivot: o.userData.hinge, moves: o.userData.moves ?? [], hidden: o.userData.hidden_by }); }
    if (o.isMesh) { o.castShadow = o.material.name !== 'glass'; o.receiveShadow = true; for (const t of [o.material.map, o.material.normalMap, o.material.roughnessMap]) if (t) t.anisotropy = 8; }
  });
  const craft = { root, parts, nodes };
  loaded.set(file, craft);
  scene.add(root);
  return craft;
}

/** One picture: { file, width, height, eye, look, up, fov or across (m, seen without perspective), state, lamp, ground, glow } as a JPEG, put at `name`. */
window.shoot = async ({ name, file, width, height, eye, look = [0, 0, 0], up = [0, 1, 0], fov = 30, across = 0, state = {}, lamp = [0.55, 1, -0.75], ground = -3, room = 1, glow = null, back = [0.60, 0.63, 0.66], sunny = 1.9 }) => {
  begin(width, height);
  const craft = await craftOf(file), locals = localsBy(craft.parts, { ...REST, ...state });
  for (const [n, m] of Object.entries(locals)) { const o = craft.nodes[n]; o.matrixAutoUpdate = false; o.matrix.set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11], 0, 0, 0, 1); o.matrixWorldNeedsUpdate = true; }
  for (const p of craft.parts) if (p.hidden) craft.nodes[p.name].visible = !state[p.hidden];
  craft.root.traverse((o) => { if (o.isMesh && glow && glow[o.material.name] !== undefined) o.material.emissiveIntensity = glow[o.material.name], o.material.emissive.setRGB(1, 1, 1); });
  const from = new THREE.Vector3(...lamp).normalize();
  sun.position.copy(from).multiplyScalar(60);
  sun.intensity = sunny;
  scene.background.setRGB(...back);
  scene.fog.color.setRGB(...back);
  floor.material.color.setRGB(...back.map((v) => v * 0.62));
  floor.visible = ground !== null;
  if (ground !== null) floor.position.y = ground;
  scene.fog.near = across ? 1e4 : 70; scene.fog.far = across ? 2e4 : 260;
  scene.environmentIntensity = 0.6 * room;
  const aspect = width / height, cam = across ? new THREE.OrthographicCamera(-across / 2, across / 2, across / 2 / aspect, -across / 2 / aspect, 0.1, 400) : new THREE.PerspectiveCamera(fov, aspect, 0.05, 600);
  cam.position.set(...eye);
  cam.up.set(...up);
  cam.lookAt(...look);
  renderer.render(scene, cam);
  const blob = await new Promise((r) => renderer.domElement.toBlob(r, 'image/jpeg', 0.92));
  const said = await fetch(`/put/${name}`, { method: 'POST', body: blob });
  if (!said.ok) throw new Error(`${name} was not taken`);
  return { triangles: renderer.info.render.triangles, parts: craft.parts.length };
};
window.ready = true;
