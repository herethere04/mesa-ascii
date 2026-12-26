import * as THREE from 'three';
import { MAT } from '../glyphs';
import { adopt } from '../materials';

// Árvores da mata de Baróvia feitas em código: abetos de galhos caídos (cartões com um ramo de agulhas
// pintado) e árvores secas. Tamanho 1, base na origem, como as do bosque.

function rng(seed: number) { return () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }

/** Ramo de abeto visto de cima: haste, raminhos e agulhas. */
function branchTexture() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d')!, r = rng(77);
  g.lineCap = 'round';
  const needles = (x0: number, y0: number, x1: number, y1: number, len: number, tone: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
    g.strokeStyle = '#3a2c1e'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    for (let t = 0; t < L; t += 1.7) for (const s of [-1, 1]) {
      const k = len * (0.75 + r() * 0.4) * (1 - 0.35 * t / L), a = 0.75 + r() * 0.35, nx = ux * Math.cos(a) - uy * Math.sin(a) * s, ny = uy * Math.cos(a) + ux * Math.sin(a) * s, v = tone * (0.72 + r() * 0.5) * (0.8 + 0.5 * t / L);
      g.strokeStyle = `rgb(${56 * v | 0},${74 * v | 0},${44 * v | 0})`; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x0 + ux * t, y0 + uy * t); g.lineTo(x0 + ux * t + nx * k, y0 + uy * t + ny * k); g.stroke();
    }
  };
  for (let i = 0; i < 17; i++) for (const s of [-1, 1]) {
    const t = i / 17, y = S - 6 - t * (S - 34), len = (t < 0.18 ? 0.45 + t * 3 : 1.05 - t * 0.85) * 104, a = 0.62 + r() * 0.2;
    needles(S / 2, y, S / 2 + s * len * Math.sin(a + 0.35), y - len * Math.cos(a + 0.35) * 0.75, 11, 0.8 + r() * 0.4);
  }
  needles(S / 2, S - 2, S / 2, 8, 12, 1.05);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function conifer(seed: number, layers: number, spread: number, mats: { leaf: THREE.Material; bark: THREE.Material }) {
  const r = rng(seed), pos: number[] = [], uv: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  for (let l = 0; l < layers; l++) {
    const t = l / (layers - 1), y = 0.1 + 0.86 * Math.pow(t, 0.92), R = spread * (1 - t) ** 0.85 * (0.88 + r() * 0.24) + 0.03, n = Math.round(9 - t * 4), off = r() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = off + (i + (r() - 0.5) * 0.5) / n * 6.283, len = R * (0.8 + r() * 0.4), w = Math.max(0.03, len * 0.52), droop = 0.18 + (1 - t) * 0.42 + r() * 0.15, c = Math.sin(a), s = Math.cos(a), y0 = y + (r() - 0.5) * 0.02, b = pos.length / 3, roll = (r() - 0.5) * 0.5;
      // sobe um pouco, cai no meio e levanta a ponta
      const P: [number, number][] = [[0, 0.01], [0.5, 0.01 - droop * 0.32], [1, 0.0 - droop * 0.62]];
      P.forEach(([d, h], k) => { for (const q of [-1, 1]) {
        const lx = q * w, ly = y0 + h * len + q * roll * w * 0.6 - Math.abs(q) * w * 0.22 * d, lz = d * len;
        pos.push(c * lz + s * lx, ly, s * lz - c * lx); uv.push(q * 0.5 + 0.5, d);
        nor.push(c * 0.55, 0.8, s * 0.55); const v = 0.5 + 0.62 * d; col.push(v, v, v);
        if (k < 2 && q === 1) { const o = b + k * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      } });
    }
  }
  // ponteira
  for (const a of [0, 1.57]) { const b = pos.length / 3, c = Math.sin(a), s = Math.cos(a); for (const [q, d] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { pos.push(s * q * 0.028, 0.9 + d * 0.1, -c * q * 0.028); uv.push(q * 0.5 + 0.5, d * 0.7 + 0.3); nor.push(0, 1, 0); col.push(1, 1, 1); } idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const trunk = new THREE.CylinderGeometry(0.004, 0.021, 0.95, 6, 1, true); trunk.translate(0, 0.475, 0);
  const out = new THREE.Group();
  out.add(new THREE.Mesh(g, mats.leaf), new THREE.Mesh(trunk, mats.bark));
  return out;
}

function deadTree(seed: number, bark: THREE.Material) {
  const r = rng(seed), pos: number[] = [], nor: number[] = [], idx: number[] = [], up = new THREE.Vector3(0, 1, 0);
  const limb = (a: THREE.Vector3, d: THREE.Vector3, len: number, rad: number, depth: number) => {
    const b = a.clone().addScaledVector(d, len), q = new THREE.Quaternion().setFromUnitVectors(up, d), n = depth > 2 ? 6 : depth > 1 ? 4 : 3, base = pos.length / 3, end = depth ? rad * 0.66 : 0.0008, v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const w = i / n * 6.283; v.set(Math.cos(w), 0, Math.sin(w)).applyQuaternion(q); pos.push(a.x + v.x * rad, a.y + v.y * rad, a.z + v.z * rad, b.x + v.x * end, b.y + v.y * end, b.z + v.z * end); nor.push(v.x, v.y, v.z, v.x, v.y, v.z); const j = (i + 1) % n; idx.push(base + i * 2, base + i * 2 + 1, base + j * 2, base + j * 2, base + i * 2 + 1, base + j * 2 + 1); }
    if (!depth) return;
    const kids = depth > 2 ? 3 : 2 + (r() < 0.45 ? 1 : 0), turn = r() * 6.283;
    for (let i = 0; i < kids; i++) { const w = turn + i / kids * 6.283 + r() * 0.5, tilt = 0.4 + r() * 0.45; v.set(Math.cos(w) * Math.sin(tilt), Math.cos(tilt), Math.sin(w) * Math.sin(tilt)).applyQuaternion(q); v.y += 0.08; limb(b, v.clone().normalize(), len * (0.62 + r() * 0.2), end, depth - 1); }
  };
  limb(new THREE.Vector3(), new THREE.Vector3(0.06, 1, 0.03).normalize(), 0.33, 0.028, 5);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  g.computeBoundingBox(); const k = 1 / g.boundingBox!.max.y; g.scale(k, k, k);
  const out = new THREE.Group(); out.add(new THREE.Mesh(g, bark));
  return out;
}

let made: Record<string, THREE.Group> | null = null;
/** Espécies feitas em código. */
export function woodModel(name: string) {
  if (!made) {
    const leaf = adopt(new THREE.MeshStandardMaterial({ map: branchTexture(), alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.92 }), MAT.foliage), bark = adopt(new THREE.MeshStandardMaterial({ color: '#4a3d33', roughness: 0.95 }), MAT.wood), grey = adopt(new THREE.MeshStandardMaterial({ color: '#574d45', roughness: 0.95 }), MAT.wood);
    made = { abeto: conifer(5, 17, 0.27, { leaf, bark }), abeto2: conifer(41, 14, 0.33, { leaf, bark }), seca: deadTree(9, grey) };
  }
  return made[name] ?? null;
}
