// Flight switch state tests and an optional isolated, renderer-free DOM check. MIT.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {AUTO} from '../src/core.js';
import {HANDS} from '../src/hands-hud.js';
import {quick07, switchesVisible, switchStates} from '../src/quick07.js';

function context() {
  return {
    core:{s:{auto:0,gear:1,onGround:1},deck:{onDeck:0},tv:{hands:0},guard:{on:1,flying:0},m:{}},
    input:{hands:{gear:true},look:{}},direct07:{active:true,demo:false},say() {},
  };
}

test('a manual director leaves AP off even with a stabilized velocity law',()=>{
  const ctx=context(), state=()=>switchStates(ctx);
  assert.equal(state().crew.value,'OFF');
  assert.equal(state().hands.value,'CALM');
  ctx.core.tv.hands=HANDS.free;
  assert.equal(state().hands.value,'FREE');
  ctx.core.m._oc_form_active=()=>1;
  assert.equal(state().hands.value,'STAB');
  assert(state().hands.disabled && !state().crew.pressed);
  ctx.direct07.demo=true;
  assert.equal(state().crew.value,'DEMO');
  ctx.direct07.active=false;
  assert.equal(state().crew.value,'OFF');
  ctx.core.s.auto=AUTO.crew;
  assert.equal(state().crew.value,'ON');
  assert(state().crew.pressed && state().gear.disabled);
});

test('the guided AP offers a demo, and the lock explains when the law can change',()=>{
  const ctx=context(), state=()=>switchStates(ctx);
  assert.match(state().crew.action,/Start demo/);
  assert(state().hands.disabled);
  assert.match(state().hands.action,/Exit guide/);
  ctx.core.m._oc_form_active=()=>1;
  assert.match(state().hands.action,/Relative velocity/);
  ctx.core.m._oc_form_active=()=>2;
  assert.match(state().hands.action,/Rolling frame/);
  ctx.core.m._oc_form_active=()=>0;
  ctx.direct07.demo=true;
  ctx.core.s.onGround=0;
  assert.match(state().crew.action,/Take control/);
  assert(state().gear.disabled);
  assert.match(state().gear.action,/demo/);
  ctx.direct07.j={fail:'Guard recovery'};
  assert.equal(state().crew.value,'OFF');
  assert(!state().hands.disabled);
  assert.match(state().crew.action,/crew control/);
  ctx.direct07.j={finished:true};
  assert(!state().hands.disabled);
  ctx.direct07.active=false;
  assert.equal(state().crew.value,'OFF');
  assert(!state().hands.disabled);
});

test('flight guard shows the actual switch and either guard taking control',()=>{
  const ctx=context(), state=()=>switchStates(ctx).guard;
  assert.equal(state().value,'ON');
  ctx.core.guard.flying=1;
  assert.equal(state().value,'FLY');
  ctx.core.guard.flying=0;ctx.cityGuard={active:true};
  assert.equal(state().value,'FLY');
  ctx.cityGuard.active=false;ctx.core.guard.on=0;
  assert.equal(state().value,'OFF');
  assert(!state().pressed);
});

test('no queued gear retraction on runway or deck, existing keyboard starts unchanged',()=>{
  const ctx=context(), gear=()=>switchStates(ctx).gear;
  assert(gear().locked && gear().disabled);
  assert(quick07.command('gear',ctx));
  assert(ctx.input.hands.gear);
  ctx.direct07.active=false;
  assert(!quick07.command('gear',ctx));
  assert(gear().locked);
  ctx.direct07.active=true;
  ctx.core.s.onGround=0;
  assert(!gear().locked && !quick07.command('gear',ctx));
  ctx.input.hands.gear=false;
  assert.equal(gear().value,'DOWN');
  ctx.core.s.gear=0;
  assert.equal(gear().value,'UP');
  ctx.core.deck.onDeck=1;
  ctx.core.s.gear=1;
  assert(gear().locked);
  assert(!quick07.command('gear',ctx),'allow cancelling an earlier retraction');
  ctx.input.hands.gear=true;
  assert(quick07.command('gear',ctx));
});

test('missing readouts never masquerade as a switch being on',()=>{
  const ctx=context();
  delete ctx.core.guard;
  delete ctx.core.tv;
  delete ctx.core.s.gear;
  delete ctx.core.s.auto;
  for (const state of Object.values(switchStates(ctx))) {
    assert.equal(state.value,'—');
    assert(state.disabled && !state.pressed);
  }
});

