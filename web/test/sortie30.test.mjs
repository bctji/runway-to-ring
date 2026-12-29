// Boundary and observation tests. No renderer and no ambient profile writes.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {w30,keys30,clock30} from '../src/words30.js';
import {Album28} from '../src/album28.js';
import {newId28,edit28,empty28,valid28,LIMIT28,currentSource30} from '../src/shelf28.js';
import {Gallery30,photos30} from '../src/gallery30.js';
import {Memories29,badge29,verifiedPhoto29} from '../src/memories29.js';
import {District24} from '../src/district24.js';
import {HomeTrail29} from '../src/memory29-district.js';
import {Photographer30} from '../src/photo30.js';
import {PilotHost30,neutralPad30} from '../src/sortie30.js';
import {FlightPanel30,report30,status30} from '../src/sortie30-panel.js';
import {tile,tileAt} from '../src/xr-seat.js';
import {vessel,start} from './city-guard-flight.mjs';
import {SCENE} from '../src/scenes-cards.js';
import {Traffic15} from '../src/traffic15.js';
import {Alternate30} from '../src/alternate30.js';
import * as T from 'three';
const row=(name='Riviera')=>({name,id:newId28(),kind:'photo',site:'riviera',view:'pool',eye:'screen',
 created:Date.now(),bytes:31537,seconds:2,stamp:'original-flight'});
