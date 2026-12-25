// ground-mark.js — which way is down, while the picture has only sky in it: a mark at the picture's edge toward the ground under the craft, with the
// word and how far, as a job's next place has one while it is out of sight (game-mark.js). A loop seen from behind the tail is a third of its round
// with nothing in the picture but blue, and somebody who has never flown does not know where the ground has gone or when to let go. Only for a hand
// flying in the Earth's air: the crew needs none, in orbit the Earth is the picture, and inside the Ring up is another matter. MIT.

import * as THREE from 'three';
import { AUTO } from './core.js';
import { SkyMark } from './game-mark.js';
import { skyOnly } from './view-math.js';

const HIGH = 30000, RING_FAR = 12000;   // m: over this the sky is black and the Earth a ball; and nearer the Ring than this its own marks say where things are
const CSS = 'body.walking #ground-mark, body.replaying #ground-mark, body.naming #ground-mark { visibility: hidden; }';

export const groundMark = {
  name: 'ground-mark',

  init() {
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    this.mark = new SkyMark(document.getElementById('hud'), 'ground-mark');
  },

  update(ctx) {
    const s = ctx.s, camera = ctx.camera;
    if (!ctx.P || !ctx.up || Math.round(s.auto) !== AUTO.off || s.onGround > 0.5 || !(s.alt < HIGH) || s.ringRange < RING_FAR || s.crashed > 0) { this.mark.hide(); return; }
    const under = ctx.P.map((x, k) => x - ctx.up[k] * Math.max(s.alt, 1)), here = ctx.rel(ctx.P), there = ctx.rel(under);
    const q = camera.quaternion.clone().invert(), d = new THREE.Vector3(there[0] - here[0], there[1] - here[1], there[2] - here[2]).normalize().applyQuaternion(q);
    const tanY = Math.tan((camera.fov * Math.PI) / 360);
    if (skyOnly([d.x, d.y, d.z], tanY * camera.aspect, tanY)) this.mark.show(ctx, under, 'ground');
    else this.mark.hide();
  },
};
