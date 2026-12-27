// Run with node.exe --test web/test/box-review08.test.mjs. MIT.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Script,runInNewContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
import {reviewHTML} from '../src/box-review08.js';
import {fixture,marker} from './box-review08-fixture.mjs';

function unpack(html){
  const match=html.match(/<script type="application\/json" id="recording">([\s\S]*?)<\/script>/);
  assert(match,'recording is present');
  return JSON.parse(match[1]);
}

test('portable file carries every 50 Hz observation in the five-minute buffer',()=>{
  const clip=fixture(15001),html=reviewHTML(clip),copy=unpack(html);
  assert.deepEqual(copy.fields,clip.fields);
  assert.deepEqual(copy.rows,clip.rows);
  assert.deepEqual(copy.events,clip.events);
  assert.equal(copy.rows.length,15001);
  const tick=copy.fields.indexOf('tick');
  assert.equal((copy.rows.at(-1)[tick]-copy.rows[0][tick])/copy.hz,300);
  assert.equal(copy.privateKey,undefined);
  assert.equal(html.includes(clip.privateKey),false);
});
test('no mutation, no injected element, no requests and no parent or storage dependency',()=>{
  const clip=fixture(1502);
  clip.fields.push(marker);
  for(const row of clip.rows){row.push(null);Object.freeze(row);}
  Object.freeze(clip.rows);Object.freeze(clip.events);Object.freeze(clip);
  const html=reviewHTML(clip);
  assert.equal(reviewHTML(clip),html);
  assert.equal(unpack(html).title,clip.title);
  assert(!html.includes('<img')&&!html.includes(marker));
  assert.equal([...html.matchAll(/<script[ >]/g)].length,2);
  assert.equal([...html.matchAll(/<\/script>/g)].length,2);
  assert.match(html,/connect-src 'none'/);
  const script=html.split('<script>')[1].split('</script>')[0];
  new Script(script);
  assert.doesNotMatch(script,/innerHTML|postMessage|window\.parent|\bfetch\(|localStorage|indexedDB|XMLHttpRequest/);
});
test('single tick and missing channels stay explicit, invalid tick order fails',()=>{
  const clip=fixture(1);
  clip.rows[0][clip.fields.indexOf('g')]=null;
  assert.deepEqual(unpack(reviewHTML(clip)).rows,clip.rows);
  assert.throws(()=>reviewHTML({...clip,rows:[]}));
  assert.throws(()=>reviewHTML({...clip,rows:[...clip.rows,...clip.rows]}));
  assert.throws(()=>reviewHTML({...clip,version:2}));
  assert.throws(()=>reviewHTML({...clip,fields:[...clip.fields,'tick']}));
});
test('report survives in-memory minification and page script escaping',async t=>{
  let build;
  try {({build}=await import('esbuild'));}
  catch {t.skip('esbuild unavailable');return;}
  const output=await build({entryPoints:[fileURLToPath(new URL('../src/box-review08.js',import.meta.url))],
    bundle:true,minify:true,format:'iife',globalName:'Review',write:false});
  const source=output.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
  const clip=fixture(3);
  const html=runInNewContext(source+'; Review.reviewHTML(clip)',{clip});
  assert.deepEqual(unpack(html).rows,clip.rows);
  assert.equal([...html.matchAll(/<\/script>/g)].length,2);
  new Script(html.split('<script>')[1].split('</script>')[0]);
});
