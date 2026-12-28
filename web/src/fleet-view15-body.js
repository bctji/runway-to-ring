import {wingPlan15} from './fleet-view15-geometry.js';
// Original silhouettes, paint and illuminated cabin apertures for the traffic fleet. MIT.
import { TAU, mix, sides15 as sides } from './fleet-view15-geometry.js';

// Enamel, lower hull, tail, accent and a narrow stripe. No real operator marks.
const liveries=[
  [0xf1f6fa,0x123858,0x14559d,0x20d5d2,0xf6c658],
  [0xfff7df,0x68172f,0xb52237,0xff821e,0xffce59],
  [0xe7f4f2,0x053d42,0x00786f,0x98d729,0xfaf8ce],
  [0xf7f0ff,0x2e1952,0x5b36a5,0xf04780,0xffad8a],
  [0xf6f5ef,0x26333e,0x232d3d,0xf8ab15,0xffdf66],
  [0xdaf2fc,0x132646,0x117fa8,0xeafafd,0xd92949]
];
export const paint15=n=>liveries[((n%6)+6)%6];
const dark=0x15212e,trim=0x697f8b,edge=0xb3c4c8,window=0x0b1d30,amber=0xffb218;
// Original stencils. Each pair of digits is a point on a 6 by 8 grid.
const marks=['RILL','FLARE','VERD','AURA','AXIS','VALE'];
const strokes={
  A:['083068','1555'],D:['08004062664808'],E:['60000868','0454'],F:['600008','0454'],
  I:['0060','3038','0868'],L:['000868'],R:['08005061635404','3468'],S:['60100103145767685808'],
  U:['000618486660'],V:['003860'],X:['0068','0860']
};
function stencil(cfg,at,j){
  const {skin:b,d,kind,livery,palette:[,lower,fin,accent]}=cfg;
  const height=d.halfDepth*.40,word=marks[livery];
  const start=d.length*(kind==='transfer'?.115:.192)-j*word.length*.49*height;
  const angle=kind==='transfer'?.625:.729;
  const point=(x,y)=>at(start+j*height*x,j*(angle+height*y/d.halfDepth),.053);
  const ink=(x,y,u,v,col)=>{
    const s=.087/Math.hypot(u-x,v-y),a=(v-y)*s,r=(x-u)*s;
    b.quad(point(x-a,y-r),point(x+a,y+r),point(u+a,v+r),point(u-a,v-r),col);
  };
  for(let i=0;i<word.length;i++)for(const path of strokes[word[i]]){
    for(let n=2;n<path.length;n+=2)
      ink(i+path[n-2]/8,path[n-1]/8,i+path[n]/8,path[n+1]/8,livery===5?lower:fin);
  }
  const k=word.length;
  b.panel([point(k,.98),point(k+.54,.04),point(k+.51,.67)],accent);
}
const curve=[
  [-.50,.012,.012,-.40],[-.482,.17,.18,-.415],[-.45,.30,.34,-.39],
  [-.393,.56,.59,-.265],[-.323,.83,.83,-.11],[-.247,.966,.96,-.02],
  [-.182,1,1,0],[.284,1,1,0],[.327,.992,.99,0],[.367,.964,.955,.015],
  [.396,.91,.89,.057],[.427,.8,.73,.14],[.45,.665,.544,.22],
  [.476,.46,.385,.262],[.492,.267,.23,.27],[.499,.11,.095,.278],[.5,.012,.012,.28]
];
const shuttle=[
  [-.5,.39,.39,-.18],[-.473,.65,.62,-.12],[-.421,.78,.8,-.08],
  [-.32,.87,.92,0],[-.205,1,.98,0],[.19,1,1,0],[.286,.995,.99,0],
  [.36,.89,.84,.03],[.42,.64,.58,.1],[.472,.38,.325,.20],[.5,.045,.055,.245]
];
const freighter=[
  [-.5,.26,.35,.02],[-.469,.68,.64,0],[-.414,.91,.85,0],[-.342,1,1,0],
  [.26,1,1,0],[.358,.85,.83,.01],[.424,.67,.644,.02],[.472,.465,.43,.12],[.5,.18,.16,.19]
];

