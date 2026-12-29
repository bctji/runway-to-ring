// Inlaid wayfinding at shoe height. The two directions have different
// silhouettes and colours. All dimensions here are real surface metres.
// The sky, light level, eclipse and haze use the OpenRing uniforms. MIT.
import {RING_LIGHT} from './ring-light.js';

export const vertex26=/* glsl */`
  ${RING_LIGHT}
  attribute vec3 ring26;
  attribute vec4 paving26;
  varying vec4 vWay;
  varying vec4 vAir26;
  varying vec4 vLight26;
  varying float vAcross;
  void main(){
    vec3 n=upAt(ring26);
    float vis=sunReach(ring26,EDGE);
    float night=max(dusk(dot(n,uSun)),1.-smoothstep(.0,.17,uSunLight.r));
    vAir26=airLight(ring26,vis);
    vLight26=vec4(shine(vec3(1.),ring26,n,vis,vec3(0.)),uGlow.r*(.25+.75*night));
    vWay=paving26;
    vAcross=ring26.y;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

export const fragment26=/* glsl */`
  varying vec4 vWay;
  varying vec4 vAir26;
  varying vec4 vLight26;
  varying float vAcross;

  float bar26(float d,float halfWidth,float aa){
    return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(d));
  }
  float join26(float x,float pitch){
    return abs(fract(x/pitch+.5)-.5)*pitch;
  }
  float grit26(vec2 a){
    vec3 p=fract(a.xyx*vec3(.1031,.1073,.1095));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  // Stamped porcelain medallions. View in the direction of travel.
  // Each icon has a cut-out so the silhouette reads on both substrates.
  float icon26(vec2 p,float which,float aa){
    float x=abs(p.x),y=p.y;
    float a;
    if(which<0.){ // glazed end of a train
      float frame=max(x-.119,abs(y-.009)-.127);
      float glass=max(x-.086,abs(y-.043)-.043);
      float lamp=length(vec2(x-.068,y+.059))-.018;
      a=min(max(frame,-min(glass,lamp)),max(abs(x+.52*y)-.024,abs(y+.136)-.033));
    }else if(which<.5){ // pitched roof and open front door
      float roof=max(x-.173,abs(y-.154+x*.75)-.031);
      float wall=max(x-.119,max(y-.105+x*.75,-y-.127));
      a=min(roof,max(wall,-max(x-.035,y+.018)));
    }else if(which<1.5){ // the hotel's inlaid lobby star
      vec2 p1=abs(p);
      a=max(p1.x,p1.y)+2.65*min(p1.x,p1.y)-.19;
      a=max(a,.031-length(p1));
    }else{ // cranked delta
      float wing=max(y-.189+x*1.7,max(x-.166,-y-.115));
      float tail=max(x-.036,abs(y+.113)-.046);
      a=min(wing,tail);
    }
    return 1.-smoothstep(-aa,aa,a);
  }
  void main(){
    float u=vWay.x,d=vWay.y,left=vWay.z,kind=vWay.w;
    float a=abs(u),edgeDist=min(d,left);
    bool deck=kind>1.5;
    bool road=kind<.5&&d<24.6;
    float ax=clamp(.72*fwidth(u),.001,.5);
    float ay=clamp(.72*fwidth(d),.001,.5);
    float aa=max(ax,ay),nearDetail=1.-smoothstep(.014,.072,aa);
    float close=1.-smoothstep(.003,.018,aa);
    vec3 ink=vec3(.012,.048,.060);
    vec3 ivory=vec3(.78,.81,.738);
    vec3 mint=vec3(.216,.812,.688);
    vec3 brass=vec3(.98,.552,.086);
    vec3 stripe=u>0.?mint:brass;
    float dir=u>0.?1.:-1.;
    vec2 q=vec2(u*1.2,d);
    float night=vLight26.a;
    // Cast stone in staggered courses, joints recessed between tiles.
    vec2 tile=q*vec2(2.5,1.25);
    tile.y+=.5*mod(floor(tile.x),2.);
    vec2 f=abs(fract(tile)-.5);
    float joint=max(bar26(.5-f.x,.013,ax*3.),bar26(.5-f.y,.008,ay*1.25))*nearDetail;
    float grain=grit26(floor(tile));
    float scatter=grit26(floor(q*133.))-.5;
    vec3 stone=mix(vec3(.239,.334,.391),vec3(.375,.479,.491),grain);
    stone=mix(vec3(.302,.404,.432),stone,nearDetail)*(1.-.49*joint+scatter*.09*close);
    // Where the promenade crosses Riviera's drive, pale crosswalk bars
    // leave alternate bands of blue paving between the two brass edges.
    if(kind>.5&&!deck){
      float zebra=bar26(join26(d-1.2,.848),.191,ay)*bar26(d-4.43,3.68,ay);
      stone=mix(stone*vec3(.64,.84,.87),ivory,zebra*.82);
    }
    // Raised studs in two terminal rows and the pairs of glass lights.
    float endRail=bar26(edgeDist-.388,.184,ay);
    float stud=bar26(length(vec2(join26(q.x,.096),join26(edgeDist,.095))),.023,aa);
    stone=mix(stone,brass*(.72+.25*stud*nearDetail),endRail);
    float outside=smoothstep(.775-ax,.775+ax,a);
    float lip=bar26(a-.943,.016,ax);
    float rail=bar26(a-.846,.026,ax);
    float pane=bar26(join26(d-.42,1.6),.204,ay);
    float lamp=bar26(a-.846,.066,ax)*pane;
    vec3 surface=mix(stone,ink,outside);
    surface=mix(surface,ivory,.85*lip);
    surface=mix(surface,stripe,rail*.86);
    surface=mix(surface,mix(stripe,ivory,.16),lamp);
    vec3 emission=stripe*(rail*.16+lamp*1.45);
    // Alternating inset heads, separated from the right-hand walking
    // line. On the road the original asphalt is visible between marks.
    float repeatD=mod(d-2.32+2.9,5.8)-2.9;
    float vx=a-.389,vy=dir*repeatD;
    float x=abs(vx);
    float arrow=bar26(vy-.524+x*.84,.052,aa)*bar26(x,.195,ax);
    float ring=length(vec2(vx,repeatD));
    float face=bar26(ring,.244,aa);
    float icon=icon26(vec2(vx,vy),u>0.?-1.:kind,aa);
    float stamp=max(arrow,face);
    float show=nearDetail*smoothstep(.53,.93,edgeDist);
    vec3 mark=mix(ink,stripe,max(icon,bar26(ring-.215,.014,aa)));
    if(deck){
      // An inset strip lights only as far as the authorised walk. The
      // centre of the apron stays open so its original taxi marks, pad
      // rings, drainage and the light at the fence remain legible.
      float dashed=bar26(join26(left,.81),.239,ay);
      float tape=bar26(a-.704,.082,ax);
      float rim=bar26(a-.704,.185,ax);
      if((abs(vAcross-44.5)<.246||abs(vAcross-43.7)<.231)||rim<.5)discard;
      surface=mix(ink,stripe,tape*(.64+.36*dashed));
      emission=stripe*tape*(.09+.86*dashed);
    }else{
      if(road&&outside<.5&&stamp*show<.2&&endRail<.5)discard;
      surface=mix(surface,mix(mark,stripe,arrow),stamp*show);
      emission+=stripe*max(icon,arrow)*show*.37;
      float bevel=smoothstep(.958,.996,a);
      surface*=1.-.5*bevel;
      emission+=.083*stripe*pane*(1.-smoothstep(.02,.45,abs(a-.846)));
    }
    vec3 colour=surface*vLight26.rgb+emission*night;
    gl_FragColor=vec4(colour*vAir26.a+vAir26.rgb,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
