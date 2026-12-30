// Desktop edition presentation coverage. Uses the actual product menus and data.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { desktop20, desktopDynamic } from '../src/i18n/desktop20.js';
import { HELP_PAGES, HELP_TOUCH_PAGES, helpHtml } from '../src/input.js';
import { CARDS, OFF_MENU } from '../src/scenes-cards.js';
import { CHALLENGES } from '../src/challenges.js';
import { AXES, PRESSES, HOLDS, HATS } from '../src/pads.js';
import { surfaceOptions20 } from '../src/i18n/extra20.js';
import { bookURL } from '../src/i18n/registry.js';
import log from '../data/jobs.json' with { type: 'json' };

const exact = new Map(desktop20.map(([key, zh, es]) => [key, [zh, es]]));
const fixed = new Set(['RUNWAY TO RING','Runway to Ring', 'KDFW 17C', '17C', '8, Shift-8', 'Y, Shift-Y', 'Shift-0', 'Enter', 'THR', 'TV', 'GUARD']);
function has(key) {
  if (!key || fixed.has(key) || !/[a-z]{2}/i.test(key)) return;
  assert.ok(exact.has(key), 'Missing desktop text ' + key);
}
function checkHtml(html) {
  for (const [, s] of html.matchAll(/(?:title|aria-label|data-name|placeholder)="([^"]+)"/g)) has(s);
  for (const s of html.replace(/<[^>]*>/g, '\n').split('\n')) {
    has(s.replaceAll('&nbsp;', ' ').replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim());
  }
}
test('desktop messages have one normalized key, two language columns and no mixed scripts', () => {
  assert.equal(exact.size, desktop20.length);
  for (const [key, zh, es] of desktop20) {
    assert.equal(key, key.trim().replace(/\s+/g, ' '));
    assert.ok(zh.trim() && es.trim());
    assert.doesNotMatch(es, /\p{Script=Han}/u, key);
    assert.doesNotMatch(zh + es, /[\uFFFD]|<\/?[a-z]|\$\d/i, key);
    assert.match(zh, /\p{Script=Han}|^\/ 1000$|^KDFW，17C$/u, key);
  }
  assert.equal(exact.get('Chase')[0], '跟随视角');
});
test('opening, accessibility, keycaps, touch and keyboard help use actual text boundaries', () => {
  const shell = readFileSync(new URL('../index.html', import.meta.url), 'utf8').split('<!--BODY-->')[1].split('<script')[0];
  checkHtml(shell.replace(/<h1>.*?<\/h1>/, '').replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/g, ''));
  for (const pages of [HELP_PAGES, HELP_TOUCH_PAGES]) {
    for (const page of pages) {
      has(page.name);
      for (const [, text] of page.rows) has(text);
    }
    checkHtml(helpHtml(pages).replace(/<kbd>(Space|Shift(?:-.{1,2})?|Backspace|Esc|LB|RB|Back|Start|Enter)<\/kbd>/g,''));
  }
});
test('free flight, challenge goals and gamepad assignments have complete static labels', () => {
  for (const card of [...CARDS, ...OFF_MENU]) {
    for (const k of ['name', 'where', 'text', 'say']) has(card[k]);
    for (const press of card.press ?? []) for (const key of ['does', 'doesTouch', 'touch']) has(press[key]);
  }
  for (const c of CHALLENGES) { has(c.name); has(c.goal); }
  for (const a of Object.values(AXES)) { has(a.label); has(a.ask); }
  for (const group of [PRESSES, HOLDS, HATS]) Object.values(group).forEach(has);
});
test('flight log checks ten mission cards including radio, result lines and grouped objectives', () => {
  has(log.nerve); has(log.nerveRing); has(log.radio.wreck); log.radio.saved.forEach(has);
  for (const job of log.jobs) {
    has(job.name); has(job.where); has(job.text.join(' ')); has(job.touch);
    job.keys.forEach(([, action]) => has(action));
    job.done.forEach(has); job.count?.forEach(has);
    for (const [, text] of [...job.left ?? [], ...job.after ?? []]) has(text);
    for (const key of ['gone', 'goneWith', 'firstLap']) has(job[key]);
    has(job.asks.filter(q => q.must !== undefined || q.keep).map(q => q.words).join(', '));
    for (const q of job.asks) {
      for (const key of ['words','line','thumb','missed','mark','lost','said','doing','hover','hoverThumb','air','closeLine','closeThumb','enoughLine']) has(q[key]);
      q.during?.forEach(([, line]) => has(line));
    }
  }
});
test('dynamic rows retain precision, source values and command identifiers', () => {
  for (const [source, values] of [
    ['4 flown · Next Night Shift',['4']],
    ['1:24 left',['1:24']],
    ['Cleared for takeoff 17C',['17C']],
    ['Down at 0.02 m/s, 1.4 m from the middle of the pad, on 1,267 kg of propellant. The weight in the legs is the turn, and nothing else.', ['0.02','1.4','1,267']],
    ['Use only Flight Stick axis 3 for Yaw',['3','Flight Stick']],
    ['Axis 8 calibrated. Sweep again to verify travel.', ['8']],
    ['No. 1 · Runway 17C, at dawn', ['1', '17C']],
  ]) {
    for (const lang of ['zh-Hans','es']) {
      const text = desktopDynamic(source, lang, 'desktop');
      assert.ok(text && text !== source, source);
      for (const value of values) assert.ok(text.includes(value), text);
      assert.doesNotMatch(text, /\$\d|undefined|null/);
    }
    assert.equal(desktopDynamic(source, 'en', 'desktop'), null);
  }
  assert.equal(desktopDynamic('Unknown flight ID', 'es', 'desktop'), null);
});

