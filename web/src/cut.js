// cut.js — drawing only the part of the picture that a thing can show in. The walk under the Ring's roof, the walk and the flight between
// the open Ring's walls see the sky in a corner of the picture or not at all, and the Earth is the dearest thing there is to draw.
// Nothing here imports three.js: what is handed in is its renderer and its targets. MIT.

// What draw() draws, cut to a box of the picture ({ x0, x1, y0, y1 }, parts of it from its left and its bottom edges), into the target in
// hand: the pipeline's, or the canvas.
export function within(renderer, box, draw) {
  const rt = renderer.getRenderTarget();
  if (rt) {
    const W = rt.width, H = rt.height;
    rt.scissor.set(Math.floor(box.x0 * W), Math.floor(box.y0 * H), Math.ceil((box.x1 - box.x0) * W) + 1, Math.ceil((box.y1 - box.y0) * H) + 1);
    rt.scissorTest = true;
    renderer.setRenderTarget(rt);
    draw();
    rt.scissorTest = false;
    renderer.setRenderTarget(rt);
  } else {
    const c = renderer.domElement, pr = renderer.getPixelRatio(), W = c.width / pr, H = c.height / pr;
    renderer.setScissor(box.x0 * W, box.y0 * H, (box.x1 - box.x0) * W + 1, (box.y1 - box.y0) * H + 1);
    renderer.setScissorTest(true);
    draw();
    renderer.setScissorTest(false);
  }
}
// The same cut on a target that has the picture at a share of its size, with two of its own pixels to spare all round: for a pass that is
// drawn for the view about to be drawn into `target` (null: the canvas). r: a scratch vector of four.
export function cutAlike(renderer, target, small, share, r) {
  small.scissorTest = target ? target.scissorTest : renderer.getScissorTest();
  if (!small.scissorTest) return;
  if (target) r.copy(target.scissor); else renderer.getScissor(r).multiplyScalar(renderer.getPixelRatio());
  const x0 = Math.max(0, Math.floor(r.x * share) - 2), y0 = Math.max(0, Math.floor(r.y * share) - 2);
  small.scissor.set(x0, y0, Math.min(small.width, Math.ceil((r.x + r.z) * share) + 2) - x0, Math.min(small.height, Math.ceil((r.y + r.w) * share) + 2) - y0);
}
