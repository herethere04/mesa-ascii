import * as THREE from 'three';
import { MAT } from './glyphs';
import { glow } from './materials';

// Fogo que envolve a lâmina (forte na Espada Solar, de leve na Língua Flamejante): uma folha só, que gira em volta da arma para encarar a câmera,
// com línguas que sobem do punho à ponta. Não faz sombra nem entra na grade.

/** Relógio da cena (Renderer.ts). */
export const flameU = { uTime: { value: 0 } };

let shared: THREE.PlaneGeometry | null = null;
/** Onde o fogo começa, quanto passa da ponta, largura para cada lado, força e as cores da borda ao miolo. */
const FIRES: Record<string, { from: number; over: number; width: number; force: number; colors: [string, string, string] }> = {
  sun_blade: { from: 0.1, over: 0.13, width: 0.18, force: 0.62, colors: ['#d8550c', '#ff9a24', '#ffd988'] },
  flame_tongue: { from: 0.1, over: 0.03, width: 0.085, force: 0.3, colors: ['#cc4008', '#f28628', '#ffbc60'] },
};

/** Fogo da arma `id`, cuja ponta fica em `top`; nada para as que não queimam. */
export function bladeFire(id: string, top: number): THREE.Mesh | null {
  const f = FIRES[id];
  if (!f) return null;
  if (!shared) { shared = new THREE.PlaneGeometry(2, 1); shared.translate(0, 0.5, 0); shared.userData.shared = true; }
  const m = glow('#ffffff', MAT.fire, 0.99);
  m.blending = THREE.AdditiveBlending; m.side = THREE.DoubleSide;
  const inner = m.onBeforeCompile, span = { value: new THREE.Vector3(f.from, top + f.over - f.from, f.width) };
  const colors = { value: f.colors.map((c) => new THREE.Color(c)) }, force = { value: f.force };
  m.onBeforeCompile = (sh, r) => {
    inner(sh, r);
    Object.assign(sh.uniforms, flameU, { uSpan: span, uFire: colors, uForce: force });
    sh.vertexShader = `varying vec2 vFire; varying float vSeed; uniform vec3 uSpan;\n${sh.vertexShader}`.replace('#include <project_vertex>', /* glsl */ `
      vec4 mvPosition = modelViewMatrix * vec4(0., uSpan.x + position.y * uSpan.y, 0., 1.);
      vec3 along = normalize((modelViewMatrix * vec4(0., 1., 0., 0.)).xyz), across = cross(along, normalize(mvPosition.xyz));
      // vista de ponta, a folha some em vez de virar um risco
      mvPosition.xyz += normalize(across + 1e-5) * position.x * uSpan.z * length(modelViewMatrix[0].xyz) * smoothstep(.05, .4, length(across));
      vFire = vec2(position.x, position.y); vSeed = fract(dot(modelMatrix[3].xz, vec2(.37, .61)));
      gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = `varying vec2 vFire; varying float vSeed; uniform float uTime, uForce; uniform vec3 uFire[3];\n${sh.fragmentShader}`.replace('#include <color_fragment>', /* glsl */ `{
      float t = uTime * 1.5 + vSeed * 40., y = vFire.y, x = vFire.x + (fbm(vec2(y * 3. - t * .9, t * .3)) - .47) * (.25 + .7 * y);
      // corpo colado à lâmina e línguas que se soltam para cima
      float lick = fbm(vec2(x * 4.5 + 7., y * 6. - t * 2.1)), edge = (.2 + .62 * lick) * smoothstep(0., .12, y) * (1.12 - .55 * y);
      float d = (1. - abs(x) / (edge + .001)) * smoothstep(1., .7, y + .35 * abs(x)) * (.25 + 1.5 * fbm(vec2(x * 7. - 3., y * 9. - t * 3.1)));
      float heat = clamp(d, 0., 1.);
      vec3 fire = mix(uFire[0], uFire[1], smoothstep(.1, .6, heat)); fire = mix(fire, uFire[2], smoothstep(.65, 1., heat));
      diffuseColor = vec4(fire, smoothstep(.02, .7, heat) * uForce);
    }`);
  };
  m.customProgramCacheKey = () => 'fogo-na-lamina';
  const o = new THREE.Mesh(shared, m);
  o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 3;
  return o;
}
