// make.mjs — everything of the craft that is given away, into one folder: its files, its paint, its rig and measures as data, its
// pictures, and a page that says what each is. The paint takes some minutes, so what was made is kept under build/ and used again as
// long as nothing it was made from has changed. MIT.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { axes, glb, page } from '../export-shapes.mjs';
import { bake } from './bake.mjs';
import { playwright } from './browser.mjs';
import * as C from './craft.mjs';
import { SHOTS, pictures } from './pictures.mjs';
import { lettering } from '../../../web/src/craft-marks.js';

const here = dirname(fileURLToPath(import.meta.url)), orbit = join(here, '..', '..', '..'), src = join(orbit, 'web', 'src'), kept = join(orbit, 'build', 'craft-package');

/** A name for all it is made from: this folder, the page's modules that shape and paint the craft, and the core's header. */
export function madeFrom() {
  const h = createHash('sha256');
  for (const [dir, take] of [[here, /\.(mjs|js)$/], [src, /^(craft.*|hud|core|quality|frames)\.js$/]]) for (const f of readdirSync(dir).filter((n) => take.test(n)).sort()) h.update(f).update(readFileSync(join(dir, f)));
  return h.update(readFileSync(join(orbit, 'core', 'internal.h'))).digest('hex').slice(0, 16);
}

/** What the page's modules and three.js give, or null where three.js is not installed. */
export async function sources() {
  const P = await page();
  if (!P) return null;
  P.ConvexHull = (await import('three/addons/math/ConvexHull.js')).ConvexHull;
  return { P, S: await import(pathToFileURL(join(src, 'craft-shape.js')).href), core: C.coreNumbers(join(orbit, 'core', 'internal.h')) };
}

const RIG = {
  what: 'How the parts of spaceplane.glb hang together and move. Metres and radians; x forward, y up, z to the right wing; every hinge, axis and slide is given in the craft\'s own frame, with the craft as it is drawn: gear down and everything else at rest.',
  how: 'A part\'s place in the craft\'s frame is its parent\'s, times its own moves one after another, the first outermost. A move is from + gain times its state, a turn about `axis` through `at` by the right hand, or a slide along `axis`; with `ease`, from + gain times the product of its steps: [a, b] is t t (3 - 2 t) with t = (state - a) / (b - a) held to 0..1, and [a, b, "back"] is one less that. A node of the .glb has its origin at its hinge. unreal/tools/craft/rig.mjs in the source, and the plugin\'s Bridge/Rig.cpp, do exactly this.',
  state: {
    gear: '0 up and shut to 1 down and locked; the page takes 5.5 s over it', 'compress.0..2': 'm, how far the floor presses each leg in: nose, left, right', 'spin.0..2': 'rad, how far each wheel has rolled', steer: 'rad, the nose wheel, + to the left',
    'elevon.0..3': 'rad, + trailing edge down: outer left, inner left, inner right, outer right', 'rudder.0..1': 'rad, + trailing edge to the right: left fin, right fin',
    swivel: 'rad, the drive\'s ducts: 0 aft, pi/2 straight down', gimbalPitch: 'rad, the exhaust up', gimbalYaw: 'rad, the exhaust to the right', gimbalRoll: 'rad, the right bell\'s exhaust up and the left one\'s down',
    jet: '0 to 1: the lift jet\'s and the roll posts\' doors', probe: '0 stowed to 1 out', 'stick.0..1': '-1 to 1, back and to the right', lever: '0 to 1, the throttle', aboard: '1 where the eye is the pilot\'s own: they are then not drawn',
  },
};
const GLOWS = {
  skin: 'the outside: panels, tiles, the carbon edges, the fins', works: 'everything else: wells, legs, wheels, ducts, the cabin', glass: 'the windows', screens: 'the cockpit\'s three displays, side by side in one picture; draw your own on it, or leave this moment of the climb',
  glow_bells: 'the bells\' insides. The page: 7.5 x throttle^0.75', glow_lift_jet: 'the lift jet behind its doors. The page: 5 x sin(swivel) x throttle^0.75', glow_roll_posts: 'the two under the wings. 4 x the same',
  glow_brakes: 'the brakes, by their heat: coloured by temperature (white here)', glow_cabin: 'the cabin\'s small lights. 1.5 by day, 0.9 by night', glow_landing_lamps: 'the lamps on the nose leg. 9 with the gear down', glow_strips: 'the formation strips on flanks and fins. 0.9 by night',
};

