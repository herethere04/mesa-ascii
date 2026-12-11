import * as THREE from 'three';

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

    this.comp = pass(/* glsl */ `
      uniform sampler2D tColor, tInfo, tDepth, tVis, tBloomA, tBloomB;
      uniform vec2 uRes, uMapSize;
      uniform float uTime, uRain, uGrid, uExposure, uVisMode, uBloom, uFlash, uDusk, uMist, uMistH;
      uniform vec3 uCamPos, uMistColor;
      uniform mat4 uInvVP;
      ${HASH}
      float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      float fbm3(vec2 p){ return vnoise(p) * 0.55 + vnoise(p * 2.07 + 5.3) * 0.3 + vnoise(p * 4.11 + 9.1) * 0.15; }

      // névoa rasteira: quanto do raio da câmera até o ponto passa abaixo da altura da névoa,
      // com fiapos que se arrastam devagar; acende perto das luzes (usa o brilho borrado)
      vec3 applyMist(vec3 c, vec4 wp, vec3 glow){
        if (uMist <= 0.0 || wp.w < 0.5) return c;
        vec3 P = wp.xyz;
        float dist = length(P - uCamPos);
        float below = uCamPos.y <= uMistH ? 1.0 : clamp((uMistH - P.y) / max(uCamPos.y - P.y, 1e-3), 0.0, 1.0);
        vec2 q = P.xz * 0.28;
        float n = fbm3(q + vec2(uTime * 0.045, uTime * 0.02));
        float n2 = fbm3(q * 1.9 - vec2(uTime * 0.03, -uTime * 0.05) + n);
        float wisps = smoothstep(0.45, 0.95, n * 0.6 + n2 * 0.5);
        float dens = uMist * (0.06 + 1.3 * wisps * wisps);
        float a = 1.0 - exp(-dist * below * dens);
        vec3 mc = uMistColor + glow * 0.5;
        return mix(c, mc, clamp(a, 0.0, 0.6));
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

      // jogador: 0 nunca visto (preto), 1 lembrança, 2 visão no escuro (cinza), 3 penumbra, 4 normal.
      // mestre: escuridão e penumbra marcadas de leve (vê tudo).
      // O nível de luz das regras manda: o que a ficha diz que se vê aparece, mesmo com a luz 3D fraca.
      vec3 visColor(vec3 c, float vl, float g2){
        if (uVisMode < 1.5) {
          if (vl < 0.5) return vec3(0.0);
          if (vl < 1.5) return vec3(liftT(g2, 0.12, 10.0)) * vec3(0.55, 0.6, 0.75) * 0.32;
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
        if (uVisMode < 0.5 || wp.w < 0.5) return c;
        float g2 = dot(c, vec3(0.299, 0.587, 0.114));
        vec2 q = wp.xz - 0.5;
        vec2 i = floor(q);
        vec2 f = smoothstep(0.22, 0.78, fract(q));
        vec3 a = visColor(c, levelAt(i), g2), b = visColor(c, levelAt(i + vec2(1.0, 0.0)), g2);
        vec3 d = visColor(c, levelAt(i + vec2(0.0, 1.0)), g2), e = visColor(c, levelAt(i + vec2(1.0, 1.0)), g2);
        return mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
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
        vec3 hdr = texture(tColor, vUv).rgb * uExposure * (1.0 + uFlash * 2.5);
        vec3 glow = texture(tBloomA, vUv).rgb * 0.55 + texture(tBloomB, vUv).rgb * 0.85;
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
        rc = mix(vec3(gl), rc, 0.86);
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
      uInvVP: { value: new THREE.Matrix4() },
    });
    this.u = this.comp.uniforms;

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
        col *= 1.0 - dot(v, v) * 0.75;
        float n = h21(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0) - 0.5;
        float l = dot(col, vec3(0.333));
        col += n * uGrain * smoothstep(0.0, 0.12, l) * (1.0 - l * 0.6);
        outColor = vec4(col, 1.0);
      }`, { tSrc: { value: this.ldr.texture }, uTexel: { value: new THREE.Vector2() }, uTime: { value: 0 }, uGrain: { value: 0.028 } });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.comp);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  setSize(w: number, h: number) {
    const hw = Math.max(1, Math.floor(w / 2)), hh = Math.max(1, Math.floor(h / 2));
    const qw = Math.max(1, Math.floor(w / 6)), qh = Math.max(1, Math.floor(h / 6));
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

  render(time: number) {
    this.bright.uniforms.uExposure.value = this.u.uExposure.value;
    // brilho: metade da resolução -> borrão -> sexto da resolução -> borrão largo
    this.draw(this.bright, this.bloomA);
    this.blurInto(this.bloomA, this.bloomB, this.bloomA, 1.0);
    this.blurInto(this.bloomA, this.bloomC, this.bloomD, 1.6);
    // segunda passada no borrão largo: arredonda o halo (com uma só, pontos muito fortes viram quadrados)
    this.blurInto(this.bloomD, this.bloomC, this.bloomD, 1.2);
    this.u.uTime.value = time;
    this.fxaa.uniforms.uTime.value = time;
    this.draw(this.comp, this.ldr);
    this.draw(this.fxaa, null);
  }

  dispose() {
    for (const t of [this.bloomA, this.bloomB, this.bloomC, this.bloomD, this.ldr]) t.dispose();
    for (const m of [this.bright, this.blur, this.comp, this.fxaa]) m.dispose();
  }
}
