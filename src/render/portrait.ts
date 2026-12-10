import * as THREE from 'three';
import type { Creature } from '../game/types';
import { buildCreature, lookKey } from './builders';

// "Foto" do personagem para o inventário: o mesmo modelo 3D do tabuleiro (com o equipamento atual),
// iluminado como num retrato (luz quente de frente, contorno frio atrás) e guardado como imagem.
// Usa um renderizador pequeno só para isso; a saída extra de gInfo dos materiais é ignorada aqui.

let gl: THREE.WebGLRenderer | null = null;
const cache = new Map<string, string>();

function renderer(w: number, h: number) {
  if (!gl) {
    gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.0;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.setClearColor(0x000000, 0);
  }
  gl.setPixelRatio(1);
  gl.setSize(w, h, false);
  return gl;
}

/** Imagem (data URL) do personagem de corpo inteiro; null se o navegador não tiver WebGL. */
export function portrait(c: Creature, w = 320, h = 440): string | null {
  const key = `${lookKey(c)}|${w}x${h}`;
  const hit = cache.get(key);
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
  const url = r.domElement.toDataURL('image/png');
  scene.remove(fig.root);
  if (cache.size > 40) cache.clear();
  cache.set(key, url);
  return url;
}
