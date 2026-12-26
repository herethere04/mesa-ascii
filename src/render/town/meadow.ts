import * as THREE from 'three';
import { MAT } from '../glyphs';
import { inside } from '../dentro';
import { ZONE_GLSL, type GroundUniforms } from '../materials';

// Grama da cidade: um tapete só de folhas que acompanha o foco. Cada folha tem um lugar fixo num
// ladrilho de `SPAN` quadrados que se repete pelo mapa; o próprio shader decide em qual cópia ela está e
// se ali há grama. Andar pelo mapa não custa nada e a memória é a de um gramado pequeno.

const SPAN = 44, PER = 92;

export function buildMeadow(u: GroundUniforms) {
  const n = SPAN * SPAN * PER, a = new Uint16Array(n * 4), g = new THREE.InstancedBufferGeometry();
  let seed = 90210;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  let tx = 0, tz = 0;
  for (let i = 0; i < n; i++) {
    // tufos espalhados: as folhas vêm em grupos de poucas; a ordem sorteada deixa diminuir a quantidade por zoom
    if (i % 9 === 0) { tx = rnd(); tz = rnd(); }
    const r = 0.2 * Math.sqrt(rnd()) / SPAN, w = rnd() * 6.283;
    a[i * 4] = ((tx + Math.cos(w) * r + 1) % 1) * 65535; a[i * 4 + 1] = ((tz + Math.sin(w) * r + 1) % 1) * 65535; a[i * 4 + 2] = rnd() * 65535; a[i * 4 + 3] = rnd() * 65535;
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.32, 0.55, 0, 0.32, 0.55, 0, 0, 1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  g.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(a, 4, true));
  g.instanceCount = n;
  const uAt = { value: new THREE.Vector4() };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uAt });
    inside(sh);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'attribute vec4 aLeaf; varying float vH; varying vec3 vWPos, vTone; uniform float uTime; uniform vec2 uTown; uniform vec4 uAt; uniform highp sampler2D tTiles;\nvoid main() {')
      .replace('#include <begin_vertex>', /* glsl */ `
        vec2 base = aLeaf.xy * ${SPAN.toFixed(1)}; base += floor((uAt.xy - base) / ${SPAN.toFixed(1)} + .5) * ${SPAN.toFixed(1)};
        vec3 transformed = vec3(0., -1e4, 0.);
        vH = position.y; vTone = vec3(0.);
        if (base.x > 0. && base.y > 0. && base.x < uTown.x && base.y < uTown.y) {
          vec2 f = fract(base);
          vec4 t = texelFetch(tTiles, ivec2(base), 0); float k = floor(t.r * 255. + .5);
          // borda: perto de um piso sem grama a folha encolhe
          vec2 e = step(.5, f) * 2. - 1., o = abs(f - .5);
          float kx = floor(texelFetch(tTiles, clamp(ivec2(base + vec2(e.x, 0.)), ivec2(0), ivec2(uTown) - 1), 0).r * 255. + .5), kz = floor(texelFetch(tTiles, clamp(ivec2(base + vec2(0., e.y)), ivec2(0), ivec2(uTown) - 1), 0).r * 255. + .5);
          bool ok = k == 1. || k == 7.;
          float edge = max(kx == 1. || kx == 7. ? 0. : o.x * 2., kz == 1. || kz == 7. ? 0. : o.y * 2.);
          float patchy = sin(base.x * .31 + 1.7) * sin(base.y * .27 + .6) * .5 + .5, far = distance(base, uAt.xy) / ${(SPAN / 2).toFixed(1)};
          if (ok && t.a < .5 && edge < .55 + aLeaf.w * .4 && aLeaf.z > max(0., .34 - patchy * .5) * (k == 7. ? 1.6 : 1.)) {
            float h = (.09 + aLeaf.w * aLeaf.w * .3) * (.6 + patchy * .75) * smoothstep(1., .8, far), rot = aLeaf.z * 40.;
            float w = (.02 + fract(aLeaf.w * 17.) * .026) * uAt.z;
            vec3 q = vec3(position.x * w, position.y * h, position.y * position.y * h * (fract(aLeaf.z * 23.) - .3) * .7);
            transformed = vec3(base.x + q.x * cos(rot) + q.z * sin(rot), q.y, base.y - q.x * sin(rot) + q.z * cos(rot));
            float gust = .5 + .5 * sin(uTime * .55 + base.x * .18 - base.y * .11);
            transformed.xz += (vec2(sin(uTime * 1.9 + base.x * 1.7 + base.y * .6), cos(uTime * 1.4 + base.y * 1.3)) * .025 + vec2(.07, .035) * gust) * vH * vH;
            float r = fract(aLeaf.w * 91.);
            vTone = r < .14 ? vec3(.2, .16, .075) : r < .4 ? vec3(.1, .125, .05) : vec3(.055 + .035 * aLeaf.z, .095 + .045 * aLeaf.w, .035);
            if (k == 7.) vTone *= .72;
            // uma flor do campo aqui e ali
            if (r > .985 && vH > .9) vTone = aLeaf.z < .4 ? vec3(.75, .7, .6) : aLeaf.z < .7 ? vec3(.7, .5, .08) : vec3(.36, .16, .5);
          }
        }
        vWPos = transformed;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `layout(location = 1) out highp vec4 gInfo;
        varying float vH; varying vec3 vWPos, vTone;
        ${ZONE_GLSL}
        uniform sampler2D tOverlay; uniform float uWet, uTime;
        void main() {`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vTone * mix(0.22, 1.32, vH * vH * (3.0 - 2.0 * vH)) * (1.0 - 0.3 * uWet);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(0.25 * sin(vWPos.x * 11.0) * vH, 1.0, 0.25 * cos(vWPos.z * 10.0) * vH, 0.0)).xyz);')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        vec4 ov = texelFetch(tOverlay, ivec2(floor(vWPos.xz)), 0);
        gl_FragColor.rgb += zoneGlow(ov.a, vWPos.xz, uTime);
        gInfo = vec4(fract(vWPos.x), fract(vWPos.z), 64.0 + step(0.5, ov.r) * 4.0 + step(0.5, ov.g) * 8.0 + step(0.5, ov.b) * 16.0 + step(0.5, ov.a) * 32.0, ${MAT.grass.toFixed(1)});`);
  };
  m.customProgramCacheKey = () => 'campo';
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return {
    mesh,
    /** Segue o foco; de mais alto, menos folhas e mais largas; de muito alto, nenhuma. `quality` corta em placas lentas. */
    update(focus: THREE.Vector3, dist: number, quality = 1) {
      mesh.visible = dist < 40;
      uAt.value.set(focus.x, focus.z, 1 + Math.max(0, dist - 8) * 0.075, 0);
      g.instanceCount = Math.round(n * quality * THREE.MathUtils.clamp(1.25 - dist * 0.022, 0.4, 1));
    },
    dispose() { g.dispose(); m.dispose(); },
  };
}
