import { words20 } from './i18n/canvas20.js';
// Web 07. Drawn in logical CSS units on a transparent, non-interactive canvas. MIT.
import { appliedHand, chaseSight, sight } from './windshield-math.js';

const WHITE = '#fcfeff', BLUE = '#008cff', FLASH = '#84d8ff', GREEN = '#49ff9c', GOLD = '#ffcb59';
const SILVER = '#d1e9eb', ENGINE = '#9dcad1', EDGE = 'rgba(3,15,26,.91)', GLASS = 'rgba(4,20,32,.72)';
const MONO = 'Consolas,"SF Mono",ui-monospace,monospace';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const finite = Number.isFinite;
const pct = (v, trim = false) => (v * 100).toFixed(trim ? 1 : 0) + '%';
const signed = (v, n = 1) => {
  const x = +v.toFixed(n);
  return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(n);
};
const sided = (v, lo, hi, trim = false) => {
  const digits = pct(Math.abs(v),trim);
  return (parseFloat(digits) ? (v < 0 ? lo : hi) + ' ' : '') + digits;
};

export function layout(width, height, { touch = false, controls = false, chase = false, top = 65, bottom = 0 } = {}) {
  const unit = clamp(Math.min(width/1280, height/730), .76, 1.48);
  const w = width/unit, h = height/unit;
  const inset = controls && !touch ? 252/unit : 0;
  const edge = w - inset;
  const floor = h - Math.max(bottom,touch ? Math.min(168, height*.415) : 0)/unit;
  const head = Math.min((top+12)/unit, Math.max(floor*.34,floor-134));
  const slim = edge < 740, short = floor - head < 386;
  const cx = Math.min(w/2, edge - Math.min(edge*.5, 295));
  const middle = (head + floor)/2;
  const gap = slim ? 75 : clamp(edge*.081, 94, 126);
  // Keep even the right-hand pivot clear of the quick flight actions.
  const quick = controls ? 0 : width >= 1100 ? 98 : width >= 790 ? 76 : 46;
  const margin = slim ? 42 : clamp(edge*.162 - inset*.3, Math.max(60,quick/unit+57), 274);
  const start = head + (short ? 20 : 38);
  const end = floor - (short ? 61 : 89);
  const heightTape = Math.max(40, end-start);
  const powerX = margin, vsX = edge-(slim ? Math.max(42,quick/unit+18) : margin);
  const speedX = powerX + gap, altitudeX = vsX - gap;
  const yawWidth = Math.min(w*.32, heightTape*.83, edge*.45);
  const yawY = floor - (short ? 26 : 37);
  // Allow the usual 15° nose / −3° travel separation on final even with
  // the command rail below. At 60° FOV and a 0.12 down-look this places
  // travel about 67% down the picture. Keep the layout independent of the
  // live departure angle, so a control point never moves with the flight.
  const belowSight = (yawY-55-h*.674-12)/2;
  const radius = Math.min(slim ? 41 : 64, clamp((floor-head)*.092, 29, 65),
    bottom && !short ? Math.max(29,belowSight) : 65);
  const stickX = short ? cx + clamp((altitudeX-cx)*.57, 78, 168) : cx;
  const stickY = short ? (start+end)/2 : yawY - radius - 49;
  return { w, h, unit, edge, floor, head, slim, short, chase, cx, middle,
    start, end, heightTape, powerX, vsX, speedX, altitudeX, yawWidth, yawY, radius, stickX, stickY };
}

