// The hub's hall as a plan (walk-hub-plan.js): its wells lie where the hub lets one see out, the Sun comes in through them
// and nowhere else, and the sky is drawn where they are in the picture and nowhere else. No browser and no core. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RING } from '../src/core.js';
import { WALK } from '../src/walk-core.js';
import { DIAL, GLASS_WAY, HALL, HALL_MOST, REACH_COLOURS, dialAt, dialPlace, WELLS, WELL_HALF, hallPeople, hallSkyBox, hallSkyBoxes, hallSun, wellAt } from '../src/walk-hub-plan.js';
import { REACHES } from '../src/ring-land.js';
import { CAN } from '../src/folk-pose.js';
import { KINDS } from '../src/folk-shape.js';
import { sunReach, viewAxes } from '../src/walk-math.js';

const TAU = 2 * Math.PI, SECTOR = TAU / RING.spokes;
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const onFloor = (th, c, h = 0) => [(HALL.r - h) * Math.sin(th), c, (HALL.r - h) * Math.cos(th)];

test('the wells are in the hall\'s floor, past the collar, clear of the lifts, the spokes\' lines and the radiators', () => {
  assert.equal(WELLS.length, 12);
  assert.ok(HALL.wellC0 >= RING.collar.half && HALL.wellC0 - HALL.splayC0 >= RING.collar.half, 'a well would look into the collar');
  assert.ok(HALL.wellC1 < HALL.c1 && HALL.wellC0 > WALK.liftC + WALK.car / 2 + WALK.shaftWall + 5, 'a well under a wall or a lift');
  assert.ok(HALL.wellC1 + HALL.splayC1 < 100 - 2.5, 'a mouth under the hub\'s first hoop, 100 m along the axis');
  const reach = (WELL_HALF + HALL.splayS) / HALL.r;   // a well's half-angle at its mouth
  for (const mid of WELLS) {
    const fromSpoke = Math.abs(mid / SECTOR - Math.round(mid / SECTOR)) * SECTOR, fromRadiator = Math.abs(mid / SECTOR - Math.floor(mid / SECTOR) - 0.5) * SECTOR;
    assert.ok((fromSpoke - reach) * HALL.r > 5, `a well ${((fromSpoke - reach) * HALL.r).toFixed(1)} m from a spoke's line, where the lift's way to its door is painted`);
    assert.ok((fromRadiator - reach) * RING.radiators.r0 > RING.radiators.thick, 'a radiator stands in a well\'s mouth');
    assert.equal(wellAt(mid, (HALL.wellC0 + HALL.wellC1) / 2), 1);
    assert.equal(wellAt(mid, HALL.wellC0 - 1), 0);
    assert.equal(wellAt(mid, HALL.wellC1 + 1), 0);
    assert.equal(wellAt(mid + (WELL_HALF + 1) / HALL.r, 70), 0);
    assert.equal(wellAt(mid + (WELL_HALF + 1) / HALL.r, 70, 1e-6, 1), 1, 'the mouth is wider than the glass');
  }
  assert.equal(wellAt(0, 70), 0, 'no glass on a spoke\'s line');
  assert.equal(wellAt(SECTOR / 2, 70), 0, 'none over a radiator');
});

test('the Sun comes into the hall through the wells and nowhere else', () => {
  // from the middle of a well's glass the Sun is seen whichever way it stands, if it stands outside the floor there
  const mid = WELLS[3], glass = onFloor(mid, 75, 0.05), out = unit([Math.sin(mid), -0.38, Math.cos(mid)]);
  assert.ok(hallSun(glass, out) > 0.85);
  assert.equal(hallSun(glass, unit([Math.sin(mid + 1.5), -0.38, Math.cos(mid + 1.5)])), 0, 'through 10 m of shell, sideways');
  // on the far wall, a patch: a point in line with the well and the Sun is lit, one a well's width higher is not
  const d = out, wall = HALL.c1 - 0.05, t = (wall - 75) / -d[1];
  const lit = [glass[0] - t * d[0], wall, glass[2] - t * d[2]];
  assert.ok(Math.hypot(lit[0], lit[2]) < HALL.r, 'the patch is on the wall');
  assert.ok(hallSun(lit, d) > 0.85, `in line with a well: ${hallSun(lit, d)}`);
  const round = (p, m) => { const a = m / Math.hypot(p[0], p[2]), c = Math.cos(a), sn = Math.sin(a); return [p[0] * c + p[2] * sn, p[1], p[2] * c - p[0] * sn]; };   // m further round the axis
  assert.equal(hallSun(round(lit, 0.26 * Math.hypot(lit[0], lit[2])), d), 0, 'beside the patch, in line with the floor between two wells');
  assert.equal(hallSun(onFloor(mid + Math.PI, 30, 1), d), 0, 'the floor by the hatch, which no well is in line with');
  // the patch's edge is soft, as the Sun is a disc: wider the further the light has come
  let soft = 0;
  for (let k = -200; k <= 200; k++) { const x = hallSun(round(lit, k * 0.25), d); if (x > 0.05 && x < 0.85) soft++; }
  assert.ok(soft >= 2 && soft < 60, `${soft} quarter metres of edge`);
  // and what is outside still counts: light that the Ring's hull stops does not arrive
  assert.equal(hallSun(glass, out, () => 0), 0);
  assert.ok(sunReach([glass[0] + 13 * out[0], glass[1] + 13 * out[1], glass[2] + 13 * out[2]], out) > 0.9, 'out of a well\'s mouth the Sun stands clear of the rim wall, 21 degrees out of the wheel\'s plane');
  // a round of the wheel: the hall's far wall has the Sun on it somewhere all the way round
  const p = onFloor(0.3, wall, 40);
  let on = 0;
  for (let i = 0; i < 360; i++) { const a = (i / 360) * TAU; if (hallSun(p, unit([Math.sin(a), -0.38, Math.cos(a)])) > 0.5) on++; }
  assert.ok(on > 20 && on < 200, `a place on the wall is in the Sun for ${on} of 360 parts of a turn`);
});

