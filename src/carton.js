import { InstancedMesh, SphereGeometry, MeshStandardMaterial, Matrix4, Color, Vector3 } from "three";

// Six on the floor, two in the gaps and one on top. Reuse the
// top slot once full so an endless round has a fixed rendering cost.
const slots = [
  [0, 8.5, -7], [12, 8.5, 6], [-12, 8.5, -7],
  [0, 8.5, 6], [-12, 8.5, 6], [12, 8.5, -7],
  [-6, 17, 0], [6, 17, 0], [0, 27, 0],
];
const geometry = new SphereGeometry(1, 18, 12);
const material = new MeshStandardMaterial({ roughness: .82 });
const colors = [0xffbb45, 0xf59c43, 0xffd45a, 0xf59658, 0xeace54];

export function makePile(group, label, name) {
  const mesh = new InstancedMesh(geometry, material, slots.length);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  group.add(mesh);
  let count = 0;
  function refresh() {
    label.textContent = count ? name + " ×" + count : name;
    label.setAttribute("aria-label", name + " 出荷箱 " + count + "個");
  }
  function clear() {
    count = mesh.count = 0;
    refresh();
  }
  function prepare() {
    const index = Math.min(count, slots.length - 1);
    const position = new Vector3(...slots[index]);
    const radius = 6;
    const size = new Vector3(radius, radius * 1.04, radius);
    const matrix = new Matrix4().makeScale(size.x, size.y, size.z).setPosition(position);
    return {
      to: group.localToWorld(position),
      diameter: size.multiply(group.scale).multiplyScalar(2),
      land() {
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, new Color(colors[count % colors.length]));
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
        mesh.count = index + 1;
        count++;
        refresh();
      },
    };
  }
  return { clear, prepare };
}
