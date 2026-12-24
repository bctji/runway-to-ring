import { performance } from 'node:perf_hooks';
const W = await import('/home/user/a32x-cbt/flight/orbit/web/src/ring-wood.js'), { land } = await import('/home/user/a32x-cbt/flight/orbit/web/src/ring-land.js');
let t = performance.now(); land(); console.log('land', (performance.now() - t).toFixed(0), 'ms');
const each = [];
for (let i = 0; i < W.CELLS; i++) { t = performance.now(); W.treesIn(i); each.push(performance.now() - t); }
each[0] = each[1]; const s = [...each].sort((a, b) => a - b);
console.log('all', each.reduce((a, b) => a + b, 0).toFixed(0), 'ms; a cell: median', s[245].toFixed(2), 'worst', s.at(-1).toFixed(2), 'ms');
const P = W.plant(), n = {}; for (let i = 0; i < P.count; i++) { const k = W.SPECIES[P.data[i * 6 + 4]]; n[k] = (n[k] || 0) + 1; }
console.log(P.count, 'trees', JSON.stringify(n));
