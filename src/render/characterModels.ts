import { loadGlb } from './loadGlb';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CHARACTER_VISUALS, type CharacterVisualId } from '../game/visuals';
import { MAT } from './glyphs';
import { adopt } from './materials';
import { loadProp, rigFigure } from './figureRig';
import guitarUrl from '../assets/weapons/guitarra-solar.glb.gz?url';
import shieldUrl from '../assets/weapons/escudo-solar.glb.gz?url';
import staffUrl from '../assets/weapons/cajado-solar.glb.gz?url';
import swordUrl from '../assets/weapons/espada-colossal.glb.gz?url';

const files = import.meta.glob('../assets/characters/*.glb.gz', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const baroviaFiles = import.meta.glob('../assets/barovia/*.glb.gz', { query: '?url', import: 'default' }) as Record<string, () => Promise<string>>;
const rigFiles = import.meta.glob('../assets/barovia/rig/*.rig.gz', { query: '?url', import: 'default' }) as Record<string, () => Promise<string>>;
const propFiles = import.meta.glob('../assets/barovia/itens/*.prop.gz', { query: '?url', import: 'default' }) as Record<string, () => Promise<string>>;
/** Malha dos itens com modelo próprio; `null` enquanto carrega. */
const itemProps = new Map<string, THREE.BufferGeometry | null>();
const requested = new Set<CharacterVisualId>();
const models = new Map<CharacterVisualId, THREE.Group>();
const listeners = new Set<() => void>();
let loading: Promise<void> | undefined;
let revision = 0;
let sword: THREE.Group | undefined;
let guitar: THREE.Group | undefined;
let solarShield: THREE.Group | undefined;
let solarStaff: THREE.Group | undefined;

// As peças do Rodin chegam em escalas independentes. Centralize antes de montar.
function solarProp(scene: THREE.Group, name: string, height: number) {
  // Os adornos rígidos do Rodin têm centenas de peças com poucos materiais.
  scene.updateMatrixWorld(true);
  const batches = new Map<string, THREE.Mesh[]>();
  scene.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const key = [object.material.uuid, !!object.geometry.index, ...Object.keys(object.geometry.attributes).sort()].join('/');
    const parts = batches.get(key) ?? [];
    parts.push(object);
    batches.set(key, parts);
  });
  const combined = new THREE.Group();
  for (const parts of batches.values()) {
    const geometry = mergeGeometries(parts.map(part => part.geometry.clone().applyMatrix4(part.matrixWorld)));
    if (!geometry) break;
    combined.add(new THREE.Mesh(geometry, parts[0].material));
  }
  if (combined.children.length === batches.size) scene = combined;
  scene.traverse(prepareMetal);
  const bounds = new THREE.Box3().setFromObject(scene, true);
  const pivot = new THREE.Group();
  pivot.name = name;
  scene.position.sub(bounds.getCenter(new THREE.Vector3()));
  pivot.add(scene);
  pivot.scale.setScalar(height / bounds.getSize(new THREE.Vector3()).y);
  return pivot;
}

/** Cópia com materiais próprios: o clarão de dano de uma figura não pisca a arma das outras. */
function own(root: THREE.Group) {
  const copy = root.clone(true);
  copy.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) o.material = adopt(o.material.clone(), MAT.plate, true);
  });
  return copy;
}

export function makeSolarShield() {
  return solarShield && own(solarShield);
}

export function makeSolarStaff() {
  if (!solarStaff) return;
  const grip = new THREE.Group();
  const staff = own(solarStaff);
  staff.position.y = -0.274;
  grip.add(staff);
  return grip;
}

function prepareMetal(object: THREE.Object3D) {
  if (!(object instanceof THREE.Mesh)) return;
  object.geometry.userData.shared = true; // todas as figuras usam a mesma malha
  const materials = Array.isArray(object.material) ? object.material : [object.material];
  for (const material of materials) {
    if (material instanceof THREE.MeshStandardMaterial) adopt(material, MAT.plate, true);
  }
  object.castShadow = object.receiveShadow = true;
}
export const hasColossalSword = () => !!sword;