test('language buttons stay inside their own panels and never forward command clicks', t => {
  const hosts = new Map(), mounted = [];
  let observer, stopped = 0, opened = 0;
  function host(id) {
    const h = {
      id, querySelector(selector) { return selector === 'header' ? h : null; },
      insertBefore(button) { mounted.push(button); },
    };
    hosts.set(id,h);
    return h;
  }
  function replaceGlobal(name, value) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable:true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  replaceGlobal('document', {
    body:{}, getElementById:id => hosts.get(id),
    createElement(tag) {
      assert.equal(tag, 'button');
      return {
        attrs:{}, setAttribute(k,v) { this.attrs[k] = v; },
        addEventListener(type, fn) { assert.equal(type, 'click'); this.run = fn; },
        blur() { this.blurred = true; },
      };
    },
  });
  replaceGlobal('MutationObserver', class {
    constructor(fn) { observer = fn; }
    observe(target, options) { assert.equal(target, document.body); assert.deepEqual(options, { childList:true }); }
    disconnect() { stopped++; }
  });
  host('moon19');
  surfaceOptions20({ show:() => opened++, globe:'<svg></svg>' });
  assert.equal(mounted.length,1);
  observer([{ addedNodes:[host('unrelated'),host('m19-hud'),host('cruise-tools'),host('sys12-dialog'),host('cinema')] }]);
  assert.equal(stopped,1);
  assert.equal(mounted.length,5);
  for (const b of mounted) {
    assert.equal(b.type,'button');
    assert.equal(b.attrs['aria-controls'],'languages20');
    assert.ok(!Object.keys(b.attrs).some(k => /^data-(cmd|moon|e|start|cruise)$/.test(k)));
    let handled = false;
    b.run({ detail:1, stopPropagation:() => { handled=true; } });
    assert.ok(handled && b.blurred);
  }
  assert.equal(opened,5);
});

test('the current flight menu identifies Web 31 in every language',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8').replaceAll('&nbsp;',' ').replace(/\s+/g,' ');
  const name='Web / 31 · Second chances';
  assert.ok(html.includes('>'+name+'<'));assert.ok(html.includes('id="homecoming-intro"'));assert.ok(html.includes('id="album-intro"'));
  assert.ok(html.includes('id="memories-intro"'));assert.ok(html.includes('id="history-intro"'));
  const row=exact.get(name);
  assert.ok(row&&row.length===2&&row.every(s=>s.includes('/ 31 · ')))
});

test('pilot addendum targets the selected handbooks and pinned language links', () => {
  const doc = readFileSync(new URL('../../docs/play-31.md', import.meta.url),'utf8');
  const before = readFileSync(new URL('../../docs/play-30.md', import.meta.url),'utf8');
  const archive = readFileSync(new URL('../../docs/play-20.md', import.meta.url),'utf8');
  for (const lang of ['en','zh-Hans','es']) {
    assert.ok(doc.includes('(' + bookURL(lang) + ')'));
    assert.ok(doc.includes('https://bctji.github.io/runway-to-ring/web-31/?vr&lang=' + lang + ')'));
    assert.ok(before.includes('https://bctji.github.io/runway-to-ring/web-30/?vr&lang=' + lang + ')'));
    assert.ok(archive.includes('https://bctji.github.io/runway-to-ring/web-20/?vr&lang=' + lang + ')'));
  }
  assert.equal(archive.split('(./play-19.md)').length - 1,3);
});
