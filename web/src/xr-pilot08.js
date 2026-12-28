// Seat input only. The flight director does not enter the grip calculations.
// A change of reference changes the meaning of a stick, never its target. MIT.
import { XRHands } from './xr-hands.js';

export const hasTrim = core => core.m?._oc_form_active?.() > 0;
export const pilotOwns = ctx => ctx.core.s.auto === 0 && !ctx.direct07?.demo &&
  !ctx.core.guard?.flying && !ctx.cityGuard?.active && !ctx.cityGuard?.hit && !ctx.core.s.crashed;

export function tracked(t) {
  const p = t?.position, q = t?.orientation;
  return !!(p && q && [p.x,p.y,p.z,q.x,q.y,q.z,q.w].every(Number.isFinite) &&
    Math.abs(Math.hypot(q.x,q.y,q.z,q.w)-1)<.02);
}

export function heldReason(left,right,guided,mode='fly') {
  const next=mode==='walk'?'before stepping out':mode==='lunar'?'to continue':'before Fly';
  if ((!left && !right) || (guided && (!left || !right)))
    return 'Both controllers needed. Restore tracking '+next+'.';
  for (const h of [left,right]) {
    if (!h) continue;
    if (h.rawSqueeze || h.squeeze) return 'Release the grips '+next+'.';
    if (h.axes.some(v=>!Number.isFinite(v) || Math.abs(v)>.14)) return 'Center the thumbsticks '+next+'.';
  }
  return '';
}

// Formation accepts sustained velocity settings. Re-grabbing anywhere picks
// up the pilot's existing request. No motion or a pause leaves it unchanged.
// Outside formation the stick springs to neutral on release, including at
// the transition to deck hold. The lever always retains its last setting.
const stick = value => Number.isFinite(value) ? Math.max(-1,Math.min(1,value)) : 0;

export class XRPilot08 extends XRHands {
  reset() {
    super.reset();
    this.anchor = null;
  }

  update({hand,trim=false,enabled=true,...input}) {
    const sample = super.update({...input,throttle:hand.throttle,enabled,precision:true});
    const grip = trim && sample.gripR;
    if (!grip) this.anchor = null;
    if (trim && enabled) {
      const base = this.anchor || { pitch:stick(hand.pitch), roll:stick(hand.roll) };
      if (grip) this.anchor = base;
      sample.pitch = stick(base.pitch + sample.pitch);
      sample.roll = stick(base.roll + sample.roll);
    }
    return {...sample,trim,fineL:!!this.lever?.fine,fineR:!!this.stick?.fine};
  }
}
