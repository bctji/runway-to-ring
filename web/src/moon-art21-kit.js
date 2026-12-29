// Field equipment for First Footprints. Ship's modelling tools, metres,
// +X forward +Y up +Z starboard. One draw for each rigid assembly. MIT.
import * as THREE from 'three';
import { Shape, look, lathe, rod, box, plate, ball } from './craft-mesh.js';
import { lettering } from './craft-marks.js';

const X=[1,0,0], Y=[0,1,0], Z=[0,0,1], sides=[-1,1], TAU=Math.PI*2;
const paint=(hex,metal=0,light=0)=>look(new THREE.Color(hex).toArray(),light,.6,metal);
const chalk=paint(0xeeeae1), white=paint(0xfffbf3), cloth=paint(0xb5bab9);
const rail=paint(0xff9517,.2), copper=paint(0xd65a22,.12), foil=paint(0xcb8530,.85);
const rubber=paint(0x282931), tread=paint(0x535564,.1), dark=paint(0x192330,.15);
const steel=paint(0x828a93,.65), bright=paint(0xbfc9d2,.85), slate=paint(0x435264,.3);
const glass=paint(0x17465d,.9), cell=paint(0x284789,.7), lit=paint(0x8affef,.25,1.1);
const lamp=paint(0xffbc3d,.2,1.4), red=paint(0xff3c16,.3,.4);

