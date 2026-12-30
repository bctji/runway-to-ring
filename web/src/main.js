import { offerBook20 } from './i18n/kneeboard20.js';
import { install20 } from './i18n/dom20.js';
import {installTools25,fence25,requested25} from './tools25.js';
import {swapFlight31} from './lens31.js';
import {Box31,key31} from './box31.js';
import {attach31} from './history31.js';
import {PilotHost30,pilotKey30} from './sortie30.js';
import {Gallery30} from './gallery30.js';
import {Memories29,earlyKeys29} from './memories29.js';
import {Homecoming27} from './homecoming27.js';
import {Journey26} from './journey26.js';
import {lineBoxes26} from './line26-plan.js';
import {Home24} from './district24-host.js';
import {DistrictView24} from './district24-view.js';
import {Landing22} from './landing22.js';
import {PilotView22} from './pilot22-view.js';
import {Field21} from './field21.js';
import {SurfaceView21} from './surface-view21.js';
import {LunarSound19} from './lunar-sound19.js';
import {MoonOps19} from './lunar-ops19.js';
import {LunarDesk19} from './lunar-desk19.js';
import {LunarView19} from './lunar-view19.js';
import {freightRails18} from './freight18.js';
// The orbit sketch's page: the core stepped at its fixed 50 Hz, a round Earth, the Ring, the craft and
// KDFW drawn round them. Two passes: the far one (sky, Earth, stars, anything past 300 km) and, over
// it after the depth is cleared, the near one, so a centimetre at the wheels and the Earth's whole
// disc are both drawn with depth to spare. How much is drawn is a tier's (quality.js), and how the
// frame reaches the screen is the pipeline's (pipeline.js). MIT.

import * as THREE from 'three';
import {planEarth14,EarthSession14} from './xr-earth14.js';
import { isScenery } from './cinema-view.js';
import { Airport } from '../../vendor/flight-web/src/airport.js';
import { findRunwayEnd, validateAirport } from '../../vendor/flight-web/src/airport-layout.js';
import { transferLever12 } from './systems12.js';
import { SystemPanel12 } from './systems-panel12.js';
import { origin } from '../../vendor/flight-web/src/scene-math.js';
import KDFW from '../../vendor/flight-web/data/kdfw.json' with { type: 'json' };
import { AUTO, DT, HUB_PORT_M, PH, SAS, START, loadCore } from './core.js';
import { Craft } from './craft.js';
import { EYE } from './craft-shape.js';
import { ridingDeck } from './dock-hud.js';
import { FEATURES } from './features.js';
import * as frames from './frames.js';
import { Earth, SUNLIGHT, Stars } from './earth.js';
import { airTables } from './earth-air.js';
import {
  RE, add, bodyAxes, cross, dot, ecefToThree, heightOf, inSight, inertialToEcef, length, scale, siteAxes, sub, three, threeToEcef, unit,
} from './frames.js';
import { DFWDetail } from './dfw-detail.js';
import { makeAirspace } from './airspace.js';
import { DfwGuard } from './dfw-guard.js';
import { Skyline15 } from './skyline15.js';
import { createTrafficBoard15 } from './traffic-board15.js';
import { spotPose15 } from './spot15.js';
import { Port17 } from './port17.js';
import { Traffic15 } from './traffic15.js';
import { DISTRICTS } from './districts.js';
import { RingGuide } from './ring-guide.js';
import { guard as nativeGuard } from './guard-view.js';
import { hands as pilotLaw } from './hands-view.js';
import { CityGuard } from './city-guard.js';
import { CruiseView } from './cruise-view.js';
import { LoopPractice } from './loop-practice.js';
import { XRFlight } from './xr-flight.js';
import { XRChase10 } from './xr-chase10.js';
import { Hud } from './hud.js';
import { mountBox08 } from './box-panel08.js';
import { Input } from './input.js';
import { Governor, TARGET } from './adapt.js';
import { hands, inWorker, serve } from './hands.js';
import { GpuTime } from './gpu-time.js';
import { Pipeline } from './pipeline.js';
import { SETTINGS, earthResolution, inSoftware, isPhone, nextChoice, pixelRatioFor, resolveTier } from './quality.js';
import { Ring } from './ring.js';
import { cornerCos, depthSlices, ringDepth } from './slices.js';
import { sky } from './sky.js';
import { Warmer } from './warm.js';
import { within } from './cut.js';
import { wayOut } from './ring-sun.js';
import { eyeFromRing, inSpace, inertialVelocity, keepAbove, worthSeeing } from './view-math.js';

const NEAR = 3e5;                                   // m: nearer than this is drawn in the near pass
const EXPOSURE = 1.4;                               // for AgX: a sunlit grey card at middle grey
const WARPS = [0, 1, 2, 5, 10, 25, 50, 100];
const VIEWS = ['chase', 'cockpit', 'from the Ring'];

const statusEl = inWorker ? null : document.getElementById('status');
function fail(message) {
  statusEl.textContent = `Failed: ${message}`;
  statusEl.className = 'failed';
}

