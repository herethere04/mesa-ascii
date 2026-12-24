import * as THREE from 'three';
import { fetchGzip } from './loadGlb';

// Esqueleto e itens das figuras de Baróvia. Os GLB vieram como estátua (uma malha só, sem ossos) e
// pesam 354 MB: em vez de regravá-los, cada figura tem um arquivo pequeno ao lado (`barovia/rig`)
// com as articulações, a malha leve (60 mil triângulos dos até 615 mil do original: quais vértices do
// GLB ficam, os pesos deles e o índice) e, em quem segurava arma, as mãos refeitas. Os objetos
// retirados viraram itens com malha própria (`barovia/itens`).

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
  /** Vértices, quantos deles não vêm do GLB (mãos refeitas) e tamanho do índice. */
  nv: number;
  ne: number;
  ni: number;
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

/** Troca a malha parada do GLB pela malha leve com ossos (e sem o equipamento retirado). */
export async function rigFigure(scene: THREE.Group, url: string) {
  const { bytes, head, take } = await unpack(url, 'RIG2');
  const rig = head as FigureRig;
  let source: THREE.Mesh | undefined;
  scene.traverse((o) => { if (!source && o instanceof THREE.Mesh) source = o; });
  if (!source) throw new Error('GLB sem malha');
  const { nv, ne, ni } = rig, nb = nv - ne, old = source.geometry;
  // no arquivo, os números vão em planos (todos os primeiros bytes, depois os segundos…): comprime melhor
  const planes = (n: number) => {
    const from = new Uint8Array(bytes, take(n * 4), n * 4), to = new Uint8Array(n * 4);
    for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) to[i * 4 + k] = from[k * n + i];
    return to;
  };
  const joints = planes(nv), weights = planes(nv);
  // vértices do GLB que ficam: distância até o anterior; índice: diferença com sinal no bit baixo
  const from = new Uint32Array(planes(nb).buffer), index = new Uint32Array(planes(ni).buffer);
  for (let i = 1; i < nb; i++) from[i] += from[i - 1];
  for (let i = 0, last = 0; i < ni; i++) index[i] = last += index[i] & 1 ? -((index[i] + 1) / 2) : index[i] / 2;
  const geometry = new THREE.BufferGeometry();
  const pick = (name: string, n: number, extra: ArrayLike<number>, k = 1) => {
    const all = old.getAttribute(name), to = new Float32Array(nv * n);
    for (let i = 0; i < nb; i++) for (let c = 0; c < n; c++) to[i * n + c] = all.getComponent(from[i], c);
    for (let i = 0; i < extra.length; i++) to[nb * n + i] = extra[i] * k;
    geometry.setAttribute(name, new THREE.BufferAttribute(to, n));
    return to;
  };
  const position = pick('position', 3, new Float32Array(bytes, take(ne * 12), ne * 3));
  pick('normal', 3, new Int8Array(bytes, take(ne * 3), ne * 3), 1 / 127);
  pick('uv', 2, new Float32Array(bytes, take(ne * 8), ne * 2));
  for (let i = 0; i < position.length; i++) position[i] *= FIGURE_SCALE;
  geometry.setIndex(new THREE.BufferAttribute(nv > 65535 ? index : Uint16Array.from(index), 1));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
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
