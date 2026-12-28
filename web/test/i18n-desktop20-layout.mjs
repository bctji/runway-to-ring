// Optional offline desktop layout probe. No game scripts, graphics API, or network.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { setLocale, t } from '../src/i18n/index.js';
import { style12 } from '../src/systems-style12.js';

const requireQA = createRequire(new URL('../../qa/package.json', import.meta.url));
const { chromium } = requireQA('playwright');
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const [head, shell] = read('index.html').split('<!--BODY-->');
const globe = read('src/i18n/dom20.js').match(/const globe\s*=\s*'([^']+)'/)[1];
const quick = read('src/quick07.js').split('const css = `')[1].split('`;')[0]
  .replace(/\$\{(?:PANEL|MODAL)\}/g, '.unavailable');
const css = read('src/i18n/language20.css') + '\n' + style12 + '\n' + quick;
const button = (id, label) => '<button id="' + id + '" class="lang20">' + globe + '<span>' + label + '</span></button>';
function fixture(lang) {
  setLocale(lang);
  const body = shell.split('<script')[0]
    .replace(/>([^<>]+)</g, (_, word) => '>' + t(word.replaceAll('&nbsp;', ' '), 'desktop') + '<')
    .replace('<span id="xr-entry-slot"></span>', '<span id="xr-entry-slot"><button id="enter-vr">' + t('Enter VR','xr') + '</button></span>')
    .replace('<div class="tools">', '<div class="tools">' + button('language20',lang === 'es' ? 'Español' : lang === 'en' ? 'English' : '简体中文'))
    .replace(/<div id="controls-strip"[^>]*>/, s => s + button('language20-flight', lang === 'es' ? 'ES' : lang === 'en' ? 'EN' : '简'))
    .replace(/(<button [^>]*id="(?:equipment-tab|moon-tab|port-tab|sound-invite|port-intro|moon-intro)"[^>]*) hidden/g,'$1')
    .replace('<div id="touch">','<div id="quick07" data-folded="true"><button id="quick07-fold"></button></div><div id="touch">');
  assert.ok(!body.includes('<script'));
  return '<!doctype html><html lang="' + lang + '"><head>' + head + '<style>' + css + '</style></head><body class="first">' + body + '</body></html>';
}

const installed = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const executablePath = process.env.CHROME_PATH || (existsSync(installed) ? installed : undefined);
const browser = await chromium.launch({ executablePath, headless:true, args:['--disable-gpu','--disable-webgl','--disable-3d-apis','--disable-background-networking'] });
const issues = [];
try {
  const ctx = await browser.newContext({ offline:true, hasTouch:true, isMobile:true, deviceScaleFactor:1 });
  const page = await ctx.newPage();
  for (const lang of ['es','zh-Hans','en']) {
    await page.setContent(fixture(lang));
    for (const [width,height] of [[320,568],[360,640],[390,844],[430,932],[568,320],[640,360],[844,390],[1024,768]]) {
      await page.setViewportSize({ width,height });
      const result = await page.evaluate(() => {
        const $ = q => document.querySelector(q);
        const visible = selector => [...document.querySelectorAll(selector)].filter(el => el.getClientRects().length);
        const id = el => el.id || el.dataset.first || el.tagName;
        function overlaps(elements) {
          return elements.flatMap((a, i) => elements.slice(i+1).flatMap(b => {
            const l = a.getBoundingClientRect(), r = b.getBoundingClientRect();
            const x = Math.min(l.right,r.right) - Math.max(l.left,r.left);
            const y = Math.min(l.bottom,r.bottom) - Math.max(l.top,r.top);
            return x > 1 && y > 1 ? [id(a) + ' overlaps ' + id(b)] : [];
          }));
        }
        document.body.className = 'first';
        const main = $('#first'), buttons = visible('#first button'), vr = $('#enter-vr').getBoundingClientRect();
        const problems = overlaps(buttons);
        if (vr.width < 32 || vr.height < 30 || vr.right > innerWidth || vr.bottom > innerHeight) problems.push('VR unreachable');
        if (main.scrollWidth > main.clientWidth + 1) problems.push('title too wide');
        if (main.scrollHeight > main.clientHeight + 1 && getComputedStyle(main).overflowY !== 'auto') problems.push('no scroll');
        if (!$('#box-library08 span').offsetWidth && !$('#box-library08 svg').getBoundingClientRect().width) problems.push('blank recorder');
        const scroll = main.scrollHeight - main.clientHeight;
        document.body.className = '';
        const controls = visible('#controls-strip button,#quick07,#throttle,#stick,#top');
        problems.push(...overlaps(controls));
        if (!$('#language20-flight').getClientRects().length) problems.push('missing globe');
        for (const b of controls) {
          if (b.getBoundingClientRect().right > innerWidth+1) problems.push(id(b) + ' beyond edge');
        }
        return { problems, scroll, buttons: buttons.length };
      });
      if (result.problems.length) issues.push({ lang,width,height, ...result });
      console.log(lang, width, height, result.buttons, 'buttons, vertical scroll', result.scroll, result.problems.join(', '));
    }
  }
} finally {
  await browser.close();
}
assert.deepEqual(issues, []);
