// atlas.mjs — a craft's surface laid out flat, so that paint worked out by a shader can be kept in pictures: cut into charts,
// each seen straight on from where it faces, none of them mirrored and none lying over itself, and the charts packed on square
// sheets, all at one scale. Plain numbers in and out, node's built-ins only. MIT.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const n = Math.hypot(...a) || 1; return a.map((x) => x / n); };

/** The triangles of a mesh { pos, idx, bone, sheet (of a triangle) }: corners, normal, area, and who shares an edge with whom. */
function triangles({ pos, idx, bone, sheet }) {
  const at = (i) => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], weld = new Map(), id = new Int32Array(pos.length / 3), T = [];
  for (let i = 0; i < id.length; ++i) {   // corners that stand in one place on one part are one, whatever their normals
    const k = `${bone[i]},${at(i).map((v) => Math.round(v * 1e4)).join()}`;
    if (!weld.has(k)) weld.set(k, weld.size);
    id[i] = weld.get(k);
  }
  const edges = new Map();
  for (let t = 0; t < idx.length / 3; ++t) {
    const c = [idx[3 * t], idx[3 * t + 1], idx[3 * t + 2]], p = c.map(at), n = cross(sub(p[1], p[0]), sub(p[2], p[0])), area = Math.hypot(...n) / 2;
    T.push({ t, c, p, n: area > 0 ? n.map((x) => x / (2 * area)) : [0, 1, 0], area, sheet: sheet(t), next: [] });
    for (let k = 0; k < 3; ++k) { const e = `${id[c[k]]},${id[c[(k + 1) % 3]]}`; if (!edges.has(e)) edges.set(e, []); edges.get(e).push(t); }
  }
  for (const [e, list] of edges) {   // the neighbour goes along the edge the other way; three at an edge are no surface
    const [a, b] = e.split(','), over = edges.get(`${b},${a}`);
    if (over && list.length === 1 && over.length === 1 && T[list[0]].sheet === T[over[0]].sheet) T[list[0]].next.push(over[0]);
  }
  return T;
}

const frameOf = (n) => { const u = unit(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)); return [u, cross(n, u)]; };

/** Grown from the largest triangle left, over whatever faces within `cone` of the way the chart faces and stays within `most` metres. */
function grow(T, left, cone, most) {
  const out = [], least = Math.cos(cone), seeds = [...left].sort((a, b) => T[b].area - T[a].area);
  for (const seed of seeds) {
    if (!left.has(seed)) continue;
    const list = [], [u, v] = frameOf(T[seed].n), box = [1e9, -1e9, 1e9, -1e9];
    let sum = [0, 0, 0];
    const fits = (t) => {
      const b = [...box];
      for (const p of T[t].p) { const x = dot(p, u), y = dot(p, v); b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); }
      return b[1] - b[0] <= most && b[3] - b[2] <= most ? b : null;
    };
    let front = [seed];
    while (front.length) {
      // the flattest of those at the edge comes first, so that a chart fills a panel before it turns a corner
      let best = 0;
      const way = unit(sum[0] || sum[1] || sum[2] ? sum : T[seed].n);
      for (let i = 1; i < front.length; ++i) if (dot(T[front[i]].n, way) > dot(T[front[best]].n, way)) best = i;
      const t = front.splice(best, 1)[0];
      if (!left.has(t)) continue;
      const b = list.length === 0 || dot(T[t].n, way) >= least ? fits(t) : null;
      if (!b && list.length) continue;
      left.delete(t);
      list.push(t);
      if (b) b.forEach((x, i) => { box[i] = x; });
      sum = sum.map((x, i) => x + T[t].n[i] * (T[t].area + 1e-9));
      for (const o of T[t].next) if (left.has(o) && !front.includes(o)) front.push(o);
    }
    out.push(list);
  }
  return out;
}

const flat = (T, list, [u, v]) => list.map((t) => T[t].p.map((p) => [dot(p, u), dot(p, v)]));

