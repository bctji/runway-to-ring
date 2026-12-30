// Web 31 local history. The 08 recorder and 28 album have separate stores.
// Read/compare/write the revision and payload in ONE serializable transaction.
// Nothing is evicted on a failed save, including the previous revision. MIT.
export const limits31=Object.freeze({rows:48,bytes:256*1024*1024,metadata:128*1024});
const database='RunwayToRing-Flights-31',table='history',catalog='@catalog';
const key=id=>'flight/'+id;
const empty=()=>({schema:31,sequence:0,rows:[]});
const fault=code=>Object.assign(Error(code),{code});
const fail=code=>{throw fault(code)};
const code=e=>e?.name==='QuotaExceededError'?'quota':e?.name==='DataCloneError'?'invalid':
  typeof e?.code==='string'?e.code:'offline';
const number=x=>Number.isSafeInteger(x)&&x>=0;
const text=(x,max=128)=>typeof x==='string'&&x.length>0&&x.length<=max&&x.trim()!==''&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(x);
const duplicate=x=>{
 try{return structuredClone(x)}catch{fail('invalid')}
};

// Estimate structured-clone space, counting each backing buffer once even
// when several views share it. Actual browser quota is enforced at commit.
function weight(data,limit){
 const seen=new Set();
 let bytes=0;
 const add=n=>{bytes+=n;if(bytes>limit)fail('quota')};
 function visit(x,depth){
   if(depth>128)fail('invalid');
   if(typeof x==='string'){add(8+x.length*2);return}
   if(x===null||typeof x!=='object'){add(8);return}
   if(seen.has(x)){add(8);return}
   seen.add(x);add(24);
   if(x instanceof ArrayBuffer){add(x.byteLength);return}
   if(ArrayBuffer.isView(x)){visit(x.buffer,depth+1);return}
   if(typeof Blob!=='undefined'&&x instanceof Blob){add(x.size);return}
   if(x instanceof Date)return;
   if(x instanceof Map){for(const [k,v] of x){visit(k,depth+1);visit(v,depth+1)}return}
   if(x instanceof Set){for(const v of x)visit(v,depth+1);return}
   if(Array.isArray(x)){
     if(x.length>limit/8)fail('quota');
     for(const v of x)visit(v,depth+1);
     return
   }
   if(Object.getPrototypeOf(x)!==Object.prototype&&Object.getPrototypeOf(x)!==null)fail('invalid');
   for(const k of Object.keys(x)){add(8+k.length*2);visit(x[k],depth+1)}
 }
 visit(data,0);return bytes
}

function shape(x){
 if(!x||!text(x.id)||!text(x.flight)||!text(x.title,160)||!number(x.first)||!number(x.last)||x.first>x.last||
   !['original','pilot','crew','guard'].includes(x.kind))fail('invalid');
 if(x.kind==='original'){
   if(x.parent!=null||x.fork!=null&&!number(x.fork))fail('invalid')
 }else if(!text(x.parent)||x.parent===x.id||!number(x.fork)||x.fork<x.first||x.fork>x.last)fail('invalid')
}
function verify(book){
 if(!book||book.schema!==31||!number(book.sequence)||!Array.isArray(book.rows)||book.rows.length>limits31.rows)fail('invalid');
 const rows=new Map(),serials=new Set();
 for(const row of book.rows){
   shape(row);
   if(rows.has(row.id)||!number(row.serial)||!row.serial||row.serial>book.sequence||serials.has(row.serial)||
     !number(row.created)||!number(row.updated)||row.updated<row.created||!number(row.bytes)||!row.bytes||
     row.bytes>limits31.bytes||Object.hasOwn(row,'data'))fail('invalid');
   rows.set(row.id,row);serials.add(row.serial)
 }
 for(const row of book.rows)if(row.parent!=null){
   const parent=rows.get(row.parent);
   // Parents cease to be writable once a descendant exists. Their
   // revision must precede that child's, which also rules out cycles.
   if(!parent||parent.serial>=row.serial||row.fork<parent.first||row.fork>parent.last)fail('invalid')
 }
 return book
}

function prepare(book,cmd,limits){
 const {id,expect,meta,bytes}=cmd,prior=book.rows.find(x=>x.id===id);
 if((prior?.serial??0)!==expect)fail('changed');
 if(book.rows.some(x=>x.parent===id))fail('children');
 const others=book.rows.filter(x=>x.id!==id);
 if(cmd.op==='remove'){
   if(!prior)fail('changed');
   return {book:{...book,rows:others},value:true}
 }
 if(prior&&(['kind','flight','parent','first','fork'].some(k=>prior[k]!==meta[k])||meta.last<prior.last))fail('invalid');
 if(meta.parent!=null){
   const source=others.find(x=>x.id===meta.parent);
   if(!source||meta.parentSerial!=null&&source.serial!==meta.parentSerial)fail('changed');
   if(meta.fork<source.first||meta.fork>source.last)fail('invalid')
 }
 if(others.length>=limits.rows||others.reduce((sum,x)=>sum+x.bytes,bytes)>limits.bytes)fail('quota');
 const serial=book.sequence+1;
 if(!number(serial))fail('invalid');
 const updated=Math.max(Date.now(),...book.rows.map(x=>x.updated+1));
 const row={...meta,created:prior?.created??updated,updated,serial,bytes};
 return {book:{schema:31,sequence:serial,rows:[row,...others]},payload:{id,serial,data:cmd.data},value:{...row,data:cmd.data}}
}

