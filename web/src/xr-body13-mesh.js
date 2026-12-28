// A small indexed mesh shop for the suit. All pattern dimensions in mm.
// One draw per articulated assembly, including piping, catches and trim. MIT.
import * as THREE from 'three';

const V=THREE.Vector3;
export const fabric=0x40576d,fold=0x233746,light=0x597188,webbing=0x293c4e,
  seal=0x111e2b,heel=0x1b2836,glove=0xe2e3d9,ash=0x98a9b5,pearl=0xc4d2d4,
  alloy=0x76909f,nickel=0xadbfca,graphite=0x475967,amber=0xffa445,mint=0x54e1ce;
const matte=new Set([fabric,fold,light,webbing,glove,ash]);
const metal=new Set([alloy,nickel,graphite]);
const pow=(x,e)=>Math.sign(x)*Math.pow(Math.abs(x),e);

export class Shell13 {
  constructor(){
    this.p=[];this.c=[];this.finish=[];this.ix=[];
    this.paint=new THREE.Color();
  }
  vertex(p,tone,ao=1){
    this.p.push(.001*p.x,.001*p.y,.001*p.z);
    const c=this.paint.setHex(tone);
    this.c.push(c.r*ao,c.g*ao,c.b*ao);
    this.finish.push(matte.has(tone)?-1:metal.has(tone)?1:tone===pearl ? .46 : 0);
  }
  // A stack of counterclockwise contours looking from the last toward the
  // first. The end centers are real vertices, including the fingertip.
  close(first,n,count,a,b,ca,cb){
    const last=first+n*(count-1),cap=this.p.length/3;
    this.vertex(a,ca);this.vertex(b,cb);
    for(let k=0;k<n;k++){
      const next=(k+1)%n;
      this.ix.push(cap,first+next,first+k,cap+1,last+k,last+next);
      for(let start=first;start<last;start+=n){
        const u=start+k,v=start+next;
        this.ix.push(u,v,u+n,v,v+n,u+n);
      }
    }
  }
  // Rows contain x, y, z, radii along and across the seam, optional
  // new material and optional ambient occlusion. Transport the seam around
  // bends so a joint or sleeve crease never flips its winding.
  loft(tone,rows,n=12,seam=[0,1,0],e=1){
    const centers=rows.map(r=>new V(r[0],r[1],r[2]));
    const first=this.p.length/3,initial=rows[0][5]??tone;
    const u=new V(...seam),v=new V(),t=new V(),p=new V();
    for(let i=0;i<rows.length;i++){
      const r=rows[i];tone=r[5]??tone;
      t.subVectors(centers[Math.min(i+1,rows.length-1)],centers[Math.max(i-1,0)]).normalize();
      if(Math.abs(t.dot(u))>.985)u.set(0,0,1);
      if(Math.abs(t.dot(u))>.985)u.set(1,0,0);
      u.addScaledVector(t,-t.dot(u)).normalize();
      v.crossVectors(t,u);
      for(let k=0;k<n;k++){
        const angle=k*2*Math.PI/n;
        p.copy(centers[i]).addScaledVector(u,r[3]*pow(Math.cos(angle),e))
          .addScaledVector(v,(r[4]??r[3])*pow(Math.sin(angle),e));
        this.vertex(p,tone,r[6]);
      }
    }
    this.close(first,n,rows.length,centers[0],centers.at(-1),initial,tone);
  }
  // A rounded rectangle with a bevel on each face. The long flat faces
  // carry their own coplanar inset so the bevel catches a narrow glint.
  pad(tone,x,y,z,w,h,d,r,angles=null){
    r=Math.min(r,w/2-.001,h/2-.001);
    const bevel=Math.min(d*.28,r*.66,1.9),round=r>=5?2:1,n=4*(round+1);
    const first=this.p.length/3,center=new V(x,y,z);
    const q=angles?new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles)):null;
    const p=new V();
    const place=(a,b,c)=>{
      p.set(a,b,c);
      if(q)p.applyQuaternion(q);
      return p.add(center);
    };
    const rows=d<=4&&r<=3?[[-d/2,0,.74],[d/2,bevel*.5,1]]:
      [[-d/2,bevel,.62],[-d/2+bevel,0,.78],[d/2-bevel,0,.92],[d/2,bevel,1]];
    for(const [dz,inset,ao] of rows){
      for(let k=0;k<4;k++){
        const cx=(k===0||k===3?1:-1)*(w/2-r),cy=(k<2?1:-1)*(h/2-r);
        for(let j=0;j<=round;j++){
          const a=(k+j/round)*Math.PI/2;
          this.vertex(place(cx+(r-inset)*Math.cos(a),cy+(r-inset)*Math.sin(a),dz),tone,ao);
        }
      }
    }
    this.close(first,n,rows.length,place(0,0,-d/2).clone(),place(0,0,d/2),tone,tone);
  }
  // Build detail in the plane of its backing, then bake one transform.
  mount(at,angles,build){
    const start=this.p.length,p=new V(),center=new V(...at).multiplyScalar(.001);
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles));
    build();
    for(let i=start;i<this.p.length;i+=3)
      p.fromArray(this.p,i).applyQuaternion(q).add(center).toArray(this.p,i);
  }
  geometry(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
    g.setAttribute('finish',new THREE.Float32BufferAttribute(this.finish,1));
    g.setIndex(this.ix);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
}

// A cool bounce from the glass, warm overhead key and a narrow highlight
// for the metal. Lighting is local to the suit and stable under head turns.
// The weave vanishes below two pixels per thread before the stereo passes.
export function suitMaterial13(){
  return new THREE.ShaderMaterial({
    name:'Pilot · woven suit',toneMapped:false,vertexColors:true,
    vertexShader:`
      #include <morphtarget_pars_vertex>
      attribute float finish;
      varying vec3 shade;
      varying vec3 thread;
      void main(){
        #include <beginnormal_vertex>
        #include <morphnormal_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        vec4 view=modelViewMatrix*vec4(transformed,1.);
        vec3 n=normalize((normalMatrix*objectNormal)*mat3(viewMatrix));
        vec3 eye=normalize(-view.xyz*mat3(viewMatrix));
        vec3 sun=normalize(vec3(-.46,.85,.34));
        float key=max(0.,dot(n,sun));
        float sky=max(0.,dot(n,vec3(.29,.49,-.78)));
        float glint=max(0.,dot(n,normalize(sun+eye)));
        glint*=glint;glint*=glint;glint*=glint;glint*=glint;
        float edge=1.-clamp(dot(eye,n),0.,1.);
        float metal=max(0.,finish);
        shade=color*(vec3(.27,.33,.42)+n.y*.125+vec3(.68,.60,.49)*key+vec3(.16,.23,.35)*sky)
          +vec3(.62,.82,1.)*(edge*edge*(.036+.16*metal))
          +vec3(1.,.92,.83)*glint*(.019+.38*metal);
        thread=vec3((position.xy+position.zz*vec2(.63,-.81))*339.,max(0.,-finish));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec3 shade;
      varying vec3 thread;
      void main(){
        vec2 f=fwidth(thread.xy);
        float visible=1.-smoothstep(.18,.50,max(f.x,f.y));
        vec2 weave=abs(fract(thread.xy)-.5)-.25;
        gl_FragColor=vec4(shade*(1.+.32*visible*thread.z*(weave.x+weave.y)),1.);
        #include <colorspace_fragment>
      }`
  });
}
