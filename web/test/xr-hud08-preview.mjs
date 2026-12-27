// Standalone texture proofs. No game, WebXR session or GPU rendering.
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'esbuild';
if(import.meta.main&&!process.env.NODE_TEST_CONTEXT){
  const root=resolve(import.meta.dirname,'../..'),out=resolve(root,'proof/xr-hud08');
  const {chromium}=createRequire(import.meta.url)(resolve(root,'qa/node_modules/playwright'));
  const result=await build({stdin:{resolveDir:import.meta.dirname,contents:`
    export {fixture08} from './xr-hud08-cases.mjs';
    export {read08,owner08} from '../src/xr-hud08.js';
    export {draw08,panel08,drawPanel08} from '../src/xr-hud08-draw.js';
  `},bundle:true,write:false,format:'iife',globalName:'VR'});
  mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-webgl','--mute-audio','--disable-background-networking']});
  try{
    const page=await browser.newPage({viewport:{width:1480,height:1024}});
    page.on('pageerror',e=>console.error(e));
    await page.setContent('<style>body{margin:0;background:#050b10}canvas{display:block}</style><canvas></canvas>');
    await page.addScriptTag({content:result.outputFiles[0].text});
    for(const stage of ['panel','ready','launch','sweep','final','demo','guard','parked']){
      await page.evaluate(stage=>{
        const {fixture08,read08,owner08,draw08,panel08,drawPanel08}=VR;
        const {ctx,xr,j,cue}=fixture08(stage==='ready'?'launch':stage==='panel'?'sweep':stage==='demo'?'final':stage);
        const c=document.querySelector('canvas'),menu=stage==='panel'||stage==='ready';
        c.width=menu?1440:1480;c.height=menu?1024:450;
        const g=c.getContext('2d');
        if(stage==='ready'){ctx.direct07.ready=true;xr.note='17C to Pad 2 · Hand flight · Choose Fly when ready.';}
        if(stage==='demo')ctx.direct07.demo=true;
        if(stage==='guard')ctx.core.guard.flying=1;
        if(stage==='parked'){j.finished=true;ctx.direct07.cue=null;ctx.core.deck.tdOff=.37;}
        if(menu){
          xr.menu=true;
          drawPanel08(g,panel08(ctx,xr,'',owner08(ctx),ctx.blackbox.summary()),stage==='ready'?[0]:[5]);
        }else draw08(g,read08(ctx,xr));
      },stage);
      await page.locator('canvas').screenshot({path:resolve(out,stage+'.png')});
      console.log('Synthetic texture',stage);
    }
  } finally {await browser.close();}
}
