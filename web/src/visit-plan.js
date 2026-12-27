// Visit the Gateway Lookout. Metres in the Ring, x spinward, z across, y up.
// The aircraft only needs a conservative envelope. Walkers get the real openings,
// cabin and furniture below. Deliberately independent of the city and land generators.
export const PAD = 5000 * Math.PI / 6;
export const GATEWAY = { id: 'gateway-lookout', zone: 'gateway', kind: 'mall', s: PAD - 78, c: 59.5, l: 38, w: 21, h: 24.5, seed: 0.742 };
export const VISIT_BOXES = [GATEWAY];

export const HALL = { x: 16.5, front: -7.8, back: 8.5, entrance: 3, halfDoor: 3.65, floor: 0.085, ceiling: 4.9 };
export const VIEW = { x: 18, front: -9.55, back: 9, floor: 18, rail: 1.38, roof: 23.45 };
export const CAR = { x: 3, half: 2.25, front: -2.25, back: 1.65, halfDoor: 1.64, h: 3.45, seconds: 10.5, close: 0.9 };
export const world = (x, z) => ({ s: GATEWAY.s + x, c: GATEWAY.c + z });
export const local = (o) => ({ x: o.s - GATEWAY.s, z: o.c - GATEWAY.c });
export const ENTRY = world(HALL.entrance, HALL.front - 1.8);
export const LIFT = world(CAR.x, (CAR.front + CAR.back) / 2);
export const OVERLOOK = world(13.5, VIEW.front + 0.82);
export const FOUND = { height: HALL.floor, ground: 1, gallery: 0 };   // door openings 0..1

// Everything below has an actual counterpart in visit-render.js. Full-height
// guards around the lift leave a clear entrance on the side facing the ship.
export const STRUCTURE = [];
function box(kind, left, right, front, back, h0, h1) {
  if (!(right > left && back > front && h1 > h0)) throw new Error('Bad Gateway part ' + kind);
  const part = { kind, ...world((left + right) / 2, (front + back) / 2), l: right - left, w: back - front, turn: 0, h0, h1 };
  STRUCTURE.push(part);
  return part;
}
const B = HALL, V = VIEW, L = CAR;
box('lobby', -B.x, B.x, B.front, B.back, -0.2, B.floor);
const lid = (a, b, z, w) => box('ceiling', a, b, z, w, B.ceiling, B.ceiling + 0.48);
lid(-B.x, B.x, B.front, L.front);
lid(-B.x, B.x, L.back, B.back);
lid(-B.x, L.x - L.half, L.front, L.back);
lid(L.x + L.half, B.x, L.front, L.back);
for (const side of [-1, 1]) {
  box('wall', side * B.x - 0.115, side * B.x + 0.115, B.front, B.back, B.floor, B.ceiling);
  const shaft = L.x + L.half * side;
  box('shaft', shaft - 0.11, shaft + 0.11, L.front, L.back, 0, V.roof);
  box('parapet', side * V.x - 0.1, side * V.x + 0.1, V.front, V.back, V.floor, V.floor + V.rail);
  for (const x of [-13, -5, 11]) {
    const z = side === 1 ? 6.8 : -5.8;
    box('column', x - 0.52, x + 0.52, z - 0.52, z + 0.52, 0, V.roof);
  }
}
box('face', -B.x, B.entrance - B.halfDoor, B.front - 0.1, B.front + 0.1, B.floor, B.ceiling);
box('face', B.entrance + B.halfDoor, B.x, B.front - 0.1, B.front + 0.1, B.floor, B.ceiling);
box('wall', -B.x, B.x, B.back - 0.1, B.back + 0.1, B.floor, B.ceiling);
box('shaft', L.x - L.half, L.x + L.half, L.back - 0.11, L.back + 0.11, 0, V.roof);
box('post', L.x - L.half, L.x - L.halfDoor, L.front - 0.11, L.front + 0.11, 0, V.roof);
box('post', L.x + L.halfDoor, L.x + L.half, L.front - 0.11, L.front + 0.11, 0, V.roof);
box('head', L.x - L.halfDoor, L.x + L.halfDoor, L.front - 0.1, L.front + 0.1, L.h, V.floor - 0.5);
for (const z of [V.front, V.back]) box('parapet', -V.x, V.x, z - 0.1, z + 0.1, V.floor, V.floor + V.rail);
const slab = (a, b, z, w) => box('gallery', a, b, z, w, V.floor - 0.5, V.floor);
slab(-V.x, V.x, V.front, L.front);
slab(-V.x, V.x, L.back, V.back);
slab(-V.x, L.x - L.half, L.front, L.back);
slab(L.x + L.half, V.x, L.front, L.back);
box('roof', -V.x, V.x, V.front, V.back, V.roof, V.roof + 0.5);
for (const y of [B.floor, V.floor]) {
  for (const x of [-9, 10]) {
    box('bench', x - 2.15, x + 2.15, 2.8, 3.65, y, y + 0.96);
    box('planter', x - 3.6, x - 2.35, 2.56, 3.86, y, y + 0.74);
  }
  box('planter', -15.2, -13.9, -4.25, -2.95, y, y + 0.74);
  box('desk', -11.3, -6.7, -1.5, -0.6, y, y + 1.08);
}
// Lift and landing gates share a single native walk tile; the deck is 32 m per tile.
export const PLATFORM = box('lift', L.x - L.half, L.x + L.half, L.front, L.back, -0.18, B.floor);
export const GATES = [B.floor, V.floor].map((h) => box('gate', L.x - L.halfDoor, L.x + L.halfDoor, L.front - 0.09, L.front + 0.09, h, h + L.h));
export function setLift(height, ground, gallery) {
  Object.assign(FOUND, { height, ground, gallery });
  PLATFORM.h0 = height - 0.22;
  PLATFORM.h1 = height;
  for (const [i, open] of [ground, gallery].entries()) {
    // Retract the blocker overhead when the opening is wide enough for a person.
    const y = (i ? V.floor : B.floor) + (open > 0.86 ? L.h : 0);
    GATES[i].h0 = y;
    GATES[i].h1 = open > 0.86 ? y + 0.04 : y + L.h;
  }
}
setLift(B.floor, 1, 0);