function read(book,cmd,payload){
 if(cmd.op==='list')return book.rows.map(x=>({...x,children:book.rows.filter(y=>y.parent===x.id).length}));
 const row=book.rows.find(x=>x.id===cmd.id);
 if(!row&&payload===undefined)return null;
 if(!row||!payload||payload.id!==cmd.id||payload.serial!==row.serial||payload.data==null||
   weight(payload.data,limits31.bytes)!==row.bytes)fail('invalid');
 return {...row,data:payload.data}
}

function open(factory){
 return new Promise((resolve,reject)=>{
   const req=factory.open(database,1);
   let closed=false;
   req.onupgradeneeded=()=>req.result.createObjectStore(table);
   req.onerror=()=>reject(req.error);
   req.onblocked=()=>{closed=true;reject(fault('offline'))};
   req.onsuccess=()=>closed?req.result.close():resolve(req.result)
 })
}

function io(db,cmd,limits){
 return new Promise((resolve,reject)=>{
   const writing=cmd.op==='put'||cmd.op==='remove';
   const tx=db.transaction(table,writing?'readwrite':'readonly'),store=tx.objectStore(table);
   let result,reason;
   tx.onerror=e=>{reason??=e.target.error};
   tx.onabort=()=>reject(reason||tx.error||fault('offline'));
   tx.oncomplete=()=>resolve(result);
   const q=store.get(catalog);
   const body=cmd.op==='get'?store.get(key(cmd.id)):null;
   (body||q).onsuccess=()=>{
     try{
       const book=verify(q.result===undefined?empty():q.result);
       if(!writing){result=read(book,cmd,body?.result);return}
       const change=prepare(book,cmd,limits);
       if(cmd.op==='remove')store.delete(key(cmd.id));
       else if(cmd.expect===0)store.add(change.payload,key(cmd.id));
       else store.put(change.payload,key(cmd.id));
       store.put(change.book,catalog);
       result=change.value
     }catch(e){reason=e;tx.abort()}
   }
 })
}

export class Vault31{
 constructor({indexedDB,limits}={}){
   this.limits={...limits31};
   for(const k of ['bytes','rows'])if(number(limits?.[k]))this.limits[k]=Math.min(limits[k],limits31[k]);
   this.issue='';this.temporary=false;this.closed=false;
   this.ready=this.connect(indexedDB)
 }
 async connect(factory){
   try{
     const db=await open(factory===undefined?globalThis.indexedDB:factory);
     if(this.closed){db.close();return}
     this.db=db;
     db.onversionchange=db.onclose=()=>this.close()
   }catch(e){
     if(this.closed)return;
     if(code(e)==='quota'||e?.name==='VersionError'||e?.code==='offline'){
       this.issue=code(e);return
     }
     // Sandboxed/private contexts may refuse IDB. Announce session-only
     // before a save. Never change backends after a real write fails.
     this.temporary=true;this.memory=new Map();this.book=empty();this.issue='temporary'
   }
 }
 close(){this.closed=true;this.db?.close();this.db=null;this.issue='offline'}
 async run(cmd){
   try{
     await this.ready;
     if(this.closed||!this.temporary&&!this.db)fail(this.issue==='quota'?'quota':'offline');
     let result;
     if(!this.temporary)result=await io(this.db,cmd,this.limits);
     else if(cmd.op==='list'||cmd.op==='get')result=duplicate(read(verify(this.book),cmd,this.memory.get(cmd.id)));
     else{
       const x=prepare(verify(this.book),cmd,this.limits);
       result=duplicate(x.value);
       if(cmd.op==='remove')this.memory.delete(cmd.id);else this.memory.set(cmd.id,x.payload);
       this.book=x.book
     }
     this.issue=this.temporary?'temporary':'';
     return result
   }catch(e){this.issue=code(e);throw fault(this.issue)}
 }
 list(){return this.run({op:'list'})}
 async get(id){
   if(!text(id))fail('invalid');
   return this.run({op:'get',id})
 }
 async put(record,expectedSerial=0){
   shape(record);
   if(!number(expectedSerial)||record.data==null)fail('invalid');
   if(record.serial!=null&&record.serial!==expectedSerial)fail('changed');
   const {serial,created,updated,bytes,children,data,...fields}=record;
   weight(fields,limits31.metadata);
   const cost=weight(data,this.limits.bytes);
   // Snapshot at invocation, including before the database has opened.
   const frozen=duplicate({meta:fields,data});
   return this.run({op:'put',id:record.id,expect:expectedSerial,bytes:cost,...frozen})
 }
 async remove(id,expectedSerial){
   if(!text(id)||!number(expectedSerial)||!expectedSerial)fail('invalid');
   return this.run({op:'remove',id,expect:expectedSerial})
 }
}