// A larger range takes effect immediately, a smaller one only after the
// needle comes well inside it, so the printed scale doesn't flicker.
const RANGES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
export function vsiRange(rate, floor, previous) {
  const min = floor ? 1 : 10;
  const range = RANGES.find(x => x >= min && Math.abs(rate) <= x) || RANGES.at(-1);
  return previous >= min && previous > range && Math.abs(rate) > .82*range &&
    RANGES.indexOf(previous) === RANGES.indexOf(range)+1 ? previous : range;
}
export function needle(box, rate, range) {
  const zero = (box.start + box.end)/2;
  return { pivot: [box.vsX + (box.slim ? 30 : 51), zero],
    tip: [box.vsX, zero - box.heightTape*.5*clamp(rate/range, -1, 1)] };
}
export const powerY = (box, value) => box.end - box.heightTape*clamp(value, 0, 1);
export const yawX = (box, value) => box.cx + box.yawWidth*.5*clamp(value, -1, 1);
// Expand the first degrees of hand travel. The dot and aim share the function.
const fine = v => Math.asinh(5*clamp(v,-1,1))/Math.asinh(5);
export const stickXY = (box, control) => [
  box.stickX + box.radius*fine(control.roll), box.stickY - box.radius*fine(control.pitch),
];

function stroke(g, color, line = 1.2, edge = 2.3) {
  if (edge) {
    g.lineWidth = line + edge;
    g.strokeStyle = EDGE;
    g.stroke();
  }
  g.lineWidth = line;
  g.strokeStyle = color;
  g.stroke();
}
function path(g, color, weight, ...points) {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  stroke(g, color, weight);
}
function circle(g, x, y, radius, color, weight = 0) {
  g.beginPath();
  g.arc(x, y, radius, 0, 2*Math.PI);
  if (weight) stroke(g, color, weight);
  else {
    g.fillStyle = color; g.fill();
    stroke(g, EDGE, 1.5, 0);
  }
}
function light(g, ...points) {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  stroke(g, BLUE, 5.7, 2.7);
  stroke(g, FLASH, 1.55, 0);
}
function label(g, value, x, y, color = SILVER, size = 14, align = 'center') {
  g.fillStyle = color;
  g.textAlign = align;
  g.font = '600 ' + size + 'px ' + MONO;
  g.lineWidth = 2.8;
  g.strokeStyle = EDGE;
  words20(g,'strokeText',value, x, y);
  words20(g,'fillText',value, x, y);
}
function glass(g, x, y, w, h, radius = 4) {
  g.fillStyle = GLASS;
  g.beginPath(); g.roundRect(x-w/2, y-h/2, w, h, radius); g.fill();
}

function power(g, box, hand, cue, drive) {
  const aim = cue?.aim || {};
  const { powerX: x, start, end, heightTape, slim, short } = box;
  const y = v => powerY(box, v);
  const size = slim || short ? 13 : 16;
  const lift = cue?.velocityMode && !cue?.stop;
  label(g, lift && !slim ? 'PWR · LIFT' : 'PWR', x, start - (short ? 14 : 24), WHITE, size+2);
  path(g, SILVER, 1.6, [x, start], [x, end]);
  for (let i=0; i<=20; i++) {
    const t = y(i/20), big = i%5 === 0;
    if (!big && heightTape < 200 && i%2) continue;
    path(g, SILVER, big ? 1.8 : 1, [x-(big ? 10 : 5), t], [x, t]);
    if (big && (!short || !(i%10))) label(g, String(i*5), x-14, t, SILVER, slim ? 11 : 13, 'right');
  }
  // Separate narrow engine column. The white lever and blue demand are
  // opposing bugs on the same scale, visible even when perfectly matched.
  if (finite(drive)) {
    path(g, GLASS, 5, [x+7, end], [x+7, start]);
    if (drive > 0) path(g, ENGINE, 4.2, [x+7, end], [x+7, y(drive)]);
  }
  const lever = y(hand.throttle);
  path(g, WHITE, 4.3, [x-17, lever], [x+1, lever]);
  if (finite(aim.throttle)) {
    const dy = y(aim.throttle);
    const tolerance = cue.band?.throttle;
    if (finite(tolerance) && tolerance>0) {
      const high=y(aim.throttle+tolerance), low=y(aim.throttle-tolerance);
      g.fillStyle='rgba(0,140,255,.44)';
      g.fillRect(x+11,high,16,low-high);
      for (const t of [high,low]) path(g,FLASH,1.25,[x+12,t],[x+22,t]);
    }
    light(g, [x+24, dy-9], [x+12, dy], [x+24, dy+9]);
    light(g, [x+12, dy], [x+31, dy]);
  }
  const row = short ? 15 : 21, tx = x - (slim ? -5 : 5);
  label(g, 'LEV ' + pct(hand.throttle,cue?.trim), tx, end+row, WHITE, size);
  if (finite(aim.throttle)) label(g, 'FD  ' + pct(aim.throttle,cue.trim), tx, end+2*row, FLASH, size);
  if (finite(drive)) label(g, 'ENG ' + pct(drive), tx, end+(finite(aim.throttle) ? 3 : 2)*row, ENGINE, size);
}

