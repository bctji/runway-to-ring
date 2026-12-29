// Locale state, tab precedence, action wording, typed values and catalogue completeness.
import test from 'node:test';
import assert from 'node:assert/strict';
import {languages,chooseLanguage,resolveLanguage,setLocale,onChange,setStyle,locale,style,t,bookURL,revision} from '../src/i18n/index.js';
import {desktop20} from '../src/i18n/desktop20.js';
import {flight20,terms20} from '../src/i18n/flight20.js';
import {approach20} from '../src/i18n/approach20.js';
import {recorder20} from '../src/i18n/recorder20.js';
import {walking20} from '../src/i18n/walking20.js';
import {xr20} from '../src/i18n/xr20.js';
test.afterEach(()=>{setLocale('en');setStyle('aviation');});
test('language links take precedence, respect scripts, and do not invent a language',()=>{
  assert.deepEqual(Object.keys(languages),['en','zh-Hans','es']);
  assert.equal(chooseLanguage('?lang=es-MX&vr','zh-Hans',['en']),'es');
  assert.equal(chooseLanguage('?vr&lang=zh-Hans-TW',null,['es']),'zh-Hans');
  assert.equal(chooseLanguage('?lang=zh-Hant-CN',null,['zh-HK','es-AR']),'es');
  assert.equal(chooseLanguage('?lang=fr','zh-SG',['en']),'zh-Hans');
  assert.equal(chooseLanguage('?lang=en&lang=zh','es',['zh']),'es');
  assert.equal(chooseLanguage('?vr',null,['zh-TW','zh-MO','ja']),'en');
  assert.equal(chooseLanguage('?vr',null,['zh']),'zh-Hans');
  for(const raw of ['zh-Hant','broken//','zh-TW','<b>','constructor','__proto__','',null,42])assert.equal(resolveLanguage(raw),null);
  for(const key of Object.keys(languages))assert.match(bookURL(key),new RegExp('web-24/Runway-to-Ring-Quest-3-Master-Pilots-Handbook-24'+languages[key].suffix+'\\.pdf$'));
});
test('preference storage failure is harmless, and a link never rewrites unrelated flags',async()=>{
  const prev=Object.getOwnPropertyDescriptor(globalThis,'window');
  let saved='es',hits=[];
  globalThis.window={document:{documentElement:{}},navigator:{languages:['zh-CN']},
    localStorage:{getItem(k){return k.endsWith('language.v1')?saved:null;},setItem(){throw Error('blocked')},removeItem(){throw Error('blocked')}},
    location:{href:'https://example.test/mount/?vr&lang=en&date=12%3A30&spot=dallas#x',search:'?vr&lang=en&date=12%3A30&spot=dallas'},
    history:{replaceState(_,title,url){hits.push(url)}}};
  try{
    const r=await import('../src/i18n/registry.js?test-dom20');
    assert.equal(r.locale(),'en');assert.equal(saved,'es');assert.deepEqual(hits,[]);
    r.setLocale('zh-Hans');assert.equal(hits[0],'https://example.test/mount/?vr&date=12%3A30&spot=dallas#x');
    assert.equal(r.locale(),'zh-Hans');r.setLocale('es');r.useBrowserLanguage();assert.equal(r.locale(),'zh-Hans');
  }finally{if(prev)Object.defineProperty(globalThis,'window',prev);else delete globalThis.window;}
});
test('display changes invalidate presentation only, including a compact cockpit',()=>{
  const n=revision(),seen=[];const off=onChange(()=>seen.push([locale(),style()]));
  try{
    setLocale('es-ES');setLocale('es');setLocale('bad tag');setStyle('unknown');
    setStyle('native');setStyle('bilingual');setLocale('zh-CN');
    assert.equal(revision(),n+4);assert.equal(seen.length,4);
    assert.equal(t('LIFT','walk'),'电梯');assert.equal(t('LIFT','flight'),'升力');
    assert.notEqual(t('Gear down requested'),t('Locked'));
  }finally{off();}
});
test('every catalogue row has two translations, unique keys and matching parameter counts',()=>{
  for(const rows of [desktop20,flight20,approach20,recorder20,walking20,xr20,terms20]){
    const keys=new Set();
    for(const [a,cn,es] of rows){
      for(const str of [a,cn,es])assert.ok(typeof str==='string'&&str.trim()&&!str.includes('\uFFFD'),a);
      assert(!keys.has(a),a);keys.add(a);
      assert.doesNotMatch(es,/[\u4e00-\u9fff]/);
      assert.equal(cn.split('§').length,a.split('§').length,a);
      assert.equal(es.split('§').length,a.split('§').length,a);
    }
  }
});
test('flight, service and lunar cues preserve the actual observed values in both languages',()=>{
  for(const message of ['Pull 25% · Hold through liftoff','60% power · rotate at 95 m/s','Cut in ~12.8 s at this power',
    'Press 6 · arm Deck hold','Crew controls active','Guard recovery · Guidance suspended','Power transfer','Gear in transit','T1 unavailable · check the spaceport',
    'Load 26.32 t more before departure','30.00 t target','14.00 t load','Moon 100.0 km','Landed · 1990 m past threshold.',
    'Next · Injection in 05:25:42   /   Paused   /   Cockpit','No safe path to 17C · crew holding','Fully unknown 37.2 m/s']){
    setLocale('en');assert.equal(t(message),message);
    for(const lang of ['zh-Hans','es']){
      setLocale(lang);
      for(const ctx of ['flight','xr']){
        const v=t(message,ctx);
        if(!message.includes('unknown'))assert.notEqual(v,message,lang+' '+message);
        assert.deepEqual(v.match(/\d+(?:\.\d+)?/g),message.match(/\d+(?:\.\d+)?/g),v);
        assert.doesNotMatch(v,/undefined|NaN|§|\$\d|\{n\}/);
      }
    }
  }
});
