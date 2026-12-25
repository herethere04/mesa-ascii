import * as THREE from 'three';

// As figuras leves não têm ossos nos dedos: para segurar uma arma, a ponta da mão é enrolada na malha,
// uma vez por modelo, em volta do cabo. O cabo passa pelo centro da curva, na direção da frente do corpo.

/** Raio da curva dos dedos: meio cabo mais meia grossura do dedo. */
const CURL = 0.021;
const cache = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();

/** Centro do cabo dentro do punho fechado, no espaço do pulso. `inward` é o lado do corpo (+1 na mão direita). */
export const gripCenter = (palm: THREE.Vector3, inward: number) => new THREE.Vector3(palm.x + inward * CURL * 0.55, palm.y, palm.z);

/** Fecha as mãos pedidas (`hands[i]` com `palms[i]`; 0 = esquerda, 1 = direita). Chame com o braço em repouso. */
export function closeFists(root: THREE.Object3D, hands: THREE.Object3D[], palms: THREE.Vector3[], which: number[]) {
  let mesh: THREE.SkinnedMesh | undefined;
  root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) mesh = o; });
  if (!mesh || !which.length) return;
  const source = mesh.geometry, key = which.join();
  const made = cache.get(source) ?? new Map<string, THREE.BufferGeometry>();
  cache.set(source, made);
  let geometry = made.get(key);
  if (!geometry) {
    geometry = curl(root, mesh, hands, palms, which);
    made.set(key, geometry);
  }
  mesh.geometry = geometry;
}

function curl(root: THREE.Object3D, mesh: THREE.SkinnedMesh, hands: THREE.Object3D[], palms: THREE.Vector3[], which: number[]) {
  root.updateWorldMatrix(true, true);
  mesh.skeleton.update();
  const from = mesh.geometry, count = from.attributes.position.count;
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(from.attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(from.index);
  // a posição vem comprimida em 16 bits: a cópia fica em float, no mesmo espaço
  const position = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3);
  const normal = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    position.setXYZ(i, from.attributes.position.getX(i), from.attributes.position.getY(i), from.attributes.position.getZ(i));
    normal.setXYZ(i, from.attributes.normal.getX(i), from.attributes.normal.getY(i), from.attributes.normal.getZ(i));
  }
  const index = from.attributes.skinIndex, weight = from.attributes.skinWeight;
  for (const side of which) {
    const hand = hands[side], palm = palms[side], inward = side ? 1 : -1;
    const bone = mesh.skeleton.bones.findIndex((b) => b.parent === hand);
    if (bone < 0) continue;
    // malha → pulso: vínculo do osso e, depois, a rotação de repouso que o pivô guarda
    const matrix = hand.matrixWorld.clone().invert().multiply(mesh.skeleton.bones[bone].matrixWorld)
      .multiply(mesh.skeleton.boneInverses[bone]).multiply(mesh.bindMatrix);
    const back = matrix.clone().invert();
    const turn = new THREE.Matrix3().getNormalMatrix(matrix), unturn = new THREE.Matrix3().getNormalMatrix(back);
    for (let i = 0; i < count; i++) {
      let held = 0;
      for (let k = 0; k < 4; k++) if (index.getComponent(i, k) === bone) held += weight.getComponent(i, k);
      if (held < 0.5) continue;
      p.fromBufferAttribute(position, i).applyMatrix4(matrix);
      const reach = palm.y - p.y;
      if (reach <= 0 || Math.abs(p.x - palm.x) > 0.07 || Math.abs(p.z - palm.z) > 0.08) continue;
      const angle = Math.min(3.9, reach / CURL);
      const thick = (p.x - palm.x) * inward; // para dentro da palma
      const radius = Math.max(0.006, CURL - Math.max(-0.018, Math.min(0.018, thick)) * 0.8);
      p.x = palm.x + inward * (CURL - radius * Math.cos(angle));
      p.y = palm.y - radius * Math.sin(angle);
      n.fromBufferAttribute(normal, i).applyMatrix3(turn).applyAxisAngle(AXIS, inward * angle).applyMatrix3(unturn).normalize();
      p.applyMatrix4(back);
      position.setXYZ(i, p.x, p.y, p.z);
      normal.setXYZ(i, n.x, n.y, n.z);
    }
  }
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.boundingBox = from.boundingBox;
  geometry.boundingSphere = from.boundingSphere;
  geometry.userData.shared = true;
  return geometry;
}
const AXIS = new THREE.Vector3(0, 0, 1);

const width = new WeakMap<THREE.BufferGeometry, number>();
/** Até onde o antebraço esquerdo (manga incluída) vai para fora, no meio dele: ali encosta o escudo. */
export function sleeveWidth(root: THREE.Object3D, elbow: THREE.Object3D, middle: number) {
  let mesh: THREE.SkinnedMesh | undefined;
  root.traverse((o) => { if (o instanceof THREE.SkinnedMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  if (!mesh) return 0.05;
  const known = width.get(mesh.geometry);
  if (known !== undefined) return known;
  root.updateWorldMatrix(true, true);
  mesh.skeleton.update();
  const parts = new Set<number>();
  mesh.skeleton.bones.forEach((b, i) => { if (b.parent === elbow || b.name === 'LeftForeArm') parts.add(i); });
  const index = mesh.geometry.attributes.skinIndex, weight = mesh.geometry.attributes.skinWeight;
  const inverse = elbow.matrixWorld.clone().invert().multiply(mesh.matrixWorld), p = new THREE.Vector3(), out: number[] = [];
  for (let i = 0; i < index.count; i++) {
    let held = 0;
    for (let k = 0; k < 4; k++) if (parts.has(index.getComponent(i, k))) held += weight.getComponent(i, k);
    if (held < 0.7) continue;
    mesh.getVertexPosition(i, p).applyMatrix4(inverse);
    if (Math.abs(p.y + middle) < 0.045 && Math.abs(p.z) < 0.05) out.push(p.x);
  }
  out.sort((a, b) => a - b);
  const found = out.length ? Math.min(0.095, Math.max(0.02, out[Math.floor(out.length * 0.98)])) : 0.05;
  width.set(mesh.geometry, found);
  return found;
}