test('the sky is drawn where the wells are in the picture, and nowhere else', () => {
  const th = WELLS[0], eye = onFloor(th, 75, 1.7), box = (heading, pitch, at = eye, up = th) => hallSkyBox(at, viewAxes(up, heading, pitch), 60, 16 / 9);
  assert.deepEqual(box(0, -1.45), { x0: 0, x1: 1, y0: 0, y1: 1 }, 'standing on the glass, looking down');
  // from by the hatch, looking back at its wall: the wells are behind
  assert.equal(box(-Math.PI / 2, 0, onFloor(0, 14, 1.7), 0), null);
  // looking along the axis from the hatch the nearest wells are slivers at the picture's sides: two boxes, and the wall
  // between them not drawn over
  const hatch = hallSkyBoxes(onFloor(0, 14, 1.7), viewAxes(0, Math.PI / 2, 0.1), 60, 16 / 9);
  assert.ok(hatch.length >= 2 && hatch.length <= 4, `${hatch.length} boxes`);
  assert.ok(!hatch.some((b) => b.x0 < 0.5 && b.x1 > 0.5), 'a box over the middle of the picture, where the lift\'s housing and the far wall are');
  // wherever one stands and looks, every well's glass that is in the picture is inside a box
  for (let n = 0; n < 400; n++) {
    const s = (n * 0.61803) % 1, at = onFloor(s * TAU, 12 + ((n * 37) % 76), 1.7), heading = (n * 2.39996) % TAU, pitch = (((n * 13) % 29) / 14 - 1) * 1.4;
    const axes = viewAxes(s * TAU, heading, pitch), boxes = hallSkyBoxes(at, axes, 60, 16 / 9), ty = Math.tan(Math.PI / 6), tx = ty * 16 / 9;
    assert.ok(boxes.length <= 4);
    for (const mid of WELLS) for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) {
      const q = onFloor(mid + ((i / 4 - 1) * WELL_HALF) / HALL.r, HALL.wellC0 + (j / 4) * (HALL.wellC1 - HALL.wellC0)), v = q.map((x, k) => x - at[k]);
      const z = v[0] * axes.fwd[0] + v[1] * axes.fwd[1] + v[2] * axes.fwd[2];
      if (z < 0.2) continue;
      const x = (v[0] * axes.right[0] + v[1] * axes.right[1] + v[2] * axes.right[2]) / (z * tx) / 2 + 0.5, y = (v[0] * axes.up[0] + v[1] * axes.up[1] + v[2] * axes.up[2]) / (z * ty) / 2 + 0.5;
      if (x < 0 || x > 1 || y < 0 || y > 1) continue;
      assert.ok(boxes.some((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1), `look ${n}: a well's glass at ${x.toFixed(2)}, ${y.toFixed(2)} of the picture is in no box`);
    }
  }
});

