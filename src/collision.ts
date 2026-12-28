import { MathUtils } from "three";
export interface MeasuredMesh {
  points: Float32Array;
  triangles: ArrayLike<number>;
}

function clipAtX(input: Float64Array, count: number, output: Float64Array, planeX: number, keepGreater: boolean) {
  let a = 0;
  for (let o = 0; o < count * 3; o += 3) {
    let s = (o + (count - 1) * 3) % (count * 3),
      c = input[s],
      l = input[o],
      u = keepGreater ? c >= planeX : c <= planeX,
      d = keepGreater ? l >= planeX : l <= planeX;
    if (u !== d) {
      let t = (planeX - c) / (l - c);
      output[a++] = planeX;
      output[a++] = input[s + 1] + (input[o + 1] - input[s + 1]) * t;
      output[a++] = input[s + 2] + (input[o + 2] - input[s + 2]) * t;
    }
    d &&
      ((output[a++] = l),
      (output[a++] = input[o + 1]),
      (output[a++] = input[o + 2]));
  }
  return a / 3;
}
function distanceToEdgeSquared(aY: number, aZ: number, bY: number, bZ: number, centerY: number) {
  let a = bY - aY,
    o = bZ - aZ,
    s = a * a + o * o,
    c = s ? MathUtils.clamp(((centerY - aY) * a - aZ * o) / s, 0, 1) : 0;
  return (aY + c * a - centerY) ** 2 + (aZ + c * o) ** 2;
}
// Clip the rotated fruit triangles to the swept X slab, then test the annulus in YZ.
function ringContact(
  mesh: MeasuredMesh,
  centerY: number,
  centerZ: number,
  fromX: number,
  toX: number,
  innerRadius: number,
  endY = centerY,
  endZ = centerZ,
) {
  let c = Math.min(fromX, toX) - 1.3,
    l = Math.max(fromX, toX) + 1.3,
    u = innerRadius ** 2 + 1e-5,
    d = (innerRadius + 3.1) ** 2,
    f = endY - centerY,
    p = endZ - centerZ,
    m = Math.hypot(f, p),
    h = m ? f / m : 1,
    g = m ? p / m : 0,
    { points: _, triangles: v } = mesh,
    y = new Float64Array(18),
    b = new Float64Array(18);
  for (let e = 0; e < v.length; e += 3) {
    let r = v[e] * 3,
      i = v[e + 1] * 3,
      a = v[e + 2] * 3;
    if (Math.max(_[r], _[i], _[a]) < c || Math.min(_[r], _[i], _[a]) > l)
      continue;
    for (let r = 0; r < 3; r++) {
      let i = v[e + r] * 3;
      y[r * 3] = _[i];
      let a = _[i + 1] - centerY,
        o = _[i + 2] - centerZ;
      y[r * 3 + 1] = a * h + o * g;
      y[r * 3 + 2] = o * h - a * g;
    }
    let o = clipAtX(b, clipAtX(y, 3, b, c, !0), y, l, !1),
      s = 0;
    for (let e = 0; e < o * 3; e += 3) {
      let t = y[e + 1],
        n = y[e + 2];
      s = Math.max(s, Math.max(t ** 2, (t - m) ** 2) + n * n);
    }
    if (s <= u) continue;
    let f = 1 / 0,
      p = !0,
      x = !0,
      S = 0;
    for (let t = 0; t < o * 3; t += 3) {
      let n = (t + 3) % (o * 3),
        r = y[t + 1],
        i = y[t + 2],
        a = y[n + 1],
        s = y[n + 2],
        c = (a - r) * -i - (s - i) * (0 - r);
      if (
        ((p &&= c >= 0),
        (x &&= c <= 0),
        (S += r * s - a * i),
        (i <= 0 && s > 0) || (s <= 0 && i > 0))
      ) {
        let t = r - (i * (a - r)) / (s - i);
        if (t >= 0 && t <= m) return v[e];
      }
      f = Math.min(
        f,
        (r - MathUtils.clamp(r, 0, m)) ** 2 + i ** 2,
        distanceToEdgeSquared(r, i, a, s, 0),
        distanceToEdgeSquared(r, i, a, s, m),
      );
    }
    if ((Math.abs(S) > 1e-8 && (p || x)) || f <= d) return v[e];
  }
  return -1;
}
function stopRingAtContact(start: number, target: number, sweep: (from: number, to: number) => number) {
  if (target === start) return { position: start, contact: -1 };
  let r = sweep(start, target);
  if (r < 0) return { position: target, contact: r };
  let i = start,
    a = target;
  for (let t = 0; t < 11; t++) {
    let t = (i + a) / 2;
    sweep(start, t) < 0 ? (i = t) : (a = t);
  }
  return { position: i, contact: sweep(start, a) };
}
export { ringContact, stopRingAtContact };
