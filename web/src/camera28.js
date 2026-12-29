// The app's own 3D frame, without HTML controls, controllers or cockpit
// overlays. A shutter reads exactly once. Never request a device camera.
import * as T from 'three';
function frame28(w,h){
  if(!Number.isFinite(w+h)||w<16||h<16)throw Error('capture');
  const scale=Math.min(1,1800/Math.max(w,h),Math.sqrt(2150000/(w*h)));
  const c=document.createElement('canvas');
  c.width=Math.round(w*scale);c.height=Math.round(h*scale);return c
}
function develop(canvas){
  return new Promise((ok,no)=>canvas.toBlob(blob=>{
    if(!blob?.size||blob.type!=='image/jpeg')no(Error('capture'));
    else if(blob.size>3*1024*1024)no(Error('large'));
    else ok(blob)
  },'image/jpeg',.935))
}
export function flat28(renderer){
  const src=renderer.domElement,c=frame28(src.width,src.height);
  const g=c.getContext('2d',{alpha:false});
  g.imageSmoothingQuality='high';g.drawImage(src,0,0,c.width,c.height);
  return develop(c)
}
export function leftEye28(renderer,v,drawWorld){
  // Some XR runtimes don't permit a read from the headset framebuffer.
  // Reuse its real asymmetric left-eye projection in a private color target.
  const c=frame28(v.width,v.height),{width:w,height:h}=c;
  const target=new T.WebGLRenderTarget(w,h,{depthBuffer:true,stencilBuffer:false});
  // Use the same output transform as the headset. This also reuses the
  // resident world shaders on the first shutter instead of recompiling them.
  target.isXRRenderTarget=true;
  target.texture.colorSpace=renderer.outputColorSpace;
  // The XR material writes display-encoded colors. Use byte storage here,
  // or the framebuffer would apply a second sRGB conversion to the photo.
  target.texture.internalFormat='RGBA8';
  const old=renderer.getRenderTarget(),rgba=new Uint8Array(w*h*4);
  try{
    renderer.setRenderTarget(target);renderer.clear(true,true,false);
    drawWorld();
    renderer.readRenderTargetPixels(target,0,0,w,h,rgba)
  }finally{
    renderer.setRenderTarget(old);target.dispose()
  }
  const g=c.getContext('2d',{alpha:false}),shot=g.createImageData(w,h);
  let lit=0;
  for(let y=0;y<h;y++){
    const row=rgba.subarray(y*w*4,(y+1)*w*4);
    if(!lit&&row.some((v,i)=>i%4!==3&&v>3))lit++;
    shot.data.set(row,(h-y-1)*w*4)
  }
  if(!lit)throw Error('capture');
  g.putImageData(shot,0,0);
  return develop(c)
}
export async function image28(blob){
  if(!(blob instanceof Blob)||blob.type!=='image/jpeg'||!blob.size||blob.size>3*1024*1024)throw Error('invalid');
  const url=URL.createObjectURL(blob);
  try{
    const img=new Image();img.src=url;await img.decode();
    if(!img.naturalWidth||!img.naturalHeight||Math.max(img.naturalHeight,img.naturalWidth)>1800)throw Error('invalid');
    return img
  }finally{URL.revokeObjectURL(url)}
}

// Existing wood surrounds in the living room and suite. The framed card
// replaces the picture surface, not the room or its exterior projection.
// Current device-local print on the Prairie computer. Never serialized into a home.
export const computer29={item:null};
export const gallery28={homestead:null,riviera:null};
export function fit28(g,img,x,y,w,h){
  const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight);
  const a=img.naturalWidth*scale,b=img.naturalHeight*scale;
  g.drawImage(img,x+(w-a)/2,y+(h-b)/2,a,b)
}

export function updatePrint28(site,recorded){
  const house=!!site.house,slot=house?'homestead':'riviera';
  const current=recorded===undefined?gallery28[slot]:recorded;
  if(site.picture28?.current===current||!current&&!site.picture28)return;
  removePrint28(site);
  if(!current)return;
  const width=house?1.878:2.538,height=house?.916:1.366;
  const canvas=document.createElement('canvas');
  canvas.width=1280;canvas.height=Math.round(canvas.width*height/width);
  const g=canvas.getContext('2d');g.fillStyle='#e7ddc7';g.fillRect(0,0,canvas.width,canvas.height);
  const photo=current.image,scale=Math.min((canvas.width-58)/photo.naturalWidth,(canvas.height-46)/photo.naturalHeight);
  const x=(canvas.width-scale*photo.naturalWidth)/2,y=(canvas.height-scale*photo.naturalHeight)/2;
  // Fit a matte to the photograph. A square headset view stays square.
  g.fillStyle='#988e7d';g.fillRect(x-3,y-3,canvas.width-2*x+6,canvas.height-2*y+6);
  g.fillStyle='#514e47';g.fillRect(x-1,y-1,canvas.width-2*x+2,canvas.height-2*y+2);
  if(house&&current.second?.image){
    const mid=canvas.height/2;
    g.fillStyle='#e7ddc7';g.fillRect(0,0,canvas.width,canvas.height);
    for(const [i,img]of [photo,current.second.image].entries()){
      const factor=Math.min(590/img.naturalWidth,(canvas.height-76)/img.naturalHeight);
      const w=img.naturalWidth*factor,h=img.naturalHeight*factor;
      const a=(i?948:332)-w/2,b=mid-h/2;
      g.fillStyle='#978976';g.fillRect(a-4,b-4,w+8,h+8);
      g.fillStyle='#292928';g.fillRect(a-2,b-2,w+4,h+4);
      fit28(g,img,a,b,w,h)
    }
  }else fit28(g,photo,x,y,canvas.width-2*x,canvas.height-2*y);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const m=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,toneMapped:false}));
  m.name='Flight album · '+slot;
  if(house){
    m.position.set(-5.946,.325+1.842,-4.501+.062);site.house.group.add(m)
  }else{
    m.position.set(4.81,2.271,7.564);m.rotation.y=Math.PI;site.hotel.rooms.suite.add(m)
  }
  site.picture28={current,mesh:m}
}
export function removePrint28(site){
  const m=site.picture28?.mesh;
  if(m){m.removeFromParent();m.geometry.dispose();m.material.map.dispose();m.material.dispose()}
  site.picture28=null
}
