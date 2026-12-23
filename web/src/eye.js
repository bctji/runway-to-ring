// eye.js — moving the eye after main.js has placed the scene from its own: what it drew from there moves by the difference,
// the Sun's light and its shadow's place with it, and ctx's cam and rel are the new eye's for whatever draws after. MIT.

import * as THREE from 'three';
import { add, scale, sub, three } from './frames.js';

const v = new THREE.Vector3(), from = new THREE.Quaternion(), look = new THREE.Matrix4(), origin = new THREE.Vector3();

// eye, target: site-frame points (m, doubles); up: a site-frame direction. share: how far from the eye there is to this one,
// 0 to 1, in place and in the way it looks: between two views, a glide.
export function moveEye(ctx, eye, target, up, share = 1) {
  const cam = share >= 1 ? eye : add(ctx.cam, scale(sub(eye, ctx.cam), share));
  const shift = three(sub(ctx.cam, cam));
  for (const obj of [ctx.craft.group, ctx.ring.group, ctx.airport.group, ...sunOf(ctx)]) obj.position.add(v.set(...shift));
  ctx.cam = cam;
  ctx.rel = (p) => three(sub(p, cam));
  const camera = ctx.camera;
  from.copy(camera.quaternion);
  // the way to look is the eye's own to its target, wherever the glide has it
  look.lookAt(origin, v.set(...three(sub(target, eye))), new THREE.Vector3(...three(up)));
  camera.quaternion.setFromRotationMatrix(look);
  if (share < 1) camera.quaternion.copy(from.slerp(camera.quaternion, share));
  camera.up.set(...three(up));
  camera.updateMatrixWorld();
}

// The near scene's Sun, whose shadow is looked at from beside the craft: the light and what it points at.
function sunOf(ctx) {
  if (!ctx.nearSun) ctx.nearSun = ctx.near.children.filter((o) => o.isDirectionalLight).flatMap((l) => [l, l.target]);
  return ctx.nearSun;
}
