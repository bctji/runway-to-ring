// browser.mjs — a headless Chromium with the page's modules, three.js and some numbers to hand, for what only a graphics card's
// language can work out: the craft's paint (baker.js) and its pictures (studio.js). It is served from this machine to itself.
// Playwright is found where it is installed for all; nothing is fetched from outside. MIT.

import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), web = join(here, '..', '..', '..', 'web', 'src');
const homes = [join(here, '..', '..', '..', '..', 'web', 'node_modules', 'three'), join(here, '..', '..', '..', 'node_modules', 'three')];
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json' };

/** Playwright, or null with why in `none.why`. */
export const none = { why: '' };
export function playwright() {
  const near = createRequire(import.meta.url);
  try { return near('playwright'); } catch { /* then where npm keeps what is installed for all */ }
  try { return createRequire(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'x.js'))('playwright'); } catch (e) { none.why = `no Playwright here: ${e.message.split('\n')[0]}`; return null; }
}

/** open(script, { data, files, set }): a page that has run `script` (a file beside this one). data: name to bytes, at /data/<name>; files: a folder at /files/;
 *  set: globals the script and the page's modules find set before they run (the craft's name, CRAFT_NAME).
 *  Returns { page, took: name to bytes posted to /put/<name>, close }. */
export async function open(script, { data = new Map(), files = null, size = { width: 1280, height: 720 }, scale = 1, set = null } = {}) {
  const pw = playwright(), three = homes.find((h) => existsSync(join(h, 'build', 'three.module.js')));
  if (!pw) throw new Error(none.why);
  if (!three) throw new Error('three.js is not installed: (cd flight/web && npm ci)');
  const took = new Map(), roots = { '/three/': three, '/src/': web, '/tools/': here, ...(files ? { '/files/': files } : {}) };
  const map = { imports: { three: '/three/build/three.module.js', 'three/addons/': '/three/examples/jsm/' } };
  const html = `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><style>html,body{margin:0;background:#000;overflow:hidden}</style><script type="importmap">${JSON.stringify(map)}</script><body><script type="module" src="/tools/${script}"></script>`;
  const server = createServer((q, a) => {
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname), say = (code, body = '', type = 'application/octet-stream') => { a.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); a.end(body); };
    if (q.method === 'POST' && path.startsWith('/put/')) { const parts = []; q.on('data', (b) => parts.push(b)); q.on('end', () => { took.set(path.slice(5), Buffer.concat(parts)); say(200); }); return; }
    if (path === '/') return say(200, html, 'text/html');
    if (path.startsWith('/data/')) { const b = data.get(path.slice(6)); return b ? say(200, Buffer.from(b.buffer, b.byteOffset, b.byteLength)) : say(404); }
    const root = Object.keys(roots).find((r) => path.startsWith(r)), file = root && normalize(join(roots[root], path.slice(root.length)));
    if (!file || !file.startsWith(roots[root]) || !existsSync(file)) return say(404);
    say(200, readFileSync(file), TYPES[extname(file)] ?? 'application/octet-stream');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const chromium = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const close = async () => { await chromium.close(); server.close(); server.closeAllConnections?.(); };
  try {
    const page = await chromium.newPage({ viewport: size, deviceScaleFactor: scale }), said = [];
    page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall due to ReadPixels/.test(m.text())) said.push(m.text()); });   // that one is how pictures are read back
    page.on('pageerror', (e) => said.push(String(e)));
    if (set) await page.addInitScript((o) => Object.assign(globalThis, o), set);
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 }).catch(() => { throw new Error(`${script} did not start: ${said.join('\n').slice(0, 2000)}`); });
    return { page, took, said, close };
  } catch (e) { await close(); throw e; }
}