// What the device says of itself, for the tier (quality.js, chooseTier). Read from a context of its
// own, made and let go before the page's, because the page's is made to suit the tier.
function deviceReport() {
  const report = {
    renderer: '', maxTextureSize: 0, width: window.screen?.width || window.innerWidth, height: window.screen?.height || window.innerHeight,
    touch: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
    cores: navigator.hardwareConcurrency || 0, memory: navigator.deviceMemory || 0, halfFloat: false,
  };
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return report;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  report.renderer = String((info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
  report.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  report.halfFloat = Boolean(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return report;
}

// The page's control remembers its choice; a host that forbids storage only forgets it.
const SAVED = 'runway-to-ring.graphics';
function savedChoice() { try { return window.localStorage.getItem(SAVED); } catch { return null; } }
function saveChoice(choice) {
  try {
    if (choice === 'auto') window.localStorage.removeItem(SAVED);
    else window.localStorage.setItem(SAVED, choice);
  } catch { /* nothing to remember it in */ }
}

function lights(scene) {
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  const sky = new THREE.HemisphereLight(0x8fb4e8, 0x4a4436, 0.6);
  scene.add(sun, sun.target, sky);
  return { sun, sky };
}

async function main() {
  const canvas = document.getElementById('view');
  const params = new URLSearchParams(location.search);
  if (params.get('name')) globalThis.CRAFT_NAME = params.get('name');   // the name on the craft's flanks, for a host that paints it for itself (craft-marks.js says what it may hold)
  const report = deviceReport();
  // the tier: quality.settings is what everything below is built from
  const quality = { ...resolveTier({ query: params.get('q'), saved: savedChoice(), report }) };
  // A device's reported GL limit must be honoured both at startup and on a tier change.
  const tiers = Object.fromEntries(Object.entries(SETTINGS).map(([key, q]) => [key, {
    ...q, maxTextureSize: report.maxTextureSize,
    earth: { ...q.earth, mask: Math.min(q.earth.mask, report.maxTextureSize > 0 ? report.maxTextureSize : Infinity) },
  }]));
  // Keep the physical stick, throttle and panel even on a low-cost headset view.
  const seated = { ...tiers.low, craft: { ...tiers.low.craft, detail: 1 } };
  quality.settings = tiers[quality.tier];
  // the frame rate held (adapt.js): the picture's size from the frame times, and the tiers stepped while
  // the page chooses them; ?res=fixed keeps the tier's own size, for measuring
  const governor = new Governor({ target: isPhone(report) ? TARGET.phone : TARGET.desktop, tier: quality.tier, auto: quality.choice === 'auto', fixed: params.get('res') === 'fixed' });
  // A card draws the picture: then what is not in sight yet can be made while the page is flown. Where the processor draws it,
  // that would hold up the frames by as much as it saved later, and all is made as it is wanted (?warm asks for it all the same).
  const ahead = !inSoftware(report) || params.has('warm');
  // The Earth's maps are begun by the page's other hands (hands.js) while the core is read and the rest is made: nothing
  // else keeps the first picture waiting so long.
  const siteUp = siteAxes(START.lat, START.lon).up, maps = Promise.all(Earth.work(quality.settings, siteUp).map((w) => hands.ask(...w)));
  let core = await loadCore();
  attach31(core);
  let s = core.reset(START);
  // ?at=<seconds>: start that far into the crew's flight (for a quick look, and for the page's tests)
  const at = Number(params.get('at'));
  if (at > 0) while (s.t < at && s.crashed === 0) s = core.step(Math.max(1, Math.min(500, Math.round((at - s.t) / DT))));
  // The canvas's own multisampling is fixed here, once: it is what smooths edges at low, and above low
  // the scene is drawn into a multisampled target instead, so a page that starts above low and is
  // turned down draws low without it until it is loaded again.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !quality.settings.hdr, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('this page needs WebGL 2');
  renderer.autoClear = false;
  renderer.toneMapping = { aces: THREE.ACESFilmicToneMapping, neutral: THREE.NeutralToneMapping, agx: THREE.AgXToneMapping }[params.get('tm')] || THREE.AgXToneMapping;
  renderer.toneMappingExposure = Number(params.get('ex')) || EXPOSURE;
  renderer.shadowMap.enabled = true;   // only the Sun casts, and only where the tier says (setQuality)
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const pipeline = new Pipeline(renderer);
  pipeline.setQuality(quality.settings);
  const gpuTime = new GpuTime(renderer.getContext(), { enabled: !governor.fixed });
  const warmer = new Warmer(renderer, () => pipeline.target);   // the shaders ahead of the flight (warm.js)

  // three scenes: far (past 300 km, the Earth and the stars), near, and mid: the Ring alone, when it lies
  // at depths of its own (slices.js)
  const far = new THREE.Scene(), near = new THREE.Scene(), mid = new THREE.Scene();
  // Haze in all three, though only the near one has any: three.js writes a scene's lights, haze and shadows into every shader
  // drawn in it, and what goes from one scene to another (the Ring, the craft) would be compiled again as it did.
  for (const scene of [far, near, mid]) scene.fog = new THREE.FogExp2(0x000000, 0);
  const farLights = lights(far), nearLights = lights(near), midLights = lights(mid);
  // one shadow map for the three, drawn once a frame, by the near scene (render, below)
  farLights.sun.shadow = midLights.sun.shadow = nearLights.sun.shadow;
  nearLights.sun.shadow.autoUpdate = false;
  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, NEAR * 1.2);
  const craft = new Craft(quality.settings), ring = new Ring(quality.settings);
  near.add(craft.group);
  const o = origin(START.lat, START.lon);
  const found = findRunwayEnd([validateAirport(KDFW)], START.lat, START.lon, START.hdg);
  if (!found) throw new Error('KDFW 17C is not in kdfw.json');
  const airport = new Airport(found.airport, o, { gain: 1, windows: 0.5, pixelRatio: 1 });
  airport.group.traverse((m) => { if (m.isMesh) m.receiveShadow = true; });
  near.add(airport.group);
  const toEcef = threeToEcef(START.lat, START.lon);
  await maps;
  const earth = new Earth({ siteUp, quality: quality.settings, software: !ahead, agx: renderer.toneMapping === THREE.AgXToneMapping });
  let stars = new Stars(quality.settings.stars);
  far.add(stars.points, earth.mesh);

  // The reflected sky, where the tier has it: the far scene (the Earth, its air, the stars) drawn into a
  // small cube every few frames and prefiltered for rough and smooth reflection alike (three's PMREM).
  // The craft's metal and glass and the Ring's take their reflections, and the Earth's light from below,
  // from it.
  let env = null;
  function setEnv(settings) {
    if (env) { env.target.dispose(); env.out?.dispose(); env.pmrem.dispose(); env = null; }
    ring.setEnvMap(null);
    if (craft.setEnvMap) craft.setEnvMap(null);
    if (!settings.envMap || !pipeline.canFloat) return;
    const target = new THREE.WebGLCubeRenderTarget(settings.envMap, { type: THREE.HalfFloatType });
    env = { target, camera: new THREE.CubeCamera(1e4, 1e8, target), pmrem: new THREE.PMREMGenerator(renderer), out: null, every: settings.envEvery, n: 0, drawn: false };
    // Its picture's place is made now, empty: a metal that reflects something is another shader than one that reflects nothing, and
    // would be compiled twice. (These are the generator's own parts, not its public ones; without them it is as it was.)
    const g = env.pmrem;
    if (g._setSize && g._allocateTargets) {
      g._setSize(settings.envMap);
      env.out = g._allocateTargets();
      g.compileCubemapShader();
      reflect();
    }
  }
  function reflect() {
    ring.setEnvMap(env.out.texture, 1);
    if (craft.setEnvMap) craft.setEnvMap(env.out.texture, 1);
  }
  function updateEnv(time=s.t) {
    // every few frames, and at once when the flight's clock has jumped (skipping ahead, a high warp)
    const jumped = env && Math.abs(time - (env.t ?? -1e9)) > 30;
    if (!env || (env.drawn && ++env.n % env.every !== 0 && !jumped)) return;
    env.t = time;
    env.drawn = true;
    const autoClear = renderer.autoClear;
    renderer.autoClear = true;
    env.camera.update(renderer, far);
    renderer.autoClear = autoClear;
    const first = !env.out;
    env.out = env.pmrem.fromCubemap(env.target.texture, env.out);
    if (first) reflect();
  }
  // The Sun's shadow, where the tier has it: a map round the craft, cast on itself, on the field and on
  // the hub when it is there.
  function setShadows(settings) {
    const L = nearLights.sun;
    for (const l of [farLights, nearLights, midLights]) l.sun.castShadow = settings.shadowMap > 0;
    airport.group.traverse((m) => { if (m.isMesh) m.receiveShadow = settings.shadowMap >= 2048; });   // a small map is for the craft's own shadow on itself: the field's is drawn (craft.js, shade)
    if (L.shadow.map) { L.shadow.map.dispose(); L.shadow.map = null; }
    L.shadow.mapSize.set(settings.shadowMap || 512, settings.shadowMap || 512);
    Object.assign(L.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 200, far: 1000 });
    L.shadow.camera.updateProjectionMatrix();
    L.shadow.bias = -0.0004;
    L.shadow.normalBias = 0.04;
    L.shadow.radius = 2;
    // The map is made here and now, empty: the Earth and the Ring are drawn before the near scene, which draws it, and a card
    // refuses a draw whose shadow has no map to be looked up in.
    if (settings.shadowMap > 0) { L.shadow.needsUpdate = true; renderer.shadowMap.render([L], new THREE.Scene(), camera); }
  }

  const input = new Input(canvas);
  const hud = new Hud(document.getElementById('hud'));
  input.bindTouch(document.getElementById('stick'), document.getElementById('knob'), document.getElementById('throttle'),
    document.getElementById('throttle-fill'), document.querySelectorAll('#buttons button'));
  const help = document.getElementById('help');   // front-view.js fills it, and stops the flight while it is read
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const sayEl = document.getElementById('say');
  let sayUntil = 0;
  const say = (text, now) => { sayEl.textContent = text; sayUntil = now + 3500; };
  const state = { warp: 1, view: 0, skipping: false, debt: 0, last: performance.now(), heading: null, whole: false, stood: 0 };   // stood: the frames the flight has stood waiting in (tools/play.mjs does not count them as flown)
  // What the features see (features.js): fixed parts here, the frame's own filled in each frame.
  const ctx = {
    frames, core, get s() { return s; }, renderer, camera, near, far, craft, ring, airport, earth, stars, input, hud,
    state, START, DT, AUTO, PH, SAS, RE, NEAR, VIEWS, say: (text) => say(text, performance.now()),
    command: (c) => command(c, performance.now()),   // a feature giving a command as a button would
    cam: null, rel: null, axes: null, P: null, up: null, alt: 0, sunSite: null, now: 0, dt: 0,
    // the graphics tier's settings (quality.js): a feature that draws may scale itself by them, and
    // where quality.bloom is over zero the bright things glow by themselves
    get quality() { return quality.settings; }, pipeline,
    // whether a material's shader is there, so that drawing with it keeps nobody waiting; and what a feature will want made ahead
    ready: (material) => !ahead || !warmer.parallel || warmer.ready(material), warmer, ahead,   // (before the first picture too: what it waits for is asked for then)
  };
  let city = ctx.cityGuard = new CityGuard();
  let traffic15=ctx.traffic15=city.traffic15=new Traffic15(params.get('traffic')!=='off');
  city.world = makeAirspace({plain:!!core.note,traffic:traffic15.stationTracks,rails18:[...lineBoxes26,...(traffic15.enabled&&params.get('classic')!=='16'?freightRails18():[])]});
  city.dfw = new DfwGuard(earth.standing,{plain:!!core.note,traffic:traffic15.enabled?traffic15.airportTracks:null});
  const skyline15=ctx.skyline15=new Skyline15(ctx);
  ctx.spot15=params.get('spot')||'';
  ctx.focus15=ctx.spot15;
  let previousLens15=null;
  function restoreLens15(){
    if(previousLens15!=null){
      camera.fov=previousLens15;camera.updateProjectionMatrix();
      previousLens15=null;
    }
  }
  const board15=ctx.board15=createTrafficBoard15(ctx);
  const alert = document.createElement('aside');
  alert.id='city-alert';alert.className='city-alert';alert.hidden=true;
  document.body.append(alert);
  const crash = document.createElement('section');
  crash.id='city-crash';crash.hidden=true;
  crash.innerHTML='<span>FLIGHT ENDED</span><h2>Collision</h2><p></p><div><button type="button">Try again</button><button type="button">Flight menu</button></div>';
  document.body.append(crash);
  const restart=crash.querySelectorAll('button');
  restart[0].onclick=()=>ctx.command('reset');
  restart[1].onclick=()=>ctx.command('menu');
  let impactShown=null;
  function cityStatus() {
    const hit=city.hit;
    if (hit) {
      state.skipping=false;state.warp=0;state.debt=0;
      if(impactShown!==hit){
        impactShown=hit;
        document.body.classList.add('impact');
        const name=hit.object || 'building';
        crash.querySelector('p').textContent=(name[0].toUpperCase()+name.slice(1))+'  ·  '+hit.zone.toUpperCase()+
          (core.guard?.on>.5?'  ·  Recovery unsuccessful':'  ·  Guard off');
      }
    }
    if(!hit&&impactShown){impactShown=null;document.body.classList.remove('impact');}
    crash.hidden=!hit||!!ctx.xr?.active;
    alert.hidden=!!hit||!city.active||!!ctx.xr?.active;
    if(!alert.hidden)alert.textContent=city.message;
  }
  // Practice defaults are local to the exercise. Leave saved preferences alone.
  let prior=null;
  ctx.loopStart=(on,fresh,repeat)=>{
    if(prior){
      if(pilotLaw.want===1)pilotLaw.want=prior.hands;
      if(nativeGuard.want)nativeGuard.want=prior.guard;
      prior=null;
    }
    ctx.loopPractice?.dispose();
    ctx.loopPractice=null;
    if(!on)return;
    const args=new URLSearchParams(location.search);
    prior={hands:pilotLaw.want,guard:nativeGuard.want};
    if(!fresh||!args.has('hands'))pilotLaw.want=1;
    if(!fresh||!args.has('guard'))nativeGuard.want=true;
    pilotLaw.ask(ctx);nativeGuard.ask(ctx);
    ctx.loopPractice=new LoopPractice(core,repeat);
  };
  const recorder = mountBox08(ctx);
  for (const f of FEATURES) if (f.init) f.init(ctx);
  const dfwDetail = new DFWDetail(ctx);
  // the Milky Way and the Moon's face come when they are painted, but where the first picture is one of the night sky
  if (!ahead || s.alt > 15000 || dot([s.sunE, s.sunN, s.sunU], unit(add([s.siteE, s.siteN, s.siteU], [0, 0, RE]))) < 0.15) await sky.painted;

  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const ratio = pixelRatioFor(quality.settings, w, h, window.devicePixelRatio || 1, governor.scale);
    renderer.setPixelRatio(ratio);
    earth.setResolution(quality.settings === seated ? 1 : earthResolution(quality.settings, governor.rung));
    renderer.setSize(w, h, false);
    pipeline.setSize(renderer.domElement.width, renderer.domElement.height);
    airport.material.uniforms.uPixelRatio.value = ratio;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  // The tier, set: by the address or the saved choice at the start, by the control (9, or GFX), or by
  // the governor below. Everything that depends on it is rebuilt in place, the flight untouched.
  const gfx = document.getElementById('btn-quality');
  const showQuality = () => { if (gfx) gfx.innerHTML = `GFX ${quality.settings.label}${quality.choice === 'auto' ? '<small> · AUTO</small>' : ''}`; };
  function setQuality(tier, choice, why, settings = tiers[tier]) {
    const was = quality.settings;
    Object.assign(quality, { tier, choice, why, settings });
    const q = quality.settings;
    governor.setTier(tier, choice === 'auto');
    pipeline.setQuality(q);
    if (was !== q) {
      ring.setQuality(q);
      if (craft.setQuality) craft.setQuality(q);
      if (earth.setQuality) earth.setQuality(q);
      far.remove(stars.points);
      stars.dispose();
      stars = new Stars(q.stars);
      far.add(stars.points);
      ctx.stars = stars;
      warmer.again();
      state.whole = false;
      later = true;
    }
    setEnv(q);
    setShadows(q);
    resize();
    showQuality();
  }
  setEnv(quality.settings);
  setShadows(quality.settings);
  showQuality();
  for (const scene of [far, near, mid]) warmer.watch(scene, camera);
  warmer.watch(pipeline.bend, camera, () => pipeline.target !== null);
  earth.ready = (material) => warmer.ready(material);
  // What the first picture takes besides its scenes: the passes of its own that each part draws.
  const asides = () => {
    const g = env && env.pmrem, any = new THREE.Camera(), shape = g && g._lodMeshes && g._lodMeshes[0] && g._lodMeshes[0].geometry;
    return [...earth.asides(), ...pipeline.asides(), ...(ring.stale ? [] : ring.asides()), ...FEATURES.flatMap((f) => (f.asides ? f.asides(ctx) : [])), ...(shape ? [g._cubemapMaterial, g._ggxMaterial].filter(Boolean).map((m) => [new THREE.Mesh(shape, m), any]) : [])];
  };
  // While the picture's shaders are made, how far that is, so that a long wait is seen to be one.
  function waited(done = false) { statusEl.textContent = done ? core.note || '' : `Making the picture: ${warmer.wanted.length} of its parts to go`; }
  // All it takes is there: from here on nothing is waited for, but left out until it is ready.
  let later = true;   // what the first picture did without is still to be asked for
  function begin() {
    state.whole = true;
    warmer.on = true;
    if (later) warmer.also(earth.later());
    later = false;
  }
  // The eye is somewhere else at once (START AT, or starting again): what is in sight there and has no shader yet is waited for as at
  // the start, the flight standing and the page saying so, rather than come up piece by piece.
  ctx.cut = () => { if (state.whole) { state.whole = false; warmer.cut(); } };
  // The Ring while it is out of sight: its maps painted by the other hands, and then it is put together, a step a frame. In sight
  // before that, it is waited for: the flight stands meanwhile, and the page says so.
  function ringAhead() {
    for (const w of ring.work()) hands.ask(...w);
    warmer.add('the Ring', () => { if (ring.stale && !(ring.painted && ring.step())) return false; warmer.also(ring.asides()); return true; });
  }
  const hold = (until, words) => { state.held = { until, words }; };
  // What the parts will want in a while (features.js, ahead).
  const making = new Set();
  function partsAhead() {
    for (const f of FEATURES) {
      if (!f.ahead || making.has(f)) continue;
      const steps = f.ahead(ctx);
      if (!steps) continue;
      making.add(f);
      warmer.add(f.name, () => { if (!steps.next().done) return false; making.delete(f); return true; });
    }
  }
  // Each frame's time to the governor; what it changes, done. Frames skipped ahead are the core's, and
  // count for nothing; and what was made ahead in one (warm.js) is taken off its time: that is not the picture's.
  function govern(dtMs) {
    const g = governor.frame(Math.max(1, dtMs - warmer.took), { count: !state.skipping && !FEATURES.some((f) => f.busy && f.busy(ctx)), gpuMs: gpuTime.read(), making: warmer.left > 0 });
    if (!g) return;
    if (g.tier) {
      setQuality(g.tier, 'auto', `${quality.why}; ${g.why}`);
      say(`Graphics: ${quality.settings.label.toLowerCase()} (${g.why})`, performance.now());
    } else if (g.resize) resize();
    if (g.offer) say(`Graphics: room for ${g.offer} here (9 or GFX)`, performance.now());
  }

  const handOver = () => {
    const h = input.hands;
    h.throttle = transferLever12(s);
    h.gear = s.gear > 0.5;
    h.brake = s.onGround > 0.5 && s.tas < 1 ? 1 : 0;
    core.auto(AUTO.off);
    core.sas(SAS.hold);
    help.classList.remove('shown');   // the instruments it would cover are wanted now
  };
  // What the hands set while the crew flies is not flown: say so, rather than nothing.
  const crewFlies = (now) => {
    if (Math.round(s.auto) === AUTO.off) return false;
    say(`The crew has the controls: ${touch ? 'CREW' : 'Space'} takes them`, now);
    return true;
  };

  function command(c, now) {
    if(ctx.box31?.active&&!ctx.box31.flying)return;
    if(ctx.pilotHost30?.running&&!ctx.ferry27.branch.switching){
      if(c==='sound'){sound.command('sound',ctx);return}
      ctx.pilotHost30.action(c);return
    }
    if(ctx.service25?.active||ctx.advice25?.active)return;
    if(ctx.ferry27?.active&&!ctx.home24?.active&&ctx.walk?.v?.on){
      if(c==='menu'){ctx.ferry27.goMenu();return}
      // A running visitor can press Shift+G or Shift+F. Those keys
      // belong to the pedestrian, even when Guard or flight bindings
      // are registered ahead of the walk command handler.
      if(!ctx.ferry27.acceptWalkCommand(c))return
    }
    if(ctx.home24?.active||ctx.pilot22?.active||ctx.moon21?.active||ctx.moon19?.m.owns)return;
    if(c==='menu'||c==='reset'||c.startsWith('scene-')||c.startsWith('job-')||c.startsWith('tour'))ctx.moon19?.clear();
    if(c==='slower'||c==='faster'||c==='crew'||c==='help'||c==='black-box')ctx.moon19?.interrupt();
    if(c==='menu'||c==='reset'||c.startsWith('scene-')){
      ctx.port17?.freight?.leave();ctx.port17?.toggle(false);
    }
    if(ctx.port17?.freight?.remote){
      if(c==='view'||c==='spot15'){ctx.port17.freight.leave();restoreLens15();return;}
      if(!['traffic15','black-box','quality','help','clear','sound','faster','slower','equipment'].includes(c))return;
    }
    if(c==='traffic15'){board15.toggle();return;}
    if(c==='menu'||c==='reset'||c.startsWith('scene-'))board15.close();
    if(c==='spot15'){
      const options=ctx.s.ringRange<18000?['','atlas','gateway']:['','17c','apron','dallas','fort-worth'];
      ctx.focus15=options[(options.indexOf(ctx.focus15)+1)%options.length];
      ctx.spot15=ctx.focus15;
      if(!ctx.spot15)restoreLens15();
      say(ctx.spot15?'Observer · '+ctx.spot15.toUpperCase()+' · V to return':'Flight view',now);
      return;
    }
    if(ctx.spot15 && (c==='view'||c==='menu'||c==='reset'||c.startsWith('scene-')||c==='crew')){
      ctx.spot15='';restoreLens15();
      if(c==='view')return;
    }
    if(ctx.equipment?.command(c))return;
    if(c==='black-box'){recorder.open();return;}
    if(ctx.cinema?.command(c,ctx))return;
    if(ctx.sonic?.active && c==='guard')ctx.sonic.changedGuard=true;
    if(ctx.sonic?.active && (c==='cruise'||c.startsWith('tour')||c==='menu'))ctx.sonic.stop(ctx);
    if(c==='sonic' && ctx.direct07?.active)ctx.direct07.leave(ctx);
    if (city.hit && c==='menu') {city.reset();cityStatus();}
    if (c==='reset'||c.startsWith('scene-')||c.startsWith('job-')||c.startsWith('tour')){city.reset();ctx.cinema?.reset();}
    if (city.hit && c!=='menu' && c!=='quality' && c!=='sound' && c!=='guard')return;
    if(c==='cruise' && ctx.direct07.active)ctx.direct07.leave(ctx);
    if (ctx.cruise?.command(c)) return;
    for (const f of FEATURES) if (f!==ctx.cinema && f.command && f.command(c, ctx)) {
      s = core.read();
      // Start points reset the v6 switch. Apply the user's preference before a
      // caller can advance even a single intermediate step (including cruise).
      if(c==='reset'||c.startsWith('scene-')||c.startsWith('job-')){
        if(nativeGuard.g)nativeGuard.ask(ctx);
        if(core.tv)pilotLaw.ask(ctx);
      }
      return;
    }
    const auto = Math.round(s.auto);
    switch (c) {
      case 'crew':
        if (auto === AUTO.off) { core.auto(AUTO.crew); say('The crew has it', now); }
        else { handOver(); say('Your controls', now); }
        break;
      case 'approach':   // the core takes it in orbit within 50 km of the Ring, passing it under 50 m/s, and else refuses
        core.auto(AUTO.approach);
        if (Math.round(core.s.auto) === AUTO.approach) say('The crew flies the approach to the hub', now);
        else say('The approach starts in orbit, within 50 km of the Ring and passing it under 50 m/s', now);
        break;
      case 'orbit':
        // On the Ring's deck, or riding with it, the crew to orbit would let go of it: the deck sweeps on at 221
        // m/s and the craft meets a wall (2026-11-21's play-test: O on a pad, a crash in the skip's first step).
        if (ridingDeck(s, core.deck)) {
          say('Riding with the Ring\'s deck: the crew to orbit would let go of it. Lift off and clear the Ring first', now);
          break;
        }
        if (s.phase < PH.orbit || auto !== AUTO.crew) {
          if (auto !== AUTO.crew) core.auto(AUTO.crew);
          state.skipping = true;
          say('Skipping ahead to orbit…', now);
        } else say('In orbit already: the crew holds it there', now);
        break;
      case 'gear':
        if (crewFlies(now)) break;
        input.hands.gear = !input.hands.gear;
        say((input.hands.gear ? 'Gear down' : 'Gear up') + (core.systems?' requested':''), now);
        break;
      case 'brake':
        if (crewFlies(now)) break;
        input.hands.brake = input.hands.brake > 0 ? 0 : 1;
        say(input.hands.brake > 0 ? 'Brakes on' : 'Brakes off', now);
        break;
      case 'view':
        do state.view = (state.view + 1) % VIEWS.length; while (!worthSeeing(VIEWS[state.view], s));   // chase always is
        input.look.az = 0;
        break;
      case 'help': help.classList.toggle('shown'); break;
      case 'quality': {
        const choice = nextChoice(quality.choice);
        saveChoice(choice);
        const next = resolveTier({ saved: choice, report });
        setQuality(next.tier, next.choice, next.why);
        say(`Graphics: ${quality.settings.label.toLowerCase()}${choice === 'auto' ? ` (auto: ${next.why})` : ''}${pipeline.note ? `; ${pipeline.note}` : ''}`, now);
        break;
      }
      case 'full': if (!crewFlies(now)) input.hands.throttle = 1; break;
      case 'cut': if (!crewFlies(now)) input.hands.throttle = 0; break;
      case 'slower': state.warp = WARPS[Math.max(0, WARPS.indexOf(state.warp) - 1)]; break;
      case 'faster': state.warp = WARPS[Math.min(WARPS.length - 1, WARPS.indexOf(state.warp) + 1)]; break;
      case 'sas-next': core.sas((Math.round(s.sas) + 1) % 4); say(`Hold: ${['attitude', 'prograde', 'retrograde', 'the Ring'][Math.round(core.s.sas)]}`, now); break;
      case 'reset':   // the start again: the flight, the time, and the camera as it starts (chase, undragged)
        s = core.reset(START);
        if(nativeGuard.g)nativeGuard.ask(ctx);
        Object.assign(input.hands, { throttle: 0, gear: true, brake: 1 });
        Object.assign(state, { warp: 1, skipping: false, debt: 0, view: 0, heading: null, cut: true });
        Object.assign(input.look, { az: 0, el: 0.2, dist: 70 });
        ctx.cut();
        say('Back on 17C', now);
        break;
      default:
        if (c.startsWith('sas')) {
          core.sas(Number(c.slice(3)));
          say(`Hold: ${['attitude', 'prograde', 'retrograde', 'the Ring'][Number(c.slice(3))]}`, now);
        }
    }
    s = core.read();
  }

  // The camera: where it is (site frame, doubles), what it looks at, which way is up.
  function cameraPose(s, axes, P, up) {
    const look = input.look;
    if (VIEWS[state.view] === 'cockpit') {
      const bodyUp = scale(axes.down, -1);
      const eye = add(add(P, scale(axes.fwd, EYE[0])), scale(bodyUp, EYE[1]));   // the pilot's, in the seat (craft-shape.js)
      const ahead = add(axes.fwd, scale(bodyUp, -0.12));
      const yawed = add(scale(ahead, Math.cos(look.az)), scale(axes.right, -Math.sin(look.az)));
      return { eye, target: add(eye, yawed), up: bodyUp };
    }
    if (VIEWS[state.view] === 'from the Ring') {
      const R = [s.ringE, s.ringN, s.ringU], axis = [s.ringAxE, s.ringAxN, s.ringAxU];
      const top = unit(add(R, [0, 0, RE]));
      return { eye: eyeFromRing(R, axis, top, HUB_PORT_M), target: P, up: top };
    }
    return chasePose(s, axes, P, up, look);
  }
  // chase: behind the nose's heading, above, turned by look: the drag, or the shot of whoever places the eye (opening-view.js)
  function chasePose(s, axes, P, up, look) {
    let h = sub(axes.fwd, scale(up, dot(axes.fwd, up)));
    if (length(h) < 0.2 && state.heading) h = state.heading;
    h = unit(h);
    state.heading = h;
    const side = cross(h, up);
    const dir = add(scale(h, Math.cos(look.az)), scale(side, Math.sin(look.az)));
    const back = add(scale(dir, -Math.cos(look.el)), scale(up, Math.sin(look.el)));
    const eye = keepAbove(add(P, scale(back, look.dist)), up);   // never under the ground, however the drag swings it
    return { eye, target: add(P, scale(up, 2.5)), up };
  }
  ctx.chase = chasePose;

  // The part of the picture the far scene can show in. Between the open Ring's walls that is what is over their tops, and often nothing:
  // on the pad the Earth, worked out behind the deck, was half of the whole frame.
  const ALL = { x0: 0, x1: 1, y0: 0, y1: 1 }, toWheel = new THREE.Matrix4(), eyeAt = new THREE.Vector3(), way = { fwd: [0, 0, 0], right: [0, 0, 0], up: [0, 0, 0] };
  function skySeen() {
    const wheel = ring.open && !ring.stale && ring.group.visible && ring.group.parent === near ? ring.open.group : null;
    if (!wheel) return ALL;
    wheel.updateWorldMatrix(true, false);
    toWheel.copy(wheel.matrixWorld).invert();
    eyeAt.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(toWheel);
    toWheel.multiply(camera.matrixWorld);
    const e = toWheel.elements;
    for (let k = 0; k < 3; k++) { way.right[k] = e[k]; way.up[k] = e[4 + k]; way.fwd[k] = -e[8 + k]; }
    const box = wayOut(eyeAt.toArray(), way, camera.fov, camera.aspect);
    return box && (box.x1 - box.x0) * (box.y1 - box.y0) > 0.97 ? ALL : box;
  }

  function screenOf(rel) {   // a point from the eye, three.js axes -> CSS pixels, or null behind
    const v = new THREE.Vector3(rel[0], rel[1], rel[2]);
    const ahead = v.clone().applyQuaternion(camera.quaternion.clone().invert());
    if (ahead.z > -1) return null;
    v.project(camera);
    if (Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) return null;
    return [((v.x + 1) / 2) * window.innerWidth, ((1 - v.y) / 2) * window.innerHeight];
  }

  let raf = 0, previousQuality;
  const schedule = () => {
    if (!xr.active && !raf) raf = requestAnimationFrame(frame);
  };
  const chaseXR = new XRChase10();
  let lunarView=null,desk19=null,lunarSound=null,surfaceView=null,surfaceOwner=null;
  function releaseSurface(){
    ctx.service25?.interrupt();ctx.advice25?.interrupt();
    surfaceView?.dispose();surfaceView=null;surfaceOwner=null;
    if(ctx.home24?.active)ctx.home24.interrupt();
    if(ctx.pilot22?.active)ctx.pilot22.interrupt();
    if(ctx.moon21?.active)ctx.moon21.interrupt();
  }
  function releaseLunar(){
    if(!lunarView)return;
    lunarView.dispose();lunarView=null;
    lunarSound?.dispose();lunarSound=null;
    input.commands.length=0;input.held.clear();state.debt=0;state.heading=null;
    state.cut=true;state.skipping=false;
    chaseXR.reset();
  }
  const xr = ctx.xr = new XRFlight(ctx, {
    frame,planEarth14,EarthSession14,
    enter() {
      releaseSurface();releaseLunar();ctx.moon19?.interrupt();
      chaseXR.reset();
      ctx.spot15='';restoreLens15();
      sky.telescope=sky.narrowed=false;
      cancelAnimationFrame(raf);
      raf = 0;
      previousQuality = { ...quality };
      setQuality('low', 'low', 'Seated VR', seated);
      state.held = null;
    },
    exit(error) {
      releaseSurface();releaseLunar();ctx.moon19?.interrupt();
      camera.fov = 60;
      const saved = previousQuality;
      setQuality(saved.tier, saved.choice, saved.why);
      state.held = null;
      if(ctx.box31?.active){
        ctx.box31.interrupt();Object.assign(state,{warp:0,running:0,skipping:false,last:performance.now()});schedule();return
      }
      if(ctx.pilotHost30?.running){
        ctx.pilotHost30.interrupt();Object.assign(state,{view:1,warp:0,debt:0,last:performance.now(),cut:true});
        schedule();return
      }
      if(ctx.ferry27?.leavingVR){
        ctx.ferry27.goMenu();schedule();return
      }
      if(ctx.service25?.active||ctx.advice25?.active){
        Object.assign(state,{debt:0,running:0,skipping:false,last:performance.now(),warp:0});
        schedule();return
      }
      Object.assign(state, { view: 1, debt: 0, skipping: false, last: performance.now(), warp: 0 });
      input.look.az = 0;
      // Keep the same flight, paused. Do not discard a landing when the headset is removed.
      const dialog = document.createElement('dialog');
      dialog.style.cssText = 'background:#0c1728;color:#f6f8ff;padding:28px;border:1px solid #47596f;border-radius:14px;font:16px system-ui';
      const title = document.createElement('strong');
      const onFoot=!!ctx.walk?.v.on,escaped=xr.escape.active;
      if(escaped){
        xr.escape.clear();
        ctx.command('menu');
        state.warp=0;
      }
      // A Back gesture must not silently start a falling pilot on the flat display.
      if(onFoot&&ctx.walk.v.eva?.active)dialog.addEventListener('cancel',event=>event.preventDefault());
      title.textContent = escaped?'Rescue cell · Session ended':(error || 'VR ended') + (onFoot?' · Walk paused':' · Flight paused');
      dialog.append(title, document.createElement('br'));
      for (const [label, target] of [['Continue on screen','resume'], ['Black box','review'], ['Main menu','home']]) {
        if((ctx.home24?.active||ctx.moon19?.m.owns||ctx.moon21?.active||ctx.pilot22?.active)&&target!=='resume')continue;
        if((onFoot&&target==='review')||(escaped&&target==='resume'))continue;
        const button = document.createElement('button');
        button.textContent = label;
        button.style.cssText = 'padding:10px;margin:18px 12px 0 0;color:white;background:#294660;border:1px solid #97b8d1;border-radius:6px;cursor:pointer';
        button.onclick = () => dialog.close(target);
        dialog.append(button);
      }
      offerBook20(dialog);
      dialog.addEventListener('close', () => {
        dialog.remove();
        input.commands.length = 0;
        input.held.clear();
        state.warp = 1;
        state.last = performance.now();
        if (dialog.returnValue === 'home') ctx.command('menu');
        else if(dialog.returnValue==='review'){
          state.warp=0;
          recorder.open(ctx.blackbox.tape.sealed);
        }
        schedule();
      }, { once: true });
      document.body.append(dialog);
      dialog.showModal();
    },
  });
  function frame(now, immersive = false) {
    if (xr.active !== immersive) return;
    if(immersive)renderer.info.reset();
    if(immersive&&xr.adviceClosed25){state.last=now;return}
    if(ctx.box31?.active&&!ctx.box31.flying){
      if(!immersive)raf=0;
      ctx.dt=0;ctx.now=state.last=now;
      ctx.box31.ui.paint();
      if(immersive){xr.poll(0);xr.draw(null,[],ctx.camera,now)}
      schedule();return
    }
    ctx.pilotHost30?.refresh();
    ctx.mem29?.refresh(now);
    if(!ctx.pilotHost30?.running)requested25(ctx);
    if(ctx.advice25?.active){
      if(!immersive)raf=0;
      ctx.now=now;ctx.dt=0;state.last=now;state.debt=0;
      if(immersive)xr.poll(0);
      if(ctx.advice25.active){
        ctx.advice25.draw(now);
        if(immersive)xr.draw(null,[],ctx.camera,now)
      }
      schedule();return
    }
    const moon=ctx.moon19,field=ctx.service25?.active?ctx.service25:ctx.home24?.active?ctx.home24:ctx.pilot22?.active?ctx.pilot22:ctx.moon21;
    if(surfaceView&&(!field?.active||field!==surfaceOwner)){
      surfaceView.dispose();surfaceView=surfaceOwner=null
    }
    if(field?.active&&!ctx.box31?.flying) {
      if(!immersive)raf=0;
      releaseLunar();
      // Shader warm-up can skip district-control reads for many XR frames.
      // Discard their button history and require a fresh neutral sample.
      // A true pose loss is still paused by XRFlight.reset and never resumed here.
      if(immersive&&field===ctx.home24&&ctx.ferry27?.rebuilding&&
        (!state.whole&&warmer.wanted||state.held||ring.stale&&ahead))field.ui?.reset();
      if(state.held){if(!state.held.until()){state.last=now;schedule();return}state.held=null}
      // A visit needs the same open station as a flight, including a
      // cold start directly at the house. Yield between builds on XR.
      if((field===ctx.home24||field===ctx.service25)&&ring.stale&&ahead){
        if(!ring.making)for(const task of ring.work())hands.ask(...task);
        const until=performance.now()+14;
        while(ring.painted&&performance.now()<until)if(ring.step())break;
        if(ring.stale){
          state.last=now;
          if(immersive&&xr.pose)xr.draw(null,[],null,now,'');
          schedule();return
        }
      }
      if(!state.whole&&warmer.wanted){
        if(!warmer.first()){state.last=now;waited();schedule();return}
        begin();waited(true)
      }
      const elapsed=Math.max(0,(now-state.last)/1000);
      state.last=now;ctx.now=now;ctx.dt=elapsed;
      input.held.clear();input.commands.length=0;
      if(immersive)xr.poll(elapsed);
      field.advance(elapsed,now);
      if(ctx.pilotHost30?.running){
        surfaceView?.dispose();surfaceView=surfaceOwner=null;
        s=core.s;state.last=now;schedule();return
      }
      if(field.active){
        renderer.info.reset();
        if(field===ctx.service25){
          if(ahead&&state.whole)warmer.step(now);
          field.draw(now);ctx.walk.drawService25();
          if(!state.whole&&warmer.first(asides()))begin();
          schedule();return
        }
        if(field===ctx.home24&&ctx.mem29?.viewer){
          if(surfaceView)surfaceView.dispose();
          surfaceOwner=surfaceView=null;
          ctx.mem29.draw(now,drawFrame);
          schedule();return
        }
        if(field===ctx.home24&&ctx.ferry27?.feed){
          if(surfaceView)surfaceView.dispose();
          surfaceOwner=surfaceView=null;
          field.ui.draw(field,camera,now,field.details(now));
          drawFrame(ctx,now,immersive,false,true);
          schedule();return
        }
        surfaceOwner=field;
        surfaceView??=field===ctx.home24?new DistrictView24(ctx):field===ctx.pilot22?new PilotView22(ctx):new SurfaceView21(ctx);
        surfaceView.draw(field,field.lastInput,now/1000,field.details(now));
        if(!immersive&&field!==ctx.home24&&ctx.mem29?.requested)ctx.mem29.expose(renderer);
        if(!state.whole&&warmer.first())begin()
      }else if(surfaceView){surfaceView.dispose();surfaceView=surfaceOwner=null}
      schedule();return
    }
    const street24=document.getElementById('street24');
    if(street24)street24.hidden=immersive||!ctx.home24?.visitable;
    if(!moon?.m.owns)releaseLunar();
    if(!ctx.pilotHost30?.running)desk19?.update(now,immersive);
    if(!ctx.pilotHost30?.running)ctx.equipment?.update(now,immersive);
    if(!ctx.pilotHost30?.running)ctx.port17?.update(now,immersive);
    if(!immersive && (recorder.dialog.open||ctx.equipment?.dialog.open)){ctx.loopPractice?.suspend();raf=0;state.last=now;schedule();return;}
    if (!immersive) raf = 0;
    if (state.held) {
      if (!state.held.until()) { statusEl.textContent = state.held.words; state.last = now; state.stood++; schedule(); return; }
      state.held = null;
      statusEl.textContent = core.note || '';
    }
    // The first picture, and the first at another tier, waits for its shaders: not standing still, and with the flight's time
    // standing. What comes after is made ready as it flies, and never waited for.
    if (state.whole === false && warmer.wanted) {
      if (!warmer.first()) { state.last = now; state.stood++; waited(); schedule(); return; }
      begin();
      waited(true);
    }
    // never back: a frame's time is when it was begun, and the first can have been begun while the page was still being made.
    // (It came out 1.4 s before the start; the approach's eye, gliding by the frame's time, began its way 900 km off.)
    const dt = Math.min(0.25, Math.max(0, (now - state.last) / 1000));
    if (!immersive&&!moon?.m.owns) govern(now - state.last);
    state.last = now;
    if(ctx.pilotHost30?.running){
      if(!immersive)gpuTime.begin();
      if(!ctx.pilotHost30.frame(dt,now,immersive)){
        if(!immersive)gpuTime.end();schedule();return
      }
      s=core.s;
      return drawFrame(ctx,now,immersive,false)
    }
    if (immersive) xr.poll(dt);
    else {
      gpuTime.begin();
      if(moon?.m.owns||ctx.cinema?.playing)input.commands.length=0;
      else if (ctx.atlas?.box.open) { input.commands.length=0;input.held.clear(); }
      else for (const c of input.poll(dt)) command(c, now);
    }
    ctx.port17?.freight?.park();
    ctx.now = now;
    ctx.dt = dt;
    const spaceFrame=()=>{
      if(!lunarView){
        ctx.spot15=ctx.focus15='';restoreLens15();sky.telescope=sky.narrowed=false;
        input.commands.length=0;input.held.clear();state.debt=0;
        lunarView=new LunarView19(ctx);lunarSound=new LunarSound19(ctx);
      }
      renderer.info.reset();
      ctx.dt=immersive&&xr.menu?0:dt;
      const paused19=!(ctx.dt>0&&moon.m.running);
      if(ctx.dt>0)moon.m.update(ctx.dt);
      lunarSound?.update(moon.m,now/1000,paused19);
      state.running=ctx.dt&&moon.m.running?moon.m.rateNow():0;
      desk19.update(now,immersive);
      lunarView.draw(moon.m,now/1000);
      if(!immersive&&ctx.mem29?.requested)ctx.mem29.expose(renderer);
      // Resuming in another display tier bypasses the native flight's
      // drawFrame. Mark the lunar scenes ready from their own first draw.
      if(!state.whole&&warmer.first())begin();
      if(!immersive)gpuTime.end();
      schedule();
    };
    if(moon?.m.owns)return spaceFrame();
    releaseLunar();
    ctx.loopPractice?.poll(ctx);
    if(!immersive && ctx.cinema?.playing)return drawFrame(ctx.cinema.frame(ctx),now,false,true);
    // XR review never sends controls or advances the live recorder. Even
    // the list and the returned seat must leave the last flight tick intact.
    if(immersive && xr.foot){
      renderer.info.reset();
      if(ahead&&state.whole)warmer.step(now);
      else if(ahead)warmer.on=true;
      ctx.dt=xr.menu?0:dt;
      state.running=xr.menu?0:1;
      if(xr.foot.v.earth14){
        xr.foot.advance14(ctx.dt,now);
        ctx.dt=state.running=0;
        return drawFrame(ctx,now,true,false);
      }
      ctx.walk.frame(ctx.dt);
      s=core.s;
      if(!state.whole && warmer.first(asides()))begin();
      if(ctx.walk.v.on)return;
      xr.endWalk(now);
      return drawFrame(ctx,now,true,false);
    }
    if(immersive && xr.review.player)return drawFrame(ctx.cinema.frame(ctx,xr.review.player),now,true,true);
    if(immersive && xr.menu){
      // An impact can also arrive between eye frames. Seal that last
      // observation once, even when the menu has already caught the crash.
      if(city.hit && !ctx.blackbox.tape.sealed)recorder.observe();
      if(!xr.escape.active)cityStatus();
      ctx.dt=state.running=0;
      return drawFrame(ctx,now,true,false);
    }
    if(immersive && xr.escape.active){
      xr.escape.step(xr,dt,now);
      s=core.s;
      return drawFrame(ctx,now,true,false);
    }
    const owner = !immersive && FEATURES.find((f) => f.owns && f.owns(ctx));
    if (owner) {   // a feature that draws the whole frame itself
      renderer.info.reset();   // the pipeline counts a frame's draws when it draws; here the feature does
      if (ahead && state.whole) warmer.step(now);
      else if (ahead) warmer.on = true;   // its first picture lacks what is not ready; the next has it all, and is waited for as the flight's first is
      owner.frame(ctx, dt);
      if (!state.whole && warmer.first(asides())) begin();
      s = core.s;
      gpuTime.end();
      schedule();
      return;
    }
    for (const f of FEATURES) if (f.steer) f.steer(ctx);   // a feature may have a hand on the controls for a while (game-log.js: the nose turned to a deck)
    ctx.port17?.freight?.park();
    if (!ctx.cruise.active) core.controls(input.hands);

    if(moon?.fast&&!help.classList.contains('shown')&&!ctx.front?.first&&!document.hidden){
      const count=moon.batch(n=>{s=city.step(core,input.hands,n);},immersive);
      state.debt=0;state.running=count*DT/Math.max(.001,dt);
    }else if (state.skipping) {
      s = city.step(core,input.hands,1500);
      if (s.phase >= PH.orbit || s.crashed > 0 || s.auto !== AUTO.crew) {
        state.skipping = false;
        state.warp = 1;
        state.debt = 0;
      }
    } else {
      const warp = state.running = Math.min(ctx.direct07.warp(state.warp), ...FEATURES.map((f) => (f.slow ? f.slow(ctx) : Infinity)));   // a feature may hold the time back for a while (Mach 1)
      state.debt += dt * warp;
      let n = Math.floor(state.debt / DT);
      const cap = Math.max(5, Math.ceil((warp * 0.1) / DT));   // past this the debt is dropped, not run
      if (n > cap) { n = cap; state.debt = 0; } else state.debt -= n * DT;
      const practice=ctx.loopPractice;
      if(ctx.sonic.active)s=ctx.sonic.step(ctx,n);
      else if(ctx.direct07.active)s=ctx.direct07.step(ctx,n);
      else if(ctx.cruise.active)s=ctx.cruise.step(n);
      else if(practice && !practice.aborted && (!practice.end || practice.repeat)){
        if(practice.waiting(ctx))state.debt=0;
        else for(let i=0;i<n&&!city.hit&&!s.crashed;i++){
          s=city.step(core,input.hands,1);
          practice.sample(ctx);
        }
      }else s=city.step(core,input.hands,n);
    }
    // The controls come to the pilot at one to one, however they come: taken with Space, or handed over by a crew
    // done (down on the deck, docked), which left time as it ran, up to a hundredfold (2026-11-21's play-test:
    // "Yours, held on the deck" at 100×). TIME + speeds it again.
    if (city.centred) {
      input.pads.letGo();
      input.throttleBy=null;
      input.throttleWas=input.hands.throttle=.5;
      city.centred=false;
      say('City guard · Deck hold · Power centered',now);
    }
    moon?.native();
    if(moon?.m.owns)return spaceFrame();
    recorder.observe();
    cityStatus();
    const flier = Math.round(s.auto);
    if (flier === AUTO.off && state.flier !== undefined && state.flier !== AUTO.off && state.warp > 1) {
      state.warp = 1;
      state.debt = 0;
    }
    state.flier = flier;
    // A batch above the local contact zone still advances the airport
    // timetable. Spotting and flight-board filters only read accepted data.
    if(traffic15.enabled && s.t>=0 && s.ringRange>18000)traffic15.airportStep(s.t,s);
    return drawFrame(ctx,now,immersive,false);
  }

  // Do not let rolling recorders, challenge scores or UI assistants write
  // the ordinary world while a separately verified pilot owns the core.
  const private30=new Set(['cinema','front','game','quick07','direct07','log','tour','replay','challenges','opening','walk','scenes','pads','jobLine']);
  function drawFrame(ctx,now,immersive,film,feed27=false){
    const {core,s,state,input,dt}=ctx;
    const player=film && immersive ? xr.review.player : undefined;
    const visual=ctx.pilotHost30?.running?FEATURES.filter(f=>!private30.has(f.name)):ctx.world29?ctx.cinema.views(FEATURES,ctx.world29):feed27?FEATURES.filter(isScenery):film ? ctx.cinema.views(FEATURES,player) :
      immersive && (xr.menu||xr.foot?.v.earth14) ? FEATURES.filter(isScenery) : FEATURES;
    const P = [s.siteE, s.siteN, s.siteU];
    const up = unit(add(P, [0, 0, RE]));
    const axes = bodyAxes([s.qw, s.qx, s.qy, s.qz]);
    const travel27=feed27?ctx.ferry27.camera(P,up,axes):null;
    let pose = feed27?travel27:player ? xr.review.mount(player,ctx.groundUnder) : film ? ctx.cinema.pose(ctx) : cameraPose(s, axes, P, up);
    // The desktop pose hooks also calculate the reference frame for
    // flight and navigation. Only the headset mount controls the XR view.
    if(!feed27&&!film&&!xr.escape.active)for (const f of visual) if (f!==ctx.cinema && f.pose) pose = f.pose(ctx, pose, { axes, P, up }) || pose;
    if (immersive) {
      if(!feed27&&!film){
        // Track the same moving horizon even from the cockpit, so a switch
        // made mid-loop or during the Ring turn starts with a settled camera.
        if(state.cut)chaseXR.reset();
        const outside=chaseXR.pose(ctx,axes,P,up,dt);
        if(xr.foot?.v.earth14)pose=xr.foot.pose14();
        else if(xr.escape.active)pose=xr.escape.pose();
        else if(xr.liveView==='chase')pose=outside;
        else {
          const bodyUp=scale(axes.down,-1);
          const eye=add(add(P,scale(axes.fwd,EYE[0])),scale(bodyUp,EYE[1]));
          pose={eye,target:add(eye,axes.fwd),up:bodyUp};
        }
      }
      camera.fov = xr.viewFov;
      camera.updateProjectionMatrix();
    }
    if(!immersive&&ctx.box31?.flying&&VIEWS[state.view]==='chase')pose=ctx.box31.framePair(pose,axes,P);
    if (!feed27 && !film && !immersive && VIEWS[state.view] !== 'cockpit') {
      pose = city.hit ? city.impactPose(core,pose,P,axes) : city.camera(core, pose, P);
    }
    if(immersive&&!film&&!xr.foot&&!xr.escape.active&&ctx.port17?.freight?.remote){
      pose=ctx.port17.freight.pose(s)||pose;
    }
    const spot=!film&&!immersive&&ctx.spot15&&spotPose15(ctx.spot15,ctx);
    if(spot){
      previousLens15??=camera.fov;
      pose=spot;
      camera.fov=ctx.spot15==='apron'?31:['atlas','gateway','17c'].includes(ctx.spot15)?40:48;
      camera.updateProjectionMatrix();
    }
    if(!ctx.world29&&!spot&&!immersive&&!film)restoreLens15();
    if(!film)state.cut = false;   // set by a start at another place (scenes.js): its first picture is its own, with no going over from the last
    const cam = pose.eye;
    const rel = (p) => three(sub(p, cam));

    // the camera sits at the origin of what is drawn; everything else is placed from it
    camera.position.set(0, 0, 0);
    camera.up.set(...three(pose.up));
    camera.lookAt(new THREE.Vector3(...rel(pose.target)));
    camera.updateMatrixWorld();
    if(immersive){
      // Three uses east, up, south. Share the mount's true forward, right
      // and down directions in site coordinates for the guide. Eye pose
      // is applied later, without changing pilot wrists or guidance.
      const e=camera.matrixWorld.elements;
      xr.viewAxes=!film && xr.liveView==='chase' ? {
        fwd:[-e[8],e[10],-e[9]],right:[e[0],-e[2],e[1]],down:[-e[4],e[6],-e[5]]
      } : null;
    }

    const alt = heightOf(cam);
    const sunSite = [s.sunE, s.sunN, s.sunU], sun = three(sunSite);
    const shadowed = !inSight(add(P, scale(sunSite, 2e7)), P, 0);             // the craft in the Earth's shadow

    ctx.box31?.overlay(cam);
    const craftRel = rel(P);
    craft.update(craftRel, three(axes.fwd), three(scale(axes.down, -1)), three(axes.right), s, now / 1000, renderer.getPixelRatio(), three(up));
    craft.group.visible = ctx.world29?ctx.world29.visible:!!spot || VIEWS[state.view] !== 'cockpit';
    const craftNear = length(craftRel) < NEAR;
    (craftNear ? near : far).add(craft.group);
    const R = [s.ringE, s.ringN, s.ringU];
    const ringRel = rel(R), ringAxis = three([s.ringAxE, s.ringAxN, s.ringAxU]);
    const ringSeen = inSight(cam, R, -10000);
    if (ring.stale && ahead) {
      ringAhead();
      if (ringSeen) {   // as much of it in a frame as leaves the page time to breathe
        hold(() => { for (const until = performance.now() + 14; ring.painted && performance.now() < until;) if (ring.step()) return true; return false; }, 'Making the Ring');
        schedule();
        return;
      }
    }
    if(ring.open?.sites24)ring.open.sites24.ppr=immersive?920:renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360));
    if (!ring.stale || ringSeen) ring.update(ringRel, ringAxis, three([s.ringRefE, s.ringRefN, s.ringRefU]), now / 1000, sun, shadowed ? 0 : 1, renderer.getPixelRatio());
    const ringNear = length(ringRel) < NEAR;
    (ringNear ? near : far).add(ring.group);
    ring.group.visible = ringSeen;
    // The field is drawn flat, level at the start point; the ground is round, and lies 0.3 m under that level 2 km down the
    // runway: near the ground the field is lowered to meet it where the craft is, or wheels and shadow would sink in it.
    const groundEye=ctx.world29?.groundEye??(immersive&&xr.foot?.v.earth14?cam:P);
    const out2=groundEye[0]**2+groundEye[1]**2, low=Math.min(1,Math.max(0,(2000-heightOf(groundEye))/1400));
    airport.group.position.set(...rel([0, 0, out2 < 1.5e8 ? low * (Math.sqrt(RE * RE - out2) - RE) : 0]));
    // the field, drawn without the air in front of it, gives way to the Earth's own ground well above it
    airport.group.visible = length(cam) < NEAR && heightOf(cam) < 15000 && inSight(cam, [0, 0, 0]);
    airport.update({ x: cam[0], y: cam[2], z: -cam[1] }, s.t);

    // the near slices: the Ring in one of its own where nothing near shares its depths
    const baseNear = ctx.world29?.near??(immersive ? 0.055 : VIEWS[state.view] === 'cockpit' ? 0.2 : 0.5);
    let slices = [{ scene: near, near: baseNear, far: NEAR * 1.2 }];
    if (ringNear && ring.group.visible) {
      const c = scale(ringRel, -1), ay = dot(c, ringAxis);
      const depth = ringDepth(ay, length(sub(c, scale(ringAxis, ay))), length(ringRel));
      let stuff = null;
      const span = (lo, hi) => { stuff = stuff ? { min: Math.min(stuff.min, lo), max: Math.max(stuff.max, hi) } : { min: lo, max: hi }; };
      if ((immersive || craft.group.visible) && craftNear) span(Math.max(0, length(craftRel) - craft.reach), length(craftRel) + craft.reach);
      if (airport.group.visible) span(0, NEAR);
      const plan = depthSlices(depth, stuff, { base: baseNear, far: NEAR * 1.2, cosEdge: immersive ? 0.28 : cornerCos(camera.fov, camera.aspect) });
      if (plan.some((p) => p.scene === 'ring')) mid.add(ring.group);
      slices = plan.map((p) => ({ ...p, scene: p.scene === 'ring' ? mid : near }));
    }
    state.slices = slices.length;

    // the Sun, the sky's light, the Earth's
    const camUp = unit(add(cam, [0, 0, RE]));
    const sunUp = dot(sunSite, camUp);
    const thin = Math.min(1, Math.max(0, (alt - 20000) / 60000));            // 0 in the air, 1 above it
    const daylight = Math.min(1, Math.max(0, sunUp * 5 + 0.3));
    // Near things in the air have the very light the globe has round them (earth-air.js's tables): the Sun's, reddened and
    // dimmed by the air it came through, and the sky's, at the exposure the globe is seen by (earth.js, uGain, a frame old); so
    // that the craft, the field and the country are one photograph at every hour. Above the air they pass to the plain
    // sunlight the Ring is lit by, whose own print has the exposure (fx.js).
    const table = airTables(), seen = 1 + ((earth.uniforms.uGain.value || 1) - 1) * (1 - thin), T = table.sun(Math.max(2, Math.min(alt, 9e4)), sunUp, [0, 0, 0]), E = table.skyLight(sunUp);
    const sunRGB = T.map((x) => SUNLIGHT * seen * (shadowed && alt > 9e4 ? 0 : x * (1 - thin) + (shadowed ? 0 : thin)));
    const aloft = Math.exp(-Math.max(0, alt) / 9000), skyRGB = E.map((x, i) => SUNLIGHT * seen * x * aloft * (1 - thin) + 0.15 * [0.95, 0.9, 0.95][i] * thin), overGround = Math.max(0, dot(sunSite, up));
    const soil = [0.15, 0.14, 0.085].map((a, i) => (a * SUNLIGHT * seen * (T[i] * overGround + E[i])) * (1 - thin) + 0.15 * [0.3, 0.32, 0.36][i] * (0.4 + 0.6 * overGround) * thin);
    const strongest = Math.max(...sunRGB, 1e-6);
    for (const L of [farLights, nearLights, midLights]) {
      // the light's direction is all the lighting reads; its place is where the shadow is looked at from
      L.sun.target.position.set(...craftRel);
      L.sun.position.set(craftRel[0] + sun[0] * 600, craftRel[1] + sun[1] * 600, craftRel[2] + sun[2] * 600);
      L.sun.intensity = strongest;
      L.sun.color.setRGB(sunRGB[0] / strongest, sunRGB[1] / strongest, sunRGB[2] / strongest);
      L.sky.intensity = 1;
      L.sky.color.setRGB(...skyRGB);
      L.sky.groundColor.setRGB(...soil);
      L.sky.position.set(...three(up));
    }

    // the near things' haze: the air between the eye and the field, thinning with height
    near.fog.density = 4.5e-5 * Math.exp(-alt / 8000);
    near.fog.color.setRGB(0.1, 0.125, 0.16).multiplyScalar(0.3 + 0.7 * daylight);

    // the stars: fixed in the sky, which turns over the site
    const t = s.t;
    stars.update({
      x: ecefToThree(inertialToEcef([1, 0, 0], t), START.lat, START.lon),
      y: ecefToThree(inertialToEcef([0, 1, 0], t), START.lat, START.lon),
      z: ecefToThree(inertialToEcef([0, 0, 1], t), START.lat, START.lon),
    }, Math.max(thin, Math.min(1, Math.max(0, -sunUp * 6 - 0.3))));

    Object.assign(ctx, { cam, rel, axes, P, up, alt, sunSite });
    if(airport.group.visible)dfwDetail.update(ctx);
    for (const f of visual) if (f.update) f.update(ctx);

    camera.near = 1e4;
    camera.far = 1e8;
    camera.updateProjectionMatrix();
    earth.update(camera, renderer.domElement.height, rel([0, 0, -RE]), alt, sun, toEcef);
    skyline15.update(ctx);
    (ctx.world29?ctx.traffic15:traffic15).draw(ctx,daylight,film);
    if(!film&&!feed27&&!ctx.pilotHost30?.running)board15.update(ctx);
    if (state.whole === false) {
      if (!warmer.first(asides())) { schedule(); return; }
      begin();
    } else if (ahead) {
      if(!ctx.world29)partsAhead();
      warmer.step(now);
    }
    if (immersive) {
      xr.draw(far, slices, camera, now);
      if(ctx.box31?.flying)ctx.box31.presented();
      return;
    }
    updateEnv(s.t);
    const sky = skySeen();
    pipeline.render(() => {
      camera.near = 1e4;
      camera.far = 1e8;
      camera.updateProjectionMatrix();
      if (sky === ALL) renderer.render(far, camera);
      else if (sky) within(renderer, sky, () => renderer.render(far, camera));
      if (sky) for (const f of visual) if (f.under) f.under(ctx);   // what lies on the Earth and in the air under the near things
      let cast = false;
      for (const slice of slices) {
        // the shadow map is drawn with the near scene, which has what throws one; once, however many slices it is drawn in
        if (slice.scene === near && !cast) cast = nearLights.sun.shadow.needsUpdate = true;
        renderer.clearDepth();
        camera.near = slice.near;
        camera.far = slice.far;
        camera.updateProjectionMatrix();
        renderer.render(slice.scene, camera);
      }
      for (const f of visual) if (f.over) f.over(ctx);   // drawn over the finished scenes, the frame's own target still bound
    });

    if(feed27){
      if(!ctx.world29&&!immersive&&ctx.home24.album?.request)ctx.home24.album.expose(renderer,null,null,camera);
      return
    }
    if(ctx.box31?.flying)ctx.box31.presented();
    if(!film&&!immersive&&ctx.mem29?.requested)ctx.mem29.expose(renderer,camera);
    if(film){gpuTime.end();schedule();return;}
    // where the craft is going (as a feature has it, over the Ring's floor; relative to the Ring when it is near; or through the
    // air) and the Ring
    let vel = FEATURES.map((f) => (f.going ? f.going(ctx) : null)).find(Boolean);
    if (vel) { /* said */ } else if (s.ringRange < 2e5) vel = [s.vrelE, s.vrelN, s.vrelU];
    else {
      const a = (s.alpha * Math.PI) / 180, b = (s.beta * Math.PI) / 180;
      vel = add(add(scale(axes.fwd, Math.cos(a) * Math.cos(b)), scale(axes.right, Math.sin(b))), scale(axes.down, Math.sin(a) * Math.cos(b)));
      // above the air the marker shows the velocity in space, prograde as the PROGRADE hold flies it
      if (inSpace(s)) vel = inertialVelocity(scale(vel, s.tas), P, START.lat);
    }
    ctx.going = vel;   // for a feature that draws about that mark, a frame on
    const moving = length(vel) > 0.5 && (s.tas > 5 || s.ringRange < 2e5);
    hud.draw(s, { warp: ctx.direct07.ready||ctx.sonic.active&&ctx.sonic.ready ? 1 : state.skipping ? 'MAX' : Math.round(state.running ?? state.warp), view: VIEWS[state.view], hands: input.hands, from: ctx.pilotHost30?.running?0:ctx.game && ctx.game.from, ground: ctx.groundUnder ? ctx.groundUnder(P) : 0, over: ctx.heightOver }, {
      velocity: moving ? screenOf(scale(three(unit(vel)), 1e4)) : null,
      ring: screenOf(ringRel),
    }, now, {
      extra: FEATURES.flatMap((f) => (f.hud ? f.hud(ctx) : [])),
      status: ctx.loopPractice?.status(ctx) || FEATURES.map((f) => (f.status ? f.status(ctx) : null)).find(Boolean) || null,
    });
    if (now > sayUntil) sayEl.textContent = '';
    gpuTime.end();
    schedule();
  }

  ctx.cruise = new CruiseView(ctx);
  ctx.atlas = new RingGuide(ctx);
  ctx.equipment=new SystemPanel12(ctx,params);
  if(params.get('lesson')==='pad'&&!params.has('scene'))ctx.command('pad-start');
  if(params.has('guided')&&!['scene','lesson','tour','job','walk','challenge','at'].some(k=>params.has(k))){
    ctx.command(({orbit:'guide-orbit',demo:'guide-demo'})[params.get('guided')] || 'guide-start');
  }
  if(params.has('sonic')&&!['scene','lesson','guided','cruise','screensaver','district','tour','job','walk','challenge','at'].some(k=>params.has(k)))ctx.command('sonic');
  const chosen=DISTRICTS.find(d=>d.id===params.get('district'));
  if ((chosen || params.has('cruise') || params.has('screensaver')) && !['scene', 'lesson', 'guided', 'job', 'tour', 'walk', 'sticks', 'challenge', 'at'].some(k => params.has(k))) ctx.cruise.enter(chosen);
  ctx.equipment.startFromURL(params);
  const port=ctx.port17=new Port17(ctx,params);
  if(port.d){
    const op=ctx.moon19=new MoonOps19(ctx);
    // A dedicated practice save keeps the preassembled field exercise
    // separate even from another player's ordinary Moon walk practice.
    ctx.workshop23=params.get('habitat')==='far'?'far':params.has('habitat')?'near':null;
    const field=ctx.moon21=new Field21(ctx);
    const pilot22=ctx.pilot22=new Landing22(ctx);
    const neighborhood=ctx.home24=new Home24(ctx);
    ctx.mem29=new Memories29(ctx);
    ctx.journey26=new Journey26(ctx);
    desk19=new LunarDesk19(op,params);
    const practice=()=>{
      if(!op.fresh('land'))return;
      if(params.get('surface')==='far'||ctx.workshop23==='far')op.m.select({site:'far'});
      field.start(true);
    };
    const firstEVA=document.getElementById('surface-intro');
    firstEVA.hidden=false;firstEVA.onclick=practice;
    if((params.has('surface')||ctx.workshop23)&&!params.has('vr')&&!params.has('moon'))practice();
    const quickFlight=kind=>{
      if(!op.fresh('land'))return;
      if(params.get('site')==='far')op.m.select({site:'far'});
      if(kind==='launch')return pilot22.open('lift');
      if(kind==='guard'||kind==='unarmed')return pilot22.open('danger',{guard:kind==='guard'});
      return pilot22.open('practice',{pilot:['manual','crew'].includes(kind)?kind:'assist',guard:params.get('guard')!=='off'})
    };
    const choosePilot=document.getElementById('pilot-intro');
    choosePilot.hidden=false;choosePilot.onclick=()=>quickFlight('assist');
    if(params.has('nav22')&&!params.has('vr')){op.fresh('free');op.act('nav22-study')}
    if(params.has('pilot22')&&!params.has('vr')&&!params.has('moon')&&!params.has('surface'))quickFlight(params.get('pilot22'));
    const homeIntro=document.getElementById('home-intro');
    homeIntro.hidden=false;homeIntro.onclick=()=>neighborhood.open('resume',true);
    document.getElementById('street24').onclick=()=>neighborhood.open('resume');
    const arrival=params.get('home')||'street';
    if(params.has('journey')&&!op.m.owns&&!field.active&&!pilot22.active)neighborhood.open('journey',true);
    else if(params.has('home')&&!params.has('vr')&&!op.m.owns&&!field.active&&!pilot22.active)neighborhood.open(arrival,true);
    const openPort=()=>port.start('stand');
    const intro=document.getElementById('port-intro');
    intro.hidden=false;intro.addEventListener('click',openPort);
    if(params.has('port')&&!params.has('vr'))port.start(params.get('port'));
    installTools25(ctx,recorder,params);
    ctx.ferry27=new Homecoming27(ctx);ctx.ferry27.install(params);
    ctx.gallery30=new Gallery30(ctx);
    ctx.pilotHost30=new PilotHost30(ctx);
    ctx.box31=new Box31(ctx,world=>{
      if(ctx.home24?.active&&surfaceView)releaseSurface();
      swapFlight31(FEATURES,ctx,core,world.core);
      core=ctx.core=world.core;s=core.s;
      city=ctx.cityGuard=world.cityGuard;traffic15=ctx.traffic15=world.traffic15;
      window.orbitSketch.core=core;chaseXR.reset()
    });
    neighborhood.album.install(params);
    ctx.mem29.install(params);
  }
  if(!ctx.box31){core.checkpoint31?.stop();core.checkpoint31=null}
  window.orbitSketch = { core, renderer, earth, ring, craft, state, ctx, quality, pipeline, governor, gpuTime, warmer, hands, command: (c) => command(c, performance.now()) };   // for tests
  statusEl.textContent = core.note || '';
  if(params.has('history31')&&!params.has('vr')&&ctx.box31){
    const ready=()=>{if(!state.whole)requestAnimationFrame(ready);else ctx.box31.open()};
    requestAnimationFrame(ready)
  }
  schedule();
}

// The page's own script is also what its workers are made of (hands.js): there it paints what it is told to, and is no page.
if (inWorker) serve(globalThis);
else {
  window.addEventListener('error', (e) => fail(e.message || String(e)));
  window.addEventListener('unhandledrejection', (e) => fail(e.reason?.message || String(e.reason)));
  for(const kind of ['keydown','keyup'])window.addEventListener(kind,key31,true);
  for(const kind of ['keydown','keyup'])window.addEventListener(kind,pilotKey30,true);
  for(const kind of ['keydown','keyup'])window.addEventListener(kind,earlyKeys29,true);
  for(const kind of ['keydown','keyup'])window.addEventListener(kind,fence25,true);
  install20();
  main().catch((e) => fail(e.message || String(e)));
}
