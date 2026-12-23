import * as THREE from 'three';
import type { SceneData } from '../game/types';
import { MAT } from './glyphs';
import { ZONE_GLSL, type GroundUniforms } from './materials';

// Grama 3D: milhares de folhas finas instanciadas nos quadrados de grama, balançando com o vento.
// As folhas escrevem o mesmo gInfo do chão (posição no quadrado + marcas), então a grade, o alcance
// e a névoa de guerra continuam funcionando por cima delas.

/** Folhas por quadrado de grama (cheio); a borda recebe menos. */
const GRASS_DENSITY = 150;

// o mesmo ruído do shader do chão (materials.ts): a borda da grama acompanha a divisa irregular dos pisos
const fract = (v: number) => v - Math.floor(v);
function h21(x: number, y: number) {
  x = fract(x * 123.34); y = fract(y * 456.21);
  const d = x * (x + 45.32) + y * (y + 45.32);
  x += d; y += d;
  return fract(x * y);
}
function vnoise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = h21(ix, iy), b = h21(ix + 1, iy), c = h21(ix, iy + 1), d = h21(ix + 1, iy + 1);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}
function fbm(x: number, y: number) {
  let a = 0.5, s = 0;
  for (let i = 0; i < 4; i++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; }
  return s;
}

function bladeGeometry() {
  // 5 vértices: base, meio e ponta (afinando)
  const pos = [-0.5, 0, 0, 0.5, 0, 0, -0.32, 0.55, 0, 0.32, 0.55, 0, 0, 1, 0];
  const h = [0, 0, 0.55, 0.55, 1];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('aH', new THREE.Float32BufferAttribute(h, 1));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  return g;
}

