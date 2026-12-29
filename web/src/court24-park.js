import * as T from 'three';
import {tau24} from './court24-kit.js';
import {car24,turn24,home24,court24Anchors} from './court24-plan.js';
const {sin,cos,PI,min,max,hypot}=Math;
const trim=0xd3cbbc,ink=0x24272c,glass=0x263f51,panel=0x405e74;

function wagon(kit){
  const {box,ball,line,face,pool,ring}=kit.frame(car24),base=turn24.road;
  const y=h=>h+base;
  box('gloss',panel,0,y(.654),0,4.808,.517,1.813);
  box('gloss',0x324e64,-.215,y(.899),0,4.331,.183,1.806);
  box('gloss',0x4e6879,1.826,y(.927),0,1.104,.073,1.782,0,0,-.046);
  box('detail',ink,-.12,y(.373),0,4.192,.111,1.621);
  box('gloss',panel,-.613,y(1.521),0,2.878,.093,1.598);
  const end=(x,h,z)=>[x,y(h),z];
  face('gloss',0x416074,[end(1.473,.988,.853),end(1.473,.988,-.853),end(.84,1.518,-.779),end(.84,1.518,.779)]);
  face('gloss',glass,[end(-2.374,.965,-.84),end(-2.374,.965,.84),end(-2.044,1.518,.779),end(-2.044,1.518,-.779)]);
  for(const s of [-1,1]){
    const window=[end(-2.386,.958,s*.856),end(1.483,.958,s*.856),end(.839,1.517,s*.786),end(-2.043,1.517,s*.786)];
    face('gloss',glass,s<0?window.reverse():window);
    for(const [x,u,w] of [[-2.37,-2.025,.092],[-1.268,-1.222,.053],[-.307,-.348,.057],[1.466,.838,.068]]){
      line('gloss',panel,end(x,.945,s*.845),end(u,1.529,s*.787),w,w*.824,6);
    }
    box('detail',ink,-.016,y(.631),s*.914,4.589,.083,.029);
    box('gloss',trim,-.23,y(.972),s*.891,4.167,.031,.044);
    for(const x of [-1.07,.017]){
      box('gloss',trim,x,y(.861),s*.923,.196,.044,.023);
      box('detail',ink,x-.202,y(.804),s*.91,.013,.303,.012);
    }
    box('gloss',panel,1.233,y(1.053),s*.963,.196,.113,.179,.21*s);
    box('detail',ink,1.186,y(1.053),s*.98,.109,.081,.136);
    box('gloss',ink,-.613,y(1.633),s*.665,2.441,.054,.063);
    for(const x of [-1.573,.33])box('detail',ink,x,y(1.59),s*.666,.141,.081,.092);
    for(const x of [-1.558,1.547]){
      line('detail',0x15191c,end(x,.353,s*.618),end(x,.353,s*.959),.351,.351,21);
      line('gloss',trim,end(x,.353,s*.96),end(x,.353,s*.978),.236,.229,18);
      line('gloss',0x565e68,end(x,.353,s*.98),end(x,.353,s*.992),.081,.081,10);
      ring('detail',0x323338,x,y(.353),s*.961,.284,.012,0,0,0,18);
      for(let k=0;k<6;k++){
        const a=k*PI/3;
        box('gloss',0x5e6468,x+.149*cos(a),y(.353+.149*sin(a)),s*.981,.063,.042,.009,0,0,a);
      }
      pool(x,s*.826,1.209,.75,.77);
    }
    box('gloss',0xffe8ab,2.413,y(.775),s*.602,.038,.151,.479);
    box('gloss',0xf69a39,2.402,y(.723),s*.843,.065,.114,.119);
    box('gloss',0xac3327,-2.411,y(.774),s*.703,.052,.189,.343);
    box('gloss',0xf4bc61,-2.413,y(.881),s*.701,.047,.052,.338);
    box('detail',ink,s*2.39,y(.508),0,.117,.143,1.863);
    box('gloss',trim,s*2.457,y(.512),0,.024,.145,.338);
    line('gloss',trim,end(s*1.035-.605,1.644,-.683),end(s*1.035-.605,1.644,.683),.019);
  }
  box('detail',ink,2.409,y(.758),0,.056,.195,.708);
  for(let j=0;j<4;j++)box('gloss',0x707780,2.435,y(.687+j*.049),0,.024,.014,.704);
  ball('gloss',trim,2.46,y(.756),0,.016,.049,.059,7);
  pool(0,0,7.51,3.951,.728);
}
function picnic(kit){
  const {box,line,pool}=kit.frame().child(-15.69,10.39);
  for(let j=-2;j<=2;j++){
    box('wood',0xc49465,0,.467,j*.105,2.28,.048,.096);
    if(j!==-2)box('wood',0xbb8e55,0,.756+j*.117,-.31-j*.014,2.28,.098,.046,0,-.1);
  }
  for(const x of [-.849,.849]){
    for(const z of [-.202,.202])line('detail',ink,[x,0,z],[x,.435,z],.041);
    box('detail',ink,x,.415,0,.064,.069,.645);
    line('detail',ink,[x,.386,-.277],[x,.995,-.381],.037);
  }
  pool(0,0,3.73,1.864,.45);
}
function charging(kit){
  const {box,line,pool,curve}=kit.frame().child(-8,11);
  const wood=0xb8804d;
  for(const s of [-1,1]){
    box('wood',0x8c613d,0,.797,s*.394,2.232,.101,.079);
    for(const t of [-1,1]){
      box('wood',wood,s*1.053,.446,t*.317,.093,.849,.093);
      line('detail',0x776d55,[s*1.095,.44,t*.314],[s*.778,.796,t*.314],.039,.037,5);
    }
    box('wood',0x89613c,s*1.053,.374,0,.101,.12,.711);
  }
  for(let i=0;i<7;i++)box('wood',i%2?0xd39b5b:0xbf8c58,0,.873,(i-3)/7,2.4,.054,.14);
  box('wood',wood,0,.344,0,2.204,.118,.095);
  // The charge controller sits at the end of the bench. The central
  // 1.7 m is empty for the flight model, including when it is absent.
  box('detail',ink,-1.046,.981,-.146,.23,.153,.34);
  box('gloss',0x66787f,-1.046,1.058,-.146,.177,.017,.248);
  box('detail',0x293331,-1.046,1.071,-.183,.137,.014,.09);
  for(let j=0;j<3;j++)box('detail',0x7cbf66,-1.095+j*.036,1.081,-.187,.019,.007,.039);
  curve('detail',ink,[[-1.16,.956,-.196],[-1.291,.804,-.198],[-1.194,.604,-.217],[-1.064,.143,-.139]],.011);
  curve('detail',0xb94c36,[[-1.104,.958,.019],[-1.09,.923,.284],[-.899,.915,.3],[-.863,.917,.128]],.009);
  box('detail',ink,-.865,.922,.12,.032,.026,.068);
  pool(0,0,3.52,2.33,.61);
}
function windsock(kit){
  const {box,line,pool}=kit.frame();
  const [x,y,z]=court24Anchors.sock;
  line('gloss',0xb1b6bd,[x,0,z],[x,y+.109,z],.047,.027,8);
  for(let i=0;i<5;i++)line('detail',0xd45a34,[x,.251+i*.57,z],[x,.438+i*.57,z],.048-i*.003,.047-i*.003,8);
  box('detail',ink,x,.04,z,.24,.08,.24);pool(x,z,1.06,1.06);
  const n=kit.compact?8:12,count=6,p=new Float32Array((count+1)*n*3),idx=[],color=[];
  const red=new T.Color(0xf15629),white=new T.Color(0xf5ead1);
  // Separate rings at each seam keep painted stripes crisp at any yaw.
  for(let i=0;i<count;i++)for(let j=0;j<n;j++){
    const k=i*n+j,l=i*n+(j+1)%n;
    for(const a of [k,k+n,l,l,k+n,l+n]){
      idx.push(a);color.push(...(i%2?white:red).toArray());
    }
  }
  const geo=new T.BufferGeometry(),attr=new T.BufferAttribute(new Float32Array(idx.length*3),3);
  attr.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',attr);geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geo.boundingSphere=new T.Sphere(new T.Vector3(x,y,z),1.47);
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  m.name='Pilot field · wind streamer';kit.group.add(m);
  return (time,windX=.4,windZ=0)=>{
    const speed=hypot(windX,windZ),ux=speed<.01?1:windX/speed,uz=speed<.01?0:windZ/speed;
    const fill=min(1,speed/.92);
    for(let i=0,k=0;i<=count;i++){
      const t=i/count,d=.086+t*(.328+fill*.651),r=.166-.077*t;
      const a=t*.038*sin(time*3.81-t*4.72);
      for(let j=0;j<n;j++){
        const b=j*tau24/n,w=r*cos(b)+a;
        p[k++]=x+d*ux-w*uz;
        p[k++]=y-.896*(1-.938*fill)*t*t+r*sin(b)+.019*t*cos(3.515*time-t*5.25);
        p[k++]=z+d*uz+w*ux;
      }
    }
    for(let i=0;i<idx.length;i++){const k=3*idx[i];attr.setXYZ(i,p[k],p[k+1],p[k+2])}
    attr.needsUpdate=true;
  };
}
function sprinkler(kit){
  const {rnd,compact}=kit;
  const count=compact?221:493;
  const phases=Float32Array.from({length:count*3},rnd);
  const geo=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(count*3),3);
  pos.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',pos);
  geo.boundingSphere=new T.Sphere(new T.Vector3(-5.4,1,7.61),5.7);
  const spray=new T.Points(geo,new T.PointsMaterial({
    color:0xcceefc,size:.033,transparent:true,opacity:.79,
    blending:T.AdditiveBlending,depthWrite:false,toneMapped:false
  }));
  spray.name='Garden · travelling sprinkler';
  spray.position.set(home24.x,0,home24.z);spray.rotation.y=home24.yaw;
  kit.group.add(spray);
  return (time,on)=>{
    spray.visible=on;if(!on)return;
    for(let i=0;i<count;i++){
      const s=phases[i+count],v=5.38+s*.398,d=(v+Math.sqrt(v*v+4.49))/9.81;
      const age=((time/d+phases[i])%1)*d;
      const angle=.852*sin((time-age)*1.163)+(phases[i+count*2]-.49)*.127;
      const range=(2.872+s*1.155)*age;
      pos.setXYZ(i,-5.4+sin(angle)*range,.229+v*age-4.905*age*age,5.924+cos(angle)*range);
    }
    pos.needsUpdate=true;
  };
}
export function park24(kit){
  wagon(kit);picnic(kit);charging(kit);
  const sock=windsock(kit),jets=sprinkler(kit);
  let lastTime=-1,lastX,lastZ,wet;
  return (seconds,{windX=.4,windZ=0,sprinkler=true}={})=>{
    const t=Number.isFinite(seconds)?max(0,seconds):0,x=Number.isFinite(windX)?windX:.4,z=Number.isFinite(windZ)?windZ:0;
    if(lastTime!==t||x!==lastX||z!==lastZ)sock(t,x,z);
    if(lastTime!==t||wet!==sprinkler)jets(t,sprinkler);
    lastTime=t;lastX=x;lastZ=z;wet=sprinkler;
  };
}
