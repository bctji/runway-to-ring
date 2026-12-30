// Storage invariants. No browser, existing IndexedDB profile or network required.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vault31} from '../src/vault31.js';

const flight=(id='dfw-01',extra={})=>({
  v:31,id,title:'Puente · 过站',flight:'01-17C',kind:'original',parent:null,first:12,last:798,
  data:{states:new Float64Array([-Infinity,NaN,35]),inputs:new Map([[1,undefined]])},...extra
});
const child=(id,source,extra={})=>flight(id,{kind:'pilot',parent:source.id,parentSerial:source.serial,first:17,fork:17,...extra});
const expect=async(p,code)=>assert.rejects(p,e=>e?.code===code&&e?.message===code);
const local=options=>new Vault31({indexedDB:null,...options});

test('31 history snapshots a submitted flight immediately and recovers native numbers, aliases and maps',async()=>{
  const db=local(),before=flight();
  before.data.other=before.data.states.subarray(1);
  const pending=db.put(before);
  before.data.states[2]=999;before.title='another name';
  const saved=await pending;
  assert(db.temporary);assert.equal(db.issue,'temporary');
  assert.equal(saved.title,'Puente · 过站');assert.equal(saved.serial,1);
  saved.data.states[2]=444;
  const [row]=await db.list();assert(!Object.hasOwn(row,'data'));assert.equal(row.bytes,saved.bytes);
  row.title='stale list';
  const after=await db.get(saved.id);
  assert.equal(after.data.states[0],-Infinity);
  assert(Number.isNaN(after.data.states[1]));assert.equal(after.data.other[1],35);
  assert.equal(after.data.states.buffer,after.data.other.buffer);
  assert(after.data.inputs.has(1)&&after.data.inputs.get(1)===undefined);
  assert.equal(after.title,saved.title);
  after.data.states[2]=0;assert.equal((await db.get(saved.id)).data.states[2],35)
});

test('a second writer, a stale delete and an expired revision cannot overwrite a newer flight',async()=>{
  const db=local(),a=await db.put(flight());
  const attempts=await Promise.allSettled([db.put({...a,last:801},a.serial),db.put({...a,last:802},a.serial)]);
  assert.deepEqual(attempts.map(x=>x.status),['fulfilled','rejected']);
  assert.equal(attempts[1].reason.code,'changed');
  const b=await db.get(a.id);assert.equal(b.last,801);assert.equal(b.created,a.created);assert(b.updated>a.updated);
  await expect(db.remove(a.id,a.serial),'changed');
  await expect(db.put(flight(a.id)),'changed');
  await expect(db.put({...b,last:200},b.serial),'invalid');
  assert.equal(await db.remove(b.id,b.serial),true);assert.equal(await db.get(a.id),null);
  const c=await db.put(flight(a.id));assert(c.serial>b.serial);
  await expect(db.put(b,b.serial),'changed');await expect(db.remove(a.id,a.serial),'changed');
  assert.deepEqual(await db.get(a.id),c)
});

test('an alternate can grow and fork while its ancestors stay immutable',async()=>{
  const db=local(),a=await db.put(flight());
  await expect(db.put(child('too-early',a,{first:1,fork:1})),'invalid');
  await expect(db.put(child('too-late',a,{last:809,fork:801})),'invalid');
  await expect(db.put(child('stale',a,{parentSerial:a.serial+1})),'changed');
  const b=await db.put(child('practice',a)),c=await db.put({...b,last:1045},b.serial);
  const d=await db.put(child('try-guard',c,{first:811,last:900,fork:811,kind:'guard'}));
  await expect(db.remove(a.id,a.serial),'children');await expect(db.put({...c,last:1070},c.serial),'children');
  await expect(db.remove(c.id,c.serial),'children');
  assert.deepEqual((await db.list()).map(x=>[x.id,x.children]),[[d.id,0],[c.id,1],[a.id,1]]);
  await db.remove(d.id,d.serial);await db.remove(c.id,c.serial);
  assert.deepEqual(await db.get(a.id),a)
});

test('invalid keys, shape and non-cloneable data cannot enter the index',async()=>{
  const db=local();
  for(const patch of [{id:''},{id:'x'.repeat(129)},{title:'a\nb'},{title:''},{first:12.1},{last:5},
    {flight:123},{first:-1},{kind:'rocket'},{parent:'unknown'},{data:()=>false},{kind:'pilot',parent:'dfw-01',fork:17}]){
    await expect(db.put(flight('dfw-01',patch)),'invalid')
  }
  await expect(db.get(''),'invalid');await expect(db.remove('valid',0),'invalid');assert.deepEqual(await db.list(),[]);
  db.close();await expect(db.list(),'offline')
});

test('quota, long names, oversized buffers and partial saves never evict a valid recording',async()=>{
  const db=local({limits:{rows:2,bytes:512}}),a=await db.put(flight());
  const large=new Uint8Array(1024);
  await expect(db.put(flight('test',{data:{view:large.subarray(512,513)}})),'quota');
  await expect(db.put({...a,data:{bad:large}},a.serial),'quota');assert.deepEqual(await db.get(a.id),a);
  const b=await db.put(flight('second'));await expect(db.put(flight('extra')),'quota');
  assert.deepEqual(await db.get(b.id),b);
  db.memory.get(a.id).data.states=new Float64Array(1);
  await expect(db.get(a.id),'invalid');assert.deepEqual(await db.get(b.id),b);
  await db.remove(a.id,a.serial);assert.equal((await db.list()).length,1);
  db.book.rows[0].serial++;await expect(db.get(b.id),'invalid')
});

test('an opening quota failure does not silently start a second empty library',async()=>{
  const db=new Vault31({indexedDB:{open(){throw new DOMException('out of space','QuotaExceededError')}}});
  await db.ready;assert.equal(db.issue,'quota');assert(!db.temporary);await expect(db.put(flight()),'quota')
});
