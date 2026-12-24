import * as THREE from 'three';
import type { Creature, PropKind } from '../game/types';
import { buildContainer, buildCreature, buildProp, freeGeometry, lookKey } from './builders';
import { modelPiece } from './models';

// "Foto" do personagem para o inventário: o mesmo modelo 3D do tabuleiro (com o equipamento atual),
// iluminado como num retrato (luz quente de frente, contorno frio atrás) e guardado como imagem.
// Usa um renderizador pequeno só para isso; a saída extra de gInfo dos materiais é ignorada aqui.

let gl: THREE.WebGLRenderer | null = null;
// Guarda as imagens já feitas; ao encher, descarta só as mais antigas (apagar tudo obrigava a refazer
// todas as fotos e miniaturas de uma vez, e cada uma trava a tela por um instante).
const cache = new Map<string, string>();
const CACHE_MAX = 96;
function remember(key: string, url: string) {
  cache.delete(key);
  cache.set(key, url);
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
}
function recall(key: string) {
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); }
  return hit;
}

// Última vez que a pessoa mexeu no mouse/teclado: a fila de fotos espera ela parar.
let lastInput = 0;
if (typeof window !== 'undefined') {
  const mark = () => { lastInput = performance.now(); };
  for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel']) window.addEventListener(ev, mark, { passive: true, capture: true });
}

let dropLast: (() => void) | undefined;

function renderer(w: number, h: number) {
  if (!gl) {
    gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.0;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.setClearColor(0x000000, 0);
    // contexto derrubado pelo navegador: a próxima foto cria outro
    const mine = gl;
    gl.domElement.addEventListener('webglcontextlost', () => { if (gl === mine) gl = null; });
  }
  gl.setPixelRatio(1);
  gl.setSize(w, h, false);
  return gl;
}

/** A imagem desenhada, ou null se o contexto caiu (guardar a foto em branco deixaria o HUD sem retrato). */
const photo = (r: THREE.WebGLRenderer) => (r.getContext().isContextLost() ? null : r.domElement.toDataURL('image/png'));

/** As luzes do modelo viram uma só: a mesma quantidade em toda foto, para não recompilar os shaders. */
function oneLight(lights: THREE.PointLight[] = [], k = 1) {
  const l = new THREE.PointLight('#fff', 0);
  const src = lights[0];
  if (src) {
    src.updateWorldMatrix(true, false);
    l.position.setFromMatrixPosition(src.matrixWorld);
    l.color.copy(src.color);
    l.intensity = src.intensity * k;
    l.distance = src.distance;
    l.decay = src.decay;
  }
  for (const x of lights) x.visible = false;
  return l;
}

// Fila de retratos feitos com o navegador ocioso: quando o mestre clica numa criatura, a foto já está pronta.
const warmQueue: Creature[] = [];
let warming = false;
// Sem prazo máximo: cada foto segura a tela por um instante, então só sai com o navegador ocioso e
// a pessoa parada há 1,5 s (clicar num item do glossário não pode cair junto com uma foto).
const idle = (fn: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn) : setTimeout(fn, 200));
function warmNext() {
  const quiet = performance.now() - lastInput;
  if (quiet < 1500) { setTimeout(() => idle(warmNext), 1500 - quiet); return; }
  const c = warmQueue.shift();
  if (!c) { warming = false; return; }
  try { portrait(c); } catch { /* sem WebGL: o HUD mostra sem foto */ }
  idle(warmNext);
}
/** Prepara as fotos dessas criaturas aos poucos, sem travar a tela. */
export function warmPortraits(list: Creature[]) {
  for (const c of list) if (!cache.has(`${lookKey(c)}|320x440`) && !warmQueue.includes(c)) warmQueue.push(c);
  if (!warming && warmQueue.length) { warming = true; idle(warmNext); }
}

