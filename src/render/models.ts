import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MAT } from './glyphs';
import { adopt } from './materials';

// Modelos prontos (Poly Haven, CC0), comprimidos com gltf-transform (meshopt + webp 512).
// Carregam em segundo plano; até chegarem, os objetos usam os modelos procedurais de builders.ts.
// Cada peça vira uma geometria centrada no chão (base em y = 0) com o material já escrevendo gInfo.

const FILES = import.meta.glob('../assets/models/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (n: string) => FILES[`../assets/models/${n}.glb`];

export interface Piece { geo: THREE.BufferGeometry; mat: THREE.Material; size: THREE.Vector3 }
type Kind = 'rock';
const SOURCES: Record<Kind, { files: string[]; mat: number }> = {
  rock: { files: ['rock_moss_set_01', 'rock_moss_set_02'], mat: MAT.stone },
};

const lib: Partial<Record<Kind, Piece[]>> = {};
let state: 'idle' | 'loading' | 'ready' = 'idle';
const waiters: (() => void)[] = [];

/** Peça pronta do tipo pedido (variação escolhida pela semente), ou null se ainda não carregou. */
export function modelPiece(kind: Kind, seed: number): Piece | null {
  const l = lib[kind];
  return l && l.length ? l[Math.abs(Math.floor(seed)) % l.length] : null;
}

/** Começa a carregar (uma vez só) e chama `cb` quando tudo estiver pronto. */
export function loadModels(cb: () => void) {
  if (state === 'ready') { cb(); return; }
  waiters.push(cb);
  if (state === 'loading') return;
  state = 'loading';
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const jobs = (Object.keys(SOURCES) as Kind[]).flatMap((k) => SOURCES[k].files.map(async (f) => {
    const u = url(f);
    if (!u) return;
    const gltf = await loader.loadAsync(u);
    gltf.scene.updateMatrixWorld(true);
    const out = (lib[k] ??= []);
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const geo = toFloat(m.geometry).applyMatrix4(m.matrixWorld);
      geo.computeBoundingBox();
      const b = geo.boundingBox!;
      const c = b.getCenter(new THREE.Vector3());
      geo.translate(-c.x, -b.min.y, -c.z);
      geo.computeBoundingBox();
      const mat = m.material as THREE.MeshStandardMaterial;
      if (!mat.userData.adopted) { adopt(mat, SOURCES[k].mat); mat.userData.adopted = true; }
      out.push({ geo, mat, size: geo.boundingBox!.getSize(new THREE.Vector3()) });
    });
  }));
  Promise.allSettled(jobs).then((r) => {
    r.forEach((x) => { if (x.status === 'rejected') console.warn('modelo 3D não carregou', x.reason); });
    state = 'ready';
    waiters.splice(0).forEach((f) => f());
  });
}

/** Cópia com atributos em float (o meshopt guarda posições/normais quantizadas em inteiros). */
function toFloat(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  for (const name of Object.keys(src.attributes)) {
    const a = src.getAttribute(name);
    const n = a.count, k = a.itemSize, arr = new Float32Array(n * k);
    const get = [a.getX, a.getY, a.getZ, a.getW];
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) arr[i * k + j] = get[j].call(a, i);
    geo.setAttribute(name, new THREE.BufferAttribute(arr, k));
  }
  if (src.index) geo.setIndex(Array.from(src.index.array as ArrayLike<number>));
  return geo;
}

/** Mesh de uma peça, escalada para caber em `width` (maior lado no chão) e no máximo `maxH` de altura. */
export function pieceMesh(p: Piece, width: number, maxH = Infinity): THREE.Mesh {
  const k = Math.min(width / Math.max(p.size.x, p.size.z, 1e-3), maxH / Math.max(p.size.y, 1e-3));
  const m = new THREE.Mesh(p.geo, p.mat);
  m.scale.setScalar(k);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
