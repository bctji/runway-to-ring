// Browser edition. After node tools/web-edition.mjs, run node tools/web-check.mjs
// or select suites, e.g. node tools/web-check.mjs baseline core pads xr-hands
// No shell, installs, builds, native tools or browser. MIT.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Core, PH } from '../web/src/core.js';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const corePath = '../build-web-core/orbit_core.js';

// Deliberately explicit. Several otherwise mathematical suites start a browser or look
// up system packages on import. Export fixtures, all-job rehearsals and load tests stay out.
const suites = `
  second31 checkpoint31 legacy31 vault31 xr-box31 depot31 lens31
  sortie30 pilot30 alternate30
  memory29 memory29-moon memory29-world branch29
  album28 homecoming27 ferry27 clear27 clear27-deck beacon27 beacon27-sound beacon27-view
  journey26 continuity26 walk-shadows26 clearance26 detail26 path26 line26 line26-world line26-native
  xr-service25 advice25 advice25-ui advice25-flight coach25 coach25-flight service25-host service25-ui-controls service25-ui-fields service25-art operation25-flight technician25 technician25-geometry
  property24-light site24-clip close-trees24 shared-ring24 site24 district24 block-sound24 court24-plan court24-scene desktop24 house24-mesh house24-walk model24-view model24 pass24 riviera24-plan riviera24-scene
  cabin-ui23-controls cabin-ui23-panel delivery23 hab23-plant outpost23 quarters23 yard23 station23
  nav22 nav22-chart pilot22 pilot22-physics pilot22-ui terminal22 bridge22
  boots21 surface21 moon21-surface moon21-visit moon-ui21-controls moon-ui21-display moon-art21
  language20 i18n-signs20 xr-language20 i18n-desktop20 i18n-reports20
  lunar-log19 rubber-handoff19 deck-strike19 xr-suit19 arrival-slot19 lunar-sound19 lunar19 lunar-entry19 lunar-window19 lunar-correction19 selenography19 trajectory-chart19 xr-lunar19 expedition19
  booster18 booster-view18 booster-native18 booster-return18 freight-host18
  surface17 surface-replay17
  eva-core16 eva-audio16 eva-host16 eva-route16 eva-route16-native xr-eva16 xr-eva16-body
  airport-traffic15 fleet-view15 fleet-view15-projection skyline15 spot15 station-traffic15 traffic-audio15 traffic-board15 traffic-kernel15
  xr-recovery14 xr-earth14 xr-movement14 xr-warning14
  xr-body13 xr-watch13 xr-escape13 xr-switches13 fx-load13 rescue-review13
  airframe12 guard12 recorder12-systems systems12 indication12
  xr-stride11 xr-walk-panel11 xr-walk-render11 xr-foot11
  arrival-playback arrival-panel arrival-sound arrival-track
  xr-chase10 xr-display10 xr-controls10
  camera09 loop-ready09 xr-review-ui09 xr-review09
  launch07 transfer07 windshield quick07 xr-pilot08 xr-hud08 box-review08 flight-tape08 sonic08
  shuttle-motion traffic-flight traffic-index ring-edges city-recovery airspace city-guard city-guard-native city-guard-plain city-guard-routes city-render city-render-planting
  dfw-recovery dfw-detail dfw-guard transit transit-view visit-gait visit-render visit-walk
  adapt air arrival-view autoland autoland-core autoland-replay autoland-way
  boom boom-wheel camera coach contracts core craft craft-flood deck dock
  earth-air earth-band earth-country earth-map earth-standing earth-weather
  fd fd-goal fd-guide folk frames front fx ground guard hands hover hud input land look
  loudness map merge notice pads paint panel perf places quality range range-way return
  ring ring-air ring-cruise ring-deck ring-strip ring-fly ring-land ring-tiers ring-walls score score-near
  shaders shore sky sky-planets skyline slices sound sound-air sound-beds sound-bus
  sound-deck sound-land sound-life sound-listens sound-nerve sound-ring sound-sea
  terminal tour tour-core view-math walk walk-hub walk-open welcome wreck xr-hands xr-seat
`.trim().split(/\s+/);

