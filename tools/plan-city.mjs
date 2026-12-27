// Web Edition 02. Authoring step, not a boot-time search. Keep the districts on
// existing land. Leave canals, footpaths, old houses, spoke lifts and the runway clear.
import { writeFileSync } from 'node:fs';
import { land, waterAt, heightAt, GAMES, ROUND, SPOKE_S, DECK_S0, DECK_S1 } from '../web/src/ring-land.js';
import { rng } from '../web/src/paint.js';
const L=land(), r=rng(7092242);
const city=[], taken=[], tally={}, roads=Array.from({length:Math.ceil(ROUND/100)},()=>[]);
function reserve(s,c,l,w,edge=6){taken.push({s,c,l:l/2+edge,w:w/2+edge});}
for(const q of [...L.houses,...L.civic,...L.piers,...L.bridges]){
 const diameter=q.r?2*q.r:Math.hypot(q.l||q.span||10,q.w||8);
 reserve(q.s,q.c,diameter,diameter,6);
}
for(const g of GAMES)reserve(g.s,g.c,2*Math.max(g.a,g.b),2*Math.max(g.a,g.b));
for(const path of L.paths){
 if(path.kind==='trail')continue;
 const a=path.pts;
 for(let i=1;i<a.length;i++){
  const [s,c]=a[i-1],ds=a[i][0]-s,dc=a[i][1]-c;
  const n=Math.ceil(Math.hypot(ds,dc)/5);
  for(let j=0;j<n;j++){
   const h=(s+ds*j/n+ROUND)%ROUND;
   roads[Math.floor(h/100)]?.push([h,c+dc*j/n,path.half+4]);
  }
 }
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function fits(s,c,L,W){
  const l=L/2,w=W/2;
  if(Math.abs(c)-w<86||Math.abs(c)+w>400||Math.abs(s-Math.round(s/SPOKE_S)*SPOKE_S)<l+95||
     s+l>DECK_S0-40&&s-l<DECK_S1+40)return false;
  for(const t of taken)if(Math.abs(t.s-s)<t.l+l&&Math.abs(t.c-c)<t.w+w)return false;
  for(let k=Math.floor((s-l-10)/100);k<=Math.floor((s+l+10)/100);k++){
    for(const [x,y,p] of roads[k]||[])if(Math.abs(x-s)<l+p&&Math.abs(y-c)<w+p)return false;
  }
  for(const a of [-1,0,1])for(const b of [-1,0,1]){
    const x=s+a*l,y=c+b*w;
    if(waterAt(x,y)>-5||heightAt(x,y)>6)return false;
  }
  return true;
}
function place(zone,kind,u,v,L,W,h,spread=250){
 const seed=r(), first=r();
 for(let i=0;i<290;i++){
   const scale=i<210?1:.83;
   const l=Math.round(L*scale),w=Math.round(W*scale);
   const s=Math.round(u+(i===0?0:(r()-.5)*spread*2*Math.min(1,i/66)));
   const side=(i>220&&first<.5?-1:1)*Math.sign(v);
   const c=side*clamp(Math.round(Math.abs(v)+(i===0?0:(r()-.5)*410*Math.min(1,i/72))),Math.ceil(86+w/2),Math.floor(400-w/2));
   if(s>=120&&s<ROUND-120&&fits(s,c,l,w)){
     const height=kind==='wheel'?Math.round(Math.min(w,h)):kind==='sphere'?Math.round(Math.min(l,w,h)):Math.round(h);
     city.push([zone,kind,s,c,l,w,height,Math.round(seed*1e6)/1e6]);
     reserve(s,c,l,w,13);
     tally[zone]=(tally[zone]||0)+1;
     return true;
   }
 }
 return false;
}
// A few locations have a distinct silhouette seen from the next district.
for(const item of [
 ['spectacle','sphere',9915,-211,153,153,153,720],
 ['spectacle','wheel',9630,244,48,162,162,730],
 ['spectacle','theatre',10900,260,141,78,89,480],
 ['exchange','tower',5070,-159,100,88,228,390],
 ['exchange','spire',5410,171,58,54,238,370],
 ['exchange','tower',4780,-117,82,61,187,370],
 ['exchange','tower',4940,143,68,59,164,300],
 ['exchange','tower',4575,-215,89,59,156,230],
 ['gateway','hotel',3490,239,126,70,86,270],
 ['gateway','office',3560,-237,84,58,98,340],
 ['gateway','spire',4080,272,56,56,147,340],
 ['riviera','hotel',6980,302,156,80,107,730],
 ['riviera','hotel',7350,-318,134,72,86,610],
 ['riviera','garden',7970,217,94,66,46,460],
 ['arcades','mall',12550,-154,206,88,91,440],
 ['arcades','mall',14380,175,170,104,107,500],
 ['arcades','tower',13300,124,124,68,176,350],
 ['academy','museum',19300,218,158,92,82,600],
 ['academy','museum',18090,-285,110,68,68,650],
 ['academy','dome',19000,-247,128,132,84,520],
 ['academy','spire',16400,222,52,50,163,320],
 ['conservatory','dome',21700,-194,160,127,81,730],
 ['conservatory','dome',25080,215,177,145,108,670],
 ['conservatory','garden',24870,-245,128,68,66,520],
 ['homestead','residence',29140,-172,110,46,57,285],
 ['homestead','garden',28760,210,126,81,44,480]
])if(!place(...item))console.log('No site for',item.slice(0,3));
function cluster(zone,x,n,step,kinds,base,extra,spacing=2){
 for(let i=0;i<n;i++){
   const u=x+step*(i-(n-1)/2),side=i%2===0?1:-1, kind=kinds[Math.floor(kinds.length*r())];
   const c=side*(i%spacing===0?112+49*r():188+140*r());
   const l=(kind==='tower'?48:62)+r()*42,w=40+28*r(),h=base+extra*(r()*.6+.4*Math.sin(Math.PI*(i+1)/(n+1)));
   place(zone,kind,u,c,l,w,h,Math.max(95,Math.min(190,step*2.2)));
 }
}
cluster('gateway',3930,13,76,['office','hotel','hotel'],38,69,3);
cluster('gateway',850,9,100,['office','hotel'],44,59,3);
cluster('exchange',4790,16,50,['office','tower','tower'],60,122,3);
cluster('exchange',5600,16,46,['office','tower','tower'],70,130,3);
cluster('riviera',6850,13,80,['hotel','garden'],34,50);
cluster('riviera',8050,13,95,['hotel','residence'],36,46);
cluster('spectacle',9750,17,68,['theatre','mall','hotel'],39,65);
cluster('spectacle',10950,8,87,['theatre','mall'],44,36);
cluster('arcades',12630,20,61,['mall','office','residence'],48,68,3);
cluster('arcades',14400,26,64,['mall','office','tower'],61,79,3);
cluster('academy',16280,10,88,['museum','office'],37,52);
cluster('academy',19350,15,119,['museum','garden','office'],37,47);
cluster('conservatory',21890,7,74,['garden','dome'],34,30);
cluster('conservatory',24820,6,95,['garden'],24,29);
cluster('homestead',27400,11,129,['residence','garden'],26,37);
cluster('homestead',29140,18,84,['residence','residence','hotel'],29,41);
cluster('homestead',30660,7,87,['residence'],21,28);
city.sort((a,b)=>a[2]-b[2]);
console.log('Buildings',city.length,tally);
console.log('Signature',city.filter(e=>['wheel','sphere','spire'].includes(e[1])).map(e=>e.slice(0,7)));
const data='// City floor lots. Deterministic output of tools/plan-city.mjs. Do not edit manually.\nexport const LOTS = [\n'+city.map(e=>'  '+JSON.stringify(e)+',').join('\n')+'\n];\n';
writeFileSync(new URL('../web/src/city-lots.js',import.meta.url),data);
