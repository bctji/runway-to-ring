// A sightseeing pilot for SCENE.floor, flying the ordinary public controls at 50 Hz. MIT.
import { DT, RING } from './core.js';

const CIRCLE = 2 * Math.PI * RING.floor;
const SPEED = 120, HEIGHT = 55, CLIMB = 35;   // m/s in the turning frame, m above the floor, s to settle
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const axis = (x) => clamp(x, -1, 1);
const DEG = 180 / Math.PI;

export class RingCruise {
  constructor() {
    this.hands = { pitch: 0, roll: 0, yaw: 0, throttle: 0, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 };
    this.laps = this.turns = this.distance = this.seconds = this.ticks = 0;
    this.trim = 0;
    this.drive = 0.89;
  }

  step(core) {
    const { deck: d, ringAir: a } = core, h = this.hands;
    // Expect the exact floor scene. Ease from its 45 m initial height to cruise without a visible
    // pitch jerk. The level reference is the turning floor, never the Earth's distant horizon.
    const u = Math.min(1, this.seconds / CLIMB);
    const high = 45 + (HEIGHT - 45) * u * u * (3 - 2 * u) - d.height;
    const rise = (HEIGHT - 45) * 6 * u * (1 - u) / CLIMB;
    const speed = Math.max(60, -d.along);
    // Against the spin a lighter apparent weight needs less lift. The wing's starting trim comes
    // from scene.cpp and player.mjs, adjusted for thinning air. Integrate the small residual.
    const airspeed = Math.max(60, a.airspeed);
    const nose = 2.45 * ((221 - speed) / 101) ** 2 * (120 / airspeed) ** 2 * Math.exp((d.height - 45) / 75);
    this.trim = clamp(this.trim + DT * 0.018 * high * DEG / speed, -3, 4);
    const want = clamp(nose + this.trim + (0.16 * high + 0.65 * (rise - d.vertical)) * DEG / speed, -6, 8);
    const bank = clamp(0.08 * d.c + 0.45 * d.across, -15, 15);
    h.pitch = axis((want - a.pitch) / 8);
    h.roll = axis((bank - a.bank) / 20);
    // The 0.5 m/s² translation jets can make up the drag here. The simulation charges propellant
    // for the main drive alone. Keep it shut after entry, using only the normal pilot axes.
    this.drive = clamp(this.drive + DT * 0.03 * (SPEED - speed), 0, 1);
    h.tx = axis(this.drive + 0.5 * (SPEED - speed));
    h.ty = axis(0.15 * d.c + 0.9 * d.across);
    h.tz = axis(-0.06 * high + 0.52 * (d.vertical - rise));
    // Deck sector S is a wrapped arc at floor radius. Unwrap a tick at a time for lap and camera timing.
    const from = d.sectorS;
    core.controls(h);
    const s = core.bankStep ? core.bankStep() : core.step(1);
    const arc = from - d.sectorS;
    this.distance += arc - CIRCLE * Math.round(arc / CIRCLE);
    this.turns = this.distance / CIRCLE;
    this.laps = Math.floor(this.turns);
    this.seconds = ++this.ticks * DT;
    return s;
  }
}
