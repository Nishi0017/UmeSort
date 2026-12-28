export type TablePoint = { x: number; z: number };
export type TableCircle = TablePoint & { radius: number };
const tableDistance = (a: TablePoint, b: TablePoint) => Math.hypot(a.x - b.x, a.z - b.z);
const placementTolerance = 1e-6;
// The nearest valid point lies on a boundary or at an intersection.
const nearestPlacement = function (e: TablePoint, t: TablePoint[], n: TableCircle[]) {
  let r: TablePoint | undefined,
    i = 1 / 0;
  function a(a: TablePoint) {
    let o = tableDistance(e, a);
    if (
      o >= i ||
      n.some((e) => tableDistance(e, a) < e.radius - placementTolerance)
    )
      return;
    let s = 0;
    for (let e = 0; e < t.length; e++) {
      let n = t[e],
        r = t[(e + 1) % t.length],
        i = (r.x - n.x) * (a.z - n.z) - (r.z - n.z) * (a.x - n.x);
      if (!(Math.abs(i) < placementTolerance)) {
        if (s && Math.sign(i) !== s) return;
        s = Math.sign(i);
      }
    }
    r = a;
    i = o;
  }
  if ((a(e), r)) return r;
  for (let r = 0; r < t.length; r++) {
    let i = t[r],
      o = t[(r + 1) % t.length],
      s = o.x - i.x,
      c = o.z - i.z,
      l = Math.hypot(s, c),
      u = s / l,
      d = c / l;
    a(i);
    let f = (e.x - i.x) * u + (e.z - i.z) * d;
    f > 0 && f < l && a({ x: i.x + u * f, z: i.z + d * f });
    for (let e of n) {
      let t = (e.x - i.x) * u + (e.z - i.z) * d,
        n = (e.x - i.x) * d - (e.z - i.z) * u;
      if (Math.abs(n) > e.radius) continue;
      let r = Math.sqrt(Math.max(0, e.radius ** 2 - n ** 2));
      for (let e of [t - r, t + r])
        e >= 0 && e <= l && a({ x: i.x + u * e, z: i.z + d * e });
    }
  }
  for (let t = 0; t < n.length; t++) {
    let r = n[t],
      i = tableDistance(e, r);
    if (i > placementTolerance)
      a({
        x: r.x + ((e.x - r.x) * r.radius) / i,
        z: r.z + ((e.z - r.z) * r.radius) / i,
      });
    else
      for (let [e, t] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        a({ x: r.x + e * r.radius, z: r.z + t * r.radius });
    for (let e of n.slice(t + 1)) {
      let t = tableDistance(r, e);
      if (
        t < placementTolerance ||
        t > r.radius + e.radius ||
        t < Math.abs(r.radius - e.radius)
      )
        continue;
      let n = (e.x - r.x) / t,
        i = (e.z - r.z) / t,
        o = (r.radius ** 2 - e.radius ** 2 + t ** 2) / (2 * t),
        s = Math.sqrt(Math.max(0, r.radius ** 2 - o ** 2));
      for (let e of [-1, 1])
        a({ x: r.x + n * o - e * i * s, z: r.z + i * o + e * n * s });
    }
  }
  return r;
};
export { nearestPlacement };