test('the hall\'s people: a few, each doing something, where a person can be, the same at the same moment', () => {
  assert.equal(REACH_COLOURS.length, REACHES.length, 'a colour for each country of the wheel');
  const lift = WALK.car / 2 + WALK.shaftWall + 0.4;
  for (const t of [0, 5, 20, 71.3, 600, 5000]) {
    const all = hallPeople(t);
    assert.deepEqual(hallPeople(t), all, 'worked out from the moment, and nothing else');
    assert.equal(all.length, HALL_MOST.high);
    for (const q of all) {
      assert.ok(q.kind in KINDS && CAN.includes(q.does), `${q.kind} ${q.does}`);
      assert.ok(q.c > HALL.c0 + 0.3 && q.c < HALL.c1 - 0.3 && Number.isFinite(q.s), 'in the hall');
      assert.equal(wellAt(q.s / HALL.r, q.c), 0, `somebody stands on the glass at ${q.s.toFixed(1)}, ${q.c.toFixed(1)}: the wells are for the walker`);
      const fromSpoke = Math.abs(q.s / HALL.r / SECTOR - Math.round(q.s / HALL.r / SECTOR)) * SECTOR * HALL.r;
      assert.ok(!(fromSpoke < lift && Math.abs(q.c - WALK.liftC) < lift), 'somebody stands in a lift\'s housing');
    }
    for (const tier of Object.keys(HALL_MOST)) {
      const some = hallPeople(t, HALL_MOST[tier]), does = new Set(some.map((q) => q.does));
      assert.ok(some.length === HALL_MOST[tier] && does.has('walk') && does.size >= 3, `${tier}: ${[...does].join(', ')}`);
    }
  }
  assert.equal(hallPeople(2)[0].does, 'wave', 'whoever comes aboard is waved to');
  assert.equal(hallPeople(30)[0].does, 'point', 'and shown the way to the glass');
  assert.equal(hallPeople(60)[0].does, 'stand');
  assert.ok(GLASS_WAY.s > WELLS[0] * HALL.r - WELL_HALF + 2 && GLASS_WAY.s < WELLS[0] * HALL.r + WELL_HALF - 2 && GLASS_WAY.c < WALK.liftC - WALK.car, 'the line to the glass ends on the first well\'s glass and leaves the way before the lift');
  // those who walk go round the belt at a walk, and are where their pace has brought them
  const walk = (t) => hallPeople(t).filter((q) => q.does === 'walk');
  walk(100).forEach((q, i) => { const d = Math.abs(walk(101)[i].s - q.s); assert.ok(d > 0.85 && d < 1.3, `${d.toFixed(2)} m in a second`); });
});

test('the dial on the far wall is the wheel as it stands round the hall, and is in the first picture', () => {
  // each country where it lies from the hatch's place: spoke 1 underfoot is the dial's foot, spinward is to its spinward side
  for (let k = 0; k < RING.spokes; k++) {
    const th = (k + 0.5) * SECTOR, [u, v] = dialPlace(th);
    assert.equal(dialAt(u, v, [0, 0, 1]).reach, k, `${REACHES[k].name} on the dial`);
    const land = [Math.sin(th), Math.cos(th)];   // the way to that country from the axis, spinward at spoke 1 and outward there
    assert.ok(u * land[0] > -1e-9 && -v * land[1] > -1e-9, 'drawn the way it lies');
  }
  assert.equal(dialAt(0, 0.3, [0, 0, 1]), null, 'inside the land\'s band are the spokes');
  // the Sun is on the land whose floor faces it: the far side of the wheel from the Sun
  const sun = unit([Math.sin(1.0), -0.38, Math.cos(1.0)]);
  assert.ok(dialAt(...dialPlace(1.0 + Math.PI), sun).lit > 0.99, 'the land across the wheel from the Sun is in it');
  assert.ok(dialAt(...dialPlace(1.0), sun).lit < 0.01, 'the land under the Sun has its back to it');
  let lit = 0;
  for (let i = 0; i < 360; i++) lit += dialAt(...dialPlace((i / 360) * TAU), sun).lit;
  assert.ok(Math.abs(lit - 180) < 2, `half the wheel is in the Sun: ${lit.toFixed(1)} of 360`);
  // from just inside the hatch, looking level along the axis as the walk begins, the whole dial is in the picture
  const eye = onFloor(0, HALL.c0 + 0.6, 1.7), axes = viewAxes(0, Math.PI / 2, 0), ty = Math.tan(Math.PI / 6), tx = ty * 16 / 9;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, q = [DIAL.s + DIAL.r * Math.cos(a), HALL.c1, HALL.r - DIAL.h - DIAL.r * Math.sin(a)], w = q.map((x, j) => x - eye[j]);
    const z = w[0] * axes.fwd[0] + w[1] * axes.fwd[1] + w[2] * axes.fwd[2], x = (w[0] * axes.right[0] + w[1] * axes.right[1] + w[2] * axes.right[2]) / (z * tx), y = (w[0] * axes.up[0] + w[1] * axes.up[1] + w[2] * axes.up[2]) / (z * ty);
    assert.ok(z > 0 && Math.abs(x) < 0.5 && y > 0 && y < 1, `the dial's edge at ${x.toFixed(2)}, ${y.toFixed(2)} of the picture's half`);
  }
});
