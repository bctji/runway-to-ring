// Builds the orbit sketch into one HTML file that opens from file:// and fetches nothing: the core's
// WebAssembly module (Emscripten's SINGLE_FILE build) and the page, three.js bundled in, both inline.
// Uses esbuild and three.js from the repository root. The page reuses the vendored airport
// drawing. The page carries the sketch's licence and its notices (notice.mjs). MIT.
//
//   node tools/build.mjs --core <orbit_core.js from the WebAssembly build> [--core-js <orbit_core_plain.js>] [--out <folder>]
//
// --core-js adds the same core compiled to plain JavaScript, which the page runs where a host refuses
// WebAssembly.
//
// Writes <out>/index.html, a whole document, and <out>/page.html, the same page without the document's
// skeleton, for hosts that wrap a page in their own.

import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readNotice } from './notice.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const web = resolve(here, '..');
const flightWeb = resolve(web, '..');
const require = createRequire(join(flightWeb, 'package.json'));
let esbuild;
try {
  esbuild = require('esbuild');
} catch {
  console.error(`build.mjs needs the project packages: run npm ci in ${flightWeb}`);
  process.exit(2);
}

function option(name, fallback) {
  const at = process.argv.indexOf(name);
  if (at > 0 && at + 1 < process.argv.length) return process.argv[at + 1];
  if (fallback === undefined) {
    console.error(`build.mjs needs ${name}`);
    process.exit(2);
  }
  return fallback;
}

const corePath = option('--core');
const out = resolve(option('--out', join(web, '..', 'build-web')));
mkdirSync(out, { recursive: true });

// The shaders' text is a string to esbuild, which cannot make it smaller: every template marked /* glsl */ goes into the
// page without its comments, its indentation and its empty lines. Lines are kept, since GLSL's # directives need theirs;
// what stands in ${...} is code and is left alone.
export function thinShaders(js) {
  let out = '', at = 0;
  for (;;) {
    const mark = js.indexOf('/* glsl */ `', at);
    if (mark < 0) return out + js.slice(at);
    const from = mark + '/* glsl */ `'.length;
    let to = from, depth = 0, text = '', plain = from;
    const thin = (t) => t.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{2,}/g, '\n').replace(/[ \t]+/g, ' ');
    for (; to < js.length; to++) {
      const c = js[to];
      if (depth === 0 && c === '\\') { to++; continue; }
      if (depth === 0 && c === '`') break;
      if (depth === 0 && c === '$' && js[to + 1] === '{') { text += thin(js.slice(plain, to)); plain = to; depth = 1; to++; continue; }
      if (depth > 0) { if (c === '{') depth++; else if (c === '}' && --depth === 0) { text += js.slice(plain, to + 1); plain = to + 1; } }
    }
    text += thin(js.slice(plain, to));
    out += `${js.slice(at, mark)}\`${text}\``;
    at = to + 1;
  }
}
const shaders = {
  name: 'thin-shaders',
  setup(build) { build.onLoad({ filter: /[\\/]web[\\/]src[\\/].*\.js$/ }, (args) => ({ contents: thinShaders(readFileSync(args.path, 'utf8')), loader: 'js' })); },
};

// Pin the exact input buffers used below. An unreviewed linker layout may
// replay recorded commands, but must never use the optional RAM seek cache.
const plainPath = option('--core-js', '');
const nativeBytes = readFileSync(corePath), plainBytes = plainPath ? readFileSync(plainPath) : null;
const sha31 = bytes => createHash('sha256').update(bytes).digest('hex');
const ids31 = ['wasm:' + sha31(nativeBytes), plainBytes && 'plain:' + sha31(plainBytes)];
const page = await esbuild.build({
  define: { __CHECKPOINT_FACTORY31__: JSON.stringify(ids31) },
  entryPoints: [join(web, 'src', 'main.js')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  legalComments: 'eof',
  plugins: [shaders],
  nodePaths: [join(flightWeb, 'node_modules')],
  write: false,
  logLevel: 'warning',
});

// Inline, a script ends at the first "</script" in it, wherever that is; in a string it means the same
// with the slash escaped.
const inline = (js) => js.replace(/<\/script/gi, '<\\/script');

// Emscripten carries the WebAssembly as a string literal of raw bytes (SINGLE_FILE_BINARY_ENCODE). Inline
// in HTML, a raw NUL becomes U+FFFD (which Emscripten's decoder maps back to 0), and "<!--" or "<script"
// can put the HTML parser in a state where the script does not end where it should. Inside that one
// literal, each is written as an escape that means the same characters.
function armour(js) {
  const open = js.indexOf("binaryDecode('");
  if (open < 0) return js;
  const from = open + "binaryDecode('".length;
  let to = from;
  while (to < js.length && js[to] !== "'") to += js[to] === '\\' ? 2 : 1;
  const literal = js.slice(from, to).replace(/\0/g, '\\x00').replace(/<(!--|script|\/script)/gi, '\\x3C$1');
  return js.slice(0, from) + literal + js.slice(to);
}
const core = armour(nativeBytes.toString('utf8'));
if (!core.includes('createOrbitCore')) {
  console.error(`${corePath} is not the orbit core's module (no createOrbitCore in it)`);
  process.exit(2);
}
const plain = plainBytes ? plainBytes.toString('utf8') : '';
if (plain && !plain.includes('createOrbitCoreJs')) {
  console.error(`${plainPath} is not the orbit core's JavaScript build (no createOrbitCoreJs in it)`);
  process.exit(2);
}
const scripts = `<script>\n${inline(core)}\n</script>\n` + (plain ? `<script>\n${inline(plain)}\n</script>\n` : '') +
  `<script>\n${inline(page.outputFiles[0].text)}\n</script>\n`;
const template = readFileSync(join(web, 'index.html'), 'utf8');
const [original, body] = template.split('<!--BODY-->');
const fontDir=join(web,'fonts');
const ofl=readFileSync(join(fontDir,'OFL.txt'),'utf8');
const glyphs=readFileSync(join(fontDir,'ring-cjk.woff2')).toString('base64');
const css20=readFileSync(join(web,'src/i18n/language20.css'),'utf8');
const head=original+'<style id="ring-cjk-font">/* '+ofl+' */\n@font-face{font-family:"Ring CJK";font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,'+glyphs+') format("woff2")}</style>\n<style>'+css20+'</style>\n';
if (body === undefined || !body.includes('<!--SCRIPTS-->')) {
  console.error('index.html needs its <!--BODY--> and <!--SCRIPTS--> markers');
  process.exit(2);
}
const filled = body.replace('<!--SCRIPTS-->', () => scripts);
// the licence and the notices at the top of the body, after the head, so that the title stays near the start
const notice = readNotice(resolve(web, '..'));
writeFileSync(join(out, 'index.html'), `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n${head}</head>\n<body>\n${notice}${filled}</body>\n</html>\n`);
writeFileSync(join(out, 'page.html'), `${head.replace(/<meta name="viewport"[^>]*>\n/, '')}${notice}${filled}`);
const size = (n) => `${(n / 1e6).toFixed(2)} MB`;
console.log(`built ${out}/index.html: ${size(readFileSync(join(out, 'index.html')).length)} (core ${size(core.length)}${plain ? `, core as JavaScript ${size(plain.length)}` : ''}, page ${size(page.outputFiles[0].text.length)})`);
