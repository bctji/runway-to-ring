// The Brookhaven elevation, articulated at real openings. The Court 01
// gables, bay, brick bond, deep teal shutters, porch, garage and heroic
// double-hung front windows all share the original local grade datum. MIT.
import {X,Y,Z,sides,add,mul,oval,pitch24,roll24,C,F,stain} from './house24-mesh.js';
import {walls24,posts24,down24 as D,up24 as U} from './house24-plan.js';
const {PI,sin,cos,atan2,hypot,sqrt}=Math;

function wall24(b,w){
  const {axis,n,at,a,lo,hi,holes,style,t}=w;
  const x=axis==='x',u=x?Z:X,v=x?X:Z,outer=mul(v,n),inner=mul(outer,-1);
  const wall=w.floor===1?b.upper:w.floor===2?b.shop:b.rooms;
  const inside=style==='inside',lit=inside?wall:b.trim;
  const H=inside?.144:.20;
  const point=(q,y,d)=>x?[at+n*d,y,q]:[q,y,at+n*d];
  const piece=(m,q,y,d,L,h,width,c,finish=0)=>{
    m.box(point(q,y,d),[L,h,width],c,finish,[u,Y,outer]);
  };
  function plane(m,left,bottom,right,top,d,normal,c,finish=0){
    m.face([point(left,bottom,d),point(right,bottom,d),point(right,top,d),point(left,top,d)],c,finish,normal);
  }
  // Split along every opening edge. A transom and side lights can safely
  // occupy the same wall station as the lower, swinging entrance.
  const seams=[a,w.b];
  for(const c of holes)seams.push(c.x-c.w/2,c.x+c.w/2);
  if(style==='east')seams.push(-6.40);
  seams.sort((l,r)=>l-r);
  const plaster=w.floor===2?0xcfc6ae:w.floor===1?0xe7deca:C.wall;
  for(let j=1;j<seams.length;j++){
    const left=seams[j-1],right=seams[j],mid=(left+right)/2;
    if(right-left<.0001)continue;
    const cuts=holes.filter(c=>Math.abs(c.x-mid)<c.w/2).sort((p,q)=>p.lo-q.lo);
    const east=style==='east'&&mid> -6.4;
    function slab(y0,y1){
      if(y1-y0<.001)return;
      if(inside||east)plane(east?b.shop:wall,left,y0,right,y1,0,outer,east?0xd4c8b1:plaster,F.wall);
      else plane(b.brick,left,y0,right,y1,0,outer,0xffffff);
      plane(wall,left,y0,right,y1,-t,inner,plaster,F.wall);
    }
    let y=lo;
    for(const c of cuts){slab(y,c.lo);y=c.hi}
    slab(y,hi);
    const fy=w.floor===1?U:w.floor===2?.04:D;
    if(!cuts.length||cuts[0].lo>fy+.19){
      piece(wall,mid,fy+.066,-t-.012,right-left,.132,.024,C.cream);
      piece(wall,mid,fy+.136,-t-.015,right-left,.019,.031,C.trim);
      if(inside||east)piece(east?b.shop:wall,mid,(east?.04:fy)+.062,.014,right-left,.124,.028,C.cream);
      if(!inside&&!east&&w.floor===0)
        piece(b.trim,mid,.123,.009,right-left,.246,.02,0x907e6c);
    }
    if(w.floor!==2){
      const y=w.floor===1?6.153:3.099;
      piece(wall,mid,y,-t-.036,right-left,.094,.072,C.trim);
      if(inside)piece(wall,mid,y,.036,right-left,.094,.072,C.trim);
    }
  }
  for(const c of holes){
    const q=c.x,y=(c.lo+c.hi)/2,L=c.w,h=c.hi-c.lo;
    const simple=c.kind==='light',window=c.kind==='window',fixed=c.kind==='fixed';
    const slider=c.kind==='back'||c.kind==='balcony';
    const glass=window||simple||fixed;
    const garage=c.kind==='garage',inset=inside||c.kind==='utility';
    // The reveal itself has depth. No opaque pane seals a visual opening.
    for(const s of sides){
      const j=q+L*s/2;
      if(!(slider&&s>0||fixed&&s<0))
        piece(wall,j,y,-H*.5,.029,h,H,C.linen);
      if(!simple&&!(slider&&s>0||fixed&&s<0)){
        piece(lit,j+.049*s,y,.044,.108,h+.087,.097,C.trim);
        piece(wall,j+.036*s,y,-t-.021,.084,h+.081,.043,C.cream);
      }
    }
    piece(wall,q,c.hi,-H*.5,L,.032,H,C.linen);
    piece(lit,q,c.hi+.045,.046,L+.148,.098,.102,C.trim);
    piece(wall,q,c.hi+.037,-t-.023,L+.135,.087,.045,C.cream);
    if(glass&&!fixed){
      piece(wall,q,c.lo,-t*.58,L+.036,.049,t+.068,C.linen);
      piece(lit,q,c.lo-.034,.056,L+.183,.081,.17,C.trim);
    }else{
      const top=garage?.04:c.lo;
      piece(wall,q,top-.022,-t/2,L,.044,t+.021,inset?C.oak:C.stone,inset?F.wood:0);
    }
    if(!glass)continue;
    const d=fixed?-.146:-.078;
    plane(b.glass,q-L/2,c.lo,q+L/2,c.hi,d,outer,0xffffff);
    for(const s of sides){
      piece(lit,q+L*.5*s,y,d,L>.5?.049:.024,h+.022,.131,C.trim);
      piece(lit,q,y+h*.5*s,d,L,.044,.129,C.trim);
    }
    if(simple){
      if(h>.5)for(let j=1;j<6;j++)piece(lit,q,c.lo+h*j/6,d,L,.022,.061,C.trim);
      continue;
    }
    if(fixed){
      piece(lit,q,y,d,L,.042,.063,C.trim);
      piece(lit,q,y,d,.036,h,.064,C.trim);
      continue;
    }
    piece(lit,q,y,d,.053,h,.085,C.trim);
    piece(lit,q,y,d,L,.064,.097,C.trim);
    const decorative=n>0&&!x&&w.floor!==2;
    if(decorative){
      for(const s of sides){
        piece(lit,q+L*.25*s,y,d,.019,h,.046,C.trim);
        piece(lit,q,y+h*.25*s,d,L,.023,.057,C.trim);
      }
      const bricks=Math.round((L+.22)/.094),step=(L+.22)/bricks;
      for(let i=0;i<bricks;i++)piece(lit,q+step*(i-.5*(bricks-1)),c.hi+.157,.042,step-.008,.136,.085,
        i%3===1?0xa8553e:0x914533);
    }
    piece(wall,q,c.lo-.026,-t-.065,L+.198,.082,.161,C.cream);
    if(c.shutters){
      for(const s of sides){
        const sx=q+s*(L/2+.27);
        piece(lit,sx,y,.068,.396,h+.065,.089,C.sage,F.paint);
        piece(lit,sx,y,.116,.303,h-.09,.026,0x152c2b);
        for(let k=0;k<21;k++){
          const cy=c.lo+.1+(h-.2)*k/20;
          lit.face([point(sx-.151,cy-.025,.159),point(sx+.151,cy-.025,.159),
            point(sx+.151,cy+.025,.133),point(sx-.151,cy+.025,.133)],C.sage,F.paint,outer);
        }
        piece(lit,sx,y,.135,.331,.067,.049,C.sage,F.paint);
      }
    }
    // A short headrail and two raised blind slats keep the family rooms
    // light enough to see outside from a seated or a standing eye.
    if(w.floor!==2){
      piece(wall,q,c.hi-.024,-t-.049,L+.111,.079,.084,C.cream);
      for(let i=0;i<3;i++)piece(wall,q,c.hi-.084-i*.031,-t-.031,L,.012,.051,C.linen);
      piece(wall,q+L*.421,c.hi-.24,-t-.044,.006,.431,.007,C.brown);
    }
  }
}

