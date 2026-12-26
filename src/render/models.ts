import { loadGlb } from './loadGlb';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import rocks from './fx/rocks.json';
import { MAT } from './glyphs';
import { adopt } from './materials';
import { loading } from './loading';
import { loadCharacterModels } from './characterModels';
import { CHARACTER_VISUALS } from '../game/visuals';

// Rochas do Poly Haven e vegetação dos pacotes em public/Creditos-3D.txt.
// Carregam em segundo plano; até chegarem, os objetos usam os modelos procedurais de builders.ts.
// Cada peça vira uma geometria centrada no chão (base em y = 0) com o material já escrevendo gInfo.

const FILES = import.meta.glob('../assets/models/*.glb.gz', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (n: string) => FILES[`../assets/models/${n}.glb.gz`];

export interface Piece { geo: THREE.BufferGeometry; far?: THREE.BufferGeometry; mat: THREE.Material; size: THREE.Vector3 }
type Kind = 'rock';
const SOURCES: Record<Kind, { files: string[]; mat: number }> = {
  rock: { files: ['rock_moss_set_01', 'rock_moss_set_02'], mat: MAT.stone },
};

// Um só GLB com peças selecionadas e comprimidas. Copa e tronco mantêm
// a mesma origem. As cópias compartilham geometria e material na GPU.
const forest = new Map<string, THREE.Group>();
async function loadForest(loader: GLTFLoader) {
  const { scene } = await loadGlb(loader, url('bosque'));
  for (const node of [...scene.children]) {
    const group = new THREE.Group();
    const name = node.name;
    group.add(node);
    const box = new THREE.Box3().setFromObject(group);
    const center = box.getCenter(new THREE.Vector3());
    node.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));
    const size = box.getSize(new THREE.Vector3());
    group.scale.setScalar(1 / Math.max(size.y, size.x, size.z, .001));
    group.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.userData.shared = true;
      o.castShadow = o.receiveShadow = true;
      const mat = o.material as THREE.MeshStandardMaterial;
      if (!mat.userData.adopted) {
        adopt(mat, name === 'stone' ? MAT.stone : MAT.foliage);
        mat.userData.adopted = true;
      }
    });
    forest.set(name, group);
  }
}

/** Árvore do bosque, de tamanho 1 e com a base na origem (a cidade planta milhares delas de uma vez). */
export const forestModel = (name: string) => forest.get(name) ?? null;

export function forestProp(kind: string, seed: number): THREE.Group | null {
  if (!forest.size || !['tree', 'rock', 'cypress'].includes(kind)) return null;
  seed = Math.abs(seed);
  const pick = (names: string[]) => names[seed % names.length];
  const name = kind === 'tree' ? pick(['oak', 'autumn', 'birch'])
    : kind === 'cypress' ? pick(['spruce', 'pine', 'fir'])
    : kind === 'rock' && seed % 3 === 0 ? 'stone' : null;
  if (!name) return null;
  const base = forest.get(name)?.clone();
  if (!base) return null;
  const group = new THREE.Group();
  base.scale.multiplyScalar(kind === 'rock' ? .92 : kind === 'tree' ? 2.8 : 3.5);
  group.add(base);
  const add = (key: string, size: number, x: number, z: number) => {
    const obj = forest.get(key)?.clone();
    if (!obj) return;
    obj.scale.multiplyScalar(size);
    obj.position.set(x, 0, z);
    obj.rotation.y = seed * 1.73;
    obj.traverse(o => { o.castShadow = false; });
    group.add(obj);
  };
  add(pick(['tuft', 'grass', 'meadow', 'grass']), .6, .26, .23);
  if (kind !== 'rock') add(pick(['bush', 'fern', 'scrub', 'mushrooms', 'fern']), .64, -.31, -.12);
  return group;
}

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
  loading.set({ models: [0, total + 5 + CHARACTER_VISUALS.length] });
  const onModelSettled = () => loading.set((s) => ({ models: [s.models[0] + 1, s.models[1]] }));
  const jobs = (Object.keys(SOURCES) as Kind[]).flatMap((k) => SOURCES[k].files.map(async (f) => {
    const u = url(f);
    if (!u) return;
    const gltf = await loadGlb(loader, u);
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
      geo.userData.shared = true;
      if (far) far.userData.shared = true;
      out.push({ geo, far, mat, size: geo.boundingBox!.getSize(new THREE.Vector3()) });
    });
  }).map((p) => p.finally(onModelSettled)));
  Promise.allSettled([...jobs, loadForest(loader).finally(onModelSettled), loadCharacterModels(onModelSettled)]).then((r) => {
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
