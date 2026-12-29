// The upstairs CRT is a 4:3 surface fixed in the cabinet. Its built-in
// title card is painted a pixel at a time. The host can replace it with
// its live game texture without giving this furniture any input focus. MIT.
import * as T from 'three';
import {up24} from './house24-plan.js';
export const desktop24=Object.freeze({
  x:-6,y:up24+1.051,z:.302,w:.356,h:.267,
  seat:Object.freeze({x:-6,y:up24+1.17,z:-.541,yaw:Math.PI,pitch:-.14}),
});

function title24(){
  const w=256,h=192,data=new Uint8Array(w*h*4);
  const put=(x,y,c)=>{
    x=Math.round(x);y=Math.round(y);
    if(x<0||x>=w||y<0||y>=h)return;
    const i=((h-y-1)*w+x)*4;
    data[i]=c>>16;data[i+1]=(c>>8)&255;data[i+2]=c&255;data[i+3]=255;
  };
  const glyphs={
    R:[30,17,17,30,20,18,17],I:[31,4,4,4,4,4,31],N:[17,25,25,21,19,19,17],
    G:[15,16,16,23,17,17,15],F:[31,16,16,30,16,16,16],L:[16,16,16,16,16,16,31],
    H:[17,17,17,31,17,17,17],T:[31,4,4,4,4,4,4],0:[14,17,19,21,25,17,14],
    7:[31,1,2,4,8,8,8],'.':[0,0,0,0,0,12,12],
  };
  function line(word,x,y,size,col){
    for(const letter of word){
      const rows=glyphs[letter];
      if(rows)for(let r=0;r<7;r++)for(let j=0;j<5;j++)if(rows[r]&(16>>j)){
        for(let dy=0;dy<size;dy++)for(let dx=0;dx<size;dx++)put(x+size*j+dx,y+size*r+dy,col);
      }
      x+=size*6;
    }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dy=y-103,edge=Math.abs(x-128);
    let c=dy<0?[0x112a55,0x144171,0x266498,0x5295b1,0xe8b368][Math.floor(y/21)]:0x476347;
    if(dy<0){
      const r=Math.hypot((x-128)*.53,y-112);
      if(r<61&&r>56)c=r>59?0xeaf5ed:0x7a8da8;
      if(y>91+Math.sin(x*.057)*4+Math.sin(x*.37)*2)c=0x263b58;
      if(y<36&&(x*113+y*73)%317===0)c=0xffffff;
    }else{
      if(edge<dy*.928+4)c=0x27303a;
      if(Math.abs(edge-dy*.85-3)<1.1||edge<dy*.03&&Math.floor(Math.sqrt(dy)*1.4)%2===0)c=0xfff1c0;
      if(Math.abs(edge-dy*1.11-8)<1.5&&dy%10===0)c=0xffd43e;
      if(y>178)c=0x151e26;
    }
    put(x,y,c);
  }
  line('RING FLIGHT',31,13,3,0x15233b);line('RING FLIGHT',30,12,3,0xfff2ce);
  line('0.7',112,39,2,0xfbc441);
  const t=new T.DataTexture(data,w,h);
  t.colorSpace=T.SRGBColorSpace;t.magFilter=t.minFilter=T.NearestFilter;t.needsUpdate=true;
  return t;
}

export function display24(){
  const {x,y,z,w,h}=desktop24;
  const vertices=[],uv=[],indices=[];
  for(let j=0;j<=8;j++)for(let i=0;i<=10;i++){
    const a=i/10,b=j/8,k=vertices.length/3;
    vertices.push(x+(.5-a)*w,y+(b-.5)*h,z+.018*((a-.5)**2+(b-.5)**2));
    uv.push(a,b);
    if(i&&j)indices.push(k-12,k-11,k,k-12,k,k-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  const title=title24();
  const mat=new T.MeshBasicMaterial({map:title,toneMapped:false});
  const mesh=new T.Mesh(g,mat);mesh.name='Upstairs · desktop CRT';
  mesh.visible=false;
  return {mesh,set(t){mat.map=t??title},dispose(){title.dispose();mat.dispose()}};
}