function vertical(g, box, value, range) {
  const { vsX: x, start, end, slim, short } = box;
  const size = slim || short ? 13 : 16;
  const { pivot, tip } = needle(box, value, range);
  const labelX = x + (slim ? 1 : 13);
  label(g, 'V/S', labelX, start - (short ? 14 : 24), WHITE, size+2);
  path(g, SILVER, 1.6, [x, start], [x, end]);
  for (let i=-10; i<=10; i++) {
    const y = pivot[1] - i*box.heightTape/20, big = i%5 === 0;
    if (!big && box.heightTape < 200 && i%2) continue;
    path(g, SILVER, big ? 1.8 : 1, [x-(big ? 9 : 4),y], [x,y]);
    if (big) {
      const v = i*range/10;
      const mark = Math.abs(v) >= 1000 ? signed(v/1000, 0)+'k' : signed(v, Number.isInteger(v) ? 0 : 1);
      label(g, mark, x-13, y, SILVER, slim ? 11 : 13, 'right');
    }
  }
  path(g, WHITE, 3, pivot, tip);
  circle(g, ...pivot, 4.5, SILVER);
  circle(g, ...tip, 4.3, WHITE);
  const precision = Math.abs(value) < 2 ? 2 : Math.abs(value) < 100 ? 1 : 0;
  const tx = labelX + (slim ? 0 : 4);
  label(g, signed(value, precision), tx, end + (short ? 16 : 24), WHITE, size+5);
  label(g, 'm/s', tx, end + (short ? 32 : 45), SILVER, size-1);
}

// A continuous moving scale behind one high-contrast numeric window.
// Altitude over the sphere changes to km in the climb and height over the
// rotating floor stays in metres, including the gear height at touchdown.
function tape(g, box, name, value, unit, left, symbols) {
  const { slim, short, start, end, heightTape } = box;
  const x = left ? box.speedX : box.altitudeX, y = (start+end)/2;
  const width = slim ? 56 : 78, side = left ? 1 : -1;
  const markers = Object.values(symbols);
  const spine = x + side*(width/2 + 1);
  const step = unit === 'km' ? (value > 100 ? 10 : 2) :
    value < 20 ? 2 : value < 200 ? 10 : value < 1000 ? 50 : value < 5000 ? 100 : 500;
  const digits = unit === 'km' || (value < 100 && value > -100) ? 1 : 0;
  const span = Math.min(heightTape*.30, 154), interval = Math.max(28, span/3.5);
  if (!short) {
    path(g, SILVER, 1.2, [spine,y-span], [spine,y+span]);
    const mark = Math.floor(value/step);
    for (let k=mark-5; k<=mark+5; k++) {
      const ty = y - (k-value/step)*interval;
      if (Math.abs(ty-y) > span || (k < 0 && value >= 0)) continue;
      path(g, SILVER, 1.2, [spine,ty], [spine-side*8,ty]);
      const busy = markers.some(p => p && Math.abs(ty-p.y)<26 && Math.abs(x-p.x)<42);
      if (!busy && Math.abs(ty-y) >= 26) label(g, String(k*step), x, ty, SILVER, slim ? 11 : 14);
    }
  }
  const half = short ? Math.min(span, 19) : span;
  label(g, name, x, y-half-18, SILVER, slim ? 13 : 16);
  label(g, unit, x, y+half+18, SILVER, slim ? 13 : 15);
  const r = width/2, t = slim ? 15 : 18;
  glass(g, x, y, width, t*2);
  for (const m of [-1, 1]) path(g, SILVER, 1.4, [x-r,y+m*t], [x+r,y+m*t]);
  label(g, value.toFixed(digits).replace(/^-0\.0$/, '0.0'), x, y+1, WHITE, slim ? 17 : 22);
}

