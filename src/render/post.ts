import * as THREE from 'three';
import { INSIDE_GLSL, insideU } from './dentro';

// Acabamento da imagem 3D (substitui o antigo passe ASCII):
//  1. brilho (bloom): separa o que passa do branco (fogo, magia, olhos) e borra em duas escalas
//  2. composição: tonemap ACES, grade de D&D e marcas no chão (pelo gInfo), chuva, gradação
//     dark fantasy e névoa de guerra (posição reconstruída pela profundidade, bordas suaves)
//  3. FXAA (antisserrilhado) + vinheta + granulação leve, direto na tela
// Sem MSAA: a média de amostras estragaria as flags do gInfo (bits do chão, alcance, alvo).

const VERT = /* glsl */ `
  out vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const HASH = /* glsl */ `
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }`;

function pass(frag: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: VERT,
    fragmentShader: `precision highp float;\nin vec2 vUv;\nout vec4 outColor;\n${frag}`,
  });
}

export class PostFX {
  private quad: THREE.Mesh;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private bloomA: THREE.WebGLRenderTarget;
  private bloomB: THREE.WebGLRenderTarget;
  private bloomC: THREE.WebGLRenderTarget;
  private bloomD: THREE.WebGLRenderTarget;
  private atmosphere: THREE.ShaderMaterial;
  private lightField: THREE.WebGLRenderTarget;
  private ldr: THREE.WebGLRenderTarget;
  private bright: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private comp: THREE.ShaderMaterial;
  private fxaa: THREE.ShaderMaterial;
  /** Uniformes da composição (névoa, grade, chuva, exposição...). */
  readonly u: Record<string, THREE.IUniform>;

  constructor(private gl: THREE.WebGLRenderer, src: THREE.WebGLRenderTarget) {
    const opt = { type: THREE.HalfFloatType, depthBuffer: false } as const;
    this.bloomA = new THREE.WebGLRenderTarget(4, 4, opt);
    this.bloomB = new THREE.WebGLRenderTarget(4, 4, opt);
    this.bloomC = new THREE.WebGLRenderTarget(4, 4, opt);
    this.bloomD = new THREE.WebGLRenderTarget(4, 4, opt);
    this.ldr = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });

    this.bright = pass(/* glsl */ `
      uniform sampler2D tColor; uniform vec2 uTexel; uniform float uExposure, uThreshold;
      void main(){
        vec2 o = uTexel * 0.5;
        vec3 c = (texture(tColor, vUv + vec2(-o.x,-o.y)).rgb + texture(tColor, vUv + vec2(o.x,-o.y)).rgb +
                  texture(tColor, vUv + vec2(-o.x, o.y)).rgb + texture(tColor, vUv + vec2(o.x, o.y)).rgb) * 0.25 * uExposure;
        float l = max(c.r, max(c.g, c.b));
        float k = smoothstep(uThreshold, uThreshold + 0.7, l);
        outColor = vec4(min(c * k, vec3(12.0)), 1.0);
      }`, { tColor: { value: src.textures[0] }, uTexel: { value: new THREE.Vector2() }, uExposure: { value: 1 }, uThreshold: { value: 0.9 } });

    this.blur = pass(/* glsl */ `
      uniform sampler2D tSrc; uniform vec2 uDir;
      void main(){
        vec3 s = texture(tSrc, vUv).rgb * 0.2270270270;
        s += (texture(tSrc, vUv + uDir * 1.3846153846).rgb + texture(tSrc, vUv - uDir * 1.3846153846).rgb) * 0.3162162162;
        s += (texture(tSrc, vUv + uDir * 3.2307692308).rgb + texture(tSrc, vUv - uDir * 3.2307692308).rgb) * 0.0702702703;
        outColor = vec4(s, 1.0);
      }`, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });

    // Meia resolução. O mesmo mapa de sombras que ilumina o chão determina
    // onde o sol atravessa a névoa. A oclusão usa distâncias em unidades do mapa.
    this.lightField = new THREE.WebGLRenderTarget(4, 4, opt);
    this.atmosphere = pass(/* glsl */ `
      uniform sampler2D tDepth;
      uniform highp sampler2DShadow tShadow;
      uniform mat4 uInvVP, uShadow;
      uniform vec3 uCamPos;
      uniform vec2 uRes;
      uniform float uFocal, uShafts, uTime;
      uniform vec4 uFires[4];
      uniform vec3 uLightDir;
      uniform sampler2D tWeather;
      vec3 at(vec2 uv) {
        // em meia resolução o ponto cai na divisa de dois pixels: sem ir ao centro de um deles, saem riscos no chão
        vec2 size = vec2(textureSize(tDepth, 0)); uv = (min(floor(uv * size + 0.01), size - 1.) + 0.5) / size;
        float z = texture(tDepth, uv).r;
        vec4 p = uInvVP * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
        return p.xyz / p.w;
      }
      void main(){
        vec3 p = at(vUv), eye = uCamPos - p;
        float dist = max(0.01, length(eye));
        vec3 n = normalize(cross(dFdx(p), dFdy(p)) + vec3(0., 1e-10, 0.));
        if (dist > 150.) { outColor = vec4(1., 0., 0., dist); return; }
        float noise = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
        float angle = 6.283185 * noise;
        vec2 dir = vec2(cos(angle), sin(angle));
        float radius = clamp(0.20 * uRes.y * uFocal / dist, 3., 52.);
        float occ = 0.;
        for (int i=0; i<12; ++i) {
          float r = (float(i)+0.5)/12.;
          vec3 delta = at(vUv + dir * (1.4 + radius*r*r) / uRes) - p;
          float d = max(length(delta), 0.001);
          occ += max(dot(n,delta)/d - 0.12, 0.) * (1. - smoothstep(0.05, 0.52, d));
          dir = mat2(-0.73737,0.67549,-0.67549,-0.73737) * dir;
        }
        float scatter = 0.;
        if (uShafts > 0.) {
          float len = min(dist, 7.);
          vec3 end = eye * (len / dist);
          vec3 origin = (uShadow * vec4(p,1.)).xyz;
          vec3 stepShadow = mat3(uShadow) * end;
          for (int i=0; i<10; ++i) {
            float t = (float(i) + noise) * 0.1;
            vec3 coord = origin + t * stepShadow;
            float density = max(0., 1. - (p.y + t * end.y) * 0.19);
            scatter += texture(tShadow, coord) * density;
          }
          // A névoa retroiluminada fica mais intensa ao olhar contra o sol.
          float facing = max(0.,dot(-eye/dist,uLightDir));
          float cloud = texture(tWeather,(p.xz+0.5*end.xz)*0.065+uTime*vec2(.004,-.006)).r;
          scatter *= len * 0.0142857 * (0.54+1.12*cloud) * (0.86+1.42*facing*facing);
        }
        // Integra um halo suave no trecho de ar entre a câmera e a superfície.
        // Oclusores interrompem o halo antes de chegar ao centro do fogo.
        float amber=0.;
        vec3 ray=eye/dist;
        for(int i=0;i<4;i++) {
          vec4 fire=uFires[i];
          if(fire.w<=0.) continue;
          vec3 v=fire.xyz-p;
          float along=dot(v,ray);
          vec3 sep=v-ray*clamp(along,0.,dist);
          float r2=dot(sep,sep);
          amber+=fire.w*smoothstep(-.33,.48,along)*max(0.,1.-r2*.27)/(1.+4.1*r2);
        }
        outColor = vec4(max(0.39, 1. - occ * 0.205), scatter, amber, dist);
      }`, {
        tDepth: { value: src.depthTexture }, tShadow: { value: null },
        uFires: { value:Array.from({ length:4 },()=>new THREE.Vector4(0,0,0,0)) },
        uShadow: { value: new THREE.Matrix4() }, uFocal: { value: 1 },
      });
    this.comp = pass(/* glsl */ `
      uniform sampler2D tColor, tInfo, tDepth, tVis, tBloomA, tBloomB;
      uniform vec2 uRes, uMapSize;
      uniform sampler2D tField, tWeather;
      ${INSIDE_GLSL}
      float home; // 1 = cômodo à mostra: sem névoa nem facho de sol
      uniform vec3 uSun;
      uniform float uShafts;
      uniform float uTime, uRain, uGrid, uExposure, uVisMode, uBloom, uFlash, uDusk, uMist, uMistH;
      uniform vec3 uCamPos, uMistColor;
      // personagem dono da visão (x, z no mundo) e o raio da visão clara da ficha em quadrados (0 = desligado)
      uniform vec3 uEye;
      uniform mat4 uInvVP;
      ${HASH}
      // O ruído fractal periódico já vem calculado com FastNoise Lite.
      float vapor(vec2 p){ return texture(tWeather,p*0.154).r; }

      // névoa rasteira: quanto do raio da câmera até o ponto passa abaixo da altura da névoa,
      // com fiapos que se arrastam devagar; acende perto das luzes (usa o brilho borrado)
      vec3 applyMist(vec3 c, vec4 wp, vec3 glow){
        if (uMist <= 0.0 || wp.w < 0.5) return c;
        vec3 P = wp.xyz;
        float dist = length(P - uCamPos);
        float below = uCamPos.y <= uMistH ? 1.0 : clamp((uMistH - P.y) / max(uCamPos.y - P.y, 1e-3), 0.0, 1.0);
        vec2 q = P.xz * 0.28;
        float n = vapor(q + vec2(uTime * 0.045, uTime * 0.02));
        float n2 = vapor(q * 1.9 - vec2(uTime * 0.03, -uTime * 0.05) + n);
        float wisps = smoothstep(0.44, 0.90, n * 0.6 + n2 * 0.5);
        float dens = uMist * (0.06 + 1.3 * wisps * wisps);
        float a = 1.0 - exp(-dist * below * dens);
        vec3 mc = uMistColor + glow * 0.5;
        return mix(c, mc, clamp(a, 0.0, 0.6) * (1.0 - home));
      }

      vec3 aces(vec3 c){ c = (c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14); return clamp(c, 0.0, 1.0); }
      bool bit(float f, float b) { return mod(floor(f / b + 0.001), 2.0) > 0.5; }

      // posição no mundo do pixel (pela profundidade); w = 0 no fundo vazio
      vec4 worldAt(vec2 uv){
        float z = texture(tDepth, uv).r;
        if (z > 0.99999) return vec4(0.0);
        vec4 w = uInvVP * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
        return vec4(w.xyz / w.w, 1.0);
      }

      float levelAt(vec2 cell){
        if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= uMapSize.x || cell.y >= uMapSize.y) return 0.0;
        return floor(texelFetch(tVis, ivec2(cell), 0).r * 255.0 / 60.0 + 0.5);
      }

      // clareia as sombras sem achatar: o brilho vira max(L, s·(1 − e^(−kL))) (inclinação s·k no preto,
      // sempre crescente); a cor é escalada na mesma proporção, então a textura continua
      float liftT(float L, float s, float k){ return max(L, s * (1.0 - exp(-L * k))); }
      vec3 liftC(vec3 c, float L, float s, float k){ return c * (liftT(L, s, k) / max(L, 1e-4)); }

      // jogador: 0 fora de visão (preto), 2 visão no escuro (cinza), 3 penumbra, 4 normal.
      // mestre: escuridão e penumbra marcadas de leve (vê tudo).
      // O nível de luz das regras manda: o que a ficha diz que se vê aparece, mesmo com a luz 3D fraca.
      vec3 visColor(vec3 c, float vl, float g2){
        if (uVisMode < 1.5) {
          if (vl < 0.5) return vec3(0.0);
          // cidade fora da vista: o casario de memória, escuro e azulado, sem ninguém
          if (vl < 1.5) return vec3(g2 * 0.34) * vec3(0.62, 0.78, 1.12);
          // visão no escuro: enxerga a escuridão em tons de cinza até o alcance dela
          if (vl < 2.5) return vec3(liftT(g2, 0.26, 12.0)) * vec3(0.78, 0.84, 1.0);
          if (vl < 3.5) return liftC(mix(vec3(g2), c, 0.6), g2, 0.16, 12.0) * 0.8;
          return liftC(c, g2, 0.2, 15.0);
        }
        if (vl < 0.5) return liftC(mix(vec3(g2), c, 0.45) * vec3(0.72, 0.76, 0.9), g2, 0.15, 12.0);
        if (vl < 1.5) return liftC(mix(vec3(g2), c, 0.75) * 0.9, g2, 0.17, 13.0);
        return liftC(c, g2, 0.18, 14.0);
      }

      // névoa com bordas suaves: mistura os 4 quadrados vizinhos perto das divisas
      vec3 applyVis(vec3 c, vec4 wp){
        if (uVisMode > 0.5 && uVisMode < 1.5 && (wp.w < 0.5 || levelAt(floor(wp.xz)) < 0.5)) return vec3(0.0);
        if (uVisMode < 0.5 || wp.w < 0.5) return c;
        float g2 = dot(c, vec3(0.299, 0.587, 0.114));
        vec2 q = wp.xz - 0.5;
        vec2 i = floor(q);
        vec2 f = smoothstep(0.22, 0.78, fract(q));
        vec4 lv = vec4(levelAt(i), levelAt(i + vec2(1.0, 0.0)), levelAt(i + vec2(0.0, 1.0)), levelAt(i + vec2(1.0, 1.0)));
        vec3 a = visColor(c, lv.x, g2), b = visColor(c, lv.y, g2);
        vec3 d = visColor(c, lv.z, g2), e = visColor(c, lv.w, g2);
        vec3 near = mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
        // visão clara da ficha: um círculo em volta do personagem; fora dele, no máximo penumbra,
        // escurecendo com a distância (borda suave de ~1 quadrado)
        if (uVisMode > 1.5 || uEye.z <= 0.0) return near;
        float de = length(wp.xz - uEye.xy);
        float far = smoothstep(uEye.z - 0.5, uEye.z + 1.0, de);
        if (far <= 0.0) return near;
        lv = min(lv, vec4(3.0));
        a = visColor(c, lv.x, g2); b = visColor(c, lv.y, g2);
        d = visColor(c, lv.z, g2); e = visColor(c, lv.w, g2);
        float dark = mix(0.6, 0.3, clamp((de - uEye.z) / max(uEye.z, 4.0), 0.0, 1.0));
        vec3 dim = mix(mix(a, b, f.x), mix(d, e, f.x), f.y) * dark;
        return mix(near, dim, far);
      }

      // chuva: riscos finos em três camadas (perto = maiores e mais rápidos)
      float rainLayer(vec2 uv, float scale, float speed, float seed){
        vec2 p = vec2(uv.x * uRes.x / uRes.y, uv.y) * scale;
        p.x += p.y * 0.18;
        float col = floor(p.x);
        float h = h21(vec2(col, seed));
        if (h > 0.55) return 0.0;
        float y = fract(p.y * 0.11 + uTime * speed * (0.8 + h * 0.5) + h * 7.0);
        float len = 0.16;
        float tail = y < len ? (1.0 - y / len) : 0.0;
        float px = abs(fract(p.x) - 0.5 - (h - 0.27) * 0.5) * uRes.y / scale;
        return tail * smoothstep(1.1, 0.2, px);
      }

      void main(){
        vec4 ri = texture(tInfo, vUv);
        vec4 wp = worldAt(vUv);
        home = wp.w < 0.5 ? 0. : insideAt(wp.xyz + normalize(uCamPos - wp.xyz) * .08).y;
        vec3 hdr = texture(tColor, vUv).rgb * uExposure * (1.0 + uFlash * 2.5);
        vec3 glow = texture(tBloomA, vUv).rgb * 0.55 + texture(tBloomB, vUv).rgb * 0.85;
        if (wp.w > 0.5) {
          // Reconstrução bilateral: o chão não empresta sombra ao contorno da figura.
          vec2 uv = vUv * vec2(textureSize(tField, 0)) - 0.5;
          vec2 f = fract(uv);
          float dist = length(wp.xyz - uCamPos);
          vec3 field = vec3(0.025, 0.0, 0.0);
          float weights = 0.025;
          for (int i=0; i<4; ++i) {
            vec2 offset = vec2(i%2, i/2);
            vec4 tap = texture(tField, (floor(uv)+offset+0.5) / vec2(textureSize(tField,0)));
            vec2 w = mix(1.0-f, f, offset);
            float slope = (tap.a - dist) / (0.045 + 0.006 * dist);
            float weight = w.x * w.y / (1. + slope*slope);
            field += weight * tap.rgb;
            weights += weight;
          }
          field /= weights;
          hdr *= mix(field.r, 1., smoothstep(0.5,1.2,max(hdr.r,max(hdr.g,hdr.b))));
          hdr += vec3(1.,0.38,0.095) * field.b * (0.16+0.16*uMist);
          hdr += uSun * uShafts * (1. - home) * field.g * (0.38 + 0.62 * smoothstep(3., 18., dist));
        }
        hdr += glow * uBloom;
        vec3 rc = aces(hdr);
        rc = applyMist(rc, wp, aces(glow * 1.5) * (1.0 + uFlash * 3.0));

        if (bit(ri.b, 64.0)) {
          // chão: grade de 1,5 m (linhas finas, suavizadas) e as marcas de alcance/caminho/alvo
          vec2 d = min(ri.rg, 1.0 - ri.rg);
          vec2 fw = max(fwidth(d), vec2(1e-4));
          vec2 ln = 1.0 - smoothstep(fw * 0.6, fw * 1.8, d);
          float line = max(ln.x, ln.y) * (1.0 - smoothstep(0.06, 0.2, max(fw.x, fw.y)));
          float fr = ri.b;
          float reach = mod(floor(fr / 4.0), 2.0), hover = mod(floor(fr / 8.0), 2.0);
          float pathF = mod(floor(fr / 16.0), 2.0), target = mod(floor(fr / 32.0), 2.0);
          // borda interna dos quadrados marcados (brilho junto à linha)
          float inner = 1.0 - smoothstep(0.0, 0.12, min(d.x, d.y));
          rc = mix(rc, rc * 0.75 + vec3(0.04, 0.13, 0.17), reach * 0.55);
          rc += vec3(0.10, 0.30, 0.36) * reach * inner * 0.35;
          rc = mix(rc, vec3(0.95, 0.80, 0.42), pathF * (0.28 + inner * 0.35));
          rc = mix(rc, vec3(1.0, 0.22, 0.16), target * (0.32 + inner * 0.4));
          rc = mix(rc, rc + vec3(0.09, 0.075, 0.03), hover);
          rc += vec3(0.45, 0.36, 0.12) * hover * inner * 0.4;
          vec3 gInk = hover > 0.5 ? vec3(1.0, 0.85, 0.35) : vec3(0.72, 0.70, 0.62);
          // linhas comuns acompanham a luz do lugar: no escuro ficam discretas
          float sceneL = dot(rc, vec3(0.299, 0.587, 0.114));
          float lit = smoothstep(0.0, 0.22, sceneL);
          float gA = uGrid * (0.3 + 0.7 * lit);
          if (hover < 0.5) gInk *= 0.4 + 0.6 * lit;
          rc = mix(rc, gInk, line * clamp(gA + reach * 0.25 + hover * 0.6, 0.0, 1.0));
        }

        // gradação dark fantasy: menos saturação, sombras frias, luzes quentes, contraste suave
        float gl = dot(rc, vec3(0.299, 0.587, 0.114));
        rc = mix(vec3(gl), rc, 0.94);
        rc *= mix(vec3(0.90, 0.95, 1.08), vec3(1.06, 1.0, 0.9), smoothstep(0.03, 0.5, gl));
        rc = mix(rc, rc * vec3(1.08, 0.92, 0.86), uDusk * 0.5);
        rc = rc * rc * (3.0 - 2.0 * rc) * 0.35 + rc * 0.65;

        if (uRain > 0.0) {
          // respingos no chão (anéis que se abrem) + riscos no ar
          if (bit(ri.b, 64.0) && wp.w > 0.5) {
            vec2 g = wp.xz * 2.5;
            vec2 ci = floor(g);
            float hh = h21(ci + 3.1);
            float ph = fract(uTime * 1.6 + hh);
            float k = floor(uTime * 1.6 + hh);
            vec2 ctr = ci + 0.3 + vec2(h21(ci + 7.7 + k), h21(ci + 1.9 + k)) * 0.4;
            float r = length(g - ctr);
            float on = step(h21(ci + k * 0.37), 0.45);
            float ring = smoothstep(0.022, 0.0, abs(r - ph * 0.18)) * (1.0 - ph) * (1.0 - ph) * on;
            rc += vec3(0.55, 0.62, 0.72) * ring * 0.16 * uRain;
          }
          float rr = rainLayer(vUv, 34.0, 1.9, 1.0) * 0.55 + rainLayer(vUv, 60.0, 1.5, 2.0) * 0.35 + rainLayer(vUv, 110.0, 1.15, 3.0) * 0.22;
          rc = mix(rc, vec3(0.62, 0.68, 0.78), clamp(rr, 0.0, 1.0) * 0.32 * uRain);
          rc *= 1.0 - 0.06 * uRain;
        }

        rc = applyVis(rc, wp);
        // luz de magias e chamas: o brilho volta colorido depois do filtro de visão (no escuro vê-se a chama),
        // só onde o personagem enxerga alguma coisa (nunca visto continua preto)
        if (uVisMode > 0.5 && uVisMode < 1.5) {
          // só na visão no escuro e na penumbra (onde o filtro tira a cor); na luz normal o brilho já está lá
          float lv = wp.w < 0.5 ? 0.0 : levelAt(floor(wp.xz));
          float seen = step(1.5, lv) * step(lv, 3.5);
          rc += aces(glow * uBloom * 0.9) * 0.45 * seen;
        }
        // gama sRGB aqui: o FXAA e a granulação trabalham na imagem final
        rc = pow(max(rc, 0.0), vec3(1.0 / 2.2));
        outColor = vec4(rc, dot(rc, vec3(0.299, 0.587, 0.114)));
      }`, {
      tColor: { value: src.textures[0] },
      tInfo: { value: src.textures[1] },
      tField: { value: this.lightField.texture },
      tWeather: { value: null },
      uLightDir: { value: new THREE.Vector3() },
      uSun: { value: new THREE.Color() },
      ...insideU,
      uShafts: { value: 0 },
      tDepth: { value: src.depthTexture },
      tVis: { value: null },
      tBloomA: { value: this.bloomA.texture },
      tBloomB: { value: this.bloomD.texture },
      uRes: { value: new THREE.Vector2(1, 1) },
      uMapSize: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uRain: { value: 0 },
      uGrid: { value: 0.3 },
      uExposure: { value: 1 },
      uVisMode: { value: 0 },
      uBloom: { value: 0.9 },
      uFlash: { value: 0 },
      uDusk: { value: 0 },
      uMist: { value: 0 },
      uMistH: { value: 0.45 },
      uMistColor: { value: new THREE.Vector3(0.1, 0.11, 0.13) },
      uCamPos: { value: new THREE.Vector3() },
      uEye: { value: new THREE.Vector3() },
      uInvVP: { value: new THREE.Matrix4() },
    });
    this.u = this.comp.uniforms;
    for (const k of ['uInvVP', 'uCamPos', 'uRes', 'uShafts', 'uLightDir', 'tWeather', 'uTime']) this.atmosphere.uniforms[k] = this.u[k];

    // FXAA (versão compacta do algoritmo de Timothy Lottes) + vinheta + granulação
    this.fxaa = pass(/* glsl */ `
      uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uTime, uGrain;
      ${HASH}
      void main(){
        vec2 t = uTexel;
        float lNW = texture(tSrc, vUv + vec2(-t.x,  t.y)).a, lNE = texture(tSrc, vUv + vec2(t.x,  t.y)).a;
        float lSW = texture(tSrc, vUv + vec2(-t.x, -t.y)).a, lSE = texture(tSrc, vUv + vec2(t.x, -t.y)).a;
        vec4 cM = texture(tSrc, vUv);
        float lM = cM.a;
        float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
        float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        vec3 col = cM.rgb;
        if (lMax - lMin > max(0.0312, lMax * 0.125)) {
          vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
          float red = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
          float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
          dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * t;
          vec3 a = 0.5 * (texture(tSrc, vUv + dir * (1.0/3.0 - 0.5)).rgb + texture(tSrc, vUv + dir * (2.0/3.0 - 0.5)).rgb);
          vec3 b = a * 0.5 + 0.25 * (texture(tSrc, vUv - dir * 0.5).rgb + texture(tSrc, vUv + dir * 0.5).rgb);
          float lB = dot(b, vec3(0.299, 0.587, 0.114));
          col = (lB < lMin || lB > lMax) ? a : b;
        }
        vec2 v = vUv - 0.5;
        col *= 1.0 - dot(v, v) * 0.54;
        float n = h21(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0) - 0.5;
        float l = dot(col, vec3(0.333));
        col += n * uGrain * smoothstep(0.0, 0.12, l) * (1.0 - l * 0.6);
        outColor = vec4(col, 1.0);
      }`, { tSrc: { value: this.ldr.texture }, uTexel: { value: new THREE.Vector2() }, uTime: { value: 0 }, uGrain: { value: 0.014 } });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.comp);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  setSize(w: number, h: number) {
    const hw = Math.max(1, Math.floor(w / 2)), hh = Math.max(1, Math.floor(h / 2));
    const qw = Math.max(1, Math.floor(w / 6)), qh = Math.max(1, Math.floor(h / 6));
    this.lightField.setSize(hw, hh);
    this.bloomA.setSize(hw, hh);
    this.bloomB.setSize(hw, hh);
    this.bloomC.setSize(qw, qh);
    this.bloomD.setSize(qw, qh);
    this.ldr.setSize(w, h);
    (this.bright.uniforms.uTexel.value as THREE.Vector2).set(1 / w, 1 / h);
    (this.fxaa.uniforms.uTexel.value as THREE.Vector2).set(1 / w, 1 / h);
    (this.u.uRes.value as THREE.Vector2).set(w, h);
  }

  private draw(m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.gl.setRenderTarget(target);
    this.gl.render(this.scene, this.cam);
  }

  private blurInto(src: THREE.WebGLRenderTarget, tmp: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget, radius: number) {
    const d = this.blur.uniforms.uDir.value as THREE.Vector2;
    this.blur.uniforms.tSrc.value = src.texture;
    d.set(radius / tmp.width, 0);
    this.draw(this.blur, tmp);
    this.blur.uniforms.tSrc.value = tmp.texture;
    d.set(0, radius / dst.height);
    this.draw(this.blur, dst);
  }

  private firePos = new THREE.Vector3();
  private priority = new Float32Array(4);
  setFires(sources: { l: THREE.PointLight; base: number }[], center: THREE.Vector3) {
    const slots = this.atmosphere.uniforms.uFires.value as THREE.Vector4[];
    this.priority.fill(0);
    for (const slot of slots) slot.w=0;
    for (const {l,base} of sources) {
      if (!l.userData.prop || base<=0) continue;
      const p=this.firePos.setFromMatrixPosition(l.matrixWorld);
      const score=base/(1+p.distanceToSquared(center));
      let low=0;
      for (let j=1;j<4;j++) if(this.priority[j]<this.priority[low]) low=j;
      if (score<=this.priority[low]) continue;
      slots[low].set(p.x,p.y,p.z,l.intensity*0.18);
      this.priority[low]=score;
    }
  }

  /** Compila as passadas do acabamento, cada uma para o alvo em que desenha (o programa depende dele). */
  compile() {
    const prev = this.gl.getRenderTarget();
    const passes: [THREE.ShaderMaterial, THREE.WebGLRenderTarget | null][] = [
      [this.atmosphere, this.lightField], [this.bright, this.bloomA], [this.blur, this.bloomB], [this.comp, this.ldr], [this.fxaa, null],
    ];
    for (const [m, t] of passes) {
      this.quad.material = m;
      this.gl.setRenderTarget(t);
      this.gl.compile(this.scene, this.cam);
    }
    this.quad.material = this.comp;
    this.gl.setRenderTarget(prev);
  }

  render(time: number, shadow: THREE.DirectionalLightShadow, focal: number) {
    this.u.uTime.value = time;
    const atm = this.atmosphere.uniforms;
    atm.tShadow.value = shadow.map?.depthTexture;
    atm.uShadow.value = shadow.matrix;
    atm.uFocal.value = focal;
    this.draw(this.atmosphere, this.lightField);
    this.bright.uniforms.uExposure.value = this.u.uExposure.value;
    // brilho: metade da resolução -> borrão -> sexto da resolução -> borrão largo
    this.draw(this.bright, this.bloomA);
    this.blurInto(this.bloomA, this.bloomB, this.bloomA, 1.0);
    this.blurInto(this.bloomA, this.bloomC, this.bloomD, 1.6);
    // segunda passada no borrão largo: arredonda o halo (com uma só, pontos muito fortes viram quadrados)
    this.blurInto(this.bloomD, this.bloomC, this.bloomD, 1.2);
    this.fxaa.uniforms.uTime.value = time;
    this.draw(this.comp, this.ldr);
    this.draw(this.fxaa, null);
  }

  dispose() {
    this.quad.geometry.dispose();
    for (const t of [this.bloomA, this.bloomB, this.bloomC, this.bloomD, this.lightField, this.ldr]) t.dispose();
    for (const m of [this.bright, this.blur, this.comp, this.atmosphere, this.fxaa]) m.dispose();
  }
}