export function makeColossalSword() {
  if (!sword) return null;
  const grip = new THREE.Group();
  const model = own(sword);
  model.scale.setScalar(1 / 1.5);
  // A origem do montante é no centro do cabo; a mão direita fica mais perto da guarda.
  model.position.y = -0.046;
  grip.add(model);
  return grip;
}

/** Texturas de 4096 px numa figura de 3 cm só gastam memória de vídeo (90 MB cada): ficam em 2048. */
async function shrinkTextures(root: THREE.Object3D) {
  if (typeof ImageBitmap === 'undefined') return; // testes no Node e navegadores antigos
  const done = new Set<THREE.Texture>();
  const jobs: Promise<void>[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) {
      for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.emissiveMap]) {
        const big = t?.image;
        if (!t || done.has(t) || !(big instanceof ImageBitmap) || big.width <= 2048) continue;
        done.add(t);
        const { width, height } = big, k = 2048 / width;
        jobs.push(createImageBitmap(big, {
          resizeWidth: 2048, resizeHeight: Math.round(height * k), resizeQuality: 'high',
          premultiplyAlpha: 'none', colorSpaceConversion: 'none',
        }).then((small) => { big.close(); t.image = small; t.needsUpdate = true; }));
      }
    }
  });
  await Promise.all(jobs);
}