function yaw(g, box, actual, cue) {
  const demand=cue?.aim.yaw;
  const { cx, yawY: y, short, yawWidth: w } = box;
  const x = v => yawX(box, v);
  path(g, SILVER, 1.6, [x(-1),y], [x(1),y]);
  for (let i=-10; i<=10; i++) {
    if (w < 180 && i%2 && i%5) continue;
    const u = x(i/10), big = i%5 === 0;
    path(g, SILVER, big ? 1.6 : 1, [u,y-(big ? 5 : 3)], [u,y+2]);
  }
  label(g, 'L', x(-1)-15, y);
  label(g, 'R', x(1)+15, y);
  path(g, WHITE, 4, [x(actual),y-2], [x(actual),y+9]);
  if (finite(demand)) {
    const tolerance = cue.band?.yaw;
    if (finite(tolerance) && tolerance>0)
      path(g,FLASH,2.1,[x(demand-tolerance),y-4],[x(demand+tolerance),y-4]);
    light(g, [x(demand)-7,y-13], [x(demand),y-6], [x(demand)+7,y-13]);
  }
  const yy = y+(short ? 17 : 22);
  label(g, 'YAW', cx, yy, SILVER, 14);
  label(g, sided(actual,'L','R',cue?.trim), cx-30, yy, WHITE, 14, 'right');
  if (finite(demand)) label(g, sided(demand,'L','R',cue.trim), cx+30, yy, FLASH, 14, 'left');
}

function reference(g, box, m, cue, ctx) {
  const { w, h, slim, short, chase } = box;
  const { camera, axes } = ctx;
  const lens = sight(camera, w, h);
  const clear = chase ? chaseSight(ctx,lens) : point=>point;
  const at = clear(lens.project(axes.fwd, axes.right),19);
  const want = cue?.ref ? clear(lens.project(cue.ref.fwd, cue.ref.right),25) : null;
  const travel = clear(lens.project(m.velocity),17);
  const k = slim || short || chase ? .78 : 1;
  g.save();
  g.beginPath();
  const lower = cue?.stick && !short ? box.stickY-box.radius-15 : box.yawY-23;
  const right = cue?.stick && short ? box.stickX-box.radius-13 : box.altitudeX-42;
  g.rect(box.speedX+42, box.head+40, Math.max(0,right-box.speedX-42), Math.max(0,lower-box.head-40));
  g.clip();
  for (const {x,y,angle,degrees: d} of chase ? [] : lens.ladder(m.up)) {
    if (y<box.head+49 || y>lower-10) continue;
    g.save(); g.translate(x,y); g.rotate(angle);
    const long = d%10 === 0, extent = !d ? 190 : long ? 91 : 71;
    g.globalAlpha = !d ? .77 : .51;
    if (d < 0) g.setLineDash([5, 4]);
    for (const side of [-1,1]) {
      path(g, SILVER, d ? 1 : 1.7, [side*49*k,0], [side*extent*k,0]);
      if (d && long && !slim) label(g, String(d), side*(extent*k+17), 0, SILVER, 13);
    }
    g.restore();
  }
  g.restore();
  if (at) {
    g.save(); g.translate(at.x, at.y); g.rotate(at.angle); g.scale(k,k);
    for (const side of [-1, 1]) path(g, GOLD, 3.5, [side*50,0], [side*30,0], [side*30,7]);
    path(g, GOLD, 2.8, [-4,0], [4,0]);
    path(g, GOLD, 2.8, [0,-4], [0,4]);
    g.restore();
  }
  if (want) {
    g.save(); g.translate(want.x,want.y); g.rotate(want.angle); g.scale(k,k);
    for (const side of [-1, 1]) {
      light(g, [side*14,0], [side*25,0]);
      light(g, [0,side*13], [0,side*25]);
    }
    g.restore();
  }
  if (travel) {
    g.save(); g.translate(travel.x, travel.y); g.scale(k,k);
    circle(g, 0, 0, 8, GREEN, 2.8);
    for (const side of [-1, 1]) path(g, GREEN, 2.8, [side*9,0], [side*15,0]);
    path(g, GREEN, 2.8, [0,-8], [0,-14]);
    g.restore();
  }
  return { nose: at, command: want, travel };
}