function roof(b,x,y,z,w,d,rise,across=false){
  const a=atan2(rise,w/2),length=hypot(w/2,rise);
  const r=b.roof,t=b.trim;
  for(const s of sides){
    if(across){
      const axes=pitch24(s*a);
      r.b(x,y+rise*.5,z+s*w*.25,d,.153,length+.063,0xffffff,0,axes);
      t.b(x,y-.106,z+s*(w*.5-.127),d-.091,.202,.243,C.soffit);
      for(const i of sides)t.b(x+i*(d/2-.039),y+rise*.5-.078,z+s*w*.25,.143,.213,length+.08,C.trim,0,axes);
      t.b(x,y-.089,z+s*(w*.5+.025),d,.167,.105,C.trim);
      t.b(x,y-.125,z+s*(w*.5-.236),d-.081,.094,.497,C.soffit);
    }else{
      const axes=roll24(-s*a);
      const garage=x>0,clip=garage&&s<0;
      // The garage roof meets the tall east wall. Trim the hidden return
      // there, or a solid roof would project into the top of the stairs.
      const tile=(cx,cz,L,depth,cy)=>r.b(cx,cy,cz,L,.144,depth,0xffffff,0,axes);
      if(clip){
        const half=(x-2.181)*.5;
        tile(x-half,(z-d*.5)/2,2*half/cos(a)+.022,d*.5-z,y+rise-half*Math.tan(a));
        tile(x+s*w*.25,(z+d*.5)/2,length+.042,z+d*.5,y+rise*.5);
      }else tile(x+s*w*.25,z,length+.042,d,y+rise*.5);
      const depth=clip?z+d*.5:d,cz=clip?depth/2:z;
      t.b(x+s*(w*.5-.126),y-.081,cz,.26,.202,depth-.021,C.soffit);
      t.b(x+s*(w*.5+.02),y-.069,cz,.104,.158,depth,C.trim);
      t.b(x+s*w*.25,y+rise*.5-.061,z+d*.5,length+.061,.213,.14,C.trim,0,axes);
      t.b(x+s*w*.246,y+rise*.5-.204,z+d*.5-.107,length-.115,.063,.094,C.soffit,0,axes);
    }
  }
  t.b(x,y+rise+.066,z,across?d:.129,.101,across?.14:d,C.zinc);
}
function upper(b){
  const t=b.trim;
  roof(b,-3.16,6.34,-5.17,11.22,11.51,2.91,true);
  for(const s of sides){
    const x=s>0?2.18:-8.50;
    t.face([[x,6.31,.235],[x,6.31,-10.56],[x,9.215,-5.17]],0xcbbfa6,0,mul(X,s));
    t.b(x+s*.029,7.215,-5.17,.053,.822,1.126,C.shade);
    for(let i=0;i<9;i++)t.b(x+s*.067,6.872+i*.087,-5.17,.079,.061,1.095,C.soffit);
  }
  b.brick.face([[-8.69,6.28,1.246],[-3.31,6.28,1.246],[-6,8.906,1.246]],0xffffff,0,Z);
  roof(b,-6,6.25,-1.342,5.76,6.038,2.68);
  t.b(-6,6.31,1.349,5.081,.137,.163,C.trim);
  t.b(-6,.296,1.298,5,.178,.162,C.soffit);
  // A working-depth louver in an ivory surround, a signature of Court 01.
  t.rod([-6,7.22,1.21],[-6,7.22,1.367],.437,C.trim,0,28);
  t.rod([-6,7.22,1.365],[-6,7.22,1.382],.343,C.shade,0,28);
  for(let i=-3;i<=3;i++)t.b(-6,7.22+i*.08,1.409,2*sqrt(.105-(i*.08)**2),.044,.065,C.trim,0,pitch24(-.26));
  roof(b,5.14,3.41,-2.105,7.407,8.926,2.906);
  t.b(5.14,3.392,2.129,6.865,.196,.295,C.trim);
  t.face([[1.659,3.415,2.151],[8.622,3.415,2.151],[5.14,6.277,2.151]],0xcfc1a7,0,Z);
  t.face([[2.18,3.424,-6.402],[8.603,3.424,-6.402],[5.14,6.278,-6.402],[2.18,3.974,-6.402]],0xcfc1a7,0,[0,0,-1]);
  for(let y=3.56;y<6.156;y+=.153){
    t.b(5.14,y,2.174,6.693*(1-(y-3.461)/2.731),.138,.062,0xe0d1b5,0,pitch24(-.072));
  }
  t.b(5.14,4.623,2.204,1.203,.914,.116,C.trim);
  t.b(5.14,4.626,2.277,1.064,.742,.051,0x162e2e);
  for(let i=0;i<9;i++)t.b(5.14,4.317+i*.077,2.306,1.037,.049,.062,C.sage,F.paint,pitch24(-.29));
  b.brick.b(-7.16,7.997,-6.21,1.235,3.22,.904,0xffffff);
  t.b(-7.16,9.594,-6.21,1.388,.175,1.04,C.soffit);
  t.b(-7.16,9.74,-6.21,1.21,.17,.84,C.zinc);
}
function lamp(b,x,y,z,s=1){
  const a=b.trim;
  a.b(x,y,z+s*.073,.091,.324,.105,C.bronze);
  a.b(x,y+.103,z+s*.177,.045,.051,.243,C.bronze);
  const q=z+s*.248;
  b.rooms.b(x,y-.082,q,.129,.205,.129,C.warm,F.bulb);
  a.b(x,y-.194,q,.178,.041,.172,C.bronze);
  for(const i of sides)for(const j of sides)a.b(x+.067*i,y-.078,q+.067*j,.009,.213,.009,C.bronze);
  a.rod([x,y+.021,q],[x,y+.139,q],.149,C.bronze,0,4,.021);
  a.rod([x,y+.136,q],[x,y+.182,q],.018,C.brass);
}
function address(a,x,y,z,h){
  const w=h*.54;
  // Stamped brass 1999, viewed from the path.
  for(let j=0;j<4;j++){
    const u=x+(j-1.5)*w*1.33;
    a.b(u+w*.397,y,z,w*.174,h,.019,C.brass);
    if(j){
      a.b(u-w*.412,y+h*.226,z,w*.163,h*.544,.019,C.brass);
      for(const v of [-.447,0,.447])a.b(u,y+v*h,z,w*.91,h*.096,.019,C.brass);
    }else a.b(u+w*.228,y+h*.389,z,w*.432,h*.098,.019,C.brass);
  }
}
function entry(b){
  const t=b.trim,mid=-.62;
  t.b(mid,.142,.96,5.831,.35,2.001,C.stone);
  t.b(mid,.316,.951,5.842,.018,2.006,0xd8c8ae);
  t.b(-.54,.106,2.108,2.617,.22,.329,C.stone);
  t.b(-.54,.052,2.43,2.648,.112,.32,C.stone);
  for(const [y,z] of [[.216,2.269],[.108,2.588]])t.b(-.54,y-.015,z,2.65,.032,.043,C.soffit);
  t.b(mid,3.112,1.025,5.939,.209,2.412,C.soffit);
  b.roof.b(mid,3.474,1.02,6.261,.172,2.651,0xffffff,0,pitch24(.242));
  t.b(mid,3.081,2.298,6.254,.234,.166,C.trim);
  for(const [x,z] of posts24.slice(0,4)){
    t.b(x,1.742,z,.187,2.658,.19,C.trim);
    b.brick.b(x,.713,z,.391,.802,.384,0xffffff);
    for(const [y,w] of [[1.15,.463],[2.8,.245],[2.93,.336],[.36,.46]])
      t.b(x,y,z,w,.119,w,C.trim);
  }
  for(const x of [-1.707,.618])lamp(b,x,2.108,0);
  for(const s of sides)lamp(b,5.14+s*3.103,2.263,2.148);
  t.b(5.14,3.087,2.177,.733,.241,.067,C.bronze);
  address(t,5.14,3.087,2.222,.162);
  t.b(-.54,2.959,.056,.441,.141,.039,C.bronze);
  address(t,-.54,2.96,.084,.112);
  // Coir mat and a real brass doorbell.
  t.b(-.54,.334,.432,1.016,.018,.617,0x775941);
  t.b(-.54,.344,.432,.873,.003,.511,0xb68752);
  t.b(.475,1.516,.05,.072,.139,.042,C.brass);
  t.rod([.475,1.514,.069],[.475,1.514,.084],.02,C.trim);
  // Three linked paint samples hung below the light. The garage bench
  // carries the matching tins.
  t.b(-1.585,1.455,.024,.227,.187,.037,C.trim);
  for(let i=0;i<3;i++){
    const x=-1.65+i*.065;
    t.b(x,1.456,.05,.058,.151,.019,[C.sage,0x374760,0x873b32][i]);
    t.rod([x,1.512,.059],[x,1.512,.064],.007,C.brass,0,6);
  }
  for(const [x,h,z] of [[-8.488,6.28,1.308],[-3.517,6.28,1.312],[8.456,3.424,2.216],[1.821,3.36,2.211]]){
    t.rod([x,.255,z],[x,h,z],.051,C.trim,0,8);
    t.rod([x,.259,z],[x,.118,z+.253],.057,C.trim);
  }
}

