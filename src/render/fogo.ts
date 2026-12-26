import * as THREE from 'three';
import { FX_TIME } from './particles';

// Fogo de tochas, braseiros, lareiras, lampiões e velas: uma folha por chama, virada para a câmera, com línguas de
// ruído que sobem e se soltam. Tudo no shader; muitas chamas saem numa chamada só. Não faz sombra nem entra na grade.

/** 0 vela (e pavio de lampião), 1 tocha, 2 fogueira (lareira, braseiro). */
export type FireStyle = 0 | 1 | 2;
/** Números por chama: x, y, z da base, meia largura | altura, estilo, construção que a esconde ao abrir (−1), avanço para a câmera. */
export const FIRE_SIZE = 8;

export const fireU: Record<string, THREE.IUniform> = {
  uTime: FX_TIME,
  /** Tabela das construções abertas e a que a câmera entrou (town/material.ts). */
  tHouses: { value: null }, uInside: { value: -1 },
};

let mat: THREE.ShaderMaterial | null = null;
function material() {
  return mat ??= new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: fireU,
    vertexShader: /* glsl */ `
      in vec4 aFire, aShape;
      uniform highp sampler2D tHouses; uniform float uInside;
      out vec2 vUv; flat out float vSeed; flat out float vStyle; flat out float vFar;
      void main(){
        vUv = vec2(position.x * 1.7, -.32 + position.y * 1.62); vStyle = aShape.y;
        vec4 w = modelMatrix * vec4(aFire.xyz, 1.);
        vSeed = fract(sin(dot(w.xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453) * 50.;
        float s = length(modelMatrix[1].xyz);
        vec4 c = viewMatrix * w;
        // de cima, a chama deita um pouco: não vira um cartaz em pé na tela
        vec3 up = normalize(vec3(0., 1., 0.) + (viewMatrix * vec4(0., 1., 0., 0.)).xyz);
        c.xyz += (vec3(1., 0., 0.) * vUv.x * aFire.w + up * vUv.y * aShape.x) * s;
        vFar = aFire.w * s * projectionMatrix[1][1] / max(.1, -c.z);
        gl_Position = projectionMatrix * c;
        if (aShape.w > 0.) { vec4 q = projectionMatrix * (c + vec4(0., 0., aShape.w, 0.)); gl_Position.z = q.z / q.w * gl_Position.w; }
        // a lanterna da porta some com a fachada quando a casa abre
        if (aShape.z >= 0. && (abs(aShape.z - uInside) < .5 || (texelFetch(tHouses, ivec2(int(aShape.z + .5), 0), 0).w > .5 && w.y > texelFetch(tHouses, ivec2(int(aShape.z + .5), 0), 0).y))) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 outColor;
      layout(location = 1) out vec4 gInfo;
      in vec2 vUv; flat in float vSeed; flat in float vStyle; flat in float vFar;
      uniform float uTime;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ return vn(p) * .55 + vn(p * 2.13 + 3.7) * .3 + vn(p * 4.31 + 9.1) * .15; }
      void main(){
        float y = vUv.y, x = vUv.x, t = uTime + vSeed, breath = .9 + .1 * sin(t * 6.1) * sin(t * 2.7) + .06 * sin(t * 13.);
        vec3 col = vec3(0.); float a = 0.;
        if (vStyle < .5) {
          // vela: gota calma, que só balança; azulada no pavio
          float sway = (vn(vec2(t * 1.1, 3.)) - .5) * .9 + .12 * sin(t * 7.);
          float h = y / (.86 + .14 * vn(vec2(t * 2.3, 8.))), q = x - sway * h * h;
          float w = .82 * sqrt(max(h, 0.)) * pow(max(1. - h, 0.), .72) * 1.35 + .001;
          float d = 1. - abs(q) / w; a = smoothstep(0., .5, d) * step(0., h) * step(h, 1.);
          col = mix(vec3(1.5, .42, .05), vec3(2.3, 1.45, .55), smoothstep(.1, .75, d)) * mix(vec3(.35, .45, 1.1), vec3(1.), smoothstep(.02, .24, h));
        } else {
          float wide = step(1.5, vStyle);
          // o ar quente entorta a chama cada vez mais para cima
          float q = x + (fbm(vec2(x * .8 + vSeed, y * 1.25 - t * 1.25)) - .5) * (.1 + 1.25 * max(y, 0.));
          q += .1 * sin(t * 1.3) * max(y, 0.);
          // cada língua tem a sua altura, que muda o tempo todo
          float tall = mix(.98, 1.02 - .5 * q * q, wide) - mix(.22, .62, wide) * vn(vec2(q * mix(1.2, 2.7, wide) + vSeed, t * 1.35));
          float h = y / max(.12, tall);
          float n = fbm(vec2(q * mix(2.1, 3., wide) + vSeed, y * 2.3 - t * 2.35)), fine = vn(vec2(q * 7., y * 6. - t * 4.6));
          float w = mix(1.02 * pow(max(h, 0.) + .05, .36), .98, wide) * pow(max(1. - h, 0.), mix(.78, .5, wide)) + .001;
          float v = (1. - abs(q) / w) * 1.2 + (n - .5) * 1.9 * (.22 + max(h, 0.)) + (fine - .5) * .4 * h - h * .3;
          v *= smoothstep(-.06, .1, y + .05 * (1. - q * q));
          a = smoothstep(.04, .4, v) * step(h, 1.12);
          float heat = clamp(v * 1.05 - .42 * h + .16, 0., 1.);
          col = mix(vec3(.62, .05, .004), vec3(1.55, .36, .03), smoothstep(.05, .38, heat));
          col = mix(col, vec3(2.1, 1.02, .2), smoothstep(.34, .68, heat));
          col = mix(col, vec3(2.3, 1.6, .62), smoothstep(.7, 1., heat));
          // fagulhas
          vec2 g = vec2(x * 3.2 + .5 * sin(y * 4. + t), y * 3.2 - t * 1.7), id = floor(g), f = fract(g) - .5;
          float r = h21(id + vSeed), dot1 = smoothstep(.13, .02, length(f - (vec2(h21(id + 3.), h21(id + 8.)) - .5) * .6)) * step(.8, r);
          float sp = dot1 * smoothstep(.25, .6, y) * smoothstep(1.3, .8, y) * smoothstep(1.2, .5, abs(x));
          col = mix(col, vec3(2.6, .9, .16), sp * (1. - a)); a = max(a, sp);
        }
        // clarão em volta
        float halo = max(0., 1. - length(vec2(x / 1.65, (y - .4) / .74))); halo *= halo;
        vec3 glow = vec3(.62, .2, .035) * halo * mix(.42, .3, step(.5, vStyle)) * breath;
        a *= .94;
        if (a + halo < .004) discard;
        outColor = vec4(col * a * breath + glow, a * .85);
        gInfo = vec4(0.);
      }`,
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
  });
}

/** Malha com todas as chamas de uma lista (FIRE_SIZE números por chama); nada se a lista está vazia. */
export function fires(list: readonly number[]): THREE.Mesh | null {
  const n = list.length / FIRE_SIZE;
  if (!n) return null;
  const g = new THREE.InstancedBufferGeometry(), a = new THREE.InstancedInterleavedBuffer(new Float32Array(list), FIRE_SIZE);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setAttribute('aFire', new THREE.InterleavedBufferAttribute(a, 4, 0));
  g.setAttribute('aShape', new THREE.InterleavedBufferAttribute(a, 4, 4));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = n;
  const box = new THREE.Box3(), p = new THREE.Vector3();
  for (let i = 0; i < list.length; i += FIRE_SIZE) for (const s of [-1, 1]) box.expandByPoint(p.set(list[i], list[i + 1], list[i + 2]).addScalar(s * Math.max(list[i + 3] * 1.7, list[i + 4] * 1.3)));
  g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  const m = new THREE.Mesh(g, material());
  m.castShadow = m.receiveShadow = false;
  m.renderOrder = 2;
  return m;
}
