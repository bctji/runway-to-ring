// A separate database means Black Box rotation cannot evict a favorite.
// All metadata and payload changes share one IndexedDB transaction.
export const LIMIT28=Object.freeze({photo:12,film:4});
export const rooms28=['homestead','riviera'];
export const empty28=()=>({v:1,serial:0,rows:[],walls:{homestead:'',riviera:''}});
const dbname='RunwayToRing-Albums-28',table='library';
const safeName=name=>typeof name==='string'&&name.length>0&&name.length<=48&&!/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(name);
const fail=why=>{throw Error(why)};
export const newId28=()=>globalThis.crypto?.randomUUID?.()??('p-'+Date.now().toString(36)+'-'+Math.floor(Math.random()*1e14).toString(36));
export function valid28(book){
  if(!book||book.v!==1||!Number.isSafeInteger(book.serial)||book.serial<0||!book.walls||
     !Array.isArray(book.rows)||book.rows.length>16)return false;
  const ids=new Set(),totals={photo:0,film:0};
  for(const r of book.rows){
    if(!r||!Object.hasOwn(LIMIT28,r.kind)||++totals[r.kind]>LIMIT28[r.kind]||
       !/^[A-Za-z0-9-]{6,70}$/.test(r.id)||typeof r.id!=='string'||ids.has(r.id)||
       !safeName(r.name)||!Number.isSafeInteger(r.bytes)||r.bytes<1||
       r.bytes>(r.kind==='film'?9:3)*1024*1024||!Number.isFinite(r.created)||r.created<=0||
       !Number.isFinite(r.seconds)||r.seconds<0||!rooms28.includes(r.site))return false;
    ids.add(r.id)
  }
  const frames=rooms28.map(k=>book.walls[k]);
  return frames.every(id=>id===''||book.rows.some(r=>r.kind==='photo'&&r.id===id))&&
    (!frames[0]||frames[0]!==frames[1])
}
export function edit28(book,cmd){
  if(!valid28(book))fail('invalid');
  const out=structuredClone(book),{rows,walls}=out;
  const old=rows.find(r=>r.id===cmd.id);
  if(cmd.op==='add'){
    const r=cmd.row;
    if(!r||old||r.id!==cmd.id)fail('invalid');
    if(rows.filter(q=>q.kind===r.kind).length>=LIMIT28[r.kind])fail('full');
    if(r.kind==='film'&&rows.some(q=>q.kind==='film'&&q.source===r.source))fail('duplicate');
    rows.unshift(structuredClone(r))
  }else{
    if(!old)fail('gone');
    switch(cmd.op){
      case 'rename':old.name=cmd.name;break;
      case 'remove':
        rows.splice(rows.indexOf(old),1);
        for(const k of rooms28)if(walls[k]===old.id)walls[k]='';
        break;
      case 'place30':
        if(old.kind!=='photo'||!old.pair30||cmd.slot!==old.pair30.slot||old.pair30.source!==cmd.source||
           !cmd.memory||!cmd.badge||cmd.badge.kind!=='district')fail('changed');
        if(!Number.isSafeInteger(cmd.count)||cmd.count<old.pair30.count)fail('changed');
        old.memory=cmd.badge;old.pair30.count=cmd.count;
        break;
      case 'pair30':{
        const origin=rows.find(r=>r.id===old.pair30?.source);
        if(!origin||origin.kind!=='photo'||old.kind!=='photo'||origin.id!==cmd.source||old.id===origin.id)fail('invalid');
        if(old.stamp!==origin.stamp||Math.round(old.seconds*50)!==Math.round(origin.seconds*50)||Math.abs(old.seconds-origin.seconds)>1e-7)fail('invalid');
        walls.homestead=origin.id;walls.riviera=old.id;
        if(cmd.together)out.duet30={main:origin.id,second:old.id};else delete out.duet30;
        break
      }
      case 'hang':
        if(old.kind!=='photo'||!rooms28.includes(cmd.room))fail('invalid');
        for(const k of rooms28)if(walls[k]===old.id)walls[k]='';
        walls[cmd.room]=old.id;break;
      case 'unhang':
        for(const k of rooms28)if(walls[k]===old.id)walls[k]='';
        break;
      default:fail('invalid');
    }
  }
  if(out.duet30&&(out.walls.homestead!==out.duet30.main||out.walls.riviera!==out.duet30.second))delete out.duet30;
  out.serial++;
  if(!valid28(out))fail('invalid');
  return out
}

