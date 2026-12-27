// Short circulating shuttles beside the canals. Shared simulation-clock poses. MIT.
import * as THREE from 'three';
import { RF } from './ring-land.js';
import { Block, SKIN as M, dark, steel } from './city-render-mesh.js';
import { shuttleAt, shuttleRoutes, shuttleTravel, shuttlePosition, shuttleAxes } from './shuttle-motion.js';

export { shuttleAt, shuttleRoutes };

class Local extends Block {
  point(p) { return p; }
}

function vehicle() {
  const g = new Local(0);
  g.begin({ s:0,c:0,l:8,w:2.5,h:2.8,seed:0.411 });
  const enamel = [0.88,0.84,0.67], stripe = [0.94,0.32,0.033], blue = [0.019,0.092,0.122];
  g.mass(0,0,3.66,1.15,0.10,0.53,M.metal,dark,0.3,null);
  g.mass(0,0,3.98,1.25,0.48,1.38,M.metal,stripe,0.5,null);
  g.mass(0,0,3.96,1.23,1.38,2.51,M.lobby,blue,0.5,null,0.965);
  g.mass(0,0,3.85,1.19,2.51,2.81,M.metal,enamel,0.5,M.metal);
  g.mass(-0.78,0,1.58,0.69,2.81,2.94,M.plate,steel);
  for (const side of [-1,1]) {
    const x = 4*side;
    const lights = [[x,0.84,0.61],[x,0.84,-0.61],[x,1.10,-0.61],[x,1.10,0.61]];
    g.face(side>0 ? lights : lights.reverse(),M.lamp,side>0 ? [0.77,0.96,1] : [1,0.04,0.008]);
  }
  return g;
}

export class ShuttleLine {
  constructor(material,geometry,tier) {
    this.paths = shuttleRoutes();
    this.range = tier === 0 ? 1140 : 1760;
    const count = this.paths.reduce((n,q) => n+q.count,0);
    const mesh = this.mesh = new THREE.InstancedMesh(geometry(vehicle(),[]),material,Math.max(count,1));
    mesh.frustumCulled = false;
    mesh.name = 'city.shuttles';
    mesh.count = 0;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.matrix = new THREE.Matrix4();
    this.pos = new THREE.Vector3();
    this.fwd = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.wing = new THREE.Vector3();
  }

  refresh(eye,t) {
    const { mesh, range, matrix, pos, fwd, up, wing } = this;
    let count=0;
    for (const q of this.paths) {
      const a=(q.lo+q.span*0.5)/RF;
      if (Math.hypot(eye.x-RF*Math.sin(a),eye.z-RF*Math.cos(a))>range+q.span*0.5+80) continue;
      for (let i=0;i<q.count;i++) {
        const d = shuttleTravel(q,i,t);
        const centre = shuttlePosition(shuttleAt(q,d));
        pos.fromArray(centre);
        if (pos.distanceToSquared(eye)>range*range) continue;
        const axes = shuttleAxes(q,d,centre);
        fwd.fromArray(axes.fwd);
        up.fromArray(axes.up);
        wing.fromArray(axes.wing);
        mesh.setMatrixAt(count++,matrix.makeBasis(fwd,up,wing).setPosition(pos));
      }
    }
    mesh.count=count;
    mesh.visible=count>0;
    if (count) mesh.instanceMatrix.needsUpdate=true;
  }
}