/** Imagem (data URL) do personagem de corpo inteiro; null se o navegador não tiver WebGL. */
export function portrait(c: Creature, w = 320, h = 440): string | null {
  const key = `${lookKey(c)}|${w}x${h}`;
  const hit = recall(key);
  if (hit) return hit;
  let r: THREE.WebGLRenderer;
  try { r = renderer(w, h); } catch { return null; }

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#8a93a6', '#1c1712', 1.1));
  const key1 = new THREE.DirectionalLight('#ffe2b8', 2.0);
  key1.position.set(1.6, 2.4, 3);
  const rim = new THREE.DirectionalLight('#9fb6e0', 2.2);
  rim.position.set(-2, 2.2, -3);
  const fill = new THREE.PointLight('#ff9a50', 2.5, 6, 1.5);
  fill.position.set(-1.4, 0.6, 1.6);
  scene.add(key1, rim, fill);

  const fig = buildCreature({ ...c, dead: false });
  scene.add(oneLight(fig.lights));
  fig.root.rotation.y = -0.35; // três quartos, olhando um pouco para a direita da tela
  scene.add(fig.root);
  fig.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(fig.root);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());

  const cam = new THREE.PerspectiveCamera(24, w / h, 0.05, 50);
  const fov = THREE.MathUtils.degToRad(cam.fov);
  const fitH = (size.y * 1.12) / 2 / Math.tan(fov / 2);
  const fitW = (Math.max(size.x, size.z) * 1.15) / 2 / Math.tan(fov / 2) / cam.aspect;
  const d = Math.max(fitH, fitW) + Math.max(size.x, size.z) / 2;
  cam.position.set(center.x, center.y + size.y * 0.08, center.z + d);
  cam.lookAt(center.x, center.y, center.z);

  r.render(scene, cam);
  const url = photo(r);
  scene.remove(fig.root);
  freeGeometry(fig.root);
  // o material da última figura fica vivo: sem ele o programa some e a próxima foto compila de novo
  dropLast?.();
  dropLast = fig.dispose;
  if (url) remember(key, url);
  return url;
}

// ---------------------------------------------------------------- miniaturas das ferramentas do mestre

/** Miniatura 3D (data URL) de um objeto montado por `build`, vista de cima em três quartos. */
function thumb(key: string, build: () => { obj: THREE.Object3D; lights?: THREE.PointLight[] }, size = 96, cacheIt = true): string | null {
  const hit = recall(key);
  if (hit) return hit;
  let r: THREE.WebGLRenderer;
  try { r = renderer(size, size); } catch { return null; }
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#c4cbd8', '#4a3c2c', 2.4));
  const sun = new THREE.DirectionalLight('#ffe8c8', 3.4);
  sun.position.set(2, 4, 3);
  const rim = new THREE.DirectionalLight('#b8cbee', 2.6);
  rim.position.set(-2, 2, -3);
  scene.add(sun, rim);
  const { obj, lights } = build();
  obj.position.set(0, 0, 0);
  obj.rotation.y = -0.5;
  scene.add(obj);
  scene.add(new THREE.PointLight('#fff', 0), oneLight(lights, 0.6));
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const sz = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 200);
  const radius = Math.max(sz.x, sz.y, sz.z) * 0.62;
  const d = radius / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) + radius * 0.3;
  // objetos altos (árvore, torre, tocha) quase de lado; baixos (rocha, ossada) mais de cima
  const tall = sz.y > Math.max(sz.x, sz.z) * 1.4;
  const dir = new THREE.Vector3(0, tall ? 0.28 : 0.6, 1).normalize();
  // enquadra a maior dimensão vista pela câmera
  const span = tall ? Math.max(sz.y, Math.max(sz.x, sz.z)) : Math.max(sz.x, sz.z, sz.y);
  const dist = (span * 0.56) / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) + Math.max(sz.x, sz.z) * 0.5;
  cam.position.copy(center).addScaledVector(dir, Math.min(d, dist));
  cam.lookAt(center);
  r.toneMappingExposure = 1.5;
  r.render(scene, cam);
  r.toneMappingExposure = 1.0;
  const url = photo(r);
  scene.remove(obj);
  freeGeometry(obj);
  if (cacheIt && url) remember(key, url);
  return url;
}

/** Objeto de cena (árvore, tocha, pilar...), com o mesmo modelo do tabuleiro. */
export function propThumb(kind: PropKind): string | null {
  // a rocha usa um modelo .glb que carrega depois: só guarda a imagem quando ele já chegou
  const ready = kind !== 'rock' || !!modelPiece('rock', 0);
  return thumb(`prop|${kind}|${ready}`, () => {
    const b = buildProp({ id: 'thumb', kind, x: 0, y: 0, rot: 0 }, 'night');
    return { obj: b.obj, lights: b.lights };
  }, 96, ready);
}

/** Baú, como aparece no mapa. */
export function chestThumb(): string | null {
  return thumb('chest', () => ({ obj: buildContainer({ id: 'thumb', name: '', kind: 'chest', sceneId: '', x: 0, y: 0, rot: 0, items: [], gold: 0, open: false }).obj }));
}
