import * as THREE from 'three';

// Partículas sem custo de CPU: tudo calculado no shader a partir do tempo e de uma semente.
//  - brasas: sobem dos braseiros e tochas, tremem e apagam (brilham acima do branco: o bloom pega)
//  - poeira: grãos claros flutuando no ar em volta da câmera (dá profundidade às cenas escuras)
// Escrevem gInfo com alfa 0 (a mistura mantém o gInfo de baixo: grade e névoa intactas).

/** Relógio compartilhado pelos efeitos (o Renderer atualiza a cada quadro). */
export const FX_TIME = { value: 0 };

const FRAG_HEAD = /* glsl */ `
  precision highp float;
  layout(location = 0) out vec4 outColor;
  layout(location = 1) out vec4 gInfo;
  in float vA; in vec3 vC;
`;

function pointsMaterial(vertex: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms,
    vertexShader: vertex,
    fragmentShader: FRAG_HEAD + /* glsl */ `
      void main(){
        vec2 d = gl_PointCoord - 0.5;
        float r = dot(d, d) * 4.0;
        float a = exp(-r * 3.0) * vA;
        if (a < 0.003) discard;
        outColor = vec4(vC * a, a);
        gInfo = vec4(0.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/** Brasas subindo de cada ponto de fogo. */
export function buildEmbers(sources: THREE.Vector3[], time: { value: number }, perSource = 18): THREE.Points | null {
  if (!sources.length) return null;
  const n = sources.length * perSource;
  const base = new Float32Array(n * 3), seed = new Float32Array(n);
  sources.forEach((s, i) => {
    for (let k = 0; k < perSource; k++) {
      const j = i * perSource + k;
      base[j * 3] = s.x; base[j * 3 + 1] = s.y; base[j * 3 + 2] = s.z;
      seed[j] = Math.random();
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(base, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = pointsMaterial(/* glsl */ `
    in float aSeed;
    uniform float uTime;
    out float vA; out vec3 vC;
    void main(){
      float life = 1.6 + aSeed * 1.8;
      float t = fract((uTime + aSeed * 37.0) / life);
      float s2 = fract(aSeed * 91.7);
      vec3 p = position;
      p.y += t * (0.9 + s2 * 0.9);
      // espiral leve + vento
      p.x += sin(uTime * 2.3 + aSeed * 60.0) * 0.06 * t + (s2 - 0.5) * 0.18 * t + t * t * 0.12;
      p.z += cos(uTime * 1.9 + aSeed * 40.0) * 0.06 * t + (fract(aSeed * 13.3) - 0.5) * 0.18 * t;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float flick = 0.6 + 0.4 * sin(uTime * 23.0 + aSeed * 100.0);
      vA = smoothstep(0.0, 0.08, t) * (1.0 - t) * flick;
      vC = mix(vec3(4.0, 1.5, 0.35), vec3(2.2, 0.45, 0.08), t);
      gl_PointSize = (1.8 + s2 * 2.0) * (46.0 / max(1.0, -mv.z));
    }`, { uTime: time });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return pts;
}

/** Poeira/cinza flutuando numa caixa em volta do alvo da câmera. */
export function buildDust(time: { value: number }, center: { value: THREE.Vector3 }, color: { value: THREE.Color }, amount: { value: number }, n = 420): THREE.Points {
  const seed = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) seed[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const mat = pointsMaterial(/* glsl */ `
    uniform float uTime, uAmount;
    uniform vec3 uCenter, uColor;
    out float vA; out vec3 vC;
    const vec3 BOX = vec3(22.0, 3.2, 22.0);
    void main(){
      vec3 s = position;
      // deriva lenta, presa numa caixa que acompanha a câmera (dá a volta nas bordas)
      vec3 drift = vec3(uTime * (0.05 + s.y * 0.06), sin(uTime * 0.3 + s.x * 30.0) * 0.08, uTime * (0.03 + s.z * 0.04));
      vec3 p = fract(s + drift / BOX) * BOX - BOX * vec3(0.5, 0.0, 0.5);
      p.xz += uCenter.xz;
      p.x += sin(uTime * 0.7 + s.z * 50.0) * 0.15;
      p.y += 0.15;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      // some nas bordas da caixa e pisca devagar
      vec2 e = abs(p.xz - uCenter.xz) / (BOX.xz * 0.5);
      float edge = 1.0 - smoothstep(0.6, 1.0, max(e.x, e.y));
      vA = edge * (0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 0.8 + s.x * 80.0))) * uAmount;
      vC = uColor;
      gl_PointSize = (1.0 + fract(s.x * 17.0) * 1.5) * (26.0 / max(1.0, -mv.z));
    }`, { uTime: time, uCenter: center, uColor: color, uAmount: amount });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return pts;
}
