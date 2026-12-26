import * as THREE from 'three';

// Runas das armas +1: é a peça comum, com a pintura e o desgaste dela, só que gravada. As runas são riscadas
// num canvas no enquadramento da textura do modelo; o material escava o metal e acende o risco.

/** Traços de cada runa numa caixa de 1 × 1 (alfabeto inventado, não quer dizer nada). */
const GLYPHS = [
  [[0, 0, 0, 1], [0, 0.1, 0.8, 0.45], [0.8, 0.45, 0, 0.7]], [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.25, 1, 0.7]],
  [[0.5, 0, 0.5, 1], [0, 0.35, 0.5, 0], [0.5, 0, 1, 0.35]], [[0, 0, 0, 1], [0, 0, 0.9, 0.3], [0, 0.4, 0.9, 0.7]],
  [[1, 0, 0, 0.5], [0, 0.5, 1, 1]], [[0.5, 0, 0, 0.35], [0, 0.35, 0.5, 0.7], [0.5, 0.7, 1, 0.35], [1, 0.35, 0.5, 0], [0.5, 0.7, 0, 1], [0.5, 0.7, 1, 1]],
  [[0.5, 0, 0.5, 1], [0, 0.65, 1, 0.35]], [[0, 1, 0, 0.1], [0, 0.1, 1, 0.5], [1, 0.5, 1, 1]], [[0, 0, 1, 1], [1, 0, 0, 1]],
];

type Rune = [x: number, y: number, turn: number];
/** Da posição no modelo à textura: u = x·a + b, v = y·c + d. */
type Fit = [number, number, number, number];
const line = (n: number, x: number, y: number, step: number): Rune[] => Array.from({ length: n }, (_, i) => [x, y + i * step, 0]);
/** Onde as runas ficam em cada textura (largura e altura dela em pixels) e o tamanho de cada uma. */
const LAYOUT: Record<string, { w: number; h: number; size: [number, number]; pen: number; at: Rune[]; fit: Fit }> = {
  longsword_plus1: { w: 289, h: 1024, size: [17, 27], pen: 4, at: line(12, 144.5, 122, 41), fit: [4.4, 0.5057, -1.137, 0.7671] },
  dagger_plus1: { w: 248, h: 1024, size: [22, 32], pen: 5, at: line(7, 124, 150, 48), fit: [12.35, 0.5015, -2.779, 0.6941] },
  // em volta do aro, entre os oito rebites
  shield_plus1: { w: 937, h: 1024, size: [21, 30], pen: 5, at: Array.from({ length: 32 }, (_, i): Rune => {
    const a = (Math.floor(i / 4) * 45 + 9 * (i % 4 + 1)) * Math.PI / 180;
    return [479 + Math.sin(a) * 430, 504 - Math.cos(a) * 469, a];
  }), fit: [2.039, 0.5, -2, 0.5] },
};

const drawn = new Map<string, THREE.CanvasTexture>();
/** Vermelho = o risco; verde = o clarão em volta. */
function runes(id: string) {
  let t = drawn.get(id);
  if (t) return t;
  const { w, h, size: [gw, gh], pen, at } = LAYOUT[id], k = Math.min(2, 1024 / w), cv = document.createElement('canvas');
  cv.width = Math.round(w * k); cv.height = h;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, h); c.globalCompositeOperation = 'lighter';
  c.strokeStyle = '#f00'; c.shadowColor = '#0f0'; c.shadowBlur = 16; c.lineCap = 'round'; c.lineWidth = pen;
  at.forEach(([x, y, turn], i) => {
    c.setTransform(k, 0, 0, 1, x * k, y); c.rotate(turn); c.beginPath();
    for (const [x0, y0, x1, y1] of GLYPHS[(i * 5 + (i >> 3)) % GLYPHS.length]) { c.moveTo((x0 - 0.5) * gw, (y0 - 0.5) * gh); c.lineTo((x1 - 0.5) * gw, (y1 - 0.5) * gh); }
    c.stroke();
  });
  t = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = 4;
  drawn.set(id, t);
  return t;
}

/** Projeta as runas pela posição do ponto: a UV do modelo dobra nas quinas do sulco e quebraria os traços. */
function project(o: THREE.Mesh, own: THREE.Object3D, [ux, u0, vy, v0]: Fit) {
  const g = o.geometry as THREE.BufferGeometry;
  if (g.getAttribute('aRune')) return;
  const p = g.getAttribute('position'), uv = new Float32Array(p.count * 2), v = new THREE.Vector3(), m = own.matrixWorld.clone().invert().multiply(o.matrixWorld);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); uv[i * 2] = v.x * ux + u0; uv[i * 2 + 1] = v.y * vy + v0; }
  g.setAttribute('aRune', new THREE.BufferAttribute(uv, 2));
}

const light = { value: new THREE.Color('#4dff94') };
/** Grava as runas do item no material do modelo comum. Itens sem runas ficam como estão. */
export function engrave(own: THREE.Object3D, id: string) {
  if (!LAYOUT[id]) return;
  const map = { value: runes(id) };
  own.updateMatrixWorld(true);
  own.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    project(o, own, LAYOUT[id].fit);
    const m = o.material as THREE.MeshStandardMaterial, inner = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      inner.call(m, sh, r);
      Object.assign(sh.uniforms, { uRunes: map, uRuneLight: light });
      sh.vertexShader = `attribute vec2 aRune; varying vec2 vRune;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRune = aRune;');
      sh.fragmentShader = `varying vec2 vRune; uniform sampler2D uRunes; uniform vec3 uRuneLight;\n${sh.fragmentShader}`
        .replace('#include <map_fragment>', '#include <map_fragment>\nvec2 rune = texture2D(uRunes, vRune).rg; diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .6 * rune.g), uRuneLight * .35, rune.r);')
        .replace('#include <lights_fragment_begin>', 'totalEmissiveRadiance += uRuneLight * (rune.r * .8 + rune.g * rune.g * .12);\n#include <lights_fragment_begin>');
    };
    m.customProgramCacheKey = () => 'runas';
  });
}
