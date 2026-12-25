// sound-nerve.js — nerve by ear (orbit_nerve.h): what goes by, as the mix is told of it, and when something new has come alongside. Pure: no browser,
// no audio, nothing kept but what the caller hands back in. score-chain.js has the chain of acts, which is music. MIT.
//
// Near a wall one hears oneself come back from it. That is the whole of it: how far off the nearest solid thing is, how fast it goes by and on which
// side are the core's to say, and sound-mix.js makes of them the craft's own noise, thrown back, late, and beaten by the wall's own pillars.

const num = (v) => (Number.isFinite(v) ? v : 0);

export function newBy() { return { gap: 999, past: 0, pan: 0, whip: 0, was: 999, at: -1e9 }; }

// n: ctx.core.nerve, or null; view: the camera's matrixWorldInverse, whose x axis is the ear's right hand (the page's axes: east, up, south); now: the
// context's clock, s. Into by: { gap: m, past: m/s, pan: -1 to 1, whip: 0 to 1, how hard an edge has just come alongside }.
export function goingBy(n, view, now, by) {
  const on = Boolean(n && n.on > 0.5 && !(n.why > 0.5) && n.gap < 60);
  by.gap = on ? Math.max(0, num(n.gap)) : 999;
  by.past = on ? num(n.past) : 0;
  if (on && view) { const p = view[0] * num(n.wayE) + view[4] * num(n.wayU) - view[8] * num(n.wayN); by.pan = Math.min(1, Math.max(-1, num(p))); }
  // an edge: from clear of everything to within reach of something that stands beside the craft and not under it, at speed; not twice in a tenth of a second
  const edge = on && by.was > 58 && by.gap < 50 && by.past > 60 && Math.abs(num(n.wayU)) < 0.8 && now - by.at > 0.12;
  by.whip = edge ? Math.min(1, by.past / 200) * Math.min(1, 14 / (4 + by.gap)) : 0;
  if (edge) by.at = now;
  by.was = by.gap;
  return by;
}
