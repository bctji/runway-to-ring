// folk-clothes.js — what colour each part of somebody is, by what they wear and a number of their own: linear light, as the shaders have it, and how
// it shines. The same number is the same person. MIT.

import { DYE, KINDS } from './folk-shape.js';

const part = (own, k) => { const v = own * k; return v - Math.floor(v); }, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), pick = (list, u) => list[Math.min(list.length - 1, Math.floor(u * list.length))], shade = (c, k) => c.map((x) => x * k);
const WHITE = [0.68, 0.68, 0.65], DARK = [0.035, 0.038, 0.042], TAPE = [0.62, 0.63, 0.6], GREY = [0.09, 0.095, 0.1];
// linen, madder, woad, weld, walnut, moss, white, sea, heather
const WASHED = [[0.44, 0.4, 0.33], [0.3, 0.085, 0.06], [0.06, 0.095, 0.16], [0.33, 0.235, 0.085], [0.125, 0.085, 0.06], [0.1, 0.125, 0.07], [0.53, 0.5, 0.45], [0.085, 0.155, 0.165], [0.225, 0.14, 0.17]];
const HILL = [[0.5, 0.05, 0.03], [0.03, 0.15, 0.42], [0.36, 0.42, 0.04], [0.03, 0.25, 0.26], [0.6, 0.27, 0.02]], WOOL = [[0.065, 0.105, 0.065], [0.2, 0.034, 0.04], [0.35, 0.31, 0.24], [0.035, 0.055, 0.125], [0.16, 0.1, 0.055]];

const WEARS = {
  [KINDS.suit]: (o) => { const orange = shade([0.8, 0.165, 0.016], 0.88 + 0.2 * part(o, 13)); return { [DYE.top]: orange, [DYE.legs]: orange, [DYE.vest]: part(o, 3.7) < 0.8 ? [0.6, 0.47, 0.018] : [0.55, 0.04, 0.02], [DYE.helmet]: pick([WHITE, WHITE, [0.62, 0.42, 0.02], [0.03, 0.12, 0.36]], part(o, 7.7)), [DYE.hood]: [0.045, 0.05, 0.056] }; },
  [KINDS.climber]: (o) => ({ [DYE.top]: pick(HILL, part(o, 6.1)), [DYE.legs]: pick([GREY, [0.05, 0.065, 0.09], [0.1, 0.09, 0.07]], part(o, 9.3)), [DYE.cuff]: DARK, [DYE.helmet]: pick([WHITE, [0.62, 0.22, 0.02], [0.03, 0.2, 0.42], [0.5, 0.04, 0.03]], part(o, 4.3)), [DYE.bag]: pick([[0.08, 0.1, 0.12], [0.42, 0.09, 0.02], [0.05, 0.16, 0.2]], part(o, 8.9)), [DYE.rope]: pick([[0.04, 0.3, 0.5], [0.6, 0.13, 0.02], [0.32, 0.46, 0.05]], part(o, 5.3)) }),
  [KINDS.hut]: (o) => ({ [DYE.top]: pick(WOOL, part(o, 6.7)), [DYE.legs]: pick([[0.1, 0.075, 0.05], [0.05, 0.06, 0.08], [0.13, 0.12, 0.1]], part(o, 9.1)), [DYE.hood]: pick([[0.32, 0.05, 0.03], [0.04, 0.05, 0.065], [0.36, 0.3, 0.19], [0.05, 0.13, 0.15]], part(o, 3.9)), [DYE.shoes]: [0.075, 0.045, 0.026] }),
  [KINDS.doctor]: (o) => ({ [DYE.coat]: [0.66, 0.67, 0.66], [DYE.top]: pick([[0.03, 0.2, 0.2], [0.035, 0.09, 0.24]], part(o, 5.9)), [DYE.legs]: pick([[0.03, 0.2, 0.2], [0.035, 0.09, 0.24]], part(o, 5.9)), [DYE.bag]: [0.55, 0.03, 0.02], [DYE.shoes]: [0.5, 0.5, 0.48] }),
  [KINDS.crew]: (o) => ({ [DYE.top]: pick([[0.85, 0.24, 0.02], [0.62, 0.66, 0.03], [0.05, 0.2, 0.5], [0.62, 0.05, 0.03]], part(o, 6.3)), [DYE.legs]: [0.05, 0.055, 0.065], [DYE.helmet]: WHITE }),
};
const plain = (o) => ({ [DYE.top]: shade(pick(WASHED, part(o, 13)), 0.8 + 0.4 * part(o, 41)), [DYE.legs]: shade(pick(WASHED, part(o, 29.4)), 0.6), [DYE.bag]: part(o, 37) < 0.5 ? [0.16, 0.1, 0.05] : [0.09, 0.12, 0.13], [DYE.shoes]: part(o, 23) > 0.7 ? [0.42, 0.4, 0.37] : [0.05, 0.035, 0.025] });

export const DYES = 1 + Math.max(...Object.values(DYE));
/** By dye: [r, g, b, how it shines 0..1]. */
export function clothes(kind, own) {
  const skin = mix([0.5, 0.31, 0.215], [0.085, 0.046, 0.03], part(own, 5.7) ** 1.3), hair = part(own, 47) > 0.88 ? [0.34, 0.33, 0.32] : mix([0.02, 0.014, 0.01], [0.3, 0.19, 0.09], part(own, 11.3) ** 2.5);
  const all = { [DYE.skin]: skin, [DYE.ear]: skin, [DYE.face]: skin, [DYE.hair]: hair, [DYE.shoes]: [0.035, 0.032, 0.03], [DYE.band]: TAPE, [DYE.glove]: DARK, [DYE.helmet]: WHITE, [DYE.glass]: [0.02, 0.022, 0.026], [DYE.lamp]: [0.8, 0.78, 0.7], [DYE.wand]: [4, 1.2, 0.2], [DYE.vest]: TAPE, [DYE.rope]: [0.04, 0.3, 0.5], [DYE.hood]: DARK, [DYE.strap]: [0.03, 0.032, 0.036], [DYE.coat]: WHITE, [DYE.cuff]: DARK, [DYE.bag]: GREY, [DYE.top]: GREY, [DYE.legs]: GREY, ...(WEARS[kind] || plain)(own) };
  const shines = { [DYE.helmet]: 0.55, [DYE.glass]: 0.9, [DYE.band]: 0.35, [DYE.shoes]: 0.12, [DYE.hair]: 0.1, [DYE.face]: 0.08, [DYE.skin]: 0.05, [DYE.vest]: 0.1, [DYE.lamp]: 0.6, [DYE.glove]: 0.08 };
  for (const [d, c] of Object.entries(all)) all[d] = [...c.slice(0, 3), shines[d] ?? 0.02];
  return all;
}
