// Materials for the city. Metres on each face, with the glass looking out at the
// same skyline as the open Ring's lakes. The buildings own no clocks. MIT.
import { RING_LIGHT } from './ring-light.js';
import { SKIN, WHEEL_SPEED } from './city-render-mesh.js';

export const CITY_VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec4 aRect;
  attribute vec4 aPaint;
  attribute float aSeed;
  #ifdef PLOT_SHADOWS
    uniform sampler2D uLots;
    attribute vec4 aLot; // s, c, length, width in metres. Skip the entire home footprint.
    float neighbours(vec3 p, vec3 up) {
      vec2 way = vec2(dot(uSun.xz,vec2(-up.z,up.x)),uSun.y);
      float span = length(way), rise = dot(uSun,up);
      if (span < 0.13 || rise < 0.01) return 1.0;
      way /= span;
      const float lap = 6.2831853*RF;
      float s = atan(p.x,p.z) * RF;
      vec2 off = vec2(s-aLot.x,p.y-aLot.y);
      off.x -= lap * floor(off.x/lap+0.5);
      vec2 leave = (0.5*aLot.zw - sign(way)*off) / max(abs(way),vec2(0.001));
      float d = max(0.0,min(leave.x,leave.y))+8.0, h = RF - length(p.xz);
      float shade = 0.0;
      for (int i = 0; i < 6; i++) {
        float high = h + d*(rise/span - way.x*way.x*d*(0.5/RF));
        vec2 at = vec2(s,p.y)+way*d;
        if (high > 253.0 || abs(at.y)>EDGE) break;
        vec2 uv = vec2(at.x/lap,0.5+at.y/(2.0*EDGE));
        float roof = textureLod(uLots,uv,0.0).r*255.0;
        shade = max(shade,smoothstep(high-5.0,high+9.0,roof)*smoothstep(0.0,8.0,roof));
        d += 16.0+6.0*float(i);
      }
      return 1.0-0.78*shade;
    }
  #endif
  varying vec3 vPos, vNormal, vFill;
  varying vec4 vSurface, vAir;
  flat varying vec4 vPaint;
  flat varying float vSeed;
  varying float vSun, vNight;

  void main() {
    vec3 p = position, n = normal;
    #ifdef USE_INSTANCING
      p = (instanceMatrix * vec4(p,1.0)).xyz;
      n = mat3(instanceMatrix)*n;
    #endif
    vSeed = fract(aSeed);
    vPaint = aPaint;
    vSurface = aRect;
    if (aSeed > 1.5) {
      bool pod = aSeed >= 9.0;
      float centre = aSeed - (pod ? 10.0 : 2.0), a = uTime * ${WHEEL_SPEED.toFixed(8)};
      vec3 up = vec3(-sin(centre),0.0,-cos(centre)), crossway = vec3(0.0,1.0,0.0);
      mat2 turn = mat2(cos(a),sin(a),-sin(a),cos(a));
      vec2 lift = turn * aRect.zw - aRect.zw;
      p += up * lift.x + crossway * lift.y;
      if (!pod) {
        vec2 old = vec2(dot(up,n),n.y), change = turn * old - old;
        n = normalize(n + up * change.x + crossway * change.y);
      }
      vSurface.zw = vec2(5.0);
    }
    vPos = p; vNormal = n;
    vSun = sunReach(p, EDGE);
    vec3 vertical = upAt(p);
    vNight = dusk(dot(vertical, uSun));
    vFill = fillLight(p,n);
    vAir = airLight(p,vSun);
    #ifdef PLOT_SHADOWS
      if (aLot.z>0.0 && vSun > 0.01 && dot(n,uSun)>0.0 && distance(p,uEye)<3000.0) vSun *= neighbours(p,vertical);
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0);
  }
