// Messages are translated at presentation only. Preserve commands, events, keys and flight data.
import { locale, onChange } from './registry.js';
import { desktop20,desktopDynamic } from './desktop20.js';
import { xr20,xrDynamic } from './xr20.js';
import { recorder20,recorderDynamic } from './recorder20.js';
import { flight20,flightDynamic,terms20 } from './flight20.js';
import { approach20,approachDynamic } from './approach20.js';
import { walking20,walkingDynamic } from './walking20.js';
export * from './registry.js';
const catalogs={desktop:desktop20,flight:flight20,xr:xr20,approach:approach20,walk:walking20,report:recorder20};
const indices=new Map(), cache=new Map();
const norm=s=>s.trim().replace(/\s+/g,' ');
function index(rows){
  const exact=new Map(),fold=new Map();
  for(const row of rows){
    const k=norm(row[0]);
    if(!k)continue;
    exact.set(k,row);
    if(!fold.has(k.toLowerCase()))fold.set(k.toLowerCase(),row);
  }
  return {exact,fold};
}
for(const [key,rows] of Object.entries(catalogs))indices.set(key,index(rows));
const order={
  desktop:['desktop','flight','approach','walk','xr','report'],
  flight:['flight','approach','desktop','walk','xr','report'],
  xr:['xr','flight','approach','walk','desktop','report'],
  walk:['walk','flight','desktop','xr','approach','report'],
  report:['report','flight','desktop','xr','walk','approach']
};
const vocab=index(terms20);
const cleanContext=c=>typeof c==='string'?c:'';
function domainOf(c){return c==='walk'?'walk':c==='report'||c==='box'?'report':c.startsWith('xr')||['switch','watch','hardware'].includes(c)?'xr':c==='desktop'?'desktop':'flight';}
function literal(s,ix,domain){
  for(const key of order[domain]){
    const row=indices.get(key).exact.get(s);
    if(row?.[ix])return row[ix];
  }
  const k=s.toLowerCase();
  for(const key of order[domain]){
    const row=indices.get(key).fold.get(k);
    if(row?.[ix])return row[ix];
  }
  return null;
}
function term(s,ix){
  const row=vocab.exact.get(s)||vocab.fold.get(s.toLowerCase());
  return row?.[ix]??s;
}
const dynamic={desktop:desktopDynamic,flight:flightDynamic,approach:approachDynamic,walk:walkingDynamic,xr:xrDynamic,report:recorderDynamic};
const tokens=/[A-Za-z]{2,}(?:[-'][A-Za-z]+)*/g;
function convert(input,lang,ctx,depth=0){
  const domain=domainOf(ctx),ix=lang==='es'?2:1;
  if(!input||!/[A-Za-z]/.test(input))return input;
  if(input.includes('\n'))return input.split('\n').map(v=>convert(v,lang,ctx,depth)).join('\n');
  const s=norm(input);
  if(/^(?:[+\-−~]?\d[\d:.,]*(?: ?(?:m|m\/s|s|kg|h|min|km|kW|kPa|Pa|kN|N|V|A|K|t|MW|m\/s²|km\/s|kW\/m²|kg\/m³))|KDFW|T[+−-]\d[\d:.]*|[A-Z]?17C|[A-Z]?35C)$/.test(s))return input;
  if(!s||/^https?:|^www\.|^[\w.-]+\.github\.io|^#[a-f\d]+$/i.test(s))return input;
  let out=literal(s,ix,domain);
  if(out==null)for(const key of order[domain]){
    const matched=dynamic[key](s,lang,ctx);
    if(typeof matched==='string'&&matched!==s){out=matched;break;}
  }

  if(out==null){
    // Keep the source event and its countdown independent. The event can change while paused.
    const eta=/^(.{1,60}) in ([0-9]+:[0-9:]+(?:\.\d+)?|\d+(?:\.\d+)? s)$/.exec(s);
    const shortcut=/^(Hold|Graphics|Pilot|Gear|Lift|Flight|Load|Control|Speed|Power|Target|Time|Status): (.+)$/i.exec(s);
    const measured=/^([A-Za-z][A-Za-z /.]{0,23}) ([+−-]?\d[\d:,.]*(?:°|%|×| s| km| m| m\/s| kg| t| g| K| kW| V)?)$/.exec(s);
    const check=/^(✓|●|○|▸|✛|→|←) (.+)$/.exec(s);
    if(eta&&literal(eta[1],ix,domain))out=literal(eta[1],ix,domain)+(ix===1?' 倒计时 ':' en ')+eta[2];
    else if(shortcut&&depth<3)out=(literal(shortcut[1],ix,domain)||term(shortcut[1],ix))+(ix===1?'：':': ')+convert(shortcut[2],lang,ctx,depth+1);
    else if(check&&depth<3)out=check[1]+' '+convert(check[2],lang,ctx,depth+1);
    else if(measured&&literal(measured[1],ix,domain)&&!/^Pull|^Push|^Arm|^Roll|^rudder|^Select|^Press|^Hold/i.test(s))out=literal(measured[1],ix,domain)+' '+measured[2];
  }
  if(out==null&&depth<3){
    // Composed status lines contain stable individual fields from several independent subsystems.
    const separator=/(\s*[·•│|]\s*|\s{2,}|\s+\/\s+|\s+—\s+)/;
    const bits=input.trim().split(separator);
    if(bits.length>1)out=bits.map((piece,i)=>i%2?piece:convert(piece,lang,ctx,depth+1)).join('');
  }
  if(out==null){
    // Keep numeric and key tokens in the same order for changing telemetry rows.
    const label=term(s,ix);
    if(label!==s)out=label;
    else{
      const split=/^([^\p{L}]*)(.*?)([.!?…:→ ]*)$/u.exec(s);
      if(split&&split[2]&&split[2]!==s){
        const brief=literal(split[2],ix,domain);
        if(brief)out=split[1]+brief+split[3];
      }
      if(out==null){
        // A partially translated instruction can reverse its meaning. Restrict token
        // expansion to structured numerical telemetry and short indicator labels.
        const telemetry=/\d|[−+°×%↑↓αβ]/.test(s)||/^[A-Z./ ]{2,24}$/.test(s);
        out=telemetry?input.trim().replace(tokens,w=>term(w,ix)):s;
        if(typeof globalThis.__rtrUntranslated20==='function')globalThis.__rtrUntranslated20(s,ctx,out);
      }
    }
  }
  if(out===s)return input;
  return input.slice(0,input.length-input.trimStart().length)+out+input.slice(input.trimEnd().length);
}
onChange(()=>cache.clear());
export function t(value,context=''){
  const input=String(value??''),lang=locale();
  if(lang==='en'||!input||!/[A-Za-z]/.test(input))return input;
  const ctx=cleanContext(context);
  const k=ctx+'\0'+input;
  const hit=cache.get(k);if(hit!==undefined)return hit;
  const output=convert(input,lang,ctx);
  if(cache.size>=3072)cache.clear();
  if(input.length<1200)cache.set(k,output);
  return output;
}