test('other views own the screen',()=>{
  const ctx=context();
  assert(switchesVisible(ctx));
  for(const block of [{front:{first:{}}},{input:{pads:{quiet:true}}},{xr:{active:true}},{walk:{v:{on:true}}},{cruise:{active:true}},
    {cinema:{playing:true}},{replay:{playing:true}},{autoland:{film:{on:true}}},{atlas:{box:{open:true}}},{cityGuard:{hit:true}}])
    assert(!switchesVisible({...ctx,...block}));
});

test('mouse, touch, pointer travel, refusal and explicit restoration in the cockpit strip',
  {skip:!process.env.QUICK07_DOM},async()=>{
    const {chromium}=createRequire(new URL('../../qa/package.json',import.meta.url))('playwright');
    const {build}=createRequire(new URL('../../package.json',import.meta.url))('esbuild');
    // Exercise the real demo toggle and handback without creating the game,
    // initializing a renderer or changing any saved control settings.
    const bundle=await build({
      stdin:{contents:"export {quick07} from './quick07.js'; export {direct07} from './direct07.js';",
        resolveDir:fileURLToPath(new URL('../src/',import.meta.url))},
      plugins:[{name:'isolated-views',setup(api){
        api.onResolve({filter:/^\.\/(?:fd-view|hands-view|guard-view|direct-panel07)\.js$/},
          arg=>({path:arg.path,namespace:'views'}));
        api.onLoad({filter:/.*/,namespace:'views'},()=>({
          contents:'export const fd={},hands={},guard={}; export class DirectPanel {}',
        }));
      }}],write:false,bundle:true,format:'iife',globalName:'testSwitches'});
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
    try{
      const load=async(width,height,touch=false)=>{
        const p=await browser.newPage({viewport:{width,height},hasTouch:touch});
        p.setDefaultTimeout(2500);
        await p.setContent('<style>body{margin:0;background:linear-gradient(130deg,#132739,#4b88bb)}#hud{position:fixed;inset:0;pointer-events:none}</style><div id="hud"><div id="say"></div><div id="buttons"></div></div>');
        await p.addScriptTag({content:bundle.outputFiles[0].text});
        const c=context();delete c.say;
        await p.evaluate(ctx=>{
          window.ctx=ctx;
          window.commands=[];
          ctx.say=text=>document.getElementById('say').textContent=text;
          ctx.command=c=>commands.push(c);
          ctx.direct07=testSwitches.direct07;
          ctx.direct07.active=false;
          ctx.input.pads={quiet:false,letGo(){}};
          ctx.state={warp:1};ctx.core.s.t=0;
          testSwitches.quick07.init(ctx);
          window.refresh=()=>ctx.quick07.update(ctx);
        },c);
        return p;
      };
      const p=await load(1280,720);
      const root=p.locator('#quick07'), fold=p.locator('#quick07-fold'), ap=p.locator('#quick07-crew');
      const gear=p.locator('#quick07-gear'), guard=p.locator('#quick07-guard'), law=p.locator('#quick07-hands');
      assert(!await ap.isVisible());
      await p.evaluate(()=>{ctx.direct07.active=true;refresh();});
      assert(await ap.isVisible());
      assert((await root.boundingBox()).x>=1280-92);
      assert(await gear.isDisabled());
      assert.equal(await gear.getAttribute('data-locked'),'true');
      const say=p.locator('#say');
      await gear.click({force:true});
      assert.match(await say.textContent(),/weight on wheels/);
      assert(await law.isDisabled());
      await law.click({force:true});
      assert.match(await say.textContent(),/Exit guide/);
      assert.deepEqual(await p.evaluate(()=>commands),[]);
      assert.equal(await guard.getAttribute('aria-pressed'),'true');
      await ap.click();
      assert.match(await say.textContent(),/unchanged/);
      await guard.click();
      assert.deepEqual(await p.evaluate(()=>commands),['crew','guard']);
      assert.equal(await ap.getAttribute('aria-pressed'),'false','a refused request cannot light AP');
      assert.equal(await guard.getAttribute('aria-pressed'),'true');
      await p.evaluate(()=>{
        const d=ctx.direct07;
        Object.assign(d,{ready:true,j:{phase:'launch'},hand:{gear:true,throttle:0}});
        ctx.command=c=>{
          commands.push(c);
          if(ctx.quick07.command(c,ctx) || d.command(c,ctx))return;
          if(c==='guard')ctx.core.guard.on=1-ctx.core.guard.on;
          if(c==='gear')ctx.input.hands.gear=!ctx.input.hands.gear;
        };
        ctx.command('gear');
      });
      assert(await p.evaluate(()=>ctx.direct07.ready && ctx.input.hands.gear));
      await ap.click();
      assert.equal(await ap.locator('b').textContent(),'DEMO');
      assert(await p.evaluate(()=>ctx.direct07.demo && !ctx.direct07.ready && !ctx.core.s.auto));
      await guard.click();
      assert(await p.evaluate(()=>ctx.direct07.changedGuard));
      assert.equal(await guard.locator('b').textContent(),'OFF');
      await p.evaluate(()=>{ctx.core.s.onGround=0;refresh();});
      await gear.click({force:true});
      assert.match(await say.textContent(),/demo/);
      await ap.click();
      assert.equal(await ap.locator('b').textContent(),'OFF');
      assert(await p.evaluate(()=>!ctx.direct07.demo && !ctx.direct07.follower));
      await gear.click();
      assert.equal(await gear.locator('b').textContent(),'DOWN','wait for the simulator');
      await p.evaluate(()=>{ctx.core.s.gear=0;ctx.core.m._oc_form_active=()=>2;refresh();});
      assert.equal(await gear.locator('b').textContent(),'UP');
      assert.equal(await law.locator('b').textContent(),'STAB');
      await law.click({force:true});
      assert.match(await say.textContent(),/Rolling frame/);
      assert.deepEqual(await p.evaluate(()=>commands),['crew','guard','gear','crew','guard','crew','gear']);
      const rect=await fold.boundingBox();
      await p.mouse.move(rect.x+8,rect.y+10);await p.mouse.down();
      await p.mouse.move(rect.x+28,rect.y+10);await p.mouse.up();
      assert(await ap.isVisible(),'drag leaves strip alone');
      await fold.click();
      await p.mouse.move(200,250);
      await p.mouse.move(1260,370);
      for(const name of ['clear','controls-open','walking','first','replaying','filming']){
        await p.evaluate(n=>document.body.classList.add(n),name);
        assert(!await root.isVisible(),name);
        await p.evaluate(n=>{document.body.classList.remove(n);refresh();},name);
        assert(await fold.isVisible() && !await ap.isVisible(),name);
      }
      await p.setViewportSize({width:1000,height:540});
      await p.evaluate(()=>{ctx.direct07.active=false;refresh();ctx.direct07.active=true;refresh();});
      assert(!await ap.isVisible(),'a manual fold survives route changes');
      await p.evaluate(()=>{ctx.direct07.active=false;ctx.core.m._oc_form_active=()=>0;refresh();});
      await fold.click();
      assert((await root.boundingBox()).x>=1000-70);
      assert(await ap.isVisible());
      assert(!await law.isDisabled());
      await law.click();
      assert.equal(await p.evaluate(()=>commands.at(-1)),'hands','classic mode still offers the original law command');
      await p.close();
      const phone=await load(390,844,true);
      await phone.evaluate(()=>{ctx.direct07.active=true;refresh();});
      assert(!await phone.locator('#quick07-crew').isVisible());
      await phone.locator('#quick07-fold').tap();
      assert(await phone.locator('#quick07-crew').isVisible());
      await phone.locator('#quick07-fold').tap();
      assert(!await phone.locator('#quick07-crew').isVisible());
      await phone.setViewportSize({width:640,height:320});
      await phone.evaluate(()=>document.getElementById('hud').insertAdjacentHTML('beforeend','<button id="sound-invite">Sound</button>'));
      await phone.locator('#quick07-fold').tap();
      const narrow=await phone.locator('#quick07').boundingBox();
      assert(narrow.y+narrow.height<320-12-152);
      assert(narrow.x+narrow.width<=640-144);
      for(const id of ['crew','guard','hands','gear']){
        const b=await phone.locator('#quick07-'+id).boundingBox();
        assert(b.width>=44 && b.height>=44 && b.y+b.height<=narrow.y+narrow.height);
      }
      await phone.close();
    }finally{await browser.close();}
  });