const PAGE = (made) => `# The craft

Made ${made} by one script from the page's own code (\`flight/orbit/unreal/tools/craft/\`). Open \`pictures/\` first.

**Frame of every file here:** metres, **x forward, y up, z to the right wing**, right-handed, the centre of mass at the origin. Unreal is
left-handed, Z up, centimetres: (X, Y, Z) = 100 (x, z, y). \`axes.glb\` has three arrows, 1 m along x, 2 m along y and 3 m along z:
import it first and look which way your importer turned them. Epic's pages do not say.

| file | what it is |
|---|---|
| \`spaceplane.glb\` | the craft, 43 parts, each a node with its name, its origin at its hinge and, in its extras, what moves it. Its skin is cut finer than the page's where it bends, on the page's own formula for the surface: ${made.tris[0]} triangles |
| \`spaceplane-lod1.glb\`, \`spaceplane-lod2.glb\` | the page's middle and lowest level of detail, the same nodes: ${made.tris[1]} and ${made.tris[2]} triangles. With Nanite you need neither |
| \`paint/\` | the paint, which the page works out in a shader, as pictures: 8,192 texels for the skin, ${made.mm} mm to a texel, 4,096 for all the rest; smaller ones for the other two levels |
| \`spaceplane-clay.glb\`, \`spaceplane-clay.obj\`, \`spaceplane-clay-gear-down.obj\` | the bare form in one matt material |
| \`spaceplane-hull.obj\` | the hull in ${made.pieces} convex pieces, for collisions, named as Unreal's importer of FBX wants them (UCX_). No corner of the craft stands more than ${made.out} cm out of it |
| \`rig.json\` | how every part moves, as numbers: held equal to the page's own pose to ${'10^-12'} m |
| \`measures.json\` | length, span, wheels, bells, eyes, lamps, thrusters, masses, the collision hull |

**The pictures in \`paint/\`.** \`-colour\` is sRGB. \`-normal\` has its green up, as glTF has it; Unreal's own is green down, so tick *Flip Green
Channel* if your importer has not. \`-shade-rough-metal\` is linear: red the shade that the craft throws on itself, green the roughness, blue the
metal, the order Unreal calls ORM. \`works-glow\` (sRGB) is what shines, to be multiplied by a brightness for each material whose name begins
with \`glow_\` (\`rig.json\`, \`materials\`). Nothing is mirrored, and no two parts share a texel.

**What is in the files and not in the pictures:** the glass has no picture, only a colour. The heat of an entry, the lamps' light and the
plume are not paint: \`Ideas/\` has them.

**Checked:** three.js's reader of glTF loads all of it, and the pictures in \`pictures/\` were taken from these files and nothing else. No importer
of Unreal's has ever seen them.
`;

const FLAT = 'for-the-plugin.glb';   // the same craft as the plugin's own reader wants it (craft.mjs, flatGlb): not for `out`, but where it is comes back

/** Everything, in `out`. fast: neither the finest paint nor pictures, for a test. name: what is painted on the flanks in place of the craft's own
 *  (web/src/craft-marks.js says what a name may hold). Returns what was made. */
export async function makeCraft(out, { say = () => {}, fast = false, name = null } = {}) {
  if (name) lettering(name.trim().toUpperCase());   // a letter that is not drawn is said now, not after the paint
  const named = name ? `-named-${createHash('sha256').update(name.trim().toUpperCase()).digest('hex').slice(0, 8)}` : '';
  const id = `${madeFrom()}${named}${fast ? '-fast' : ''}`, store = join(kept, id);
  if (!existsSync(join(store, 'made.json'))) {
    const s = await sources();
    if (!s) throw new Error('three.js is not installed: (cd flight/web && npm ci)');
    if (!playwright()) throw new Error('there is no browser here to bake the paint in: npm install -g playwright, and npx playwright install chromium');
    const { P, S, core } = s, part = `${store}.part`, put = (name, bytes) => { mkdirSync(dirname(join(part, name)), { recursive: true }); writeFileSync(join(part, name), bytes); };
    rmSync(part, { recursive: true, force: true });
    const levels = fast ? [{ ...C.LEVELS[2], name: 'spaceplane', fine: true, paint: 'paint' }] : C.LEVELS, made = levels.map((l) => C.level(P, S, l));
    made.forEach((L, k) => put(`${levels[k].name}.glb`, C.craftGlb(L, S, levels[k]).bytes));
    say(`${levels.length} levels cut: ${made.map((L) => L.craft.idx.length / 3).join(', ')} triangles`);
    const H = C.hull(P, made[0], S), measures = C.measures(S, core, made[0], H);
    put('spaceplane-clay.glb', C.clayGlb(made[0], S).bytes);
    put('spaceplane-clay.obj', C.clayObj(made[0], S, { gear: 0 }));
    put('spaceplane-clay-gear-down.obj', C.clayObj(made[0], S, {}));
    put('spaceplane-hull.obj', C.hullObj(H.pieces));
    put('axes.glb', glb(axes(P.THREE)));
    put(FLAT, C.flatGlb(made[0], S));
    put('rig.json', `${JSON.stringify({ ...RIG, materials: GLOWS, parts: made[0].parts.map(({ name, parent, pivot, moves, hidden }) => ({ name, parent, hinge: pivot, moves, ...(hidden ? { hidden_by: hidden } : {}) })) }, null, 1)}\n`);
    put('measures.json', `${JSON.stringify(measures, null, 1)}\n`);
    // two at a time: a browser of this kind keeps two cores busy
    const left = levels.map((l, k) => [l, made[k]]);
    await Promise.all([0, 1].map(async () => { while (left.length) { const [l, L] = left.shift(); await bake(L, S, l, part, { say, name }); } }));
    if (!fast) await pictures(part, join(part, 'pictures'), { say });
    const about = { tris: made.map((L) => (L.craft.idx.length / 3).toLocaleString('en')), mm: (1000 / made[0].scales.skin).toFixed(1), pieces: H.pieces.length, out: Math.ceil(100 * C.outside(H)) };
    about.toString = () => new Date().toISOString().slice(0, 10);
    if (!fast) put('README.md', PAGE(about));
    put('made.json', JSON.stringify({ from: id, ...about, toString: undefined, pictures: fast ? 0 : SHOTS.length }));
    rmSync(store, { recursive: true, force: true });
    renameSync(part, store);
  } else say(`the craft is as it was made before (${id})`);
  cpSync(store, out, { recursive: true, filter: (f) => !f.endsWith('made.json') && !f.endsWith(FLAT) });
  return { ...JSON.parse(readFileSync(join(store, 'made.json'), 'utf8')), bytes: sizeOf(out), flat: join(store, FLAT) };
}
const sizeOf = (d) => readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? sizeOf(join(d, e.name)) : statSync(join(d, e.name)).size), 0);