function grassMaterial(u: GroundUniforms) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'attribute float aH;\nvarying float vH;\nvarying vec3 vWPos;\nuniform float uTime; uniform highp sampler2D tTiles;\nvoid main() {')
      .replace('#include <project_vertex>', `
        vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        if (texelFetch(tTiles, ivec2(floor(instanceMatrix[3].xz)), 0).a > 0.5) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        vH = aH;
        // vento: ondas largas (rajadas) + tremor de cada folha; a ponta mexe mais
        float gust = 0.5 + 0.5 * sin(uTime * 0.55 + wp.x * 0.18 - wp.z * 0.11);
        vec2 sway = vec2(sin(uTime * 1.9 + wp.x * 1.7 + wp.z * 0.6), cos(uTime * 1.4 + wp.z * 1.3 + wp.x * 0.4));
        wp.xz += (sway * 0.025 + vec2(0.07, 0.035) * gust) * aH * aH;
        wp.y -= 0.02 * gust * aH * aH;
        vWPos = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `layout(location = 1) out highp vec4 gInfo;
        varying float vH; varying vec3 vWPos;
        ${ZONE_GLSL}
        uniform sampler2D tOverlay; uniform vec2 uMapSize; uniform float uWet; uniform float uTime;
        void main() {`)
      // base escura (sombra entre as folhas), ponta mais clara
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(0.19, 1.32, vH * vH * (3.0 - 2.0 * vH)) * (1.0 - 0.3 * uWet);`)
      // luz como a do chão (as folhas são finas demais para ter lado escuro)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize((viewMatrix * vec4(0.25 * sin(vWPos.x * 11.0) * vH, 1.0, 0.25 * cos(vWPos.z * 10.0) * vH, 0.0)).xyz);')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        vec4 ov = texelFetch(tOverlay, clamp(ivec2(floor(vWPos.xz)), ivec2(0), ivec2(uMapSize) - 1), 0);
        gl_FragColor.rgb += zoneGlow(ov.a, vWPos.xz, uTime);
        float fl = 64.0 + step(0.5, ov.r) * 4.0 + step(0.5, ov.g) * 8.0 + step(0.5, ov.b) * 16.0 + step(0.5, ov.a) * 32.0;
        gInfo = vec4(fract(vWPos.x), fract(vWPos.z), fl, ${MAT.grass.toFixed(1)});`);
  };
  m.customProgramCacheKey = () => 'grass-zones';
  return m;
}

/** Monta a grama da cena (ou null se não houver quadrados de grama). */
export function buildGrass(sc: SceneData, u: GroundUniforms) {
  const isG = (x: number, y: number) => x >= 0 && y >= 0 && x < sc.w && y < sc.h && sc.tiles[y * sc.w + x] === 'g';
  /** O piso que o shader desenha neste ponto (com a mesma ondulação da divisa). */
  const grassAt = (px: number, pz: number) => {
    const jx = (fbm(px * 1.3, pz * 1.3) - 0.5) * 0.55, jz = (fbm(px * 1.3 + 17.1, pz * 1.3 + 17.1) - 0.5) * 0.55;
    const x = Math.floor(px + jx), y = Math.floor(pz + jz);
    if (x < 0 || y < 0 || x >= sc.w || y >= sc.h) return isG(Math.floor(px), Math.floor(pz));
    return isG(x, y);
  };
  // quadrados ocupados por objetos grandes ficam com menos grama
  const busy = new Set(sc.props.filter((p) => ['tree', 'cypress', 'rock', 'pillar', 'tower', 'ruin', 'brazier'].includes(p.kind)).map((p) => p.y * sc.w + p.x));
  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) {
    // quadrados de grama e os vizinhos (a divisa ondulada invade até ~0,3 quadrado)
    const near = isG(x, y) || isG(x - 1, y) || isG(x + 1, y) || isG(x, y - 1) || isG(x, y + 1);
    if (near && sc.tiles[y * sc.w + x] !== '#' && sc.tiles[y * sc.w + x] !== 'w') cells.push({ x, y });
  }
  let seed = 1234567 + sc.w * 31 + sc.h;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  type Blade = { x: number; z: number };
  const blades: Blade[] = [];
  for (const c of cells) {
    const n = Math.round(GRASS_DENSITY * (busy.has(c.y * sc.w + c.x) ? 0.4 : 1));
    // tufos: centros sorteados no quadrado, folhas espalhadas em volta
    const tufts = 5 + Math.floor(rnd() * 4);
    const centers = Array.from({ length: tufts }, () => [c.x + rnd(), c.y + rnd()]);
    for (let k = 0; k < n; k++) {
      let x: number, z: number;
      if (rnd() < 0.6) { const t = centers[Math.floor(rnd() * tufts)]; const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.16; x = t[0] + Math.cos(a) * r; z = t[1] + Math.sin(a) * r; }
      else { x = c.x + rnd(); z = c.y + rnd(); }
      if (x < c.x || z < c.y || x >= c.x + 1 || z >= c.y + 1) continue;
      if (!grassAt(x, z)) continue;
      blades.push({ x, z });
    }
  }
  if (!blades.length) return null;
  // Lotes espaciais permitem ao Three ignorar trechos da mata fora da câmera.
  const geometry=bladeGeometry(), material=grassMaterial(u);
  const group=new THREE.Group();
  const chunks=new Map<number,Blade[]>();
  for (const b of blades) {
    const key=Math.floor(b.z/6)*Math.ceil(sc.w/6)+Math.floor(b.x/6);
    const chunk=chunks.get(key) ?? [];
    chunk.push(b);
    chunks.set(key,chunk);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  const batches: THREE.InstancedMesh[]=[];
  for (const chunk of chunks.values()) {
    const mesh = new THREE.InstancedMesh(geometry,material,chunk.length);
    chunk.forEach((b, i) => {
      p.set(b.x, 0, b.z);
      e.set((rnd() - 0.5) * 0.7, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.7);
      q.setFromEuler(e);
      // tamanho varia em manchas (capim mais alto em umas, ralo em outras)
      const patch = fbm(b.x * 0.6 + 3.3, b.z * 0.6 + 8.1);
      const h = (0.07 + rnd() * rnd() * 0.22) * (0.6 + patch * 0.9);
      s.set(0.014 + rnd() * 0.018, h, 1);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      // verde-musgo escuro, oliva e algumas folhas secas
      const r = rnd();
      if (r < 0.12) col.setRGB(0.24, 0.19, 0.08);
      else if (r < 0.42) col.setRGB(0.14, 0.18, 0.06);
      else col.setRGB(0.08 + rnd() * 0.04, 0.15 + rnd() * 0.06, 0.05);
      mesh.setColorAt(i, col);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.computeBoundingSphere();
    mesh.boundingSphere!.radius += 0.16;
    batches.push(mesh);
    group.add(mesh);
  }
  return { group, dispose() {
    for (const mesh of batches) mesh.dispose();
    geometry.dispose();
    material.dispose();
  }};
}
