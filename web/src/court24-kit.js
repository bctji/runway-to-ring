// A compact indexed batch per finish. Primitives go directly into the
// destination buffers. No per-board, per-leaf or per-window scene nodes.
import * as T from 'three';
import {shade24,maps24,stream24} from './court24-textures.js';
import {offset24} from './court24-plan.js';
export const tau24=Math.PI*2;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const UP=V(0,1,0);
export function kit24({compact,shadows,foliage=false}){
  const maps=maps24(compact,foliage),shade=shade24(compact,shadows),rnd=stream24(242410);
  const primitive=new Map(),finishes=new Map(),palette=new Map();
  const group=new T.Group();group.name='Brookhaven court · 1999';
  const ground=new Set(['turf','walk','road','paint']);
  const names={
    turf:'Bermuda grass',walk:'Poured limestone',road:'Basalt and chips',paint:'Markings and joints',
    wood:'Cedar and bark',roof:'Weathered shingles',brick:'Brick and mortar',detail:'Street furniture',
    trim:'Window frames and fascia',gloss:'Enamel and chrome',leaves:'Dappled canopy',green:'Garden accents'
  };
  function batch(id){
    if(!names[id])throw new Error('Unregistered court material '+id);
    if(!finishes.has(id))finishes.set(id,{p:[],n:[],u:[],col:[],ix:[]});
    return finishes.get(id);
  }
  const pick=arr=>arr[Math.floor(rnd()*arr.length)];
  const color=c=>{
    if(!palette.has(c))palette.set(c,new T.Color(c));
    return palette.get(c);
  };
  const shape=(key,builder)=>{
    if(!primitive.has(key))primitive.set(key,builder());
    return primitive.get(key);
  };
  function frame(q={x:0,z:0,yaw:0}){
    const co=Math.cos(q.yaw),si=Math.sin(q.yaw);
    const tmp=V(),normal=V(),quat=new T.Quaternion(),euler=new T.Euler();
    function add(b,c,x,y,z,nx,ny,nz,u,v,fade=1){
      const X=co*x+si*z+q.x,Z=-si*x+co*z+q.z;
      b.p.push(X,y,Z);b.n.push(co*nx+si*nz,ny,-si*nx+co*nz);
      b.u.push(u,v);b.col.push(c.r*fade,c.g*fade,c.b*fade);
    }
    function face(id,tone,pts,uv,up=false,soft=null){
      const b=batch(id),first=b.p.length/3,n=pts.length;
      const c=color(tone);
      const a=V(...pts[0]),u=V(...pts[1]).sub(a),v=V(...pts[2]).sub(a);
      const cross=V().crossVectors(u,v).normalize();
      const reverse=up&&cross.y<0;if(reverse)cross.negate();
      if(cross.lengthSq()<.99)return;
      for(let j=0;j<n;j++){
        const [x,y,z]=pts[j],g=soft||cross,tex=uv?.[j];
        add(b,c,x,y,z,g.x,g.y,g.z,tex?.[0]??(j===1||j===2?1:0),tex?.[1]??(j>1?1:0));
      }
      for(let j=1;j<n-1;j++){
        if(reverse)b.ix.push(first,first+j+1,first+j);
        else b.ix.push(first,first+j,first+j+1);
      }
    }
    function surface(id,c,pts,repeat=2){
      face(id,c,pts,pts.map(([x,,z])=>[x/repeat,z/repeat]),true);
    }
    function emit(id,tone,g,x,y,z,w,h,d,rot,kind=''){
      const b=batch(id),first=b.p.length/3,c=color(tone);
      const {position,normal:ns,uv}=g.attributes;
      for(let j=0;j<position.count;j++){
        tmp.fromBufferAttribute(position,j);tmp.x*=w;tmp.y*=h;tmp.z*=d;
        normal.fromBufferAttribute(ns,j);
        normal.x/=w;normal.y/=h;normal.z/=d;normal.normalize();
        if(rot){tmp.applyQuaternion(rot);normal.applyQuaternion(rot)}
        let U=uv.getX(j),V=uv.getY(j);
        if(kind==='cube'){
          const W=j<8?d:w,H=j>=8&&j<16?d:h;
          const scale=id==='brick'?[1.97,1.824]:id==='roof'?[2.48,2.34]:id==='wood'?[.75,1.65]:[2.1,2.1];
          U*=W/scale[0];V*=H/scale[1];
        }
        const shadow=normal.y<-.56?.71:1;
        add(b,c,tmp.x+x,tmp.y+y,tmp.z+z,normal.x,normal.y,normal.z,U,V,shadow);
      }
      const indices=g.index?.array;
      if(indices)for(let j=0;j<indices.length;j++)b.ix.push(first+indices[j]);
      else for(let j=0;j<position.count;j++)b.ix.push(first+j);
    }
    const rotation=(yaw,pitch,roll)=>(yaw||pitch||roll)?quat.setFromEuler(euler.set(pitch,yaw,roll,'YXZ')):null;
    function box(id,c,x,y,z,w,h,d,yaw=0,pitch=0,roll=0){
      emit(id,c,shape('cube',()=>new T.BoxGeometry()),x,y,z,w,h,d,rotation(yaw,pitch,roll),'cube');
    }
    function ball(id,c,x,y,z,w,h=w,d=w,n=9){
      const g=shape('ball'+n,()=>new T.SphereGeometry(1,n,Math.max(3,n>>1)));
      emit(id,c,g,x,y,z,w,h,d,null);
    }
    function line(id,c,a,b,r,t=r,n=6,open=false){
      const ratio=t/r;
      const g=shape('post'+[n,ratio,open],()=>new T.CylinderGeometry(ratio,1,1,n,1,open));
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],h=Math.hypot(dx,dy,dz);
      if(h<1e-6)return;
      const rot=quat.setFromUnitVectors(UP,tmp.set(dx,dy,dz).normalize());
      emit(id,c,g,a[0]+dx*.5,a[1]+dy*.5,a[2]+dz*.5,r,h,r,rot);
    }
    function ring(id,c,x,y,z,r,s,yaw=0,pitch=0,roll=0,n=28){
      const g=shape('ring'+[n,s/r],()=>new T.TorusGeometry(1,s/r,6,n));
      emit(id,c,g,x,y,z,r,r,r,rotation(yaw,pitch,roll));
    }
    function curve(id,c,pts,r,n=6){
      const guide=new T.CatmullRomCurve3(pts.map(p=>V(...p)));
      const g=new T.TubeGeometry(guide,Math.max(10,pts.length*4),r,n,false);
      emit(id,c,g,0,0,0,1,1,1,null);g.dispose();
    }
    function pool(x,z,w,d,k){const [a,b]=offset24(q,x,z);shade.pool(a,b,w,d,k)}
    function child(x,z,yaw=0){
      const [X,Z]=offset24(q,x,z);return frame({x:X,z:Z,yaw:yaw+q.yaw});
    }
    return {box,face,surface,ball,ring,line,curve,child,pool};
  }
  function finish(){
    for(const [id,b] of finishes){
      if(!ground.has(id))shade.project(b.p,b.ix,b.u,id==='leaves'?maps.leaves:null);
    }
    const aoMap=shade.finish();
    for(const [id,b] of finishes){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      // Keep positions and both sets of UVs full precision. Normalised
      // bytes suit diffuse colours and normals, especially in stereo.
      geo.setAttribute('normal',new T.BufferAttribute(Int8Array.from(b.n,v=>Math.round(v*127)),3,true));
      geo.setAttribute('color',new T.BufferAttribute(Uint8Array.from(b.col,v=>Math.round(v*255)),3,true));
      if(maps[id])geo.setAttribute('uv',new T.Float32BufferAttribute(b.u,2));
      geo.setIndex(b.ix);geo.computeBoundingSphere();
      const opts={vertexColors:true,map:maps[id]||null};
      if(id==='leaves')Object.assign(opts,{alphaTest:.341,side:T.DoubleSide});
      if(id==='green')opts.side=T.DoubleSide;
      if(ground.has(id)){
        geo.setAttribute('uv1',shade.uv(b.p));opts.aoMap=aoMap;
      }
      const mat=id==='gloss'?new T.MeshPhongMaterial({...opts,specular:0x616365,shininess:46}):new T.MeshLambertMaterial(opts);
      if(ground.has(id)){
        // Use Three's standard AO coordinates for the projected sunlight
        // too. Keep its handling of fog, output encoding and depth intact.
        mat.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',
            '#include <aomap_fragment>\n#ifdef USE_AOMAP\nreflectedLight.directDiffuse *= vec3(ambientOcclusion, pow(ambientOcclusion, .91), pow(ambientOcclusion, .76));\n#endif');
        };
        mat.customProgramCacheKey=()=>'court24-ground-v1';
      }
      const mesh=new T.Mesh(geo,mat);
      mat.name=names[id];mesh.name=names[id];mesh.receiveShadow=shadows;
      mesh.castShadow=shadows&&!ground.has(id);
      group.add(mesh);
    }
    for(const g of primitive.values())g.dispose();
    primitive.clear();palette.clear();finishes.clear();
    return group;
  }
  return {frame,finish,group,rnd,pick,compact};
}
