import * as THREE from 'three';
import type { GlyphAtlas } from './glyphs';

// Passe de pós-processamento que transforma a imagem 3D em caracteres.
// Para cada célula da grade de texto:
//  1. lê cor, normal, profundidade e material da cena
//  2. detecta contornos (profundidade/normal) e desenha / \ | _ na direção da borda
//  3. no miolo, escolhe um caractere da "rampa" do material pelo brilho
//  4. efeitos: vento na grama, ondas na água, fogo tremulando, chuva, grade de D&D

export function makeAsciiMaterial(atlas: GlyphAtlas) {
  const defines: Record<string, string> = { ...atlas.defines, ATLAS_COLS: atlas.cols.toFixed(1), ATLAS_ROWS: atlas.rows.toFixed(1) };
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    defines,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tColor: { value: null },
      tInfo: { value: null },
      tDepth: { value: null },
      tAtlas: { value: atlas.texture },
      tRamps: { value: atlas.ramps },
      uRes: { value: new THREE.Vector2(1, 1) },
      uCell: { value: new THREE.Vector2(8, 12) },
      uTime: { value: 0 },
      uRain: { value: 0 },
      uGrid: { value: 0.35 },
      uNear: { value: 0.1 },
      uFar: { value: 200 },
      uRaw: { value: 0 },
      uExposure: { value: 1.0 },
      uBgFill: { value: 0.16 },
      // névoa de guerra / luz: 0 desligado, 1 visão do jogador, 2 mapa de luz do mestre
      tVis: { value: null },
      uVisMode: { value: 0 },
      uMapSize: { value: new THREE.Vector2(1, 1) },
      uInvVP: { value: new THREE.Matrix4() },
    },
    vertexShader: /* glsl */ `
      out vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      in vec2 vUv;
      out vec4 outColor;
      uniform sampler2D tColor, tInfo, tDepth, tAtlas, tRamps, tVis;
      uniform vec2 uRes, uCell, uMapSize;
      uniform float uTime, uRain, uGrid, uNear, uFar, uRaw, uExposure, uBgFill, uVisMode;
      uniform mat4 uInvVP;

      // nível de visão/luz do quadrado do mapa sob esta célula (posição reconstruída pela profundidade)
      float visAt(vec2 uv){
        float z = texture(tDepth, uv).r;
        if (z > 0.99999) return -1.0;
        vec4 w = uInvVP * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
        vec2 p = floor(w.xz / w.w);
        if (p.x < 0.0 || p.y < 0.0 || p.x >= uMapSize.x || p.y >= uMapSize.y) return 0.0;
        return floor(texelFetch(tVis, ivec2(p), 0).r * 255.0 / 60.0 + 0.5);
      }

      float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float h31(vec3 p){ return h21(p.xy + p.z * 17.17); }

      vec3 tonemap(vec3 c){ c *= uExposure; c = (c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14); return pow(clamp(c,0.0,1.0), vec3(1.0/2.2)); }

      float linDepth(vec2 uv){ float z = texture(tDepth, uv).r * 2.0 - 1.0; return (2.0*uNear*uFar)/(uFar+uNear - z*(uFar-uNear)); }

      // jogador: 0 nunca visto (preto), 1 lembrança, 2 visão no escuro (cinza), 3 penumbra, 4 normal.
      // mestre: escuridão e penumbra marcadas de leve (vê tudo).
      vec3 applyVis(vec3 outc, vec2 uv){
        if (uVisMode < 0.5) return outc;
        float vl = visAt(uv);
        float g2 = dot(outc, vec3(0.299, 0.587, 0.114));
        if (uVisMode < 1.5) {
          if (vl > -0.5 && vl < 0.5) return vec3(0.0);
          if (vl > 0.5 && vl < 1.5) return vec3(g2) * vec3(0.55, 0.6, 0.75) * 0.32;
          if (vl > 1.5 && vl < 2.5) return vec3(g2) * vec3(0.85, 0.9, 1.0) * 0.85;
          if (vl > 2.5 && vl < 3.5) return mix(vec3(g2), outc, 0.6) * 0.72;
          return outc;
        }
        if (vl > -0.5 && vl < 0.5) return mix(vec3(g2), outc, 0.45) * vec3(0.72, 0.76, 0.9);
        if (vl > 0.5 && vl < 1.5) return mix(vec3(g2), outc, 0.75) * 0.9;
        return outc;
      }

      float glyphMask(float g, vec2 local){
        vec2 cellUv = vec2(mod(g, ATLAS_COLS), floor(g / ATLAS_COLS));
        vec2 uv = (cellUv + vec2(local.x, 1.0 - local.y)) / vec2(ATLAS_COLS, ATLAS_ROWS);
        return texture(tAtlas, uv).r;
      }

      float rampGlyph(float mat, float t){
        float len = texelFetch(tRamps, ivec2(0, int(mat)), 0).r * 255.0;
        if (len < 0.5) { len = texelFetch(tRamps, ivec2(0, 1), 0).r * 255.0; mat = 1.0; }
        float i = clamp(floor(t * len), 0.0, len - 1.0);
        return floor(texelFetch(tRamps, ivec2(int(i) + 1, int(mat)), 0).r * 255.0 + 0.5);
      }

      bool bit(float f, float b) { return mod(floor(f / b + 0.001), 2.0) > 0.5; }

      void main(){
        vec2 frag = gl_FragCoord.xy;
        vec2 cell = floor(frag / uCell);
        vec2 local = fract(frag / uCell);
        vec2 cuv = (cell + 0.5) * uCell / uRes;
        vec2 px = 1.0 / uRes;

        if (uRaw > 0.5) {
          // modo 3D: a mesma névoa e penumbra, por pixel
          vec3 rc = tonemap(texture(tColor, vUv).rgb);
          vec4 ri = texture(tInfo, vUv);
          if (bit(ri.b, 64.0)) {
            // chão: grade de 1,5 m (linhas finas, suavizadas) e as marcas de alcance/caminho/alvo
            vec2 d = min(ri.rg, 1.0 - ri.rg);
            vec2 fw = max(fwidth(d), vec2(1e-4));
            vec2 ln = 1.0 - smoothstep(fw * 0.6, fw * 1.8, d);
            float line = max(ln.x, ln.y) * (1.0 - smoothstep(0.06, 0.2, max(fw.x, fw.y)));
            float fr = ri.b;
            float reach = mod(floor(fr / 4.0), 2.0), hover = mod(floor(fr / 8.0), 2.0);
            float pathF = mod(floor(fr / 16.0), 2.0), target = mod(floor(fr / 32.0), 2.0);
            rc = mix(rc, rc * 0.7 + vec3(0.05, 0.16, 0.2), reach * 0.6);
            rc = mix(rc, vec3(0.95, 0.82, 0.4), pathF * 0.35);
            rc = mix(rc, vec3(1.0, 0.25, 0.2), target * 0.4);
            rc = mix(rc, rc + vec3(0.18, 0.15, 0.06), hover);
            vec3 gInk = hover > 0.5 ? vec3(1.0, 0.85, 0.35) : vec3(0.85, 0.82, 0.7);
            rc = mix(rc, gInk, line * clamp(uGrid * 0.9 + reach * 0.25 + hover * 0.6, 0.0, 1.0));
          }
          outColor = vec4(applyVis(rc, vUv), 1.0);
          return;
        }

        // cor média da célula
        vec2 q = uCell * 0.25 * px;
        vec3 col = (texture(tColor, cuv + vec2(-q.x,-q.y)).rgb + texture(tColor, cuv + vec2(q.x,-q.y)).rgb +
                    texture(tColor, cuv + vec2(-q.x, q.y)).rgb + texture(tColor, cuv + vec2(q.x, q.y)).rgb) * 0.25;
        vec4 info = texture(tInfo, cuv);
        float mat = floor(info.a + 0.5);
        vec3 tc = tonemap(col);
        float lum = dot(tc, vec3(0.299, 0.587, 0.114));

        // flags da grade: OR em 5 pontos da célula
        float flags = info.b;
        bool isGround = bit(flags, 64.0);
        bool isCreature = bit(flags, 128.0);
        // grade: a célula cruza uma linha se a posição dentro do quadrado "dá a volta" entre os cantos
        float gridLine = 0.0, gridCorner = 0.0;
        if (isGround) {
          vec2 hh = uCell * 0.5 * px;
          vec4 s1 = texture(tInfo, cuv + vec2(-hh.x, -hh.y)), s2 = texture(tInfo, cuv + vec2(hh.x, -hh.y));
          vec4 s3 = texture(tInfo, cuv + vec2(-hh.x, hh.y)), s4 = texture(tInfo, cuv + vec2(hh.x, hh.y));
          bool allG = bit(s1.b, 64.0) && bit(s2.b, 64.0) && bit(s3.b, 64.0) && bit(s4.b, 64.0);
          if (allG) {
            bool cx = max(max(s1.r, s2.r), max(s3.r, s4.r)) - min(min(s1.r, s2.r), min(s3.r, s4.r)) > 0.5;
            bool cz = max(max(s1.g, s2.g), max(s3.g, s4.g)) - min(min(s1.g, s2.g), min(s3.g, s4.g)) > 0.5;
            gridCorner = (cx && cz) ? 1.0 : 0.0;
            gridLine = (cx || cz) && !(cx && cz) ? 1.0 : 0.0;
          }
        }

        // ---- contornos
        float dC = linDepth(cuv);
        vec2 sx = vec2(uCell.x * px.x, 0.0), sy = vec2(0.0, uCell.y * px.y);
        float dL = linDepth(cuv - sx), dR = linDepth(cuv + sx), dD = linDepth(cuv - sy), dU = linDepth(cuv + sy);
        vec2 nC = info.xy;
        vec4 iL = texture(tInfo, cuv - sx), iR = texture(tInfo, cuv + sx), iD = texture(tInfo, cuv - sy), iU = texture(tInfo, cuv + sy);
        // vizinhos de chão guardam posição (não normal): ignora na detecção por normal
        vec2 nL = bit(iL.b, 64.0) ? nC : iL.xy, nR = bit(iR.b, 64.0) ? nC : iR.xy, nD = bit(iD.b, 64.0) ? nC : iD.xy, nU = bit(iU.b, 64.0) ? nC : iU.xy;
        bool nearCreature = bit(iL.b, 128.0) || bit(iR.b, 128.0) || bit(iD.b, 128.0) || bit(iU.b, 128.0);
        float gx = (dR - dL) / dC, gy = (dU - dD) / dC;
        float depthEdge = max(abs(gx), abs(gy));
        float maxNb = max(max(dL, dR), max(dD, dU));
        bool foreground = maxNb > dC * 1.06;
        vec2 ng = vec2(length(nR - nL), length(nU - nD));
        float normalEdge = max(ng.x, ng.y);
        float glyph = G_SPACE;
        bool edge = false;
        float edgeT = isCreature ? 0.07 : 0.12;
        if (!isGround && mat > 0.5 && mat != M_FIRE && ((depthEdge > edgeT && foreground) || normalEdge > (isCreature ? 0.75 : 0.9))) {
          vec2 g = depthEdge > 0.12 ? vec2(gx, gy) : vec2(nR.x - nL.x + nU.x - nD.x, nR.y - nL.y + nU.y - nD.y);
          float a = atan(g.y, g.x);                 // direção do gradiente
          float ang = mod(a + 3.14159265, 3.14159265); // 0..pi
          // borda é perpendicular ao gradiente
          if (ang < 0.3927 || ang > 2.7489) glyph = G_PIPE;
          else if (ang < 1.1781) glyph = G_BSLASH;
          else if (ang < 1.9635) glyph = G_UNDER;
          else glyph = G_SLASH;
          edge = true;
        }

        vec3 ink = tc;
        float t = clamp(pow(lum * 2.3, 0.75), 0.0, 1.0);
        float cellHash = h21(cell);

        if (!edge) {
          if (mat < 0.5) {
            glyph = G_SPACE;
          } else if (mat == M_GRASS) {
            // vento: ondas que atravessam a tela
            float wind = sin(cell.x * 0.16 + cell.y * 0.07 - uTime * 1.9) + 0.6 * sin(cell.x * 0.05 - cell.y * 0.11 + uTime * 0.7);
            float lean = wind + (cellHash - 0.5) * 1.4;
            float dens = t * 1.3 + (cellHash - 0.5) * 0.35;
            if (dens < 0.10) glyph = G_SPACE;
            else if (dens < 0.22) glyph = cellHash < 0.5 ? G_DOT : G_COMMA;
            else if (lean < -0.55) glyph = G_BSLASH;
            else if (lean < 0.45) glyph = cellHash < 0.15 ? G_QUOTE : G_PIPE;
            else glyph = G_SLASH;
            // florzinhas brancas
            float fl = h21(cell * 1.31 + 7.0);
            if (fl < 0.012 && t > 0.08) { glyph = fl < 0.006 ? G_STAR : G_O; ink = vec3(0.75, 0.8, 0.85) * (0.5 + t); }
            ink = mix(ink, ink * vec3(0.8, 1.15, 0.85), 0.5) * (0.62 + 0.36 * cellHash);
            // recorte escuro em volta das figuras: separa o personagem da grama
            if (nearCreature) glyph = G_SPACE;
          } else if (mat == M_WATER) {
            float w = sin(cell.x * 0.45 + cell.y * 0.9 - uTime * 2.2 + cellHash * 1.5);
            glyph = t < 0.05 ? G_SPACE : (w > 0.55 ? G_TILDE : (w > -0.2 ? G_DASH : G_SPACE));
            if (h21(cell + floor(uTime * 3.0)) < 0.01 && t > 0.1) glyph = G_STAR;
            ink = mix(ink, vec3(0.35, 0.6, 0.9), 0.35) * 1.3;
          } else if (mat == M_FIRE) {
            float flick = h31(vec3(cell, floor(uTime * 12.0)));
            glyph = rampGlyph(mat, clamp(t + (flick - 0.5) * 0.4, 0.0, 1.0));
            ink = tc * (1.1 + flick * 0.5);
          } else if (mat == M_FUR || mat == M_HAIR) {
            float lean = sin(cell.x * 0.7 + cell.y * 0.4) + (cellHash - 0.5) * 2.0;
            if (t < 0.08) glyph = G_SPACE;
            else if (t < 0.18) glyph = G_QUOTE;
            else glyph = lean < -0.4 ? G_BSLASH : (lean < 0.4 ? G_PIPE : G_SLASH);
          } else {
            glyph = rampGlyph(mat, t);
          }
        }

        // ---- grade de D&D, alcance, cursor
        float reach = mod(floor(flags / 4.0), 2.0);
        float hover = mod(floor(flags / 8.0), 2.0);
        float pathF = mod(floor(flags / 16.0), 2.0);
        float target = mod(floor(flags / 32.0), 2.0);
        vec3 gridInk = vec3(0.0);
        float gridA = 0.0;
        if (isGround) {
          if (reach > 0.5) { ink = mix(ink, vec3(0.35, 0.75, 0.85), 0.35); }
          if (pathF > 0.5) { glyph = (mod(cell.x + cell.y, 2.0) < 1.0) ? G_DOT : G_EQ; ink = vec3(0.95, 0.85, 0.45); }
          if (target > 0.5) { ink = mix(ink, vec3(1.0, 0.25, 0.2), 0.6); }
          // fora de combate: só os cantos (+), discretos. Em combate: linhas pontilhadas também.
          if (gridCorner > 0.5) { glyph = G_PLUS; gridInk = vec3(0.85, 0.82, 0.7); gridA = min(1.0, uGrid * 1.4 + reach * 0.3); }
          else if (gridLine > 0.5 && (uGrid > 0.4 || reach > 0.5) && mod(cell.x + cell.y, 2.0) < 1.0) { glyph = G_DOT; gridInk = vec3(0.8, 0.78, 0.68); gridA = uGrid * 0.8 + reach * 0.25; }
          if (hover > 0.5) { ink = mix(ink, vec3(1.0, 0.9, 0.5), 0.45); if (gridLine > 0.5 || gridCorner > 0.5) { gridInk = vec3(1.0, 0.85, 0.35); gridA = 1.0; } }
        }

        // ---- chuva: gotas surgindo nas superfícies + riscos caindo
        if (uRain > 0.0 && mat > 0.5) {
          float slot = floor(uTime * 7.0 + cellHash * 7.0);
          float drop = h31(vec3(cell, slot));
          if (drop < 0.018 * uRain) { glyph = drop < 0.006 * uRain ? G_O : G_DOT; ink = vec3(0.7, 0.8, 0.95) * (0.6 + lum); }
          float streak = fract((cell.y + cell.x * 0.45) / 31.0 + uTime * 2.6 + h21(vec2(floor(cell.x / 1.0 - cell.y * 0.45), 3.0)));
          if (h21(vec2(floor(cell.x - cell.y * 0.45), 9.0)) < 0.05 * uRain && streak < 0.05) { glyph = G_SLASH; ink = vec3(0.6, 0.7, 0.85); }
        }

        float m = glyphMask(glyph, local);
        // caracteres finos cobrem pouco da célula: a tinta precisa ser bem mais clara que a cena
        float il = max(dot(ink, vec3(0.299, 0.587, 0.114)), 0.001);
        vec3 inkC = clamp(ink * (2.0 + 0.9 / (0.25 + il * 4.0)), 0.0, 1.0);
        if (isCreature) {
          inkC = clamp(inkC * 1.3 + 0.05, 0.0, 1.0);
          if (edge) inkC = mix(inkC, vec3(1.0, 0.93, 0.8), 0.35); // contorno claro
        }
        vec3 bg = tc * uBgFill;
        vec3 outc = bg + inkC * m;
        if (gridA > 0.0) outc = mix(outc, gridInk * m + bg, clamp(gridA, 0.0, 1.0));
        // gradação dark fantasy: menos saturação, sombras frias, luzes quentes
        float gl = dot(outc, vec3(0.299, 0.587, 0.114));
        outc = mix(vec3(gl), outc, 0.8);
        outc *= mix(vec3(0.88, 0.94, 1.1), vec3(1.07, 1.0, 0.88), smoothstep(0.04, 0.45, gl));
        // ---- luz e visão
        outc = applyVis(outc, cuv);
        // vinheta
        vec2 v = vUv - 0.5;
        outc *= 1.0 - dot(v, v) * 1.25;
        outColor = vec4(outc, 1.0);
      }`,
  });
}