function stations(cfg){
  const {d:{length:L,radius:R,halfDepth:B},kind}=cfg;
  return (kind==='cargo'?freighter:kind==='transfer'?shuttle:curve).map(([x,b,h,z])=>[x*L,b*R,h*B,z*B]);
}
function surface(rows) {
  return (x,a,alt=0)=>{
    let i=1;
    while(i<rows.length-1&&x>rows[i][0])i++;
    const p=rows[i-1],q=rows[i],t=(x-p[0])/(q[0]-p[0]);
    return [x,(alt+mix(p[1],q[1],t))*Math.sin(a),
      mix(p[3],q[3],t)-(alt+mix(p[2],q[2],t))*Math.cos(a)];
  };
}
// A painted patch on the curved shell. Follow the contour on both edges,
// subdividing in angle so even the broad panels on a shuttle stay outside.
function patch(mesh,at,x0,x1,a0,a1,h,c,n=1) {
  const ring=x=>Array.from({length:n+1},(_,i)=>at(x,mix(a0,a1,i/n),h));
  mesh.sheet([ring(x0),ring(x1)],c,false);
}
function cabin(cfg,at,j){
  const {skin:b,lamps,d:{length:L,radius:R,halfDepth:B},kind,anchors,detail,palette:[white,lower,fin,accent]}=cfg;
  const pass=kind==='transfer',cargo=kind==='cargo',space=pass||cargo;
  const first=anchors.hatch[0], angle=(pass?1.36:1.43)*j;
  // Pressure-door surround, inset leaf, service window, release and sill.
  const doors=cargo?[first]:pass?[first,-.19*L]:kind==='heavy'?[first,.086*L,-.13*L,-.293*L]:[first,-.285*L];
  for(const [k,x] of doors.entries()){
    const w=cargo?1.5:pass?.78:.53,h=Math.min(.76,(space?1.17:1.01)/B),a=1.56*j;
    const pieces=detail===2?16:10;
    const rim=space?amber:trim;
    patch(b,at,x-w,x+w,a-h,a+h,.055,rim,pieces);
    if(detail===2) {
      patch(b,at,x-w*.86,x+w*.86,a-h*.94,a+h*.94,.079,cargo?0x465465:white,pieces);
      patch(b,at,x-.19,x+.19,a-.52/B,a-.18/B,.104,window,4);
      patch(b,at,x-w*.66,x-w*.24,a+.08/B,a+.145/B,.11,lower);
      patch(b,at,x-w*.91,x+w*.91,a+h*.88,a+h*.97,.109,space?amber:fin);
      if (k===0&&space) patch(b,at,x-w*.86,x+w*.86,a-h*.91,a-h*.8,.11,accent);
    }
  }
  if(cargo)return;
  const pitch=pass?1.27:kind==='heavy'?.85:.81;
  const w=pass?.50:.165,h=pass?.405:.223;
  const extent=pass?-.234:-.29;
  const n=Math.floor((first-extent*L)/pitch);
  for(let i=1;i<=n;i++){
    const x=first-i*pitch-(pass?.26:0);
    if(doors.some(d=>Math.abs(x-d)<(pass?1.48:.80)))continue;
    // The opening corners are individually radiused. A highlight along the
    // top edge keeps the glazing readable under the far side's shade.
    const win=(target,dx,dy,lift,c)=>{
      const rings=[-1,-.77,.77,1].map((k,v)=>{
        const inset=v===0||v===3?.68:1;
        return Array.from({length:pass?5:3},(_,r)=>at(x+dx*k,angle+dy*inset/B*(2*r/(pass?4:2)-1),lift));
      });
      target.sheet(rings,c,false);
    };
    if(detail===2)win(b,w+.047,h+.047,.036,pass?0x547385:0x9daeb8);
    win(b,w,h,.057,window);
    if(detail===2)patch(b,at,x-w*.7,x+w*.7,angle-j*h*.38/B,angle-j*h*.72/B,.074,0x36536a);
    if((i*17+cfg.livery*7+3*j+38)%11<8)
      win(lamps,w*.88,h*.83,.081,(i+cfg.livery)%3?0xffdeb0:0xffefce);
  }
}
function cockpit(cfg,at,j){
  const {skin:b,kind,d:{length:L}}=cfg;
  const transfer=kind==='transfer',cargo=kind==='cargo',space=transfer||cargo;
  // Each pane narrows toward the windscreen center post at the crown of the nose.
  const outline=space?[[.002,.346,.438],[.50,.352,.427],[1.02,.327,.396],[1.37,.32,.371]]:
    [[.012,.398,.451],[.45,.392,.445],[.87,.38,.428],[1.29,.361,.399]];
  for(let k=0;k<outline.length-1;k++){
    const [a,u,v]=outline[k],[aa,uu,vv]=outline[k+1];
    const strip=(margin,h,color,reflect=false)=>{
      const rings=[];
      for(let i=0;i<=4;i++){
        const s=mix(margin,1-margin,i/4),y=j*mix(a,aa,s),lo=mix(u,uu,s),hi=mix(v,vv,s);
        rings.push([0,.5,1].map(q=>at(L*mix(lo,hi,mix(margin,reflect?.31:1-margin,q)),y,h)));
      }
      b.sheet(rings,color,false);
    };
    strip(.004,.044,0x738791);strip(.048,.064,0x102638);
    strip(.085,.078,space?0x317386:0x2a475e,true);
  }
}
function hull(cfg){
  const {skin:b,detail,kind,space,d:{length:L,radius:R,halfDepth:B},palette:[base,lower,fin,accent,line]}=cfg;
  const rows=stations(cfg), at=surface(rows), n=[12,24,36][detail];
  b.loft(rows,n,base,undefined,true);
  // Apply the underside with the same angular grid as the base. A sequence of
  // tapered ribbons sweeps upward into the fin, varying by operator.
  const bottom=Math.round(n*(space?.275:.319)),end=n-bottom;
  const belly=rows.map(([x])=>Array.from({length:end-bottom+1},(_,i)=>at(x,TAU*(bottom+i)/n,.008)));
  b.sheet(belly,lower,false);
  for(const j of sides){
    const stripe=(offset,width,lift,col)=>{
      const ribbon=[];
      for(const [x] of rows){
        if(x<-.455*L||x>.43*L)continue;
        const sweep=Math.max(0,(-x/L-.11)/.32);
        const a=1.825+offset-(cfg.livery%2?.93:1.28)*sweep*sweep;
        ribbon.push([at(x,j*a,lift),at(x,j*(a+width),lift)]);
      }
      b.sheet(ribbon,col,false);
    };
    stripe(0,.184,.038,fin);stripe(-.046,.049,.046,accent);
    if(detail)stripe(.173,.024,.051,line);
    if(detail) cabin(cfg,at,j);
    else if(kind!=='cargo')patch(b,at,-.20*L,.272*L,j*1.31,j*1.59,.08,dark,2);
    if(detail&&kind!=='cargo')stencil(cfg,at,j);
    cockpit(cfg,at,j);
  }
  if(detail===2){
    // Dorsal satellite fairing, aerials and pitot vanes.
    if(!space)b.loft([[-.16*L,.08,.04],[-.14*L,.42,.19],[-.103*L,.45,.21],[-.08*L,.06,.03]],
      12,base,(x,y,z)=>[x,y,z-B+.018],true);
    for(const x of [.05*L,.22*L]){
      b.quad([x,0,-B+.04],[x+.29,0,-B+.04],[x+.11,0,-B-.35],[x-.04,0,-B-.35],edge);
    }
    for(const j of sides)b.rod(at(.444*L,j*1.95),at(.464*L,j*1.95,.34),.029,edge);
  }
  if(kind==='cargo') {
    // Armored modular cargo vault with a ribbed spine, small lifting eyes
    // and independent hazard bands beside each locking shoe.
    b.box(-.063*L,0,-1.77,.56*L,4.76,2.98,0x93a6af);
    for(let k=0;k<5;k++){
      const x=-.285*L+k*.111*L;
      b.box(x,0,-3.31,.105*L,4.49,.16,k%2?0x718899:0xc1cdd0);
      for(const j of sides) {
        b.box(x,j*2.84,-1.34,.105*L,.72,2.35,fin);
        if(detail){
          b.box(x-1.5,j*3.21,-1.39,.19,.11,1.78,amber);
          b.box(x,j*3.20,-1.88,1.86,.08,.20,base);
          b.box(x,j*2.32,-3.06,.16,.30,.81,lower);
        }
      }
    }
  }
}

