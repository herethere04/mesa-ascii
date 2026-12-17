import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import rocks from './fx/rocks.json';
import { MAT } from './glyphs';
import { adopt } from './materials';
import { loading } from './loading';
import { loadCharacterModels } from './characterModels';
import { CHARACTER_VISUALS } from '../game/visuals';

// Modelos prontos (Poly Haven, CC0), comprimidos com gltf-transform (meshopt + webp 512).
// Carregam em segundo plano; até chegarem, os objetos usam os modelos procedurais de builders.ts.
// Cada peça vira uma geometria centrada no chão (base em y = 0) com o material já escrevendo gInfo.

const FILES = import.meta.glob('../assets/models/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (n: string) => FILES[`../assets/models/${n}.glb`];

export interface Piece { geo: THREE.BufferGeometry; far?: THREE.BufferGeometry; mat: THREE.Material; size: THREE.Vector3 }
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
  const total = (Object.keys(SOURCES) as Kind[]).reduce((a, k) => a + SOURCES[k].files.length, 0);
  loading.set({ models: [0, total + CHARACTER_VISUALS.length] });
  const onModelSettled = () => loading.set((s) => ({ models: [s.models[0] + 1, s.models[1]] }));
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
      // Só os índices do nível distante mudam. A posição, as normais e UVs
      // continuam compartilhadas com o GLB original, inclusive na GPU.
      const lod = rocks[m.name as keyof typeof rocks];
      let far: THREE.BufferGeometry | undefined;
      if (lod && lod.vertices === geo.attributes.position.count && geo.index) {
        const indices = new Uint16Array(lod.indices);
        const data = Uint8Array.from(atob(lod.data), c => c.charCodeAt(0));
        MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer), indices.length, 2, data);
        far = new THREE.BufferGeometry();
        for (const attr of Object.keys(geo.attributes)) far.setAttribute(attr,geo.attributes[attr]);
        far.setIndex(new THREE.BufferAttribute(indices,1));
      }
      out.push({ geo, far, mat, size: geo.boundingBox!.getSize(new THREE.Vector3()) });
    });
  }).map((p) => p.finally(onModelSettled)));
  Promise.allSettled([...jobs, loadCharacterModels(onModelSettled)]).then((r) => {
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
export function pieceMesh(p: Piece, width: number, maxH = Infinity): THREE.Mesh | THREE.LOD {
  const k = Math.min(width / Math.max(p.size.x, p.size.z, 1e-3), maxH / Math.max(p.size.y, 1e-3));
  const m = new THREE.Mesh(p.geo, p.mat);
  m.scale.setScalar(k);
  m.castShadow = true;
  m.receiveShadow = true;
  if (!p.far) return m;
  const low = new THREE.Mesh(p.far,p.mat);
  low.castShadow = low.receiveShadow = true;
  m.scale.setScalar(1);
  const lod = new THREE.LOD();
  lod.addLevel(m,0);
  lod.addLevel(low,16*width,0.12);
  lod.scale.setScalar(k);
  return lod;
}
