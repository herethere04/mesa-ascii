import * as THREE from 'three';
import type { Creature, Look, PropKind, SceneData } from '../game/types';
import { ITEMS } from '../game/items';
import { creatureFromTemplate, TEMPLATES } from '../game/templates';
import { CHARACTER_VISUALS } from '../game/visuals';
import { buildContainer, buildCreature, buildProp } from './builders';
import { buildGrass } from './grass';
import { wallMaterial, type GroundUniforms } from './materials';
import { buildEmbers } from './particles';
import { reliefWalls } from './relief';
import { LAYER, type TexSet } from './textures';

// Uma peça de cada coisa que pode aparecer durante o jogo: o preparo (Renderer.warm) compila os
// shaders e envia as texturas delas sob a tela de carregamento, e nada disso trava a partida.

const PROPS: Record<PropKind, true> = {
  tree: true, cypress: true, rock: true, torch: true, pillar: true, tower: true, ruin: true, brazier: true,
  stairs: true, deadtree: true, grave: true, bones: true, banner: true,
};

export function showroomPieces(u: GroundUniforms, tex: TexSet, time: { value: number }): (() => THREE.Object3D | null)[] {
  const out: (() => THREE.Object3D | null)[] = [];
  const naked = creatureFromTemplate('villager', '', 0, 0);
  naked.equipment = {};
  const figure = (look: Partial<Look>, equipment: Creature['equipment'] = {}) =>
    out.push(() => buildCreature({ ...naked, look: { ...naked.look, ...look }, equipment }).root);
  for (const t of TEMPLATES) figure(t.look, creatureFromTemplate(t.id, '', 0, 0).equipment);
  for (const { id } of CHARACTER_VISUALS) figure({ model: id });
  for (const d of Object.values(ITEMS)) if (d.slot) figure({}, { [d.slot]: { uid: d.id, itemId: d.id, qty: 1 } });
  for (const kind of Object.keys(PROPS) as PropKind[]) {
    // a semente (posição) escolhe a variação do modelo
    for (let i = 0; i < 6; i++) out.push(() => buildProp({ id: '', kind, x: i, y: i * 2, rot: 0 }, 'night').obj);
  }
  for (const kind of ['chest', 'corpse', 'sack'] as const) {
    out.push(() => buildContainer({ id: '', name: '', kind, sceneId: '', x: 0, y: 0, rot: 0, items: [], gold: 1, open: true, locked: true }).obj);
  }
  out.push(() => {
    const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.9, 1), wallMaterial(tex, LAYER.wall, undefined, true), 1);
    reliefWalls(wall, [[0, 0]], 1.9);
    wall.castShadow = wall.receiveShadow = true;
    return wall;
  });
  out.push(() => buildGrass({ w: 2, h: 2, tiles: 'gggg', props: [] } as unknown as SceneData, u)?.group ?? null);
  out.push(() => buildEmbers([new THREE.Vector3()], time));
  return out;
}
