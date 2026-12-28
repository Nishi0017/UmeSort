import {
  CanvasTexture,
  SRGBColorSpace,
  Vector3,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from "three";
import { grades } from "./config.js";
function randomShape(random = Math.random) {
  let t = Math.floor(random() * grades.length),
    { min: n, max: r } = grades[t];
  return {
    grade: t,
    diameter: n + 0.12 + random() * (r - n - 0.24),
    height: 1.04 + random() * 0.16,
    skew: (random() - 0.5) * 0.075,
    seam: 0.044 + random() * 0.045,
    phase: random() * Math.PI * 2,
    blushU: 0.24 + random() * 0.46,
    blushV: 0.28 + random() * 0.27,
    blushStrength: 0.55 + random() * 0.45,
    seed: Math.floor(random() * 4294967296),
  };
}
/** @typedef {ReturnType<typeof randomShape>} FruitShape */

/** @param {FruitShape} e */
const fruitTexture = function (e) {
  let t = document.createElement(`canvas`);
  t.width = 512;
  t.height = 256;
  let n = t.getContext(`2d`),
    r = e.seed,
    i = () => (r = (1664525 * r + 0x3c6ef35f) >>> 0) / 4294967296,
    a = n.createImageData(t.width, t.height);
  for (let n = 0; n < t.height; n++)
    for (let r = 0; r < t.width; r++) {
      let o = r / t.width,
        s = n / t.height,
        c = Math.min(Math.abs(o - e.blushU), 1 - Math.abs(o - e.blushU)),
        l = 0.019 * Math.sin(s * 49 + Math.sin(o * 39)),
        u = Math.min(
          0.88,
          e.blushStrength *
            Math.exp(-((c + l) ** 2 * 36 + (s - e.blushV) ** 2 * 24)),
        ),
        d = Math.max(0, (0.29 - s) / 0.29) ** 2 * 0.48,
        f = Math.exp(-s * s * 19e3),
        p =
          8 * Math.sin(o * 47 + Math.cos(s * 26)) * Math.sin(s * 39 - o * 31) +
          (i() - 0.5) * 12,
        m = (n * t.width + r) * 4;
      a.data[m] = 239 - 37 * u - 84 * d - 66 * f + p;
      a.data[m + 1] = 193 - 139 * u - 9 * d - 69 * f + p;
      a.data[m + 2] = 73 - 22 * u - 29 * d - 32 * f + p * 0.5;
      a.data[m + 3] = 255;
    }
  n.putImageData(a, 0, 0);
  for (let e = 0; e < 2200; e++) {
    let e = i() * t.width,
      r = i() * t.height;
    n.fillStyle = `rgba(93,54,17,${0.09 + i() * 0.29})`;
    n.beginPath();
    n.ellipse(
      e,
      r,
      0.3 + i() * 1.2,
      0.25 + i() * 0.72,
      i() * Math.PI,
      0,
      Math.PI * 2,
    );
    n.fill();
  }
  let o = new CanvasTexture(t);
  o.colorSpace = SRGBColorSpace;
  return { texture: o, canvas: t, ctx: n };
};
/** @param {FruitShape} e */
const fruitGeometry = function (e) {
  let t = new SphereGeometry(1, 64, 32),
    n = t.attributes.position,
    r = e.diameter / 2;
  for (let t = 0; t < n.count; t++) {
    let i = n.getX(t),
      a = n.getY(t),
      o = n.getZ(t),
      s = Math.exp(-((Math.sin((Math.atan2(o, i) - e.phase) / 2) / 0.17) ** 2)),
      c = 1 - Math.abs(a) * (0.025 + e.seam * s),
      l = 0.105 * Math.max(0, a) ** 29,
      u = e.skew * i * (0.35 + 0.65 * a * a);
    n.setXYZ(t, i * r * c, (a * e.height - l + u) * r, o * r * c);
    Math.abs(a) < 1e-6 && n.setXYZ(t, i * r, 0, o * r);
  }
  t.computeVertexNormals();
  return t;
};
/** @param {FruitShape} e */
const makeFruit = function (e) {
  let { texture: t, canvas: n, ctx: r } = fruitTexture(e),
    i = new MeshStandardMaterial({ map: t, roughness: 0.57 }),
    a = fruitGeometry(e),
    o = new Mesh(a, i);
  o.castShadow = !0;
  o.receiveShadow = !0;
  o.rotation.set(
    (Math.random() - 0.5) * 0.22,
    Math.random() * Math.PI * 2,
    (Math.random() - 0.5) * 0.22,
  );
  o.rotateOnWorldAxis(new Vector3(0, 0, 1), -Math.PI / 2);
  return {
    mesh: o,
    shape: e,
    bruise: function (e) {
      let i = a.attributes.uv,
        o = i.getX(e) * n.width,
        s = (1 - i.getY(e)) * n.height;
      r.save();
      for (let e of [-n.width, 0, n.width]) {
        r.save();
        r.translate(o + e, s);
        r.scale(1.6, 1);
        let t = r.createRadialGradient(-2, 1, 1, 0, 0, 19);
        t.addColorStop(0, `rgba(79,39,18,.91)`);
        t.addColorStop(0.5, `rgba(116,65,28,.73)`);
        t.addColorStop(0.84, `rgba(139,72,26,.34)`);
        t.addColorStop(1, `rgba(155,85,29,0)`);
        r.fillStyle = t;
        r.fillRect(-20, -20, 40, 40);
        r.restore();
      }
      r.restore();
      t.needsUpdate = !0;
    },
    dispose() {
      a.dispose();
      i.dispose();
      t.dispose();
    },
  };
};
const measureMesh = function (e, t) {
  let n = e.attributes.position,
    r = new Float32Array(n.count * 3),
    i = new Vector3();
  for (let e = 0; e < n.count; e++)
    (i.fromBufferAttribute(n, e).applyQuaternion(t),
      r.set([i.x, i.y, i.z], e * 3));
  return { points: r, triangles: e.index.array };
};
export { fruitGeometry, makeFruit, measureMesh, randomShape };