// Rounded leading edge and sharp trailing edge. Spanwise stations carry
// leading/trailing X positions, center Z and half thickness.
function foil(b,sections,color){
  const shape=[[0,0],[.065,-.72],[.28,-1],[.68,-.62],[1,-.065],[1,.065],[.65,.35],[.23,.65],[.05,.46]];
  const loops=sections.map(([y,front,aft,z,h])=>shape.map(([x,a])=>[mix(front,aft,x),y,z+a*h]));
  b.sheet(loops,color);
  b.panel(loops.at(-1),color);
}
function fin(cfg,side,rootY,rootZ,topY,topZ,front,aft,tipFront,tipAft){
  const {skin:b,detail,palette:[base,lower,main,accent,line],d:{length:L}}=cfg;
  const cut=(u,v,shift=0)=>[mix(mix(front,aft,u),mix(tipFront,tipAft,u),v)*L,
    side*mix(rootY,topY,v)+shift,mix(rootZ,topZ,v)];
  const thick=v=>mix(.155,.047,v);
  b.sheet([0,1].map(v=>[[0,0],[.13,-1],[.79,-.64],[1,0],[.79,.64],[.13,1]].map(([u,w])=>cut(u,v,w*thick(v)))),main);
  const cap=[0,.13,.79,1];
  b.sheet([1,-1].map(j=>cap.map((u,k)=>cut(u,1,j*thick(1)*[0,1,.64,0][k]))),main,false);
  for(const j of sides){
    const panel=(uv,col,off=.015)=>b.panel(uv.map(([u,v])=>cut(u,v,j*(thick(v)+off))),col);
    if(cfg.livery%3===0){
      panel([[0,.18],[.97,.60],[.97,.79],[0,.35]],accent);
      panel([[.06,.43],[.81,.79],[.58,.79],[.07,.56]],base,.024);
    }else if(cfg.livery%3===1){
      panel([[.04,.16],[.63,.50],[.51,.72],[.29,.65]],accent);
      panel([[.29,.65],[.51,.72],[.87,.85],[.37,.84]],line,.023);
      panel([[.51,.44],[.90,.47],[.52,.67]],base,.025);
    }else{
      panel([[.045,.15],[.84,.86],[.22,.76]],accent);
      panel([[.18,.28],[.94,.65],[.73,.44]],line,.023);
      panel([[.15,.54],[.64,.88],[.17,.73]],base,.024);
    }
    panel([[0,.91],[1,.91],[1,1],[0,1]],base);
    if(detail){
      panel([[.79,.03],[.806,.03],[.828,.9],[.801,.9]],lower,.029);
      if(cfg.livery%3===0)panel([[.24,.49],[.47,.46],[.30,.76]],line,.033);
    }
  }
}
function surfaces(cfg){
  const {skin:b,detail,kind,space,anchors,d:{length:L,span:W,center:H,height},palette:[base,lower,main,accent]}=cfg;
  const top=H-height,region=kind==='regional',cargo=kind==='cargo',transfer=kind==='transfer';
  const tip=anchors.nav[1], span=W/2;
  const metal=space?0x627687:0xbac6cd;
  for(const j of sides) {
    const wing=wingPlan15(kind).map(([y,...rest])=>[j*y,...rest]);
    foil(b,wing,metal);
    for(let i=1;i<wing.length;i++){
      const one=wing[i-1],two=wing[i];
      const point=([y,f,a,z,r],u,lift)=>[mix(f,a,u),y,z-r*lift];
      b.quad(point(one,0,.02),point(two,0,.02),point(two,.08,.793),point(one,.08,.793),edge);
      if(detail || space){
        b.quad(point(one,.28,1.025),point(two,.28,1.025),point(two,.655,.662),point(one,.655,.662),space?lower:0x9eacb6);
        if(i>1 || !space)b.quad(point(one,.69,.638),point(two,.69,.638),point(two,.715,.596),point(one,.715,.596),trim);
      }
    }
    if(!space){
      const [x,,z]=tip;
      if(kind==='heavy'){
        b.quad([x+.48,j*span,z],[x-2.6,j*span,z],[x-1.85,j*span,z-.81],[x-.9,j*span,z-.81],main);
      } else {
        const height=region?1.15:2.07;
        b.quad([x+.25,j*span,z],[x-1.67,j*span,z],[x-2.15,j*span,z-height],[x-1.475,j*span,z-height],main);
        b.quad([x-.98,j*span,z-.6*height],[x-1.95,j*span,z-.6*height],[x-2.08,j*span,z-.82*height],[x-1.32,j*span,z-.82*height],accent);
      }
      const tailZ=region?top+.50:-H*.18;
      foil(b,[[0,-L*.292,-L*.446,tailZ,.207],[j*span*.342,-L*.424,-L*.489,tailZ-.39,.072]],base);
      if(detail) {
        // Flap-track canoes, small inboard fences and the moving split panels.
        for(const t of [.365,.578,.733]){
          const fx=L*(-.136-.092*(t-.35));
          b.loft([[-.062*L,.03],[-.021*L,.19],[.056*L,.105]],8,0x97a6ae,
            (x,y,z)=>[x+fx,y+span*t*j,z+H*(.293-.296*t)],true);
        }
      }
    } else {
      // Separate canted fins and sleeve markings on the short wing tips.
      fin(cfg,j,cargo?6.8:2.52,cargo?-.92:-.53,cargo?8.57:4.2,top,-.175,-.456,-.378,-.46);
      b.quad([tip[0]-.84,j*span,tip[2]],[tip[0]+.37,j*span,tip[2]],
        [tip[0]-.42,j*span,tip[2]-1.35],[tip[0]-1.68,j*span,tip[2]-.97],accent);
      if(transfer)foil(b,[[j*1.7,L*.342,L*.186,.25,.156],[j*4.91,L*.22,L*.166,.09,.058]],base);
    }
  }
  if(!space)fin(cfg,1,0,-.2,0,top,-.241,-.465,region?-.37:-.409,-.482);
}
export function airframe15(cfg) { hull(cfg);surfaces(cfg); }