`;

export const CITY_FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  varying vec3 vPos, vNormal, vFill;
  varying vec4 vSurface, vAir;
  flat varying vec4 vPaint;
  flat varying float vSeed;
  varying float vSun, vNight;

  float line(float d, float halfWidth, float blur) {
    return 1.0 - smoothstep(halfWidth - blur, halfWidth + blur, abs(d));
  }
  float seam(float x) { return abs(fract(x+0.5)-0.5); }

  // In a pane of glass, the opposite high street and the floor curving up to the sky.
  vec3 mirrorCity(vec3 r, vec3 up, float rough) {
    float ay = max(abs(r.y),0.01), side = r.y > 0.0 ? 1.0 : -1.0;
    float far = min((EDGE - side*vPos.y)/ay, 4800.0);
    vec2 hit = vPos.xz + far*r.xz;
    float h = RF - length(hit), y = dot(up,r);
    vec3 sky = vec3(0.025,0.135,0.29) * (0.12+0.88*(1.0-vNight));
    sky += uEarthLight * smoothstep(0.27,0.49,dot(r,uEarth));
    vec3 town = mix(vec3(0.034,0.089,0.069), vec3(0.26,0.48,0.71), smoothstep(-0.20,0.27,y));
    town *= (1.24 - 1.05*vNight);
    if (abs(h-190.0) < 245.0) {
      float s = atan(hit.x,hit.y)*RF;
      float lane = seam(s/(RF*6.2831853/360.0));
      float pier = 1.0 - smoothstep(0.05,0.16+rough,lane);
      float lit = wallGlow(s,h,side,1.6+rough*2.0);
      float galleries = line(seam(h/31.0),0.052,rough*0.5);
      town *= 0.32+0.62*pier+0.26*galleries;
      town += uGlow * lit * (0.17+1.05*vNight) * (0.54+0.46*galleries);
    }
    float high = smoothstep(335.0,400.0,h);
    return mix(town,sky,high);
  }

  // Pin the moving image to a sphere. Two slowly crossing waves of amber and cyan,
  // a fine pixel matrix up close, and an unbroken equator under the lights.
  vec3 festival(vec2 uv, vec2 px, float facing) {
    float a = uv.x*6.2831853, t = uTime * 0.41;
    float v = uv.y + sin(3.0*a+t)*0.125 + 0.061*sin(5.0*a-2.1*t+uv.y*8.0);
    float curl = 0.5 + 0.5*sin(v*23.0-2.6*t);
    vec3 wash = mix(vec3(0.014,0.009,0.26),vec3(1.0,0.022,0.18),0.5+0.5*cos(a*2.0-t+v*9.0));
    vec3 c = mix(wash * 0.45, vec3(0.016,0.75,1.0), smoothstep(0.42,0.98,curl));
    c += vec3(1.0,0.49,0.12) * 1.7 * smoothstep(0.965,1.0,0.5+0.5*cos(v*37.0+t));
    // A second program fades up as a wave of independent horizontal light bands.
    float part = smoothstep(0.24,0.68,cos(uTime*0.155));
    float band = uv.y + 0.21*sin(a+t) + 0.045*sin(4.0*a+t*3.0);
    vec3 ribbon = mix(vec3(0.93,0.12,0.022),vec3(0.055,0.73,1.0),smoothstep(0.32,0.68,band));
    float track = seam(band*12.0+t*1.7);
    c = mix(c,vec3(0.018,0.014,0.103)+ribbon*(0.15+1.6*line(track,0.085,0.12+min(0.15,px.y*8.0))),part);
    float pixel = max(px.x*360.0,px.y*180.0);
    if (pixel < 1.0) c *= mix(0.52+0.57*smoothstep(0.028,0.21,min(seam(uv.x*360.0),seam(uv.y*180.0))),1.0,smoothstep(0.15,1.0,pixel));
    return c * (0.58+0.88*facing) * (1.34-0.37*vNight);
  }

  // An occupied bay a few metres deep behind the outer pane, including reflected
  // ceilings, blinds, a desk, a screen and occasional people crossing an office.
  vec3 insideRoom(vec2 id, vec2 p, vec2 par, vec3 room, float pixel, float person) {
    vec2 look = p - par * 0.38;
    vec2 depth = mix(1.0-p,p,step(vec2(0.0),par)) / max(abs(par),vec2(0.012));
    float back = min(0.38,min(depth.x,depth.y));
    vec2 q = p - par*back;
    float ceiling = smoothstep(0.935,0.98,q.y);
    float floor_ = 1.0 - smoothstep(0.04,0.26,q.y);
    vec3 light = room * (0.66 + 0.45*q.y - 0.42*floor_);
    light *= 0.7+0.30*smoothstep(0.0,0.16,min(q.x,1.0-q.x));
    float tube = line(q.x-0.5,0.30,pixel)*line(q.y-0.865,0.03,pixel);
    light += vec3(0.87,0.92,1.0)*(tube + 0.54*ceiling*line(seam(back*6.0),0.09,pixel));
    float desk = line(look.x-0.53,0.32,pixel)*line(look.y-0.29,0.055,pixel);
    float screen_ = line(look.x-0.39,0.092,pixel)*line(look.y-0.405,0.06,pixel);
    light = mix(light,vec3(0.06,0.072,0.08),desk);
    light = mix(light,vec3(0.085,0.28,0.47),screen_);
    if (person > 0.58 && pixel < 0.11) {
      vec2 k = p - par*0.15 - vec2(0.50+0.27*sin(0.75*uTime+person*69.0+id.x),0.48);
      float head = 1.0-smoothstep(0.038,0.055+pixel,length(k));
      float body = line(k.x,0.069,pixel)*line(k.y+0.20,0.145,pixel);
      light *= 1.0-0.91*max(head,body);
    }
    return light;
  }

  void main() {
    vec3 up = upAt(vPos), n = normalize(vNormal), v = normalize(uEye-vPos);
    float facing = clamp(dot(v,n),0.0,1.0), vis = vSun;
    int kind = int(vPaint.a*255.0+0.5);
    vec2 uv = vSurface.xy, bounds = max(vSurface.zw,vec2(0.1)), px = max(fwidth(uv),vec2(0.0001));
    float foot = max(px.x,px.y);
    vec3 pigment = vPaint.rgb, glow = vec3(0.0), reflected = vec3(0.0);
    float sun = vis*max(dot(n,uSun),0.0), dark = 0.17+0.83*vNight;
    vec3 ray = reflect(-v,n);
    float bright = max(0.0,dot(ray,uSun));
    vec3 gleam = uSunLight * vis * (0.10 * pow(bright,32.0) + 2.9 * pow(bright,560.0));
    if (kind <= ${SKIN.lobby}) {
      bool home = kind == ${SKIN.home}, hall = kind == ${SKIN.lobby}, veranda = kind == ${SKIN.gallery};
      vec2 storey = vec2(2.8+vSeed*1.42, hall ? 5.9 : (home ? 3.28 : 3.94));
      vec2 count = max(vec2(1.0),floor(bounds/storey+0.5));
      vec2 st = uv * count / bounds, p = fract(st), id = floor(st);
      vec2 footprint = px * count / bounds;
      vec2 w = clamp(footprint * 0.48,0.002,0.44);
      float pixel = max(w.x,w.y), far = smoothstep(0.10,0.44,pixel);
      vec2 choice = hash22(vec2(floor(id.x*(home ? 1.0 : 0.34)),id.y)+vSeed*71.5);
      float shift = hash12(vec2(id.y,31.0+vSeed*41.0));
      float open_ = home ? 0.46 : 0.26+0.51*shift;
      float lit = smoothstep(open_-0.045,open_+0.045,choice.x);
      float style = fract(7.37*vSeed);
      vec3 lamp = mix(vec3(1.0,0.395,0.088),vec3(1.0,0.79,0.46),choice.y);
      if (!home && (shift > 0.57 || style > 0.71)) lamp = mix(lamp,vec3(0.32,0.68,1.0),0.84);
      vec3 room = lamp * (0.14+1.16*lit);
      if (pixel < 0.16) {
        vec2 par = vec2(dot(v,cross(up,n)),dot(v,up)) / max(0.17,facing);
        vec3 inner = insideRoom(id,p,par,room,pixel,choice.y);
        room = mix(inner,room,smoothstep(0.078,0.16,pixel));
      }
      // Let the small panes merge independently along each axis. A grazing view
      // loses the vertical mullions long before it loses the lines of floors.
      float hFade = smoothstep(0.31,1.18,footprint.x), vFade = smoothstep(0.28,1.15,footprint.y);
      float slat = mix(line(seam(p.x),home ? 0.12 : 0.026,w.x),home ? 0.23 : 0.055,hFade);
      float slab = mix(line(seam(p.y),home ? 0.12 : 0.056,w.y),home ? 0.24 : 0.112,vFade);
      float bar = max(slat,slab);
      if (veranda) bar = max(bar,line(p.y-0.275,0.027,w.y));
      if (!home && !veranda) bar = max(bar,0.72*line(seam(st.x/4.0),0.018,w.x*0.25));
      float pane = 1.0-bar;
      float edge = min(uv.x,bounds.x-uv.x), base = min(uv.y,bounds.y-uv.y);
      float pillar = 1.0-smoothstep(0.26,0.44+px.x,edge);
      float brow = 1.0-smoothstep(0.21,0.39+px.y,base);
      pane *= 1.0-max(pillar,brow);
      float blind = (1.0-far)*step(0.70,choice.x)*smoothstep(0.46+0.33*choice.y,0.52+0.33*choice.y,p.y);
      vec3 sash = mix(home ? pigment*1.45 : vec3(0.085,0.11,0.15),vec3(0.56,0.56,0.51),max(pillar,brow));
      vec3 glass = pigment;
      pigment = mix(sash,glass*(0.22+0.31*choice.y),pane);
      pigment *= 0.66+0.34*smoothstep(0.3,3.4,base);
      pigment += vec3(0.38,0.34,0.24)*pane*blind;

      float grouped = smoothstep(0.29,1.42,max(footprint.x*0.34,footprint.y));
      float spread = grouped > 0.0 ? vnoise((st+vSeed*49.0)*vec2(0.139,0.24)) : 0.5;
      vec3 distant = mix(vec3(0.045,0.055,0.068),home ? vec3(0.86,0.46,0.18) :
        mix(vec3(0.86,0.63,0.34),vec3(0.38,0.67,0.90),style),smoothstep(0.18,0.81,spread));
      room = mix(vec3(0.014,0.024,0.043),room,0.13+0.87*lit);
      glow = mix(room,distant,grouped)*pane*(1.0-0.76*blind)*(0.038+0.95*vNight);
      glow *= (hall ? 0.94 : 0.73)*(0.34+0.66*facing);
      vec3 env = mirrorCity(ray,up,0.063+far*0.145);
      reflected = pane*(gleam + env*(vec3(0.37)+1.52*glass)*(0.75+1.23*graze(facing)));
      float height = clamp(uv.y/bounds.y,0.0,1.0);
      reflected *= 0.47+0.66*height;
      if (!home && !hall && !veranda) {
        // Sky lobbies break up whole stacks of offices. The line of light stops at
        // real corners, and on a family of glass towers the exoskeleton crosses it.
        float bay = (st.y+vSeed*4.0)/7.0;
        float belt = line(seam(bay),0.055,max(0.003,footprint.y/13.0));
        float beltGlow = line(seam(bay+0.044),0.017,max(0.005,footprint.y/12.0));
        pigment = mix(pigment,sash*1.26,belt);
        glow = glow*(1.0-0.85*belt) + (glass*1.95+vec3(0.14,0.28,0.43))*beltGlow*(0.19+0.87*vNight);
        reflected *= 1.0-0.76*belt;
        if (style > 0.68) {
          float strut = line(seam(st.x/6.0+abs(fract(st.y/9.0)-0.5)),0.027,0.005+min(0.24,(footprint.x+footprint.y)*0.064));
          pigment = mix(pigment,vec3(0.46,0.53,0.57),strut);
          glow *= 1.0-0.84*strut;
          reflected *= 1.0-0.72*strut;
        }
      }
      if (veranda) glow += vec3(1.0,0.56,0.27)*dark*mix(line(p.y-0.083,0.019,w.y),0.04,far);
      if (hall) glow += vec3(1.0,0.69,0.38)*dark*line(base-0.42,0.117,foot);
    } else if (kind == ${SKIN.orb}) {
      glow = festival(uv,px,facing);
      pigment *= 0.08;
    } else if (kind == ${SKIN.glasshouse}) {
      vec2 cell = vec2(uv.x*24.0,uv.y*8.0);
      float blade = max(line(seam(cell.x),0.028,24.0*px.x),line(seam(cell.y),0.029,8.0*px.y));
      blade = max(blade,line(seam(cell.x+cell.y),0.016,24.0*foot));
      float plants = vnoise(vPos.xy*0.17+vPos.z*0.2);
      pigment = mix(pigment*(0.5+plants),vec3(0.49,0.59,0.52),blade);
      glow = dark*mix(vec3(0.05,0.28,0.11)*(0.4+plants),vec3(0.3,0.53,0.36),blade);
      reflected = (1.0-blade)*(gleam+mirrorCity(ray,up,0.2)*(0.19+0.66*graze(facing)));
    } else if (kind == ${SKIN.lift}) {
      float shaft = uv.x/bounds.x, speed = 0.09+0.043*vSeed;
      float ride = 0.5+0.5*cos(uTime*speed+vSeed*55.0+3.1415926*step(0.5,shaft));
      float y = uv.y-mix(3.5,max(3.6,bounds.y-3.5),ride);
      float car = line(y,2.36,px.y);
      float rail = line(seam(shaft*2.0),0.095,min(0.32,px.x*2.0/bounds.x));
      glow = (1.0-rail)*(pigment*(0.084+car*0.64)+vec3(1.0,0.69,0.32)*line(y-0.15,1.18,px.y));
      glow += pigment*line(seam(uv.y/4.0),0.03,min(0.4,px.y*0.25))*0.19;
      reflected = gleam*0.65;
      pigment = mix(vec3(0.018,0.038,0.065),vec3(0.32,0.37,0.43),rail);
    } else if (kind == ${SKIN.lamp} || kind == ${SKIN.beacon}) {
      glow = pigment*(kind == ${SKIN.beacon} ? 0.6+4.0*smoothstep(0.68,0.98,sin(4.2*uTime+vSeed*9.0)) : 1.25+0.64*dark);
    } else if (kind == ${SKIN.garden}) {
      pigment = vec3(0.073,0.20,0.036)*(0.47+vnoise(uv*0.40));
      glow = uGlow*0.06*dark*line(seam(uv.y/7.5),0.025,foot/7.5);
    } else if (kind == ${SKIN.roof}) {
      vec2 cell = uv/vec2(5.4,2.4);
      float wall = max(line(seam(cell.x),0.017,px.x/5.4),line(seam(cell.y),0.034,px.y/2.4));
      float panel = step(0.47,hash12(floor(cell*vec2(0.45,0.2))+vSeed));
      pigment = mix(vec3(0.24,0.28,0.29),vec3(0.027,0.062,0.113),panel)*(1.0-0.45*wall);
      reflected = gleam * panel * 0.6;
    } else if (kind == ${SKIN.pool}) {
      pigment = vec3(0.016,0.27,0.32);
      glow = vec3(0.024,0.29,0.34)*(0.66+0.39*vnoise(uv*0.33+0.21*uTime));
      reflected = gleam*0.6;
    } else {
      vec2 grid = uv/(kind == ${SKIN.fin} ? vec2(1.32,7.8) : vec2(4.6,2.3));
      float seamX = line(seam(grid.x),kind == ${SKIN.fin} ? 0.14 : 0.011,foot*0.18);
      float seamY = line(seam(grid.y),0.018,foot*0.23);
      pigment *= 1.0 - (kind == ${SKIN.fin} ? 0.44 : 0.23)*max(seamX,seamY);
      reflected = gleam*(kind == ${SKIN.metal} ? 0.39 : 0.08);
    }
    float footShade = 0.69+0.31*smoothstep(0.0,14.0,RF-length(vPos.xz));
    vec3 colour = pigment * (vFill+sun*uSunLight)*footShade + reflected + glow;
    gl_FragColor = vec4(colour*vAir.a+vAir.rgb,1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