export function currentSource30(book,cmd){
  const link=cmd.link;
  if(!link||!link.owner())return false;
  const source=book.rows.find(q=>q.id===link.source&&q.kind==='photo');
  const row=cmd.op==='add'?cmd.row:book.rows.find(q=>q.id===cmd.id);
  return !!source&&!!row&&source.branch?.sum===link.signature&&source.branch?.shot===link.tick&&
    source.stamp===link.stamp&&row.stamp===source.stamp&&row.pair30?.source===source.id&&
    row.pair30.tick===link.tick&&cmd.memory?.alternate30?.id===row.id&&
    cmd.memory.alternate30.source===source.id&&cmd.memory.alternate30.shot===link.tick
}
export class Shelf28{
  constructor(factory=null){
    this.factory=factory;this.book=empty28();
  }
  open(){
    if(!this.connect)this.connect=new Promise((ok,bad)=>{
      const req=(this.factory||globalThis.indexedDB)?.open(dbname,1);
      if(!req)return bad(Error('offline'));
      req.onupgradeneeded=()=>req.result.createObjectStore(table);
      req.onerror=req.onblocked=()=>bad(Error('offline'));
      req.onsuccess=()=>{const d=req.result;d.onversionchange=()=>{d.close();this.connect=null};ok(d)}
    });
    return this.connect
  }
  async io(cmd){
    const d=await this.open();
    return new Promise((ok,bad)=>{
      const writing=!!cmd?.op,tx=d.transaction(table,writing?'readwrite':'readonly'),store=tx.objectStore(table);
      const reading=!writing&&!!cmd?.id;
      const q=store.get(reading?cmd.id:'@index');
      let result,reason;
      q.onsuccess=()=>{
        try{
          if(reading){if(q.result===undefined)fail('gone');result=q.result;return}
          const book=q.result===undefined?empty28():q.result;
          if(!valid28(book))fail('invalid');
          if(writing){
            if(this.book.serial!==book.serial)fail('changed');
            if((cmd.op==='place30'||cmd.op==='add'&&cmd.row?.pair30)&&!currentSource30(book,cmd))fail('changed');
            result=edit28(book,cmd);
            if(cmd.op==='add'){
              if(!cmd.data)fail('invalid');
              if(cmd.row?.pair30&&book.rows.some(k=>k.pair30?.slot===cmd.row.pair30.slot&&k.pair30.attempt===cmd.row.pair30.attempt))fail('changed');
              store.add(cmd.data,cmd.id)
              // Web 28 still reads the original JPEG. Commit the bounded
              // optional observer record with the shot, outside the index.
              if(cmd.memory!=null)store.add(cmd.memory,'@place/'+cmd.id)
            }
            if(cmd.op==='place30')store.put(cmd.memory,'@place/'+cmd.id);
            if(cmd.op==='remove'){store.delete(cmd.id);store.delete('@place/'+cmd.id)}
            store.put(result,'@index')
          }else result=book
        }catch(e){reason=e;tx.abort()}
      };
      tx.onabort=()=>bad(reason||Error(tx.error?.name==='QuotaExceededError'?'space':'offline'));
      tx.oncomplete=()=>{
        if(!reading&&result.serial>=this.book.serial)this.book=result;
        ok(result)
      }
    })
  }
  list(){return this.io()}
  read(id){return this.io({id})}
  memory(id){return this.read('@place/'+id)}
  change(cmd){return this.io(cmd)}
}
