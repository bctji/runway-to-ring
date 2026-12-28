// Exercise the real sign textures without starting a renderer or advancing a flight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { why } from './three-here.mjs';
import { setLocale, locale } from '../src/i18n/index.js';
import { journey } from '../src/transit-plan.js';

function canvas() {
  const noop = () => {};
  const g = {
    words: [], fillRect:noop, beginPath:noop, moveTo:noop, lineTo:noop, stroke:noop, arc:noop,
    setLineDash:noop, fill:noop, closePath:noop, quadraticCurveTo:noop,
    measureText(text) { return {width: Array.from(text).length * 55}; },
    fillText(text,x,y) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
      if (/\p{Script=Han}/u.test(text)) assert.match(this.font, /Ring CJK/);
      this.words.push(text);
    }
  };
  return {getContext: () => g};
}

test('Gateway, hub, lifts and Ring Line update in place once for both eyes', {skip:why}, async (test) => {
  const THREE = await import('three');
  const { Gateway } = await import('../src/visit-render.js');
  const { RingCar } = await import('../src/transit-view.js');
  const { WalkWorld } = await import('../src/walk-world.js');
  const { openLight } = await import('../src/ring-light.js');
  const { WHERE, WALK } = await import('../src/walk-core.js');
  const previous = globalThis.document, initial = locale();
  test.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
    setLocale(initial);
  });
  globalThis.document = {createElement:canvas};
  setLocale('en');
  const gateway = new Gateway(openLight(),1);
  const centre = new THREE.Vector3().setFromMatrixPosition(gateway.group.matrix);
  const car = new RingCar({stage:{scene:new THREE.Scene()}},journey(2543,'exchange'));
  const marker = car.group.getObjectByName('ring-line.destination');
  const stage = new WalkWorld([], {core:{ringAir:{open:1},dock:{docked:0}}});
  test.after(() => { car.dispose(); gateway.dispose(); stage.dispose(); });
  const frame = {where:WHERE.hub,ball:0};
  stage.cars.forEach((_,i) => { frame['carR'+i] = WALK.lobby; });
  const signs = [];
  stage.scene.traverse(mesh => {
    if (mesh.material?.map?.image?.height === 96) signs.push(mesh);
  });
  const draw = () => {
    stage.update(frame,0);
    gateway.refresh(centre,0);
    for (const mesh of [...signs,marker]) mesh.onBeforeRender();
  };
  draw();
  const textures = [gateway.atlas,marker.material.map,stage.lobby.userData.port.map,...signs.map(mesh => mesh.material.map)];
  const words = tex => tex.image.getContext('2d').words;
  const versions = () => textures.map(tex => tex.version);
  const english = textures.map(tex => words(tex).slice());
  assert.ok(english[0].join('').includes('ARRIVALS'));
  assert.ok(english.flat().includes('LIFT 1 · DOWN'));
  for (const [id,lift,station,rail,port,direction] of [
    ['zh-Hans','电梯','到达','环线','太空港','1 号电梯 · 下行'],
    ['es','ASCENSOR','LLEGADAS','LÍNEA DEL ANILLO','EL PUERTO','ASCENSOR 1 · BAJAR'],
    ['en']
  ]) {
    const before = versions();
    for (const tex of textures) words(tex).length = 0;
    setLocale(id);
    draw();
    draw();
    assert.deepEqual(versions(),before.map(n => n+1));
    if (id === 'en') assert.deepEqual(textures.map(words),english);
    else {
      assert.ok(words(textures[0]).includes(lift) && words(textures[0]).includes(station));
      assert.ok(words(textures[1]).includes(rail));
      assert.ok(words(textures[2]).includes(port));
      assert.ok(textures.slice(3).flatMap(words).includes(direction));
    }
  }
});