export function enamel21(patina) {
  return new THREE.ShaderMaterial({
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 finish;
      attribute float metal;
      varying vec4 vBase;
      varying vec3 vNormal,vEye;
      varying vec2 vLocal;
      varying float vMetal;
      void main() {
        vBase=finish;
        vMetal=metal;
        vLocal=position.xz+position.y*vec2(.58,.86);
        vNormal=normalMatrix*normal;
        vec4 eye=modelViewMatrix*vec4(position,1.0);
        vEye=-eye.xyz;
        gl_Position=projectionMatrix*eye;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      #include <lights_pars_begin>
      varying vec4 vBase;
      varying vec3 vNormal,vEye;
      varying float vMetal;
      varying vec2 vLocal;
      uniform sampler2D patina;
      void main() {
        #include <logdepthbuf_fragment>
        vec3 n=normalize(vNormal), e=normalize(vEye);
        vec3 l=normalize(vec3(-.7,.5,-.5)), sun=vec3(4.0,3.8,3.6);
        #if NUM_DIR_LIGHTS > 0
          l=directionalLights[0].direction;
          sun=directionalLights[0].color;
        #endif
        vec3 fill=vec3(.055,.062,.075);
        #if NUM_HEMI_LIGHTS > 0
          fill+=getHemisphereLightIrradiance(hemisphereLights[0],n)*RECIPROCAL_PI;
        #endif
        vec3 grain=texture2D(patina,vLocal*1.91).rgb-vec3(.5,.5,.536);
        float foil=step(.8,vMetal)*step(vBase.b*2.,vBase.r);
        float lambert=max(dot(n,l),0.);
        float lit=lambert*max(.34,1.+grain.g*foil*5.6);
        float rim=pow(1.0-clamp(dot(n,e),0.0,1.0),4.0);
        float spot=pow(max(0.0,dot(normalize(l+e),n)),mix(16.0,64.0,vMetal));
        vec3 spec=mix(vec3(0.055),vBase.rgb,vMetal);
        vec3 ink=vBase.rgb*(fill+sun*lit*RECIPROCAL_PI+vBase.a);
        ink*=1.+grain.b*(.47+1.89*foil);
        ink+=spec*(sun*spot*lit+(.25+.5*vMetal)*rim);
        gl_FragColor=vec4(ink,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,lights:true,uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),patina},
  });
}

function mesh(a,name,material) {
  const g=new THREE.BufferGeometry(), metals=new Uint8Array(a.corners);
  for(let i=0;i<metals.length;i++)metals[i]=Math.round(a.surf[i*3+1]*255);
  g.setAttribute('position',new THREE.Float32BufferAttribute(a.pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(a.nor,3));
  g.setAttribute('finish',new THREE.Float32BufferAttribute(a.tone,4));
  g.setAttribute('metal',new THREE.BufferAttribute(metals,1,true));
  g.setIndex(a.idx);
  const m=new THREE.Mesh(g,material);
  m.name=name;
  return m;
}
const beam=(a,p,q,r,c)=>rod(a,p,q,r,c,{n:6,caps:false});
const pin=(a,p,q,r,c)=>rod(a,p,q,r,c,{n:10});
// Small serials and the six-spoke crest share Zero-One's stroke alphabet.
// Ribbons lie flush to a rigid face, never rotating to follow the eye.
function serial(a,center,normal,height,text,ink=white) {
  const {strokes,width}=lettering(text);
  function point(u,v) {
    return [center[0]+normal[2]*u,center[1]+v,center[2]-normal[0]*u];
  }
  function stripe(x,y,u,v,r) {
    const span=Math.hypot(u-x,v-y);
    const dx=r*(y-v)/span,dy=r*(u-x)/span;
    a.quad([point(x+dx,y+dy),point(x-dx,y-dy),point(u-dx,v-dy),point(u+dx,v+dy)],normal,ink);
  }
  const k=height/6;
  for(const [p,q,w] of strokes)
    stripe((p[0]-width*.5)*k,(p[1]-3)*k,(q[0]-width*.5)*k,(q[1]-3)*k,k*.477*w);
}
function crest(a,center,normal,r,ink=dark) {
  const point=(t,f)=>[center[0]+normal[2]*r*f*Math.cos(t),
    center[1]+r*f*Math.sin(t),center[2]-normal[0]*r*f*Math.cos(t)];
  for(let j=0;j<24;j++){
    const t=TAU*j/24,b=TAU*(j+1)/24;
    for(const [p,q] of [[1,.881],[.24,.01]])
      a.quad([point(t,p),point(t,q),point(b,q),point(b,p)],normal,ink);
    if(j%4===0)a.quad([point(t-.16,.21),point(t-.046,.88),point(t+.046,.88),point(t+.16,.21)],normal,ink);
  }
}
function crate(a,x,y,z,l,h,w,c) {
  box(a,[x,y,z],[l,h,w],c);
  box(a,[x,y+h,z],[l+.01,.018,w+.01],dark);
  box(a,[x,y+h+.031,z],[l,.015,w],chalk);
  for(const i of sides){
    box(a,[x+l*.68*i,y+.019,z],[.032,h+.032,w+.009],slate);
    box(a,[x+l*.68*i,y+h*.67,z+w+.014],[.05,.052,.016],rail);
  }
}
function panel(a,x,y,z,L,W,tilt=0,across=8,bifacial=false) {
  const b=Math.cos(tilt), s=Math.sin(tilt);
  const axes=[[b,s,0],[-s,b,0],Z];
  const put=(u,v,w,l,h,d,c)=>box(a,[x+b*u-s*v,y+s*u+b*v,z+w],[l,h,d],c,{axes});
  put(0,0,0,L,.025,W,bright);
  for(const face of bifacial?sides:[1]){
    put(0,face*.026,0,L-.03,.007,W-.03,cell);
    for(let i=1;i<across;i++)put(0,face*.034,W*(2*i/across-1),L-.03,.002,i===across/2?.012:.004,steel);
    for(let i=1;i<5;i++)put(L*(2*i/5-1),face*.034,0,.004,.002,W-.03,steel);
  }
  if(bifacial)for(const j of sides){
    put(j*(L-.048),-.047,0,.014,.016,W,bright);
    put(j*(L-.048),-.051,W*.69,.044,.028,.073,rail);
    put(j*(L-.048),-.051,-W*.69,.044,.028,.073,rail);
  }
}
function foot(a,x,z,y=0) {
  lathe(a,[x,y,z],Y,[[-.07,0],[-.07,.168],[.045,.168],[.11,.08],[.11,0]],steel,{n:8,flat:true});
}
function dish(a,x,y,z,r) {
  const d=[-.6,.8,0];
  lathe(a,[x,y,z],d,[[-.06*r,0],[0,.6*r],[.17*r,r],[.24*r,r],[.08*r,.62*r],[0,0]],chalk,{n:16});
  beam(a,[x,y,z],[x-r*.52,y+r*.7,z],r*.055,dark);
  ball(a,[x-r*.52,y+r*.7,z],r*.12,foil,{n:6});
}

// Ladder landing anchored at the chine at x=10. A sealed hatch here
// leaves Zero-One's own moving canopy and gear alone.
export function ladder21(material) {
  const a=new Shape();
  for(const i of sides){
    const x=.494*i;
    beam(a,[x,.065,0],[x,2.66,2.01],.055,steel);
    pin(a,[x,0,-.06],[x,.07,.02],.115,rubber);
    for(const t of [.1,.58,.98]){
      beam(a,[x,2.6*t,2*t],[x,2.6*t+.68,2*t-.06],.028,bright);
    }
    pin(a,[x,.92,.12],[x,3.29,1.91],.041,rail);
    pin(a,[x,3.29,1.91],[x,3.31,2.58],.04,rail);
    box(a,[x,2.622,2.24],[.044,.04,.34],rail);
    beam(a,[x,1.92,1.45],[x,2.37,2.55],.039,dark);
  }
  for(let j=0;j<10;j++){
    const t=(j+1)/10, z=2*t;
    box(a,[0,2.63*t,z],[.5,.035,.127],chalk);
    box(a,[0,2.63*t+.027,z-.109],[.456,.014,.024],j%3===0?rail:slate);
    box(a,[0,2.63*t+.035,z+.02],[.43,.003,.037],steel);
  }
  box(a,[0,2.63,2.36],[.544,.035,.29],steel);
  // Raised, bevelled octagonal pressure seal and dog handles.
  const door=[[-.35,-.6],[.35,-.6],[.5,-.42],[.5,.39],[.3,.6],[-.3,.6],[-.5,.39],[-.5,-.42]];
  plate(a,[0,3.35,2.51],X,Y,door,.61,slate);
  plate(a,[0,3.35,2.18],X,Y,door,.08,dark);
  const leaf=new Shape();
  for(const [k,z,c] of [[1.12,2.21,dark],[1.045,2.16,rail],[.95,2.12,slate],[.85,2.08,cloth]]){
    plate(k>=1? a:leaf,[0,3.35,z],X,Y,door.map(([x,y])=>[x*k,y*k]),.048,c);
  }
  // The outer leaf exposes the sealed inboard lock. Leave a dark gasket,
  // latches and a lit status strip behind even at an oblique viewing angle.
  for(const [k,z,c] of [[.946,2.130,dark],[.861,2.124,steel],[.806,2.118,slate],[.752,2.112,dark]]){
    plate(a,[0,3.35,z],X,Y,door.map(([x,y])=>[x*k,y*k]),.004,c);
  }
  for(const sign of sides){
    box(a,[sign*.182,3.35,2.106],[.177,.295,.004],slate);
    box(a,[sign*.238,3.36,2.100],[.035,.214,.0015],dark);
    for(let i=0;i<5;i++)box(a,[sign*.238,3.24+i*.065,2.097],[.02,.013,.001],i===4?lit:steel);
    for(const y of [3.11,3.58])box(a,[sign*.37,y,2.103],[.05,.025,.005],bright);
  }
  box(a,[0,3.73,2.107],[.167,.012,.006],lit);
  pin(a,[0,3.35,2.101],[0,3.35,2.094],.132,dark,20);
  pin(a,[0,3.35,2.094],[0,3.35,2.087],.105,bright,20);
  pin(a,[0,3.35,2.087],[0,3.35,2.080],.084,glass,20);
  for(const sign of sides)beam(a,[sign*.068,3.35,2.075],[sign*.008,3.409,2.075],.009,lit);
  serial(a,[0,3.15,2.093],[0,0,-1],.07,'01',white);
  // Move the door guides out from the frame so the sliding leaf never clips the mechanism.
  pin(leaf,[0,3.54,2.06],[0,3.54,2.035],.202,steel);
  pin(leaf,[0,3.54,2.035],[0,3.54,2.02],.159,glass);
  for(const i of sides){
    box(leaf,[i*.32,3.2,2.02],[.025,.16,.04],rail);
    box(a,[i*.376,3.92,2.16],[.081,.02,.044],lit);
  }
  box(leaf,[0,3.09,2.01],[.122,.03,.05],dark);
  serial(leaf,[0,3.22,2.045],[0,0,-1],.099,'01',dark);
  const ladder=mesh(a,'Ladder · Zero-One',material);
  const moving=mesh(leaf,'Port hatch',material);
  moving.position.z=-.085;ladder.add(moving);
  return ladder;
}

function wheel(a) {
  // Paired flexible mesh tyre shoulders, zigzag cleats and a recessed hub.
  const profile=[[-.145,0],[-.145,.17],[-.13,.24],[-.158,.31],[-.127,.367],[-.09,.385],
    [.09,.385],[.127,.367],[.158,.31],[.13,.24],[.145,.17],[.145,0]];
  lathe(a,[0,0,0],Z,profile,rubber,{n:20});
  for(const side of sides) {
    lathe(a,[0,0,0],[0,0,side],[[.142,.235],[.166,.22],[.169,.18],[.146,.16],[.145,0]],bright,{n:16,flat:true});
    pin(a,[0,0,side*.141],[0,0,side*.172],.09,rail);
    for(let i=0;i<20;i++){
      const t=i*TAU/20, x=Math.cos(t), y=Math.sin(t);
      const k=t+.092, u=Math.cos(k), v=Math.sin(k), z=side*.127;
      a.quad([[x*.397,y*.397,0],[u*.372,v*.372,z],
        [u*.372-.15*v*.372,v*.372+.15*u*.372,z],[x*.397-.06*y,y*.397+.06*x,0]],[x,y,0],tread);
      if(!(i%4))box(a,[x*.129,y*.129,side*.159],[.017,.017,.019],bright);
    }
  }
}

function buggy(a) {
  box(a,[0,.392,0],[1.25,.087,.5],slate);
  box(a,[0,.478,0],[1.15,.035,.515],cloth);
  for(const j of sides) {
    // Lower and upper suspension links and curved tyre guards.
    for(const i of sides) {
      const x=i, z=.85*j;
      for(const k of sides) {
        beam(a,[x+.27*k,.34,.39*j],[x,.39,z],.038,steel);
        beam(a,[x+.26*k,.58,.43*j],[x,.45,z],.026,bright);
      }
      beam(a,[x-.35*i,.731,.46*j],[x,.41,.722*j],.048,rail);
      beam(a,[x-.2*i,.57,.56*j],[x,.41,.722*j],.051,slate);
      lathe(a,[x,.4,z],Z,[[-.189,.44],[.189,.44],[.189,.46],[-.189,.46],[-.189,.44]],copper,
        {n:9,flat:true,up:X,arc:[.48,Math.PI-.48]});
      lathe(a,[x,.4,z],Z,[[.16*j,.462],[.18*j,.462]],white,
        {n:9,up:X,inside:j<0,arc:[.5,Math.PI-.5]});
      beam(a,[x,.58,.53*j],[x,.835,.727*j],.023,steel);
      box(a,[i*1.29,.489,.392*j],[.029,.082,.094],dark);
      box(a,[i*1.321,.489,.392*j],[.007,.057,.07],i===1?lit:red);
    }
    // Side truss, step and padded handrail.
    const z=j*.547;
    beam(a,[-1.32,.45,z],[1.32,.45,z],.037,bright);
    beam(a,[-.84,.48,z],[-.363,1.07,z],.029,chalk);
    beam(a,[-.363,1.07,z],[.34,.85,z],.032,rail);
    beam(a,[.34,.85,z],[.62,.462,z],.031,chalk);
    beam(a,[-.15,1.006,z],[.14,.914,z],.043,rubber);
    box(a,[0,.266,.665*j],[.35,.024,.121],steel);
    for(const k of sides)beam(a,[k*.29,.286,.71*j],[k*.29,.433,z],.031,steel);
    box(a,[-.09,.65,.296*j],[.21,.085,.051],slate);
    box(a,[-.293,.929,.268*j],[.073,.288,.04],slate);
    box(a,[-.011,.582,.413*j],[.288,.088,.052],chalk);
    serial(a,[-.011,.579,j*.471],[0,0,j],.119,'01',dark);
  }
  // Recessed sling, belts and battery case. Keep the driver's head clear.
  box(a,[0,.599,0],[.275,.075,.274],dark);
  box(a,[-.319,.926,0],[.061,.322,.31],dark);
  for(const j of sides) {
    box(a,[-.252,.963,.164*j],[.009,.252,.03],copper);
    box(a,[-.05,.68,.169*j],[.206,.007,.03],copper);
  }
  crate(a,-.94,.694,0,.357,.174,.461,chalk);
  box(a,[-1.309,.69,0],[.017,.127,.359],slate);
  crest(a,[-1.329,.69,-.221],[-1,0,0],.101,chalk);
  serial(a,[-1.329,.698,.124],[-1,0,0],.142,'01');
  for(const j of sides){
    box(a,[-1.327,.699,.414*j],[.03,.136,.046],rail);
    box(a,[-1.362,.702,.414*j],[.015,.06,.043],steel);
    box(a,[1.211,.591,.452*j],[.035,.077,.058],rail);
  }
  panel(a,-.944,.938,0,.36,.47,0,6);
  box(a,[.984,.6,0],[.231,.106,.476],chalk);
  box(a,[1.222,.607,0],[.014,.086,.213],slate);
  serial(a,[1.238,.608,0],X,.105,'01');
  for(let j=-4;j<=4;j++)box(a,[.996,.709,j*.074],[.144,.005,.015],slate);
  // Steering yoke, shifter, guarded toggles and inset instrument panel.
  beam(a,[.707,.49,0],[.615,.896,0],.066,steel);
  const axes=[[.77,.638,0],[-.638,.77,0],Z];
  box(a,[.643,.92,0],[.14,.054,.338],slate,{axes});
  box(a,[.602,.971,0],[.117,.015,.195],dark,{axes});
  for(const j of sides) {
    for(let k=-1;k<=1;k++){
      box(a,[.6+.057*k,.981+.047*k,.258*j],[.025,.022,.048],k<0?red:k>0?chalk:rail,{axes});
    }
    pin(a,[.399,.86,j*.19],[.386,1,j*.19],.022,rubber);
    beam(a,[.405,.864,j*.19],[.43,.813,0],.025,rail);
  }
  beam(a,[.43,.813,0],[.615,.898,0],.044,bright);
  beam(a,[.11,.48,.39],[.09,.82,.38],.022,steel);
  ball(a,[.09,.832,.38],.045,red,{n:8});
}
export function rover21(material) {
  const a=new Shape(), w=new Shape();
  buggy(a);wheel(w);
  const body=mesh(a,'Rover · cabin',material), tire=mesh(w,'Rover · tyre',material);
  const wheels=[];
  for(const i of sides)for(const j of sides){
    const m=tire.clone();
    m.position.set(i,.4,j*.85);
    wheels.push(m);
    body.add(m);
  }
  const dash=new Shape();
  for(let i=0;i<2;i++)for(let j=0;j<12;j++){
    box(dash,[.543+.057*i,.957+.047*i,(j-5.5)*.026],[.022,.009,.01],i?lit:lamp,
      {axes:[[.77,.638,0],[-.638,.77,0],Z]});
  }
  // Separate rows share the same depth, but battery and speed vary independently.
  const bars=mesh(dash,'Rover · instruments',material);
  body.add(bars);
  return {body,wheels,bars};
}
export function pallet21(material) {
  const a=new Shape();
  crate(a,0,.479,0,.78,.377,.973,chalk);
  for(const i of sides){
    box(a,[i*.688,.068,0],[.14,.066,1.02],slate);
    box(a,[i*.788,.49,0],[.017,.144,.959],rail);
    box(a,[0,.485,i*.981],[.77,.144,.013],rail);
    box(a,[0,.484,i*.999],[.243,.123,.011],dark);
    serial(a,[.081*i,.484,i*1.014],[0,0,i],.119,'01');
    crest(a,[-.139*i,.484,i*1.014],[0,0,i],.083,chalk);
    for(const j of sides){
      box(a,[j*.685,.492,i*.99],[.044,.379,.025],slate);
      box(a,[j*.685,.693,i*1.017],[.05,.079,.012],bright);
      box(a,[j*.685,.708,i*1.031],[.027,.038,.007],dark);
    }
    for(let j=-2;j<=2;j++){
      box(a,[i*.81,.484,j*.22],[.008,.096,.032],dark,{axes:[X,[0,.92,.39],[0,-.39,.92]]});
    }
    pin(a,[i*.63,.973,-.756],[i*.63,.973,.756],.041,bright);
    for(const j of sides)pin(a,[i*.63,.906,j*.756],[i*.63,.98,j*.756],.045,steel);
  }
  box(a,[0,.912,0],[.315,.034,.36],dark);
  for(let i=-1;i<=1;i++)box(a,[i*.129,.951,0],[.034,.009,.21],i?lamp:lit);
  return mesh(a,'Rover · pallet',material);
}

export const kit21={X,Y,Z,sides,mesh,crate,panel,foot,dish,beam,pin,serial,crest,chalk,white,cloth,rail,
  copper,foil,rubber,dark,steel,bright,slate,glass,lit,lamp,red};
