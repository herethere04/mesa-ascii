import * as THREE from 'three';
import { fetchGzip } from './loadGlb';

// Esqueleto e itens das figuras de Baróvia. Cada GLB (`assets/barovia`) já traz a malha leve com ossos,
// textura WebP de 1024 px e compressão Meshopt; os dados do corpo vão nos `extras` da cena (`rig`). Os
// originais (353 MB, até 615 mil triângulos cada) ficam no histórico do git, no commit 93299ab. Os objetos
// retirados das mãos viraram itens com malha própria (`barovia/itens`).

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

/** Acerta a figura recém-aberta: malha dividida entre as cópias e a esfera que a câmera usa para pular quem está fora da tela. */
export function readyFigure(scene: THREE.Group) {
  if (!(scene.userData.rig as FigureRig | undefined)?.bones) throw new Error('GLB sem esqueleto');
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh)) return;
    o.geometry.userData.shared = true;
    o.computeBoundingSphere();
    // folga para o golpe, as asas abertas e a figura caída
    o.boundingSphere!.radius *= 1.7;
  });
  return scene;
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
