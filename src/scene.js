import { makePile } from "./carton.js";
import {
  MathUtils,
  CanvasTexture,
  SRGBColorSpace,
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  Vector3,
  Quaternion,
  Matrix4,
  HemisphereLight,
  DirectionalLight,
  RepeatWrapping,
  Mesh,
  PlaneGeometry,
  MeshStandardMaterial,
  MeshBasicMaterial,
  Group,
  BoxGeometry,
  LatheGeometry,
  Vector2,
  CylinderGeometry,
  CapsuleGeometry,
  Raycaster,
  Plane,
  Color,
} from "three";
import { grades } from "./config.js";
import { nearestPlacement } from "./placement.ts";
const parkedHeight = 3.25,
  parkedParts = [
    [5, 8],
    [14, 8],
    [23, 8],
  ],
  initialOffsets = [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ];
function surfaceTexture(e) {
  let t = document.createElement(`canvas`);
  t.width = 512;
  t.height = 512;
  let n = t.getContext(`2d`),
    r = n.createImageData(512, 512),
    i = 1847;
  for (let t = 0; t < 512; t++)
    for (let n = 0; n < 512; n++) {
      i = (Math.imul(i, 1664525) + 0x3c6ef35f) >>> 0;
      let a = (i / 4294967296 - 0.5) * 21,
        o = t % 128,
        s =
          7 * Math.sin(t * 0.45 + Math.sin(n * 0.016 + t / 80) * 1.45) +
          4 * Math.sin(t * 1.45 + Math.sin(n / 42 + t / 35) * 2),
        c =
          e === `wood`
            ? s + (o < 2 ? -27 : 0) + [3, -6, 4, -2][Math.floor(t / 128)]
            : 2 * Math.sin(n * 1.6),
        l = e === `wood` ? [83, 58, 39] : [183, 136, 87],
        u = (t * 512 + n) * 4;
      for (let e = 0; e < 3; e++) r.data[u + e] = l[e] + a + c;
      r.data[u + 3] = 255;
    }
  n.putImageData(r, 0, 0);
  let a = new CanvasTexture(t);
  a.colorSpace = SRGBColorSpace;
  a.anisotropy = 4;
  return a;
}
const makeRing = function (e, t) {
  let n = e / 2,
    r = n + 3.1,
    i = new LatheGeometry(
      [
        [n, -1.3],
        [r, -1.3],
        [r, 1.3],
        [n, 1.3],
        [n, -1.3],
      ].map(([e, t]) => new Vector2(e, t)),
      128,
    ),
    a = new MeshStandardMaterial({
      color: 0xaab3af,
      metalness: 0.62,
      roughness: 0.27,
      side: 2,
    }),
    o = new Mesh(i, a);
  o.castShadow = !0;
  let s = new Group();
  s.add(o);
  let c = new Mesh(new CylinderGeometry(3.4, 4, 10, 20), a);
  c.rotation.z = -Math.PI / 2;
  c.scale.x = 0.77;
  c.position.x = r + 3;
  let l = new Mesh(
    new CapsuleGeometry(4.6, 10.8, 5, 18),
    new MeshStandardMaterial({ color: `#d8a36a`, map: t, roughness: 0.69 }),
  );
  l.rotation.z = -Math.PI / 2;
  l.position.x = r + 19;
  l.scale.x = 0.67;
  l.castShadow = c.castShadow = !0;
  s.add(c, l);
  return { model: s, rim: o };
};
function makeScene(stage, labelLayer) {
  let renderer = new WebGLRenderer({
    antialias: !0,
    alpha: !1,
    powerPreference: `high-performance`,
  });
  renderer.domElement.setAttribute(
    `aria-label`,
    `梅、選果リング、出荷箱の3D表示`,
  );
  renderer.domElement.dataset.scene = `true`;
  stage.prepend(renderer.domElement);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.shadowMap.enabled = !0;
  renderer.shadowMap.type = 1;
  renderer.toneMapping = 4;
  renderer.toneMappingExposure = 1.22;
  let scene = new Scene();
  scene.background = new Color(`#39291c`);
  let camera = new OrthographicCamera(-95, 95, 86, -86, 0.1, 1500);
  camera.position.set(115, 204, 147).multiplyScalar(2.2);
  camera.up.set(0, 147, -204).normalize();
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  let right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0),
    down = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1).negate(),
    parkedDirection = new Vector3(-right.z, 0, right.x).normalize();
  function orientation(e, t) {
    return new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(e, t, new Vector3().crossVectors(e, t)),
    );
  }
  let parkedPose = orientation(parkedDirection, new Vector3(0, 1, 0)),
    heldPose = orientation(down, new Vector3(1, 0, 0)),
    direction = new Vector3(),
    gripPoint = new Vector3(),
    fruitInView = new Vector3(0, 46, 0).applyMatrix4(camera.matrixWorldInverse);
  scene.add(new HemisphereLight(`#fff3d2`, `#624a39`, 2));
  let keyLight = new DirectionalLight(`#fff0cc`, 3.1);
  keyLight.position.set(-75, 143, 44);
  keyLight.castShadow = !0;
  keyLight.shadow.mapSize.set(1024, 1024);
  Object.assign(keyLight.shadow.camera, {
    left: -112,
    right: 112,
    top: 105,
    bottom: -105,
    near: 8,
    far: 330,
  });
  keyLight.shadow.normalBias = 0.32;
  keyLight.shadow.bias = -5e-4;
  scene.add(keyLight);
  let rimLight = new DirectionalLight(`#d7e8da`, 1.35);
  rimLight.position.set(65, 75, -95);
  scene.add(rimLight);
  let wood = surfaceTexture(`wood`);
  wood.wrapS = wood.wrapT = RepeatWrapping;
  wood.repeat.set(2, 2);
  let floor = new Mesh(
    new PlaneGeometry(920, 1010),
    new MeshStandardMaterial({ map: wood, roughness: 0.93 }),
  );
  floor.position.z = -25;
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = !0;
  scene.add(floor);
  let shadowTexture = (function () {
      let e = document.createElement(`canvas`);
      e.width = e.height = 64;
      let t = e.getContext(`2d`),
        n = t.createRadialGradient(32, 32, 0, 32, 32, 32);
      n.addColorStop(0, `rgba(13,7,4,.85)`);
      n.addColorStop(0.45, `rgba(13,7,4,.48)`);
      n.addColorStop(1, `rgba(13,7,4,0)`);
      t.fillStyle = n;
      t.fillRect(0, 0, 64, 64);
      return new CanvasTexture(e);
    })(),
    contactShade = new Mesh(
      new PlaneGeometry(54, 50),
      new MeshBasicMaterial({
        map: shadowTexture,
        transparent: !0,
        opacity: 0.65,
        depthWrite: !1,
        polygonOffset: !0,
        polygonOffsetFactor: -2,
      }),
    );
  contactShade.rotation.x = -Math.PI / 2;
  contactShade.position.y = 0.12;
  scene.add(contactShade);
  let card = surfaceTexture(`card`),
    cartons = grades.map(({ name: e }) => {
      let n = new Group(),
        i = new MeshStandardMaterial({
          color: `#c49769`,
          map: card,
          roughness: 0.9,
        }),
        a = new MeshStandardMaterial({
          color: `#886449`,
          map: card,
          roughness: 1,
        }),
        o = new MeshStandardMaterial({
          color: `#e5b877`,
          map: card,
          roughness: 0.94,
        }),
        s = [i, i, o, i, i, i];
      function c(e, t, r, i, a, o, s) {
        let c = new Mesh(new BoxGeometry(e, t, r), s);
        c.position.set(i, a, o);
        c.castShadow = !0;
        c.receiveShadow = !0;
        n.add(c);
      }
      c(42, 2.4, 35, 0, 1.2, 0, a);
      c(42, 11.5, 1.8, 0, 6.3, -16.6, s);
      c(42, 8.8, 1.8, 0, 5.2, 16.6, s);
      c(1.8, 10.4, 33, -20.2, 6, 0, s);
      c(1.8, 10.4, 33, 20.2, 6, 0, s);
      c(0.65, 0.16, 31, 0, 2.47, 0, i);
      scene.add(n);
      let l = document.createElement(`span`);
      l.className = `box-label`;
      l.textContent = e;
      l.setAttribute(`aria-label`, `${e} 出荷箱`);
      labelLayer.append(l);
      return { group: n, side: i, cut: o, label: l, pile: makePile(n, l, e) };
    }),
    gripWood = surfaceTexture(`wood`),
    rings = grades.map(({ name: e, max: n }, i) => {
      let { model: a, rim: o } = makeRing(n, gripWood);
      scene.add(a);
      let s = document.createElement("canvas");
      s.className = `ring-label`;
      s.dataset.ring = String(i);
      s.setAttribute(`aria-label`, `${e} 選果リング 内径 ${n} mm`);
      // Draw the grip marking without a selectable text node for iOS Safari.
      s.width = 75;
      s.height = 81;
      const ink = s.getContext("2d");
      ink.scale(3, 3);
      ink.font = "bold 11px Georgia, serif";
      ink.textAlign = "center";
      ink.textBaseline = "middle";
      ink.fillStyle = "#fff3d5";
      ink.shadowColor = "#26130a";
      ink.shadowBlur = 6;
      ink.shadowOffsetY = 3;
      ink.fillText(e, 12.5, 14);
      labelLayer.append(s);
      return {
        model: a,
        rim: o,
        label: s,
        radius: n / 2 + 3.1,
        parked: { x: 0, z: 0 },
      };
    }),
    projection = new Vector3(),
    ndc = new Vector2(),
    raycaster = new Raycaster(),
    tablePlane = new Plane(new Vector3(0, 1, 0)),
    ringPlane = new Plane(new Vector3(0, 0, 1)),
    point = new Vector3(),
    shelf = stage.querySelector(`#box-shelf`),
    width = 1,
    height = 1,
    shelfTop = 1,
    resizeRings;
  function project(e, t, n) {
    projection.set(e, t, n).project(camera);
    return {
      x: ((projection.x + 1) * width) / 2,
      y: ((1 - projection.y) * height) / 2,
    };
  }
  function resize() {
    width = Math.max(1, stage.clientWidth);
    height = Math.max(1, stage.clientHeight);
    let t = width / height,
      r = Math.max(109, 128 * t),
      a = r / t;
    camera.left = fruitInView.x - r;
    camera.right = fruitInView.x + r;
    camera.top = fruitInView.y + a;
    camera.bottom = fruitInView.y - a;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, !1);
    let o = width / (r * 2);
    shelfTop = height - Math.min(height * 0.23, Math.max(58, 35 * o + 19));
    shelf.style.top = `${shelfTop}px`;
    cartons.forEach(({ group: e, label: t }, n) => {
      let r = ((n + 0.5) * width) / cartons.length,
        i = (height + shelfTop) / 2,
        a = atLocal(r, i, tablePlane, -5);
      e.position.set(a.x, 0, a.z);
      let s = project(1, 0, 0).x - project(0, 0, 0).x,
        c = Math.min(1, shelfTop / 80, (height - shelfTop - 16) / (30 * o));
      e.scale.set(
        Math.max(0.25, (width / 6 - 7 - 10 * c * o) / (42 * s)),
        c,
        c,
      );
      moveLabel(t, r, Math.min(height - 10, i + Math.min(17, 11 * o * c)));
    });
    resizeRings?.();
  }
  function moveLabel(e, t, n) {
    e.style.transform = `translate(${t}px, ${n}px) translate(-50%, -50%)`;
  }
  function aimLocal(e, t) {
    ndc.set((e / width) * 2 - 1, 1 - (t / height) * 2);
    raycaster.setFromCamera(ndc, camera);
  }
  function atLocal(e, t, n, r) {
    aimLocal(e, t);
    n.constant = r;
    let i =
      -n.distanceToPoint(raycaster.ray.origin) /
      n.normal.dot(raycaster.ray.direction);
    return raycaster.ray.at(i, point);
  }
  function local(e, t) {
    let r = renderer.domElement.getBoundingClientRect();
    return { x: e - r.left, y: t - r.top };
  }
  function onTable(e, t) {
    let n = atLocal(e, t, tablePlane, -3.25);
    return { x: n.x, z: n.z };
  }
  function ringPointerAt(e, t, n) {
    let r = width / (camera.right - camera.left);
    e = MathUtils.clamp(e, n * r + 6, width - n * r - 6);
    let a = n * r + 6;
    t = MathUtils.clamp(t, a, Math.max(a, shelfTop - (n + 29) * r - 6));
    let s = atLocal(e, t, ringPlane, 0),
      c = Math.max(n + 0.4, -down.y * (n + 29 - 4.6) + 4.6 - 1.2);
    return s.y < c || s.y > 95
      ? atLocal(e, t, tablePlane, -MathUtils.clamp(s.y, c, 95))
      : s;
  }
  function footprint(e) {
    let t = rings[e].radius;
    return [
      { x: 0, z: 0, radius: t },
      ...parkedParts.map(([e, n]) => ({
        x: parkedDirection.x * (t + e),
        z: parkedDirection.z * (t + e),
        radius: n,
      })),
    ];
  }
  function candidate(e, t, n) {
    let r = project(0, parkedHeight, 0),
      i = project(1, parkedHeight, 0),
      a = project(0, parkedHeight, 1),
      o = Math.hypot(i.x - r.x, a.x - r.x),
      s = Math.hypot(i.y - r.y, a.y - r.y),
      c = footprint(e),
      l = 5,
      u = width - 5,
      d = 5,
      f = shelfTop - 5;
    for (let e of c) {
      let t = project(e.x, parkedHeight, e.z),
        n = t.x - r.x,
        i = t.y - r.y;
      l = Math.max(l, e.radius * o - n + 5);
      u = Math.min(u, width - e.radius * o - n - 5);
      d = Math.max(d, e.radius * s - i + 5);
      f = Math.min(f, shelfTop - e.radius * s - i - 5);
    }
    if (l >= u || d >= f) return;
    let p = [onTable(l, d), onTable(u, d), onTable(u, f), onTable(l, f)],
      m = [
        { ...onTable(width / 2, height / 2), radius: 28 },
        ...n.flatMap((e) =>
          footprint(e).map((t) => ({
            x: rings[e].parked.x + t.x,
            z: rings[e].parked.z + t.z,
            radius: t.radius + 2,
          })),
        ),
      ];
    return nearestPlacement(
      t,
      p,
      c.flatMap((e) =>
        m.map((t) => ({
          x: t.x - e.x,
          z: t.z - e.z,
          radius: t.radius + e.radius,
        })),
      ),
    );
  }
  function arrangeRings(e) {
    let t = [],
      n = width / (camera.right - camera.left);
    rings.forEach((r, i) => {
      let [a, o] = initialOffsets[i],
        s = candidate(
          i,
          e
            ? onTable(
                width / 2 + a * n * (o === 0 ? 67 : 57),
                height / 2 + o * n * 82,
              )
            : r.parked,
          t,
        );
      s && (r.parked = s);
      t.push(i);
      r.model.position.set(r.parked.x, parkedHeight, r.parked.z);
      r.model.quaternion.copy(parkedPose);
      updateRingLabel(i);
    });
  }
  function updateRingLabel(e, t = !1) {
    let { model: n, label: r } = rings[e],
      { radius: i } = rings[e];
    gripPoint
      .set(i + 19, 2.8, 0)
      .applyQuaternion(n.quaternion)
      .add(n.position);
    let a = project(gripPoint.x, gripPoint.y, gripPoint.z);
    moveLabel(r, a.x, a.y);
    r.classList.toggle(`held`, t);
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  arrangeRings(!0);
  return {
    renderer: renderer,
    scene: scene,
    camera: camera,
    rings: rings,
    cartons: cartons,
    contactShade: contactShade,
    project: project,
    local: local,
    onTable: onTable,
    parkedHeight: parkedHeight,
    pointerAt: function (e, t, n) {
      let r = local(e, t);
      return atLocal(r.x, r.y, tablePlane, -n);
    },
    ringPointerAt: ringPointerAt,
    ringPickupAt: function (e, t, n) {
      let r = ringPointerAt(e, t, n).clone(),
        i = (e) => Math.hypot(e.x, e.y - 46, e.z) > n + 31;
      if (i(r)) return r;
      let a = atLocal(
        e,
        t,
        tablePlane,
        -Math.max(n + 0.4, -down.y * (n + 29) + 3),
      );
      return i(a) ? a.clone() : atLocal(e, t, tablePlane, -110).clone();
    },
    hitsFruit: function (e, t, n) {
      (function (e, t) {
        let n = local(e, t);
        aimLocal(n.x, n.y);
      })(e, t);
      n.updateMatrixWorld(!0);
      return raycaster.intersectObject(n, !1).length !== 0;
    },
    pickRing: function (e, t) {
      let n = local(e, t),
        r = -1,
        i = 1 / 0;
      rings.forEach(({ model: e, radius: t }, a) => {
        let { x: o, y: s, z: c } = e.position,
          l = project(o, s, c);
        for (let o of parkedParts) {
          direction
            .set(t + o[0], 0, 0)
            .applyQuaternion(e.quaternion)
            .add(e.position);
          let s = project(direction.x, direction.y, direction.z),
            c = Math.hypot(s.x - n.x, s.y - n.y) / Math.max(15, o[1] * 1.25);
          c <= 1 && c < i && ((i = c), (r = a));
        }
        let u = project(o + t, s, c),
          f = project(o, s, c + t),
          p = u.x - l.x,
          m = f.x - l.x,
          h = f.y - l.y,
          g = (n.y - l.y) / h,
          _ = (n.x - l.x - m * g) / p,
          v = Math.hypot(_, g);
        v < i &&
          v <= 1 + 4 / Math.min(Math.abs(p), Math.abs(h)) &&
          ((i = v), (r = a));
      });
      return r;
    },
    targetBox: function (e, t) {
      let { x: n, y: r } = local(e, t);
      return n >= 0 && n < width && r >= shelfTop && r <= height
        ? Math.floor(n / (width / cartons.length))
        : -1;
    },
    hoverBox: function (e) {
      cartons.forEach(({ side: t, cut: n, label: r }, i) => {
        t.emissive.setHex(i === e ? 6836247 : 0);
        n.emissive.setHex(i === e ? 0xb78c2f : 0);
        r.classList.toggle(`target`, i === e);
      });
    },
    resolvePlacement: function (e, t) {
      return candidate(
        e,
        t,
        rings.flatMap((t, n) => (n === e ? [] : [n])),
      );
    },
    arrangeRings: arrangeRings,
    updateRingLabel: updateRingLabel,
    ringGripOffset: function (e, t) {
      let n = t ? down : parkedDirection,
        r = rings[e].radius + 19;
      return project(n.x * r, n.y * r, n.z * r).y - project(0, 0, 0).y;
    },
    ringFloor: function (e) {
      let { model: t, radius: n } = rings[e];
      direction.set(0, 1, 0).applyQuaternion(t.quaternion);
      let r =
        n * Math.sqrt(Math.max(0, 1 - direction.y ** 2)) +
        1.3 * Math.abs(direction.y);
      direction.set(1, 0, 0).applyQuaternion(t.quaternion);
      let i = Math.max(0, -direction.y) * (n + 29 - 4.6) + 4.6;
      return Math.max(r, i - 1.4) + 0.05;
    },
    parkedPose: parkedPose,
    heldPose: heldPose,
    onResize(e) {
      resizeRings = e;
    },
  };
}
export { makeScene };
