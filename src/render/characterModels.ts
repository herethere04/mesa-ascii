import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CHARACTER_VISUALS, type CharacterVisualId } from '../game/visuals';
import { MAT } from './glyphs';
import { adopt } from './materials';
import swordUrl from '../assets/weapons/espada-colossal.glb?url';

const files = import.meta.glob('../assets/characters/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const models = new Map<CharacterVisualId, THREE.Group>();
const listeners = new Set<() => void>();
let loading: Promise<void> | undefined;
let revision = 0;
let sword: THREE.Group | undefined;
export const hasColossalSword = () => !!sword;

export function makeColossalSword() {
  if (!sword) return null;
  const grip = new THREE.Group();
  const model = sword.clone(true);
  model.scale.setScalar(1 / 1.5);
  // A origem do montante é no centro do cabo; a mão direita fica mais perto da guarda.
  model.position.y = -0.046;
  grip.add(model);
  return grip;
}

export function loadCharacterModels(onModelSettled?: () => void) {
  if (!loading) {
    const loader = new GLTFLoader();
    const swordJob = loader.loadAsync(swordUrl).then(({ scene }) => {
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (material instanceof THREE.MeshStandardMaterial) adopt(material, MAT.plate, true);
        }
        object.castShadow = object.receiveShadow = true;
      });
      sword = scene;
    }).catch((error) => console.warn('Modelo da Espada Colossal indisponível', error)).finally(onModelSettled);
    loading = Promise.all([swordJob, ...CHARACTER_VISUALS.map(async ({ id }) => {
      try {
        const url = files[`../assets/characters/${id}.glb`];
        if (!url) throw new Error('arquivo GLB ausente');
        const { scene } = await loader.loadAsync(url);
        models.set(id, scene);
      } catch (error) {
        console.warn('Miniatura 3D indisponível', id, error);
      } finally {
        onModelSettled?.();
      }
    })]).then(() => {
      revision++;
      listeners.forEach((listener) => listener());
    });
  }
  return loading;
}

export function subscribeCharacterModels(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const characterModelsRevision = () => revision;

export const hasCharacterModel = (id?: CharacterVisualId) => id !== undefined && models.has(id);

export function makeCharacterModel(id?: CharacterVisualId) {
  const source = id ? models.get(id) : undefined;
  if (!source) return null;
  const model = clone(source);
  model.traverse((object) => {
    if (!(object instanceof THREE.SkinnedMesh)) return;
    const material = object.material as THREE.MeshStandardMaterial;
    const adopted = adopt(material.clone(), MAT.cloth, true);
    if (adopted.map) adopted.map.anisotropy = 4;
    const shader = adopted.onBeforeCompile;
    adopted.onBeforeCompile = (params, renderer) => {
      shader(params, renderer);
      params.fragmentShader = params.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;');
    };
    adopted.customProgramCacheKey = () => 'miniatura-colorida';
    object.material = adopted;
    object.castShadow = object.receiveShadow = true;
    object.frustumCulled = false;
  });
  return model as THREE.Group;
}

export function disposeCharacterModel(model: THREE.Group) {
  model.traverse((object) => {
    if (!(object instanceof THREE.SkinnedMesh)) return;
    (object.material as THREE.Material).dispose();
    object.skeleton.dispose();
  });
}