/** Whether a chart laid flat lies over itself, or shows a back: looked at in cells a hundredth of its size. */
function foldsOver(F) {
  const xs = F.flat().map((p) => p[0]), ys = F.flat().map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), cell = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) / 128 || 1, seen = new Set();
  for (const [a, b, c] of F) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (area < -1e-9) return true;
    if (area < 1e-9) continue;   // a sliver: it covers nothing
    const lo = (k) => Math.floor((Math.min(a[k], b[k], c[k]) - (k ? y0 : x0)) / cell), hi = (k) => Math.floor((Math.max(a[k], b[k], c[k]) - (k ? y0 : x0)) / cell);
    for (let j = lo(1); j <= hi(1); ++j) for (let i = lo(0); i <= hi(0); ++i) {
      const p = [x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell], side = (q, r) => ((r[0] - q[0]) * (p[1] - q[1]) - (r[1] - q[1]) * (p[0] - q[0])) / (Math.hypot(r[0] - q[0], r[1] - q[1]) || 1);
      if (Math.min(side(a, b), side(b, c), side(c, a)) < 1e-9) continue;
      const k = j * 4096 + i;
      if (seen.has(k)) return true;
      seen.add(k);
    }
  }
  return false;
}

/** The charts of a mesh: [{ sheet, list (triangles), u, v (its axes, unit, u x v the way it faces) }]. */
export function charts(mesh, { cone = 0.75, most = 9 } = {}) {
  const T = triangles(mesh), done = [], work = [{ left: new Set(T.keys()), cone }];
  while (work.length) {
    const { left, cone: c } = work.pop();
    for (const list of grow(T, left, c, most)) {
      let n = unit(list.reduce((s, t) => s.map((x, i) => x + T[t].n[i] * (T[t].area + 1e-12)), [0, 0, 0]));
      const strays = list.length > 1 && list.some((t) => dot(T[t].n, n) < Math.cos(Math.min(1.25, c + 0.35)));
      const [u, v] = frameOf(n);
      if (list.length > 1 && (strays || foldsOver(flat(T, list, [u, v])))) {
        // asked again to face more nearly one way; and where that is not it, each triangle by itself, which lies on nothing
        if (c > 0.05) work.push({ left: new Set(list), cone: c * 0.6 }); else for (const t of list) work.push({ left: new Set([t]), cone: 1 });
        continue;
      }
      // turned so that its box is the smallest there is, and lies down
      const pts = flat(T, list, [u, v]).flat();
      let best = null;
      for (let k = 0; k < 90; k += 3) {
        const a = (k * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const [x, y] of pts) { const X = x * cs + y * sn, Y = y * cs - x * sn; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
        const size = (x1 - x0 + 0.02) * (y1 - y0 + 0.02);
        if (!best || size < best.size - 1e-9) best = { size, a: x1 - x0 >= y1 - y0 ? a : a + Math.PI / 2 };
      }
      const cs = Math.cos(best.a), sn = Math.sin(best.a), U = u.map((x, i) => x * cs + v[i] * sn), V = v.map((x, i) => x * cs - u[i] * sn);
      const xs = list.flatMap((t) => T[t].p.map((p) => dot(p, U))), ys = list.flatMap((t) => T[t].p.map((p) => dot(p, V)));
      const lo = [xs.reduce((a, b) => Math.min(a, b)), ys.reduce((a, b) => Math.min(a, b))];
      done.push({ sheet: T[list[0]].sheet, list, u: U, v: V, lo, w: xs.reduce((a, b) => Math.max(a, b)) - lo[0], h: ys.reduce((a, b) => Math.max(a, b)) - lo[1] });
    }
  }
  return { T, charts: done };
}

/** Boxes on a square of `size` texels at `scale` texels to a metre, `pad` clear round each: where each goes, or null. */
function place(boxes, size, scale, pad) {
  const sky = [[0, 0, size]], out = new Array(boxes.length);   // the skyline: from x, its height, how wide
  for (const i of boxes.map((_, k) => k).sort((a, b) => boxes[b].h - boxes[a].h || boxes[b].w - boxes[a].w)) {
    const w = Math.ceil(boxes[i].w * scale) + 1 + 2 * pad, h = Math.ceil(boxes[i].h * scale) + 1 + 2 * pad;
    let best = null;
    for (let k = 0; k < sky.length; ++k) {
      let y = 0, wide = 0, j = k;
      while (wide < w && j < sky.length) { y = Math.max(y, sky[j][1]); wide += sky[j][2]; ++j; }
      if (wide < w || y + h > size) continue;
      if (!best || y + h < best.top || (y + h === best.top && sky[k][0] < best.x)) best = { k, x: sky[k][0], y, top: y + h };
    }
    if (!best) return null;
    out[i] = [best.x + pad, best.y + pad];
    const piece = [best.x, best.top, w];
    let j = best.k, gone = w;
    while (gone > 0) { if (sky[j][2] <= gone) { gone -= sky[j][2]; sky.splice(j, 1); } else { sky[j][0] += gone; sky[j][2] -= gone; gone = 0; } }
    sky.splice(best.k, 0, piece);
    for (let k = Math.max(0, best.k - 1); k < Math.min(sky.length - 1, best.k + 2);) if (sky[k][1] === sky[k + 1][1]) { sky[k][2] += sky[k + 1][2]; sky.splice(k + 1, 1); } else ++k;
  }
  return out;
}

/** Each sheet's charts packed as large as they go: sizes, a sheet's side in texels by its name. */
export function pack(all, sizes, pad = 6) {
  const scales = {};
  for (const [name, size] of Object.entries(sizes)) {
    const mine = all.filter((c) => c.sheet === name), area = mine.reduce((s, c) => s + (c.w + 0.01) * (c.h + 0.01), 0);
    let lo = 0, hi = size / Math.sqrt(area), at = null;
    for (let k = 0; k < 12; ++k) { const s = k ? (lo + hi) / 2 : hi * 0.8, got = place(mine, size, s, pad); if (got) { lo = s; at = got; } else hi = s; }
    if (!at) throw new Error(`the charts of ${name} do not fit on ${size} texels`);
    mine.forEach((c, i) => { c.at = at[i]; c.scale = lo; c.size = size; });
    scales[name] = lo;
  }
  return scales;
}

/** The corners as the charts need them: a corner on the edge of two charts twice. { corner (of the mesh), uv, tangent, idx, chart (of a triangle) }.
 *  A picture's rows go down, so a chart's v goes up in it, and nothing is mirrored: the tangent's fourth number is 1 everywhere. */
export function layOut({ T, charts: all }, nor) {
  const corner = [], uv = [], tangent = [], idx = new Uint32Array(3 * T.length), chart = new Uint32Array(T.length);
  all.forEach((c, k) => {
    const made = new Map();
    for (const t of c.list) {
      chart[t] = k;
      T[t].c.forEach((i, j) => {
        if (!made.has(i)) {
          made.set(i, corner.length);
          corner.push(i);
          const p = T[t].p[j], x = c.at[0] + 0.5 + (dot(p, c.u) - c.lo[0]) * c.scale, y = c.at[1] + 0.5 + (dot(p, c.v) - c.lo[1]) * c.scale;
          uv.push(x / c.size, 1 - y / c.size);
          const n = [nor[3 * i], nor[3 * i + 1], nor[3 * i + 2]], along = dot(c.u, n), flatU = c.u.map((q, m) => q - n[m] * along);
          tangent.push(...(Math.hypot(...flatU) > 1e-3 ? unit(flatU) : unit(cross(c.v, n))), 1);
        }
        idx[3 * t + j] = made.get(i);
      });
    }
  });
  return { corner: Uint32Array.from(corner), uv: Float32Array.from(uv), tangent: Float32Array.from(tangent), idx, chart };
}
