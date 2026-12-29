// Edge walks follow the turning head. Cast joints, ramps, runway
// paint, utility covers and damp aggregate stay at actual contact height.
import {ShapeUtils,Vector2} from 'three';
import {arcCuts24,laneCuts24,polar24,paths24,patch24,turn24,home24} from './court24-plan.js';
import {tau24} from './court24-kit.js';
const {PI,asin,sqrt,ceil,abs,sin,cos}=Math;
const {x:cx,z:cz,r:R,lane:H,road:RD,walk:SW,curb:K}=turn24;
const {left:L,right:E,back:B,front:F}=patch24;
const at=(a,r,y)=>{const [u,v]=polar24(a,r);return [u,y,v]};
const neck=d=>cx-sqrt((R+d)**2-(H+d)**2);
function angleList(d,n,extra=[]){
  const alpha=asin((H+d)/(R+d)),start=-PI/2+alpha;
  return [...Array.from({length:n+1},(_,i)=>start+(tau24-2*alpha)*i/n),...extra].sort((a,b)=>a-b);
}
const inCut=a=>arcCuts24.some(([lo,hi])=>a>lo&&a<hi);
const rect=(g,id,c,x,z,w,d,y,s)=>g.surface(id,c,[[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]],s);
function street(kit,g){
  const {box,surface}=g;
  // The grass is actually open at the street. This prevents z-fighting
  // with the tread or a grass sheet crossing the descending aprons.
  const edge=angleList(.19,200,arcCuts24.flat());
  const points=[[L,B],[E,B],[E,F],[L,F],[L,cz+H+.19],
    ...edge.reverse().map(a=>polar24(a,R+.19)),[L,cz-H-.19]];
  const indices=ShapeUtils.triangulateShape(points.map(([x,z])=>new Vector2(x,z)),[]);
  for(const tri of indices)surface('turf',0xffffff,tri.map(j=>[points[j][0],0,points[j][1]]),6.46);
  for(const [a,b,c,d] of [[L,B,E,B],[E,B,E,F],[E,F,L,F],[L,F,L,B]]){
    g.face('green',0x799452,[[a,0,b],[c,0,d],[c,-2.1,d],[a,-2.1,b]]);
  }
  const aa=angleList(0,200,arcCuts24.flat());
  for(let j=1;j<aa.length;j++){
    const a=aa[j-1],b=aa[j];
    surface('road',0xffffff,[[cx,RD,cz],at(a,R,RD),at(b,R,RD)],3.25);
    if(inCut((a+b)/2))continue;
    surface('walk',0xdcdedc,[at(a,R,K),at(b,R,K),at(b,R+.19,K),at(a,R+.19,K)]);
    // The lip faces the road, the back edge faces the verge.
    g.face('walk',0xb2aea5,[at(a,R,RD),at(b,R,RD),at(b,R,K),at(a,R,K)]);
    g.face('walk',0xd2cbbf,[at(b,R+.19,0),at(a,R+.19,0),at(a,R+.19,K),at(b,R+.19,K)]);
    surface('road',0xcccdd1,[at(a,R-.145,RD+.002),at(b,R-.145,RD+.002),at(b,R,RD+.002),at(a,R,RD+.002)]);
  }
  for(const cut of arcCuts24)for(const [i,a] of cut.entries()){
    const cap=[at(a,R,RD),at(a,R+.19,RD),at(a,R+.19,K),at(a,R,K)];
    g.face('walk',0xc9bfb3,i?cap.reverse():cap);
  }
  // Joins the bulb at a chord, giving a single continuous paved area.
  const junction=neck(0);
  rect(g,'road',0xffffff,L,cz-H,junction-L,2*H,RD,3.25);
  surface('road',0xffffff,[[cx,RD,cz],[junction,RD,cz+H],[junction,RD,cz-H]],3.25);
  for(const sign of [-1,1]){
    const blocked=laneCuts24.filter(([,s])=>s===sign).map(([x,,half])=>[x-half,x+half]);
    const marks=[L,...blocked.flat(),junction].sort((a,b)=>a-b);
    for(let k=1;k<marks.length;k++){
      const x=(marks[k-1]+marks[k])/2,d=marks[k]-marks[k-1];
      if(blocked.some(([a,b])=>x>a&&x<b))continue;
      box('walk',0xd4d1cb,x,.006,cz+sign*(H+.095),d,.146,.19);
      rect(g,'road',0xc5c5c8,x-d*.5,cz+sign*(H-.077)-.071,d,.142,RD+.002);
    }
  }
  // One joint every 1.2 to 1.35 m. Blend the radial walk into both
  // straight walks without the visible triangles of a clamped endpoint.
  const a=angleList(.89,48),b=angleList(2.24,48);
  for(let i=1;i<a.length;i++){
    const c=kit.pick([0xffffff,0xfffefd,0xf7f7f7,0xeceae6,0xf7f6f6]);
    const row=(j,d)=>[at(a[j]+d,R+.89,SW),at(b[j]+d,R+2.24,SW)];
    const [u,v]=row(i-1,0),[p,q]=row(i,-.0015),[l,r]=row(i,0);
    surface('walk',c,[u,p,q,v]);surface('walk',0x908780,[p,l,r,q]);
    g.face('walk',0x968f85,[[u[0],0,u[2]],[p[0],0,p[2]],p,u]);
    g.face('walk',0xbaada0,[[q[0],0,q[2]],[v[0],0,v[2]],v,q]);
  }
  for(const s of [-1,1]){
    const w=neck(.89)-L,n=ceil(w/1.27);
    const sample=(k,d)=>[L+(neck(d)-L)*k/n,SW,cz+s*(H+d)];
    for(let j=0;j<n;j++){
      const u=sample(j,.89),v=sample(j,2.24),p=sample(j+.986,.89),q=sample(j+.986,2.24);
      surface('walk',kit.pick([0xffffff,0xeceae5,0xf5f7f5]),[u,v,q,p]);
      surface('walk',0x8e8579,[p,q,sample(j+1,2.24),sample(j+1,.89)]);
    }
  }
}
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
function walks(kit,g){
  for(const path of paths24){
    const {rows,drive}=path;
    for(let i=1;i<rows.length;i++){
      const [u,v]=rows[i-1],[a,b]=rows[i];
      const length=Math.hypot(u[0]-a[0],u[2]-a[2]);
      const n=Math.max(1,Math.round(length/(drive?2.3:1.29)));
      for(let j=0;j<n;j++){
        const p=lerp(u,a,j/n),q=lerp(v,b,j/n),r=lerp(v,b,(j+1)/n),s=lerp(u,a,(j+1)/n);
        const cut=length>.8&&(j>0||i>1);
        const start=cut?.014/(length/n):0;
        const X=lerp(p,s,start),Y=lerp(q,r,start);
        if(cut)g.surface('walk',0x82786c,[p,q,Y,X],2.25);
        g.surface('walk',drive?0xf5f2f0:kit.pick([0xffffff,0xf6f8f7,0xf5f4ef]),[X,Y,r,s],2.25);
      }
    }
  }
  // Centre expansion joint in the double drive. Its six ribbons share
  // corner points, so the apron is curved while the garage stays square.
  const rows=paths24[2].rows;
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1][1],b=rows[i][1];
    const dx=b[0]-a[0],dz=b[2]-a[2],w=.009/Math.hypot(dx,dz);
    const edge=(p,s)=>[p[0]+w*dz*s,p[1]+.0015,p[2]-w*dx*s];
    g.surface('paint',0x786e63,[edge(a,-1),edge(a,1),edge(b,1),edge(b,-1)]);
  }
}
function utilities(kit,g){
  const {box,line,ring}=g;
  const x=cx-1.18,z=cz-.85;
  line('paint',0x363535,[x,RD-.01,z],[x,RD+.008,z],.37,.37,34);
  for(const r of [.312,.342])ring('paint',0x5b5450,x,RD+.01,z,r,.006,0,PI/2);
  for(let k=-4;k<=4;k++){
    const d=2*sqrt(.293**2-(k*.061)**2);
    box('paint',0x242425,x+k*.061,RD+.011,z,.027,.005,d);
    box('paint',0x676360,x+k*.061-.016,RD+.012,z,.006,.004,d);
  }
  for(let j=0;j<6;j++)box('paint',0x6e6760,x,RD+.014,z-.156+j*.061,.426,.003,.009);
  for(const X of [-8.15,-16.03,-35.82])for(const side of [-1,1]){
    const Z=cz+side*(H-.27);
    box('paint',0x38393b,X,RD+.004,Z,.822,.01,.393);
    for(let k=-7;k<=7;k++)box('paint',0x71716d,X+k*.052,RD+.013,Z,.027,.017,.377);
    box('paint',0x5a5755,X,RD+.013,Z,.781,.021,.028);
  }
  // A narrow wet band below the sprinkler. Isolated leaves and smaller
  // flecks spare the street a uniformly clean, freshly painted look.
  for(let i=0;i<46;i++){
    const a=-.17+kit.rnd()*.39,w=.0012+kit.rnd()*.015;
    const d=.08+kit.rnd()*.14,y=RD+.003+kit.rnd()*.001;
    g.surface('paint',kit.pick([0x535e64,0x414955,0x505864]),[at(a,R-.02,y),at(a+w,R-.02,y),at(a+w*.8,R-d,y),at(a,R-d*.91,y)]);
  }
  for(let i=0;i<96;i++){
    const a=-1.08+kit.rnd()*5.3,r=R-kit.rnd()**2*1.31;
    const [x,z]=polar24(a,r),s=.018+kit.rnd()*.042;
    g.surface('paint',kit.pick([0xb68b54,0x958449,0xd1a664,0x82803f]),
      [[x,RD+.008,z],[x-s*.28,RD+.012,z+s*.59],[x+s*.75,RD+.013,z+s*.96],[x+s*.6,RD+.009,z+s*.28]]);
  }
}
const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
export function numeral24(g,digit,x,y,z,h,w,stroke,c,ground=false){
  for(const k of segments[digit]){
    const along='agd'.includes(k);
    const X=x+('fe'.includes(k)?-.5:'bc'.includes(k)?.5:0)*w;
    const v=k==='a'?.5:k==='d'?-.5:'fb'.includes(k)?.25:'ec'.includes(k)?-.25:0;
    const A=along?w+stroke*.74:stroke,B=along?stroke:h*.5;
    if(ground)g.box('paint',c,X,y,z-h*v,A,.003,B);
    else g.box('detail',c,X,y+h*v,z,A,B,.005);
  }
}
function runway(g){
  const chalk=0xece5d2;
  rect(g,'road',0xcccdd0,-42,14.5,44,5,.018,1.64);
  for(const side of [-1,1]){
    const r=g.child(-20+side*22,17,side*PI/2);
    for(const s of [-1,1]){
      r.box('paint',0xd7d2c8,s*2.38,.02,-11,.046,.003,21.61);
      r.box('paint',0xd8ba6e,s*1.90,.02,-6.64,.273,.003,1.42);
      for(let j=0;j<5;j++)r.box('paint',chalk,s*(.344+j*.396),.02,-.931,.176,.003,1.22);
    }
    const digits=side<0?[0,9]:[2,7];
    for(let i=0;i<2;i++)numeral24(r,digits[i],i*.847-.424,.021,-3.27,1.64,.519,.101,chalk,true);
    for(let k=0;k<6;k++)r.box('paint',0xe1dacc,0,.021,-5.87-2.99*k,.07,.003,1.378);
  }
}
function chalk(g){
  const p=g.child(.05,0);
  // A young pilot's sidewalk sketch, just above the carport joint.
  const stroke=(x,z,u,v,c=0xeff2e8)=>p.line('paint',c,[x,.041,z],[u,.041,v],.013,.012,5,true);
  const points=[[3.26,4.27],[3.09,4.61],[3.12,5.05],[3.4,5.05],[3.44,4.61],[3.26,4.27]];
  for(let i=1;i<points.length;i++)stroke(...points[i-1],...points[i]);
  p.ring('paint',0x64a9be,3.26,.042,4.663,.073,.013,0,PI/2,0,12);
  for(const s of [-1,1]){
    stroke(3.26+s*.13,4.69,3.26+s*.341,5.156,0x79bfc4);
    stroke(3.26+s*.341,5.156,3.26+s*.14,5.05,0x79bfc4);
    stroke(3.26+s*.119,5.11,3.26+s*.03,5.41,0xe69571);
    const x=3.27+s*.464,z=4.51+s*.137;
    stroke(x-.105,z,x+.105,z,0xffdd7e);stroke(x,z-.11,x,z+.11,0xffdd7e);
  }
}
export function street24(kit){
  const g=kit.frame();
  street(kit,g);walks(kit,g);utilities(kit,g);runway(g);chalk(kit.frame(home24));
}