// Follow tools/orbit_run.cpp with 10 760, including its early stop in the last second.
// The native reference uses the Linux math library. The page runs the supplied WASM.
async function baseline() {
  const origin = readFileSync(join(web, '..', 'play', 'handover-6.html'));
  const digest = createHash('sha256').update(origin).digest('hex');
  if (digest !== 'ad9951197922fda025939a6873492bdf3e9d95bcecc72725c3f0c76768ba9d87') throw new Error('Expected the original Handover 6 page in play/.');
  const packed = readFileSync(join(web,'..','build-web','index.html'));
  const posted = readFileSync(join(web, '..', 'play', 'runway-to-ring.html'));
  if (!packed.equals(posted)) throw new Error('Rebuilt HTML differs from the copy in play/.');
  console.log('Playable HTML verified. SHA-256 '+createHash('sha256').update(posted).digest('hex'));
  for (const name of ['orbit_core.js', 'orbit_core_plain.js']) {
    const bytes = readFileSync(join(web, '..', 'build-web-core', name));
    if (!['_oc_walk_accept27','_oc_hull25_begin','_oc_hull25_read','_oc_hull25_work','_oc_hull25_art','_oc_lunar19_begin','_oc_lunar19_return','_oc_lunar19_forfeit','_oc_service17','_oc_touchdown17_out','_oc_eva_arm','_oc_eva_block','_oc_step_out14','_oc_step_target14','_oc_surface14','_oc_escape_path14','_oc_escape13'].every(x=>bytes.includes(x))||!bytes.includes('_oc_systems_action')||!bytes.includes('_oc_flight_sample')||!packed.includes(Buffer.concat([Buffer.from('<script>\n'), bytes, Buffer.from('\n</script>')]))) throw new Error(`${name} does not match Edition 27.`);
  }
  console.log(`Both simulation scripts match Edition 27. Archived handover SHA-256 ${digest}.`);
  const make = createRequire(import.meta.url)(resolve(web, corePath));
  const core = new Core(await make());
  const s = core.reset();
  for (let steps = 0; s.t < 760 && steps < 38001; steps++) {
    core.step(1);
    if (s.crashed || (s.phase === PH.orbit && s.t > 759)) break;
  }
  const hash = core.hash().toString(16).padStart(8, '0');
  console.log(`17C crew, orbit_run 10 760 equivalent at ${s.t.toFixed(2)} s. Embedded WASM ${hash}. Native Linux reference 7b2cae00.`);
  if (s.crashed || s.phase !== PH.orbit || !(s.t > 759)) throw new Error('The reference flight did not reach orbit.');
  if (hash !== '03b21c18') throw new Error('The reference flight no longer matches Handover 6 WASM (03b21c18).');
}

async function main(args) {
  if (args.length === 1 && args[0] === '--help') {
    console.log('node tools/web-check.mjs [--list | baseline | SUITE ...]\nPass suite names such as core, pads or test/tour.test.mjs. With no arguments the reference flight and all listed suites run serially.');
    return;
  }
  if (args.length === 1 && args[0] === '--list') {
    console.log(['baseline', ...suites].join('\n'));
    return;
  }
  const selected = args.length ? [...new Set(args.map((arg) => arg.replace(/^(?:web[\\/])?test[\\/]/, '').replace(/\.test\.mjs$/, '')))] : ['baseline', ...suites];
  for (const name of selected) {
    if (name !== 'baseline' && !suites.includes(name)) throw new Error(`Unknown or excluded suite "${name}". Use --list for supported names.`);
  }
  if (!existsSync(resolve(web, corePath))) throw new Error('Missing build-web-core/orbit_core.js. Run node tools/web-edition.mjs first.');
  const files = selected.filter((name) => name !== 'baseline').map((name) => `test/${name}.test.mjs`);
  for (const file of files) if (!existsSync(join(web, file))) throw new Error(`Missing suite ${file}`);
  console.log(`Runway to Ring Web 31 browser checks · Node ${process.version} · ${new Date().toISOString()}`);
  if (selected.includes('baseline')) await baseline();
  if (!files.length) return;
  console.log(`${files.length} test files, one at a time, ORBIT_CORE=${corePath}\n${files.join(' ')}`);
  const run = spawnSync(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=tap', ...files], {
    cwd: web, env: { ...process.env, ORBIT_CORE: resolve(web, corePath) }, shell: false, windowsHide: true, stdio: 'inherit',
  });
  if (run.error) throw run.error;
  if (run.signal) throw new Error(`Node test runner stopped on ${run.signal}`);
  process.exitCode = run.status ?? 1;
}

main(process.argv.slice(2)).catch((error) => { console.error(error.message); process.exitCode = 1; });
