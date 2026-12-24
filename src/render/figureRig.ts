import * as THREE from 'three';
import { fetchGzip } from './loadGlb';

// Esqueleto e itens das figuras de Baróvia. Os GLB vieram como estátua (uma malha só, sem ossos) e
// pesam 354 MB: em vez de regravá-los, cada figura tem um arquivo pequeno ao lado (`barovia/rig`)
// com as articulações, os pesos por vértice e, em quem segurava arma, os triângulos retirados e as
// mãos refeitas. Os objetos retirados viraram itens com malha própria (`barovia/itens`).

/** Altura do modelo original (2) para a altura das miniaturas (1,28). */
export const FIGURE_SCALE = 0.64;

export type BeastKind = 'lobo' | 'corvo' | 'rato' | 'gargula' | 'caveira';

export interface FigureRig {
  kind: 'humano' | BeastKind;
  /** Saia longa: passada curta. */
  dress?: boolean;
  /** Flutua (sem pernas). */
  float?: boolean;
  /** Abertura dos braços em repouso (rad). */
  splay?: number;
  /** Objeto preso à mão direita que faz parte do personagem. */
  hold?: 'staff' | 'prop';
  /** Rotação de vínculo que deixa a cadeia do braço reta para baixo; `palmL/R` é o vetor do pulso à palma. */
  rest?: Record<string, number[]>;
  /** nome, pai (-1 = raiz), posição. */
  bones: [string, number, [number, number, number]][];
  nv: number;
  nt?: number;
  na?: number;
  nat?: number;
}

async function unpack(url: string, magic: string) {
  const { bytes } = await fetchGzip(url);
  const view = new DataView(bytes);
  if (String.fromCharCode(...new Uint8Array(bytes, 0, 4)) !== magic) throw new Error('Arquivo inválido ' + url);
  let at = 8 + view.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, at - 8)));
  /** Próximo bloco (alinhado em 4 bytes). */
  const take = (size: number) => { const start = at; at += size + ((4 - (size % 4)) % 4); return start; };
  return { bytes, head, take };
}

/** Troca a malha parada do GLB por uma malha com ossos (e sem o equipamento retirado). */
export async function rigFigure(scene: THREE.Group, url: string) {
  const { bytes, head, take } = await unpack(url, 'RIG1');
  const rig = head as FigureRig;
  let source: THREE.Mesh | undefined;
  scene.traverse((o) => { if (!source && o instanceof THREE.Mesh) source = o; });
  if (!source) throw new Error('GLB sem malha');
  const nv = rig.nv, old = source.geometry, base = old.getAttribute('position').count;
  const joints = new Uint8Array(bytes, take(nv * 4), nv * 4), weights = new Uint8Array(bytes, take(nv * 4), nv * 4);
  const geometry = new THREE.BufferGeometry();
  const grow = (name: string, n: number) => {
    const from = old.getAttribute(name), to = new Float32Array(nv * n);
    for (let i = 0; i < base; i++) for (let k = 0; k < n; k++) to[i * n + k] = from.getComponent(i, k);
    geometry.setAttribute(name, new THREE.BufferAttribute(to, n));
    return to;
  };
  const position = grow('position', 3), normal = grow('normal', 3), uv = grow('uv', 2);
  let index = Uint32Array.from(old.index!.array);
  if (rig.nt) {
    const keep = new Uint8Array(bytes, take(Math.ceil(rig.nt / 8)), Math.ceil(rig.nt / 8));
    const extra = nv - base;
    position.set(new Float32Array(bytes, take(extra * 12), extra * 3), base * 3);
    const n8 = new Int8Array(bytes, take(extra * 3), extra * 3);
    for (let i = 0; i < n8.length; i++) normal[base * 3 + i] = n8[i] / 127;
    uv.set(new Float32Array(bytes, take(extra * 8), extra * 2), base * 2);
    const added = new Uint32Array(bytes, take(rig.nat! * 12), rig.nat! * 3);
    const next = new Uint32Array(rig.nt * 3 + added.length);
    let n = 0;
    for (let t = 0; t < rig.nt; t++) {
      if (!(keep[t >> 3] & (1 << (t & 7)))) continue;
      for (let k = 0; k < 3; k++) next[n++] = index[t * 3 + k];
    }
    next.set(added, n);
    index = next.slice(0, n + added.length);
  }
  for (let i = 0; i < position.length; i++) position[i] *= FIGURE_SCALE;
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  // no arquivo, primeiro todos os pesos nº 1, depois os nº 2… (comprime melhor)
  const interleave = (a: Uint8Array) => {
    const out = new Uint8Array(nv * 4);
    for (let k = 0; k < 4; k++) for (let i = 0; i < nv; i++) out[i * 4 + k] = a[k * nv + i];
    return out;
  };
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(interleave(joints), 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(interleave(weights), 4, true));
  geometry.userData.shared = true;
  old.dispose();

  const root = new THREE.Group();
  const at = rig.bones.map(([, , p]) => new THREE.Vector3(...p).multiplyScalar(FIGURE_SCALE));
  const bones = rig.bones.map(([name, parent], i) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.copy(at[i]);
    if (parent >= 0) bone.position.sub(at[parent]);
    return bone;
  });
  rig.bones.forEach(([, parent], i) => (parent < 0 ? root : bones[parent]).add(bones[i]));
  const mesh = new THREE.SkinnedMesh(geometry, source.material);
  root.add(mesh);
  mesh.bind(new THREE.Skeleton(bones, at.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z))), new THREE.Matrix4());
  root.userData.rig = rig;
  return root;
}

/** Item retirado da mão de uma figura: malha com cor por vértice, origem no punho e ponta em +y. */
export async function loadProp(url: string) {
  const { bytes, head, take } = await unpack(url, 'PRP1');
  const { nv, nt } = head as { nv: number; nt: number };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bytes, take(nv * 12), nv * 3), 3));
  const rgb = new Uint8Array(bytes, take(nv * 3), nv * 3), linear = new Float32Array(nv * 3), color = new THREE.Color();
  for (let i = 0; i < nv; i++) {
    color.setRGB(rgb[i * 3] / 255, rgb[i * 3 + 1] / 255, rgb[i * 3 + 2] / 255, THREE.SRGBColorSpace).toArray(linear, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(linear, 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes, take(nt * 12), nt * 3), 1));
  geometry.computeVertexNormals();
  geometry.userData.shared = true;
  return geometry;
}
