// On-foot playback HUD checks. The optional browser test uses an isolated
// CSS/input fixture with WebGL disabled. It never loads the flight page.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArrivalPanel,availableWindows,timeLabel,whereLabel} from '../src/arrival-panel.js';

test('Playback keys stay scoped and leave movement and global shortcuts alone',()=>{
  const called=[],panel={
    view:{valid:true,open:false,playing:true},interactive:()=>true,act:k=>called.push(k)
  };
  const key=(k,opts={})=>ArrivalPanel.prototype.key.call(panel,
    {key:k,preventDefault(){},stopImmediatePropagation(){},...opts});
  for(const k of ['w','a','s','d',' ','Enter','e','j','g','t'])key(k);
  key('K',{shiftKey:true});key('u',{ctrlKey:true});key('k',{repeat:true});
  assert.deepEqual(called,[]);
  key('i');panel.view.open=true;key('k');key('l');key('u');key('i');
  assert.deepEqual(called,['open','play','look','stop','fold']);
  panel.interactive=()=>false;key('i');assert.equal(called.length,5);
});

test('Offer only intervals that really precede first touchdown',()=>{
  assert.deepEqual(availableWindows(298,300),[30,60,120]);
  assert.deepEqual(availableWindows(300,300),[30,60,120,300]);
  assert.deepEqual(availableWindows(29.98,30),[]);
  assert.deepEqual(availableWindows(30,30),[30]);
  assert.deepEqual(availableWindows(60,120),[30,60]);
  assert.deepEqual(availableWindows(null,300),[]);
  assert.deepEqual(availableWindows(310,300),[]);
});
test('A directional cue never invents a location or turn',()=>{
  assert.equal(whereLabel(0,null),'');
  assert.equal(whereLabel(NaN,420),'420 m');
  assert.equal(whereLabel(-15,420),'15° left · 420 m');
  assert.equal(whereLabel(42.45,2536),'42° right · 2.54 km');
  assert.equal(whereLabel(-179.99,8),'Behind · 8 m');
  assert.equal(whereLabel(.14,0),'Ahead · 0 m');
});
test('Clock carries at minutes and keeps the precision of short recordings',()=>{
  assert.equal(timeLabel(59.99),'1:00.0');
  assert.equal(timeLabel(29.98,2),'0:29.98');
  assert.equal(timeLabel(121.25,2),'2:01.25');
  assert.equal(timeLabel(-1),'0:00.0');
  assert.equal(timeLabel(NaN),'—');
});

