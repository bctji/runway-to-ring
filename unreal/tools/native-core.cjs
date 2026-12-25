// native-core.cjs — the core as boom-export.mjs asks for it, where there is a C++ compiler and no Emscripten: the few calls that tool makes of the
// WebAssembly, answered by record.cpp's program, whose place the environment's RTR_RECORDER says. What has been called since the last reset is
// played again for every answer, for the core gives the same for the same (package-craft.mjs calls this; nobody else needs to). MIT.
'use strict';
const { execFileSync } = require('node:child_process');

module.exports = async function core() {
  const HEAPF64 = new Float64Array(1024), BOOM = 0, OUT = 512;
  let called = [], answers = new Map();
  // How it stands after these calls. A flight begun is stepped once and then looked at, so that step is asked for along with it: a reset is slow.
  const after = (calls) => {
    const key = calls.join('\n');
    if (!answers.has(key)) {
      const asked = calls.at(-1).startsWith('begin') ? [...calls, 'step 1'] : calls;
      const said = execFileSync(process.env.RTR_RECORDER, ['ask', '-'], { input: `${asked.join('\n')}\n`, encoding: 'utf8' }).trim().split('\n');
      answers = new Map(said.map((line, i) => [asked.slice(0, i + 1).join('\n'), line]));
    }
    return JSON.parse(answers.get(key));
  };
  const look = (at) => { const { boom, out } = after(called); HEAPF64.fill(0); HEAPF64.set(boom, BOOM); HEAPF64.set(out, OUT); return 8 * at; };
  return {
    HEAPF64,
    _oc_reset: (...a) => { called = [`reset ${a.join(' ')}`]; },
    _oc_begin: (...a) => { called.push(`begin ${a.join(' ')}`); return after(called).began; },
    _oc_step: (n) => { called.push(`step ${n}`); },
    _oc_boom_out: () => look(BOOM),
    _oc_out: () => look(OUT),
  };
};