// The stick instrument is screen-fixed and explicitly labelled. A pull is up,
// a push down. Its blue ring never stands for a direction in the world.
function stick(g, box, hand, {aim, velocityMode, trim, demo}) {
  const {stickX: x, stickY: y, radius: r, short, slim} = box;
  const compact = slim || short || r < 37;
  const arm = r+6;
  glass(g, x, y, 2*arm, 2*arm, 10);
  g.globalAlpha = .65;
  for (const side of [-1,1]) {
    path(g, SILVER, 1, [x+side*8,y], [x+side*r,y]);
    path(g, SILVER, 1, [x,y+side*8], [x,y+side*r]);
    for (const d of [-1,1]) {
      const u=x+side*arm, v=y+d*arm;
      path(g, SILVER, 1.3, [u-side*10,v], [u,v], [u,v-d*10]);
    }
  }
  g.globalAlpha = 1;
  const [u,v] = stickXY(box, aim);
  circle(g, u, v, compact ? 8 : 10, BLUE, 4);
  stroke(g, FLASH, 1.15, 0);
  circle(g, ...stickXY(box, hand), compact ? 4.3 : 5.3, WHITE);
  const gap = compact ? 54 : 68;
  const xx = arm + gap;
  const size = compact ? 13 : 16;
  if (box.edge > 408 && !short) {
    label(g, velocityMode ? 'FORE/AFT' : 'PITCH', x-xx, y-21, SILVER, 13);
    label(g, velocityMode ? 'SIDE' : 'ROLL', x+xx, y-21, SILVER, 13);
    label(g, sided(hand.pitch,'PUSH','PULL',trim), x-xx, y, WHITE, size);
    label(g, sided(hand.roll,'L','R',trim), x+xx, y, WHITE, size);
    label(g, sided(aim.pitch,'PUSH','PULL',trim), x-xx, y+21, FLASH, size);
    label(g, sided(aim.roll,'L','R',trim), x+xx, y+21, FLASH, size);
  }
  if (!short) {
    label(g, demo ? '● DEMO' : '● YOU', x-36, y+arm+14, WHITE, 13, 'right');
    label(g, '○ AIM', x+36, y+arm+14, FLASH, 13, 'left');
  }
  label(g, 'STICK', x, y+arm+14, WHITE, short ? 13 : 14);
}

function translation(g, box, hand, aim) {
  const items = [['tx','I/K','AFT','FWD'],['ty','J/L','LEFT','RIGHT'],['tz','U/M','UP','DOWN']]
    .filter(([key]) => Math.abs(hand[key]) >= .005 || Math.abs(aim[key]) >= .005);
  if (!items.length) return;
  const {cx, head, short, slim, yawY, radius, stickY} = box;
  const row = short ? 16 : 19;
  const x = slim ? cx : cx-radius-123;
  let y = slim ? head+41 : yawY-30-(items.length-1)*row;
  if (!slim && !short && y < stickY+39) y = stickY-43-(items.length-1)*row;
  const size = short || slim ? 12 : 14;
  glass(g,x,y+(items.length-1)*row/2,size*14.5,items.length*row+5);
  for (const [i,[key,keys,lo,hi]] of items.entries()) {
    const ty=y+i*row;
    label(g, keys, x-size*5.65, ty, SILVER, size);
    label(g, sided(hand[key] || 0,lo,hi), x+size*.95, ty, WHITE, size, 'right');
    if (finite(aim[key])) label(g, sided(aim[key],lo,hi), x+size*1.8, ty, FLASH, size, 'left');
  }
}