if(import.meta.main&&process.argv.includes('--preview')&&!process.env.NODE_TEST_CONTEXT){
  const {build}=await import('esbuild');
  const {createRequire}=await import('node:module');
  const {readFileSync,mkdirSync}=await import('node:fs');
  const {resolve}=await import('node:path');
  const root=resolve(import.meta.dirname,'../..'),out=resolve(root,'proof/arrival-panel');
  mkdirSync(out,{recursive:true});
  const {chromium}=createRequire(import.meta.url)(resolve(root,'qa/node_modules/playwright'));
  const pageHTML=readFileSync(resolve(root,'web/index.html'),'utf8');
  const hud=pageHTML.slice(pageHTML.indexOf('<canvas id="view"'),pageHTML.indexOf('<div id="first"'));
  const styles=pageHTML.slice(pageHTML.indexOf('<style>'),pageHTML.indexOf('<!--BODY-->'));
  const walkUI=readFileSync(resolve(root,'web/src/walk-view.js'),'utf8').split('const CSS = `')[1].split('`;')[0];
  const walking=walkUI.split('\n').filter(s=>!s.includes('FLIGHT_OVERLAYS')).join('\n');
  const result=await build({stdin:{resolveDir:import.meta.dirname,contents:`
    export {ArrivalPanel} from '../src/arrival-panel.js';
    export {Input} from '../src/input.js';
    export {ArrivalClock} from '../src/arrival-playback.js';
  `},bundle:true,write:false,format:'iife',globalName:'Harness'});
  const html='<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">'+styles+
    '<style>'+walking+'body.walking #throttle{display:none}#view{background:linear-gradient(165deg,#34465a,#7c98ab 33%,#6e8585 55%,#31413d)}</style>'+
    '<body class="walking">'+hud;
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-webgl','--disable-gpu','--disable-background-networking','--mute-audio']});
  try{
    for(const [width,height,touch] of [[1280,720,false],[390,844,true],[853,393,true],[320,568,true],[640,360,true],[800,540,false],[568,320,true]]){
      const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
      p.setDefaultTimeout(4000);
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      await p.setContent(html);
      await p.addScriptTag({content:result.outputFiles[0].text});
      await p.evaluate(()=>{
        const q=id=>document.getElementById(id);
        q('statusline').textContent='RING   /   THE STRIP';
        q('hint').textContent='Walk along the terraces or return to the ship';
        q('readouts').textContent='ON FOOT    1×    12:15\nDECK       68 m    0.0 m/s';
        q('ring-line').hidden=false;
        q('hud').insertAdjacentHTML('beforeend','<div id="walk-dot"></div><div id="walk-touch"><button>JUMP</button><button>USE</button><button>RUN</button><button>BALL</button></div>');
        const items=[
          {id:'a',title:'DFW to Pad 2',cause:'Parked',duration:254.88,touch:246.88},
          {id:'b',title:'Ring flight',cause:'Bookmark',duration:29.98,touch:21.22},
          {id:'c',title:'Mach 1 pass',cause:'Bookmark',duration:107,touch:null},
        ];
        const clock=window.clock=new Harness.ArrivalClock();clock.select(items[0]);
        const input=window.input=new Harness.Input(q('view'));
        const state=window.preview={visible:true,open:false,valid:true,items,notice:'',bearing:22.4,range:750};
        const calls=window.calls=[];
        const paint=window.paint=()=>window.panel.update({...state,playing:clock.playing,paused:clock.paused,
          id:clock.track?.id,title:clock.track?.title,at:clock.time,duration:clock.duration,touch:clock.touchdown,
          lead:clock.lead,mode:clock.mode});
        window.panel=new Harness.ArrivalPanel((action,val)=>{
          calls.push([action,val]);
          const wasPlaying=clock.playing;
          if(action==='open'||action==='fold')state.open=action==='open';
          if(action==='select')clock.select(items.find(item=>item.id===val));
          if(action==='play')clock.play();
          if(action==='stop')clock.stop();
          if(action==='arrival')clock.arrival(val);
          if(action==='full'){clock.mode='full';clock.cue(0);}
          if(action==='seek')clock.scrub(val);
          if(action==='again')clock.cue(clock.start);
          if(action==='pass'){clock.mode='pass';clock.cue(31);}
          if(!wasPlaying&&clock.playing&&!clock.paused&&matchMedia('(pointer:coarse)').matches&&innerWidth<innerHeight)state.open=false;
          paint();
        });
        paint();
      });
      const shot=async name=>{
        const layout=await p.evaluate(()=>{
          const root=document.querySelector('#arrival-panel'),r=root.getBoundingClientRect();
          const overlaps=[];
          for(const id of ['stick','walk-touch','buttons','ring-line','controls-strip','readouts','top']){
            const el=document.getElementById(id),b=el.getBoundingClientRect();
            if(b.width&&b.height&&Math.min(r.right,b.right)-Math.max(r.left,b.left)>1&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>1)
              overlaps.push(id);
          }
          return {coords:[r.left,r.top,r.right,r.bottom].map(Math.round),overlaps,scroll:root.scrollWidth-root.clientWidth};
        });
        console.log(width,name,JSON.stringify(layout));
        await p.screenshot({path:resolve(out,width+'-'+name+'.png')});
        const [left,top,right,bottom]=layout.coords;
        assert(left>=0&&top>=0&&right<=width&&bottom<=height,width+' '+name+' out of view');
        assert.deepEqual(layout.overlaps,[],width+' '+name+' overlap with walk HUD');
        return layout;
      };
      const doClick=async selector=>touch?p.locator(selector).tap():p.locator(selector).click();
      await shot('launcher');
      await p.evaluate(()=>{preview.valid=false;preview.notice='Walk 11 m farther from the parked ship.'+(matchMedia('(pointer:coarse)').matches?'':' Hold W to move.');paint();});
      await shot('clearance');
      assert.match(await p.locator('#arrival-open').innerText(),/11 m/);
      await p.evaluate(()=>{preview.valid=true;preview.notice='';paint();});
      await doClick('#arrival-open');
      await shot('open');
      if(width===1280){
        await p.keyboard.down('w');
        await doClick('[data-seconds="30"]');
        assert(await p.evaluate(()=>input.held.has('w')&&clock.playing));
        await p.keyboard.up('w');
        assert(!await p.evaluate(()=>input.held.has('w')));
        await p.keyboard.press('k');
        assert(await p.evaluate(()=>clock.paused));
        await p.keyboard.press('l');assert.equal(await p.evaluate(()=>calls.at(-1)[0]),'look');
        await p.keyboard.press('Shift+k');assert.equal(await p.evaluate(()=>calls.at(-1)[0]),'look');
        await p.keyboard.press('k');
        const slider=await p.locator('.ar-track').boundingBox(),x=slider.x,y=slider.y+slider.height/2;
        await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+slider.width/2,y,{steps:12});
        assert.equal(await p.evaluate(()=>calls.filter(c=>c[0]==='seek').length),0);
        await p.mouse.up();
        assert.equal(await p.evaluate(()=>calls.filter(c=>c[0]==='seek').length),1);
        assert(await p.evaluate(()=>clock.paused && Math.abs(clock.time-clock.duration/2)<1));
        await p.locator('#arrival-seek').focus();await p.keyboard.press('Home');
        assert.equal(await p.evaluate(()=>clock.time),0);
        await p.keyboard.press('ArrowRight');assert.equal(await p.evaluate(()=>clock.time),1);
        await p.keyboard.press('i');await p.keyboard.press('i');
        assert(await p.evaluate(()=>preview.open));
        await doClick('#arrival-again');
        await doClick('#arrival-back');
        assert(await p.evaluate(()=>clock.paused));await doClick('#arrival-play');
      }else await doClick('#arrival-play');
      if(touch&&width<height){
        assert.equal(await p.evaluate(()=>preview.open),false);
        await doClick('#arrival-expand');
      }
      await shot('playing');
      await doClick('#arrival-fold');
      await shot('folded');
      await doClick('#arrival-look');assert.equal(await p.evaluate(()=>calls.at(-1)[0]),'look');
      await doClick('#arrival-play');assert(await p.evaluate(()=>clock.paused));
      await doClick('#arrival-expand');
      await doClick('#arrival-select');
      if(width===1280)await shot('list');
      await doClick('[data-arrival-id="b"]');
      assert(await p.evaluate(()=>!clock.playing && preview.open && clock.track.id==='b'));
      assert.equal(await p.locator('.ar-presets [data-seconds]:visible').count(),0);
      assert(await p.locator('#arrival-full').isVisible());
      if(width===1280)await shot('short');
      await doClick('#arrival-play');
      assert(await p.evaluate(()=>clock.playing && clock.time===0));
      await p.keyboard.press('u');
      assert(!await p.evaluate(()=>clock.playing));
      if(touch&&width<height)await doClick('#arrival-open');
      await doClick('#arrival-pass');assert(await p.evaluate(()=>clock.mode==='pass'));
      await doClick('#arrival-stop');
      if(touch&&width<height)await doClick('#arrival-open');
      await doClick('#arrival-select');await doClick('[data-arrival-id="c"]');
      assert.equal(await p.locator('.ar-presets [data-seconds]:visible').count(),0);
      await doClick('#arrival-full');
      assert(await p.evaluate(()=>clock.playing&&!clock.paused&&clock.at===0&&clock.mode==='full'));
      if(touch&&width<height)await doClick('#arrival-expand');
      await doClick('#arrival-stop');
      await p.evaluate(()=>{clock.select({...preview.items[0],duration:300,touch:292});paint();});
      await doClick('#arrival-full');
      assert(await p.evaluate(()=>clock.playing&&clock.duration===300&&clock.time===0));
      if(touch&&width<height)await doClick('#arrival-expand');
      await doClick('#arrival-stop');
      await p.evaluate(()=>{preview.valid=false;preview.notice='Walk 12 m farther from the parked ship.';paint();});
      assert(await p.locator('#arrival-play').isDisabled());
      assert(await p.locator('#arrival-full').isDisabled());
      if(width===1280)await shot('blocked');
      await p.evaluate(()=>{preview.items=[];preview.notice='Land on the strip or bookmark a Ring flight first.';clock.select(null);paint();});
      assert(!await p.locator('#arrival-full').isVisible());
      if(width===1280||touch)await shot('empty');
      await doClick('#arrival-fold');
      await p.mouse.move(width*.55,height*.3);assert(!await p.evaluate(()=>preview.open));
      await p.evaluate(()=>document.body.classList.add('clear'));
      await p.keyboard.press('i');assert(!await p.evaluate(()=>preview.open));
      await p.evaluate(()=>{document.body.classList.remove('clear');panel.destroy();});
      await p.keyboard.press('i');assert(!await p.evaluate(()=>preview.open));
      assert.deepEqual(errors,[]);
      await p.close();
    }
  }finally{await b.close();}
}