const add=(book,row)=>edit28(book,{op:'add',id:row.id,row});
function fixture(){
 const h={area:new District24(),pass:{items:[]},active:true,paused:true,tab:'album28',interrupt(){this.paused=true}};
 h.area.goto('pool');
 const c=h.ctx={s:{throttle:.25,prop:9000,gear:0,sas:5},home24:h,state:{view:1},input:{hands:{throttle:.5}},VIEWS:['chase','cockpit'],
   xr:{active:false},cityGuard:{},core:{s:{},tv:{on:0,hands:0},guard:{on:1}}};
 const p={active:null,slots:()=>[],points:()=>[],events:[],paused:true,tick:0,at:0,shot:100,status:'flying',issue:'',f:{d:{}}};
 const b={pilot:p,points:()=>[],canStart:true};
 c.ferry27={branch:b,gate:false};const a=h.album=new Album28(h);
 a.opening=false;a.library.book=empty28();
 const m=c.mem29=new Memories29(c),g=c.gallery30=new Gallery30(c);
 return {c,h,a,m,g,b,p}
}
test('Every pilot and replay label is localized. One tick is exactly .02 seconds',()=>{
 for(const key of keys30)for(const language of ['en','zh-Hans','es'])assert(w30(key,language).trim(),key);
 assert.equal(clock30(85068),'28:21.36');assert.equal(clock30(3000),'01:00.00');assert.equal(clock30(1),'00:00.02')
});
test('Hanging a pair is atomic and preserves the original index on rejection',()=>{
 const r=row(),s={...row('My pass'),pair30:{source:r.id,slot:'slotA',attempt:1,count:301}},other=row();
 let album=add(add(add(empty28(),r),s),other);
 const before=structuredClone(album);
 assert.throws(()=>edit28(album,{op:'pair30',id:s.id,source:other.id}));
 assert.deepEqual(before,album);
 album=edit28(album,{op:'pair30',id:s.id,source:r.id});
 assert.deepEqual(album.walls,{homestead:r.id,riviera:s.id});assert.ok(valid28(album));
 const only=edit28(album,{op:'remove',id:s.id});
 assert.equal(only.walls.homestead,r.id);assert.equal(only.walls.riviera,'');
 assert.equal(only.rows.find(x=>x.id===r.id).name,r.name)
});
test('Extending a pass requires the actual source, same pilot slot and monotonic sample count',()=>{
 const r=row(),s={...row(),pair30:{source:r.id,slot:'one',attempt:1,count:300}},a=add(add(empty28(),r),s);
 const q={op:'place30',source:r.id,id:s.id,slot:'one',memory:{},badge:{kind:'district'},count:310};
 for(const diff of [{count:250},{slot:'two'},{source:'moved'},{memory:null},{badge:{kind:'world'}}])
   assert.throws(()=>edit28(a,{...q,...diff}));
 const next=edit28(a,q);
 assert.equal(next.rows[0].pair30.count,310);
 assert.equal(next.rows[0].bytes,s.bytes);assert.equal(a.rows[0].pair30.count,300)
});
test('A paired photograph never links to another flight, even with the correct home and the same title',()=>{
 const {a}=fixture(),r=row(),s={...row(),stamp:'other',pair30:{source:r.id}};
 a.library.book=add(add(empty28(),r),s);assert.equal(photos30(a,s),null);
 s.stamp=r.stamp;a.library.book=add(add(empty28(),r),s);
 assert.deepEqual(photos30(a,s),[r,s]);
 a.library.book=edit28(a.book,{op:'remove',id:r.id});
 assert.equal(photos30(a,s),null)
});
test('A retry before the recording window cannot inherit a later exposure',()=>{
 const {c,p}=fixture(),r=row();r.branch={shot:81000};
 const q=new Photographer30(c,{row:r,card:{image:{}}});
 Object.assign(q,{slot:'flight',attempt:1,alt:{id:'photo'},recorder:{ready:true},saved:true,frames:500});
 p.active={id:'flight'};p.attempt=2;p.tick=809;
 q.sample(p);assert.equal(q.recorder,null);assert.equal(q.frames,0);assert.equal(q.saved,false);assert.equal(q.alt,null)
});
test('Only an eligible photo shows pilot launch and selecting the pilot leaves the visitor options intact',()=>{
 const {a,m,g,b,p}=fixture(),r=row();r.branch={shot:85068};r.memory={kind:'district'};
 a.library.book=add(empty28(),r);
 p.points=b.points=()=>['near','prior','launch','orbit','rendezvous','shutter'].map((key,i)=>({key,tick:i?i:84550}));
 m.show('info');
 const fields=()=>({buttons:Array.from({length:11},()=>({})).concat([{id:'m29-branch'}])});
 const menu=g.menu(fields());assert.ok(menu.buttons.some(q=>q.id==='p30-pilot')&&menu.buttons.some(q=>q.id==='m29-branch'));
 g.command('p30-pilot');const choices=g.menu(fields());
 assert.equal(choices.buttons.length,17);assert.equal(choices.buttons.filter(x=>x.id?.startsWith('p30-at-')).length,6);
 assert.equal(choices.buttons.find(x=>x.id==='p30-start').info,'T+28:11.00');
 g.command('p30-at-shutter');assert.equal(g.points[g.choice].key,'shutter');
 g.command('p30-type');g.custom(' \u202eUnsafe');assert.equal(g.issue,'badName');
 g.custom('  Another afternoon ');assert.equal(g.title,'Another afternoon');
 g.command('p30-back');assert.equal(m.page,'info')
});
test('Transport changes only the viewer. A missing flying camera can be skipped',()=>{
 const {m,g}=fixture();
 const scene={camera30:'gateway',source30:'pilot',duration:6,mark:4,valid30:true,angle30(k){if(k==='photo'){this.camera30=k;return true}return false},
   compare30(k){this.source30=k;return true}};
 const v=m.viewer={scene,then:true,at:4,playing:true};
 g.command('p30-source');assert.equal(scene.source30,'both');g.command('p30-camera');assert.equal(scene.camera30,'photo');
 g.command('p30-prev');assert.equal(v.at,3.98);assert.equal(v.playing,false);g.command('p30-next');assert.equal(v.at,4);
 g.command('p30-speed');assert.equal(v.rate30,.5);g.command('p30-speed');assert.equal(v.rate30,.25);
 g.command('p30-again');assert.equal(v.at,0);g.command('p30-prev');assert.equal(v.at,0)
});
test('All three immersive pilot pages use distinct hit areas and leave a way back',()=>{
 const {p,c}=fixture();
 p.active={name:'Second pass'};p.canRetry=true;p.tick=7000;p.remaining=90000;p.retryGuard=()=>{};
 c.xr.active=true;
 const host={p,c,rate:1,preview:{},camera:{available:true,inFrame:true},note:''};
 const panel=Object.create(FlightPanel30.prototype);panel.host=host;
 for(const page of ['seat','recover','results','retry']){
   host.page=page;
   const actions=panel.tiles(),ids=new Set();
   for(const [i,q]of actions){
     const b=tile(i);assert.equal(tileAt(b.x+b.w/2,b.y+b.h/2),i);assert(q.id&&q.label,q.id);
     assert(!ids.has(q.id));ids.add(q.id)
   }
   if(page!=='retry'){assert.equal(actions.get(27).id,'return');assert.equal(actions.get(28).id,'compare');assert.equal(actions.get(0).id,'fly')}
   else assert(ids.has('cancel'))
 }
});
test('Cold handoffs use compositor time without suppressing a subsequent real tracking loss',()=>{
 const {c}=fixture(),h=Object.create(PilotHost30.prototype);
 h.c=c;c.xr.active=true;c.now=1825000;c.state.last=219;
 h.alignClock();assert.equal(c.state.last,c.now);
 c.xr.active=false;c.state.last=120;h.alignClock();assert.equal(c.state.last,120)
});
test('A photo interruption cannot overwrite the source or claim a successful hit',async()=>{
 const {c,a,p}=fixture(),r=row();r.branch={shot:100,sum:1513};a.library.book=add(empty28(),r);
 const q=new Photographer30(c,{row:r,card:{image:{}}});
 p.active={id:'pilot',photo:r.id};p.attempt=1;p.savedAt=0;p.ready=true;p.owns=()=>true;
 Object.assign(q,{slot:'pilot',attempt:1,recorder:{ready:true,sampleCount:1,expose(){throw Error('capture')}}});
 assert.equal(await q.save(p),false);assert.equal(q.available,undefined);assert.equal(q.error,'shotFail');
 assert.deepEqual(a.book.rows,[r])
});
test('Replaying from a full shelf fails without evicting any favorites or mounted photos',async()=>{
 const {c,a,p}=fixture(),r=row();r.branch={shot:100,sum:1513};a.library.book=add(empty28(),r);
 while(a.photos.length<LIMIT28.photo)a.library.book=add(a.book,row());
 const q=new Photographer30(c,{row:r,card:{image:{}}});
 p.active={id:'pilot'};p.attempt=1;
 Object.assign(q,{slot:'pilot',attempt:1,recorder:{ready:true,sampleCount:301}});
 assert.equal(await q.save(p),false);assert.equal(q.error,'room');assert.equal(a.photos.length,LIMIT28.photo)
});
test('A delayed JPEG cannot be committed after a slot or its source changed in another tab',()=>{
 const src={...row(),branch:{sum:45,shot:600}},alt={...row(),pair30:{slot:'slot1',attempt:1,source:src.id,tick:600}};
 const first=add(empty28(),src);
 let owned=true;
 const cmd={op:'add',row:alt,link:{source:src.id,owner:()=>owned,tick:600,signature:45,stamp:src.stamp},
   memory:{alternate30:{id:alt.id,source:src.id,shot:600}}};
 assert(currentSource30(first,cmd));
 assert(!currentSource30(empty28(),cmd));
 const other=structuredClone(first);other.rows[0].stamp='later';
 assert(!currentSource30(other,cmd));other.rows[0].stamp=src.stamp;other.rows[0].branch.sum++;
 assert(!currentSource30(other,cmd));
 const both=add(first,alt);
 assert(currentSource30(both,{...cmd,op:'place30',id:alt.id}));
 owned=false;assert(!currentSource30(first,cmd));
 assert(!currentSource30(both,{...cmd,op:'place30',id:alt.id}))
});
test('No publication when a pilot loses the save during JPEG encoding',async()=>{
 const {c,a,p}=fixture(),r=row();r.branch={shot:100,sum:222};a.library.book=add(empty28(),r);
 const campaign=new Photographer30(c,{row:r,card:{image:{}}});
 let ok=true,requests=0,writes=0;
 p.active={id:'zpilot',photo:r.id};p.attempt=1;p.tick=p.savedAt=101;p.ready=true;p.owns=()=>ok;
 Object.assign(campaign,{slot:p.active.id,attempt:1,recorder:{ready:true,sampleCount:300,
   async expose(){requests++;ok=false;return {memory:{},blob:{size:100}}}}});
 a.commit=()=>{writes++};a.refresh=async()=>{};
 assert.equal(await campaign.save(p),false);assert.equal(campaign.error,'changed');
 assert.equal(requests,1);assert.equal(writes,0)
});
test('A dual frame is explicitly chosen, preserves single print ownership and clears when either picture moves',()=>{
 const first=row(),second={...row(),pair30:{source:first.id}},a=add(add(empty28(),first),second);
 const q={op:'pair30',id:second.id,source:first.id};
 assert.equal(edit28(a,q).duet30,undefined);
 const b=edit28(a,{...q,together:true});
 assert.deepEqual(b.duet30,{main:first.id,second:second.id});
 const c=edit28(b,{op:'remove',id:second.id});
 assert.equal(c.duet30,undefined);assert.equal(c.walls.homestead,first.id);
 assert.ok(valid28(b)&&valid28(c))
});
test('A fresh mapped stick sample must be centered before a desktop handoff',()=>{
 let held=1,armed=0;
 const input={pads:{read(list,dt,lever){assert.equal(dt,0);assert.equal(lever,null);return {roll:held}},letGo(){armed++}}};
 assert.equal(neutralPad30(input,[]),false);held=0;assert.equal(neutralPad30(input,[]),true);assert.equal(armed,2)
});
test('A later attempt does not replace the pilot photo on the paired wall',()=>{
 const {a}=fixture(),r=row(),first={...row(),pair30:{source:r.id}},last={...row(),pair30:{source:r.id}};
 const b=edit28(add(add(empty28(),r),first),{op:'pair30',id:first.id,source:r.id,together:true});
 a.library.book=add(b,last);
 assert.equal(photos30(a,r)[1].id,first.id);
 assert.equal(photos30(a,last)[1].id,last.id)
});
test('Opening a saved branch from a wall leaves the original computer program untouched',()=>{
 const {h,m}=fixture();
 m.pc=true;h.area.goto('suite');
 m.command('resume');
 assert(!m.pc&&!h.area.pc);
 h.area.goto('pc');h.area.focus='walk';m.pc=true;
 m.command('resume');
 assert(h.area.pc);assert(!m.pc)
});
import {Ripple27} from '../src/beacon27-water.js';
test('A historical aircraft and a live arrival share one pristine pool shader, including out-of-order cleanup',()=>{
 for(const first of ['live','replay']){
   const material=new T.ShaderMaterial({defines:{FREE_SURFACE:1},fragmentShader:'void main(){ vec3 reflected=panorama24(R,undulation); }'});
   const surface={material},room={children:[surface]},live=new Ripple27(),replay=new Ripple27(),camera=new Ripple27();
   live.bind(room,{});const primary=surface.material;
   replay.bind(room,{});const secondary=surface.material;
   camera.bind(room,{});
   for(const entry of [live,replay,camera]){
     const gl=entry.overlay.fragmentShader;
     assert.equal((gl.match(/uniform vec4 target27;/g)||[]).length,1);
     assert.equal((gl.match(/vec3 o27=/g)||[]).length,1);
     assert.equal(entry.original,material)
   }
   camera.release();assert.equal(surface.material,secondary);
   if(first==='live'){live.release();assert.equal(surface.material,secondary);replay.release()}
   else{replay.release();assert.equal(surface.material,primary);live.release()}
   assert.equal(surface.material,material);
   assert.equal(material.fragmentShader.includes('target27'),false);material.dispose()
 }
});
test('Pilot and crew exposure times match on the 50 Hz clock across arithmetic roundoff',()=>{
 const tick=85068,origin={...row(),seconds:tick*.02};
 const alt={...row(),seconds:tick/50,pair30:{source:origin.id,tick}};
 assert.notEqual(origin.seconds,alt.seconds);
 const b=add(add(empty28(),origin),alt);
 const cmd={op:'pair30',source:origin.id,id:alt.id,together:true};
 assert.equal(edit28(b,cmd).duet30.second,alt.id);
 b.rows[0].seconds+=.02;
 assert.throws(()=>edit28(b,cmd),/invalid/)
});