export function loadCharacterModels(onModelSettled?: () => void) {
  if (!loading) {
    const loader = new GLTFLoader();
    const swordJob = loadGlb(loader, swordUrl).then(({ scene }) => {
      scene.traverse(prepareMetal);
      sword = scene;
    }).catch((error) => console.warn('Modelo da Espada Colossal indisponível', error)).finally(onModelSettled);
    const shieldJob = loadGlb(loader, shieldUrl).then(({ scene }) => {
      solarShield = solarProp(scene, 'Escudo_Solar', 0.54);
    }).catch(error => console.warn('Escudo solar indisponível', error)).finally(onModelSettled);
    const guitarJob = loadGlb(loader, guitarUrl).then(({ scene }) => {
      guitar = solarProp(scene, 'Guitarra_Solar', 0.58);
    }).catch(error => console.warn('Guitarra solar indisponível', error)).finally(onModelSettled);
    const staffJob = loadGlb(loader, staffUrl).then(({ scene }) => {
      scene.rotation.x = Math.PI / 2;
      solarStaff = solarProp(scene, 'Cajado_Solar', 1.30);
    }).catch(error => console.warn('Cajado solar indisponível', error)).finally(onModelSettled);
    loading = Promise.all([swordJob, shieldJob, guitarJob, staffJob, ...CHARACTER_VISUALS.map(async ({ id }) => {
      try {
        const url = files[`../assets/characters/${id}.glb.gz`];
        if (!url) throw new Error('arquivo GLB ausente');
        const { scene } = await loadGlb(loader, url);
        await shrinkTextures(scene);
        scene.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.userData.shared = true; });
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

// As articulações do Hyper3D têm eixos locais próprios. Interponha controles nos
// eixos da mesa sem alterar a pose de vínculo, as mãos ou os pesos originais.
// Medir passa por 160 mil vértices com ossos: uma vez por modelo basta (as cópias são iguais).
const solarBounds = new Map<string, THREE.Box3>();
function solarRig(source: THREE.Object3D, id: string) {
  const root = new THREE.Group();
  const bounds = solarBounds.get(id) ?? new THREE.Box3().setFromObject(source);
  solarBounds.set(id, bounds);
  const scale = 1.28 / (bounds.max.y - bounds.min.y);
  source.scale.setScalar(scale);
  source.position.y = -bounds.min.y * scale;
  // O centro da caixa inclui a cauda do manto. Centralize a peça pelo quadril.
  source.position.z = -(source.getObjectByName('Hips')?.position.z ?? 0) * scale;
  root.add(source);
  const control = (jointName: string, name: string, parent: THREE.Object3D) => {
    const joint = root.getObjectByName(jointName);
    if (!joint) throw new Error('Articulação ausente no bardo ' + jointName);
    const pivot = new THREE.Group();
    pivot.name = name;
    parent.add(pivot);
    pivot.position.copy(parent.worldToLocal(joint.getWorldPosition(new THREE.Vector3())));
    pivot.attach(joint);
    return pivot;
  };
  const head = source.getObjectByName('Head')!;
  head.name = 'RodinHead';
  control('RodinHead', 'Head', root);
  for (const [side, suffix] of [['Left', 'L'], ['Right', 'R']] as const) {
    const arm = control(side + 'Arm', 'Arm' + suffix, root);
    const elbow = control(side + 'ForeArm', 'Elbow' + suffix, arm);
    control(side + 'Hand', 'Hand' + suffix, elbow);
    const thigh = control(side + 'UpLeg', 'Leg' + suffix, root);
    control(side + 'Leg', 'Knee' + suffix, thigh);
  }
  return root;
}

export function preloadNpcModel(id?: CharacterVisualId) {
  if (id?.startsWith('barovia-') && !requested.has(id)) {
    requested.add(id);
    const getUrl = baroviaFiles[`../assets/barovia/${id.slice(8)}.glb.gz`];
    const getRig = rigFiles[`../assets/barovia/rig/${id.slice(8)}.rig.gz`];
    void Promise.all([getUrl().then(url => loadGlb(new GLTFLoader(), url)), getRig()]).then(async ([{ scene }, rig]) => {
      models.set(id, await rigFigure(scene, rig));
      revision++;
      listeners.forEach(listener => listener());
    }).catch(error => {
      requested.delete(id);
      console.warn('Falha ao carregar miniatura', id, error);
    });
  }
}

/** O brilho próprio das figuras segue a cor da textura (senão lava tudo de cinza). */
function tintGlow(material: THREE.MeshStandardMaterial) {
  const shader = material.onBeforeCompile;
  material.onBeforeCompile = (params, renderer) => {
    shader(params, renderer);
    params.fragmentShader = params.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;');
  };
  material.customProgramCacheKey = () => 'miniatura-colorida';
  return material;
}

export const hasItemProp = (name?: string) => !!name && !!itemProps.get(name);

/** Item com malha própria. Na primeira vez pede o arquivo e devolve `null`: até chegar vale o desenho comum. */
export function makeItemProp(name?: string) {
  if (!name) return null;
  const geometry = itemProps.get(name);
  if (geometry) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(geometry, tintGlow(adopt(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1, side: THREE.DoubleSide }), MAT.plate, true)));
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return g;
  }
  if (geometry === undefined) {
    itemProps.set(name, null);
    void propFiles[`../assets/barovia/itens/${name}.prop.gz`]().then(loadProp).then((loaded) => {
      itemProps.set(name, loaded);
      revision++;
      listeners.forEach(listener => listener());
    }).catch(error => {
      itemProps.delete(name);
      console.warn('Falha ao carregar item', name, error);
    });
  }
  return null;
}

export function makeCharacterModel(id?: CharacterVisualId) {
  preloadNpcModel(id);
  const source = id ? models.get(id) : undefined;
  if (!source) return null;
  const instance = clone(source);
  const model = id === '02-bardo-solar' || id === '03-elfa-solar' ? solarRig(instance, id) : instance;
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const material = object.material as THREE.MeshStandardMaterial;
    const adopted = adopt(material.clone(), MAT.cloth, true);
    if (adopted.map) adopted.map.anisotropy = 4;
    object.material = tintGlow(adopted);
    object.castShadow = object.receiveShadow = true;
    object.frustumCulled = false;
  });
  if (id === '02-bardo-solar' && guitar) {
    const instrument = guitar.clone(true);
    instrument.rotation.set(0, Math.PI, -0.38);
    instrument.position.set(-0.053, 0.988, -0.136);
    model.add(instrument);
  }
  return model as THREE.Group;
}

export function disposeCharacterModel(model: THREE.Group) {
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    (object.material as THREE.Material).dispose();
    if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose();
  });
}
