// Compact, optional presentation track. Older movies keep their original
// field layout. Replayed energy is never fed to the flight or depot. MIT.
export const STRIDE17=36;
// A player can interpolate many aircraft poses while holding one measured
// surface row. Keep the source identity private and out of the saved format.
const source17=new WeakMap();
export function sameSurfaceMark17(a,b){
 const x=source17.get(a),y=source17.get(b);
 return !!x&&!!y&&x.buffer===y.buffer&&x.offset===y.offset;
}
export function packSurface17(g,dst=new Float32Array(STRIDE17),p=0){
 if(!g?.enabled){dst.fill(0,p,p+STRIDE17);return dst;}
 dst[p++]=g.zone;
 dst[p++]=g.rho;dst[p++]=g.suction;dst[p++]=g.fountain;dst[p++]=g.lift;dst[p++]=g.savedDrag;
 for(const w of g.wheels){
   dst[p++]=w.load;dst[p++]=w.speed;dst[p++]=w.work;dst[p++]=w.spin;
 }
 for(const j of g.jets){
   dst[p++]=j.on?j.wash:0;dst[p++]=j.gap;dst[p++]=j.radius;
   for(const x of j.point)dst[p++]=x;
 }
 return dst;
}
export function unpackSurface17(a,p=0){
 if(!(a instanceof Float32Array)||p<0||p+STRIDE17>a.length||!(a[p]===1||a[p]===2))return null;
 for(let i=p;i<p+STRIDE17;i++)if(!Number.isFinite(a[i])||Math.abs(a[i])>1e11)return null;
 const offset=a.byteOffset+p*a.BYTES_PER_ELEMENT;
 const out={enabled:true,zone:a[p++],rho:a[p++],suction:a[p++],fountain:a[p++],lift:a[p++],savedDrag:a[p++],
   wash:0,wheels:[],jets:[],film:true};
 for(let i=0;i<3;i++){
   const load=a[p++],speed=a[p++],work=a[p++],spin=a[p++];
   if(Math.abs(speed)>15000||work<0||Math.abs(spin)>7)return null;
   out.wheels.push({load,speed,work,spin});
 }
 for(let i=0;i<3;i++){
   const wash=a[p++],gap=a[p++],radius=a[p++],point=[a[p++],a[p++],a[p++]];
   if(wash>0&&(wash>5000||gap<0||gap>10000||radius<0||radius>500||Math.hypot(...point)>1800))return null;
   out.wash=Math.max(out.wash,wash);out.jets.push({wash,on:wash>0,gap,radius,point});
 }
 source17.set(out,{buffer:a.buffer,offset});
 return out;
}
// Keep only jet strikes for on-foot viewing. Store centimetres and 0.1 m/s,
// 12 values per tick, at most 360 kB in a five minute arrival.
export class WashTrack17 {
 constructor(n){this.n=n;this.data=new Int16Array(n*12);}
 take(i,ground){
   const p=i*12;this.data.fill(0,p,p+12);
   if(!ground||ground.zone!==2)return;
   for(let j=0;j<3;j++){
     const jet=ground.jets[j];
     if(!jet.on||jet.gap>65||jet.wash<22||Math.hypot(...jet.point)>180)continue;
     this.data[p+4*j]=Math.min(32000,Math.round(jet.wash*10));
     for(let k=0;k<3;k++)this.data[p+4*j+k+1]=Math.round(jet.point[k]*100);
   }
 }
 slice(start,n){
   const a=new Int16Array(n*12),l=Math.min(n,this.n-start);
   a.set(this.data.subarray(start*12,(start+l)*12));
   if(l<n)a.set(this.data.subarray(0,(n-l)*12),l*12);
   return a;
 }
 static unpack(data,i){
   if(!(data instanceof Int16Array)||i<0||12*i+12>data.length)return null;
   const hits=[];
   for(let j=0;j<3;j++){
     const p=i*12+j*4,wash=data[p]/10;
     if(wash<=0||wash>3000)continue;
     const point=[data[p+1]/100,data[p+2]/100,data[p+3]/100];
     if(Math.hypot(...point)<=180)hits.push({wash,point});
   }
   return hits;
 }
}