function strip(g, box, m, symbols) {
  const {cx, head, slim, short, chase} = box;
  const compact = slim || short;
  const y = head + (compact ? 6 : 15);
  const size = compact ? 13 : 15;
  const frame = m.frame;
  const hdg = String(Math.round((m.heading%360+360)%360)%360).padStart(3,'0');
  const gap = compact ? 96 : 132;
  if (slim && box.edge < 465) {
    label(g, frame + '  ' + hdg + '°', cx, y, SILVER, size);
    return;
  }
  label(g, frame + '  ' + hdg + '°', cx, y, SILVER, size);
  label(g, 'NOSE ' + signed(m.pitch) + '°', cx-gap, y, GOLD, size);
  const angle = finite(m.path) ? signed(m.path) + '°' : '—';
  label(g, (compact ? 'FPA ' : 'TRAVEL ') + angle, cx+gap, y, GREEN, size);
  if (!compact && !chase && symbols.command) {
    label(g, '✛  ATTITUDE', cx, y+25, FLASH, 14);
  }
}

// A low anti-glare lip beneath the instruments. The full physical dashboard
// returns with the original view. This edge belongs only to the seated eye.
function sill(g, { w, h, short }) {
  const depth = short ? 42 : Math.min(115,h*.14);
  const fade = g.createLinearGradient(0,h-depth,0,h);
  fade.addColorStop(0,'rgba(7,17,24,.16)');
  fade.addColorStop(.65,'rgba(7,16,23,.54)');
  fade.addColorStop(1,'rgba(4,11,17,.88)');
  g.beginPath();
  g.moveTo(0,h-depth);
  g.bezierCurveTo(w*.09,h-depth*.67,w*.19,h-depth*.65,w*.27,h-depth*.64);
  g.bezierCurveTo(w*.4,h-depth*.73,w*.6,h-depth*.73,w*.73,h-depth*.64);
  g.bezierCurveTo(w*.81,h-depth*.65,w*.91,h-depth*.67,w,h-depth);
  g.lineTo(w,h); g.lineTo(0,h);
  g.fillStyle = fade; g.fill();
  stroke(g,'rgba(135,167,184,.43)',1,0);
  for (const side of [-1,1]) {
    g.save(); g.translate(w/2,h); g.scale(side,1);
    g.beginPath(); g.moveTo(w*.29,-depth*.55);
    g.quadraticCurveTo(w*.41,-depth*.57,w*.51,-depth*.88);
    stroke(g,'rgba(2,7,13,.46)',3,0);
    g.restore();
  }
}

export function drawWindshield(g, box, ctx, m, cue, range, ratio = 1) {
  const {s} = ctx, hand = appliedHand(ctx), aim = cue?.aim || {};
  const {unit, w, h, chase} = box;
  const k = ratio*unit;
  g.setTransform(k,0,0,k,0,0);
  g.clearRect(0,0,w,h);
  g.lineCap = g.lineJoin = 'round';
  g.textBaseline = 'middle';
  if (!chase) sill(g,box);
  const symbols = reference(g,box,m,cue,ctx);
  strip(g,box,m,symbols);
  power(g,box,hand,cue,s.throttle);
  vertical(g,box,m.vertical,range);
  const km = Math.abs(m.height) >= 10000 && m.frame !== 'RING';
  tape(g,box,m.frame === 'RING' ? 'REL' : 'SPD',m.speed,'m/s',true,symbols);
  tape(g,box,m.frame === 'RING' ? 'FLOOR' : 'ALT',km ? m.height/1000 : m.height,km ? 'km' : 'm',false,symbols);
  yaw(g,box,hand.yaw,cue);
  if (cue?.stick) stick(g,box,hand,cue);
  if (cue?.stop) label(g,hand.brake ? 'BRAKES ON' : 'B · HOLD BRAKES',box.cx,box.yawY-49,hand.brake?WHITE:FLASH,17);
  translation(g,box,hand,aim);
  return symbols;
}