function balcony(b){
  const t=b.trim;
  t.b(-2.45,.155,-11.825,7.3,.329,3.05,C.stone);
  t.b(-2.45,.321,-11.825,7.3,.008,3.05,C.soffit);
  t.b(-.97,.106,-13.5125,2.552,.22,.325,C.stone);
  t.b(-.97,.05,-13.8375,2.552,.116,.325,C.stone);
  t.b(-2.45,3.257,-11.825,7.3,.241,3.05,C.soffit);
  t.b(-2.45,3.276,-13.325,7.402,.204,.108,C.trim);
  for(let i=0;i<22;i++){
    const z=-10.30-(i+.5)*3.05/22;
    t.b(-2.45,3.363,z,7.29,.044,.136,stain(C.oak,.87+.121*(i%3)));
  }
  for(const [x,z,w] of posts24.slice(4)){
    t.b(x,1.708,z,w,2.811,w,C.trim);
    b.brick.b(x,.613,z,.312,.635,.319,0xffffff);
    t.b(x,.936,z,.362,.108,.367,C.soffit);
    t.b(x,3.061,z,.316,.226,.313,C.trim);
  }
  const rail=(x,z,length,across)=>{
    const pos=(a,y)=>[x+(across?a:0),y,z+(across?0:a)];
    for(const [y,r] of [[U+.126,.071],[U+1.038,.094]]){
      t.box(pos(0,y),across?[length,.079,r]:[r,.079,length],C.trim);
    }
    const count=Math.ceil(length/.142);
    for(let i=0;i<=count;i++){
      const major=i===0||i===count||i%13===0,w=major?.109:.029;
      t.box(pos(length*(i/count-.5),U+.547),[w,major?1.13:.926,w],major?C.trim:C.sage,major?0:F.paint);
    }
  };
  rail(-2.45,-13.26,7.10,true);
  for(const x of [-5.999,1.099])rail(x,-11.784,2.956,false);
  for(const y of [2.242,5.235])lamp(b,-1.868,y,-10.30,-1);
}
export function shell24(b){
  for(const w of walls24)wall24(b,w);
  upper(b);entry(b);balcony(b);
}
