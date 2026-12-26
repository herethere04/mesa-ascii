import * as THREE from 'three';
import { MAT } from '../glyphs';
import { inside } from '../dentro';
import { withReliefLights, ZONE_GLSL, type GroundUniforms } from '../materials';
import { reliefGLSL, reliefU, TOWN_RELIEF, trackRelief } from '../relief';
import { heightLayer, runWorker } from '../textures';

// Um material só para toda a cidade. Duas pilhas de texturas (cor e relevo), a mesma conta de luz do
// resto do jogo, e a abertura das construções feita no próprio vértice: `tHouses` diz, para cada
// construção, qual andar está à mostra; as paredes daquele andar baixam até a altura de corte e o
// telhado se desfaz. Nenhuma malha precisa ser refeita para abrir ou fechar uma casa.

const FILES = { ...import.meta.glob('../../assets/casas/*.jpg', { eager: true, query: '?url', import: 'default' }), ...import.meta.glob(['../../assets/tex/dark_wooden_planks_*.jpg', '../../assets/tex/monastery_stone_floor_*.jpg'], { eager: true, query: '?url', import: 'default' }) } as Record<string, string>;
const url = (n: string) => Object.entries(FILES).find(([k]) => k.endsWith(`/${n}.jpg`))![1];
/** Mesma ordem de `TEX` (mesh.ts). */
const LAYERS = ['white_rough_plaster', 'weathered_planks', 'castle_wall_slates', 'roof_slates_02', 'roof_slates_03', 'reed_roof_03', 'rustic_stone_wall', 'roof_09', 'dark_wooden_planks', 'monastery_stone_floor',
  // só o chão da rua (materials.ts)
  'cobblestone_floor_08', 'brown_mud_03', 'stony_dirt_path', 'forrest_ground_01'];
/** Arquivos que também servem à masmorra (relevo na outra convenção). */
const SHARED = new Set(['dark_wooden_planks', 'monastery_stone_floor']);
/** Voltas da textura por quadrado e força do relevo. */
const SCALE = [0.5, 0.55, 0.42, 0.46, 0.42, 0.42, 0.3, 0.42, 0.5, 0.42, 0.6, 0.44, 0.44, 0.44];
const BUMP = [0.9, 1.1, 1.5, 1.3, 1.2, 1.5, 1.6, 1.5, 1, 1.2, 1.5, 1.4, 1.4, 1];

export interface TownUniforms {
  tTownC: { value: THREE.DataArrayTexture }; tTownN: { value: THREE.DataArrayTexture };
  /** 4 linhas por construção: [piso à mostra, fatia, topo do andar, aberta], [corte sul, leste, norte, oeste],
   *  [desvio x, desvio z na grade, corte das divisórias, beiral que some], [quanto está aberta] (dentro.ts). */
  tHouses: { value: THREE.DataTexture };
  /** 0 de dia, 1 à noite: janelas acesas. */
  uNight: { value: number };
  /** 0 = o mestre apagou as luzes: nenhuma janela acesa (os vitrais continuam). */
  uLamps: { value: number };
  /** Quem a câmera segue (x, y, z) e o raio do vão aberto no que fica na frente (0 = nenhum). */
  uHero: { value: THREE.Vector4 };
  /** Construção em que a câmera entrou (−1: nenhuma): ela some, em vez de deixar vigas soltas na frente. */
  uInside: { value: number };
  /** O mesmo vão para as árvores: em volta de quem se segue ou, na câmera livre, do ponto olhado. */
  uFocus: { value: THREE.Vector4 };
}
export const townU: TownUniforms = {
  tTownC: { value: stack(1, true) }, tTownN: { value: stack(1, false) },
  tHouses: { value: new THREE.DataTexture(new Float32Array(16), 1, 4, THREE.RGBAFormat, THREE.FloatType) },
  uNight: { value: 0 }, uLamps: { value: 1 }, uHero: { value: new THREE.Vector4() }, uInside: { value: -1 }, uFocus: { value: new THREE.Vector4() },
};

function stack(size: number, srgb: boolean, data = new Uint8Array(size * size * 4 * LAYERS.length).fill(128)) {
  const t = new THREE.DataArrayTexture(data, size, size, LAYERS.length);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

let loaded: Promise<void> | null = null;
/** Carrega as texturas da cidade uma vez só, na primeira cena que a usa. */
export function loadTownTextures(gl: THREE.WebGLRenderer): Promise<void> {
  return loaded ??= (async () => {
    const S = 512, n = LAYERS.length, B = S * S * 4, c = new Uint8Array(B * n), r = new Uint8Array(B * n);
    const jobs = LAYERS.map((name, i) => ({ i: TOWN_RELIEF + i, color: new URL(url(`${name}_c`), location.href).href, normal: new URL(url(`${name}_n`), location.href).href, flip: !SHARED.has(name) }));
    // mesmo caminho da masmorra: decodifica e esculpe a altura no Worker (Rust); sem ele, aqui mesmo
    if (!(await runWorker(jobs, c, r, S, S, () => {}))) for (const [k, j] of jobs.entries()) {
      const [cl, nl] = await Promise.all([j.color, j.normal].map(async (u) => {
        const bmp = await createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none' });
        const cv = document.createElement('canvas');
        cv.width = cv.height = S;
        const g = cv.getContext('2d', { willReadFrequently: true })!;
        g.drawImage(bmp, 0, 0, S, S);
        bmp.close();
        return new Uint8Array(g.getImageData(0, 0, S, S).data.buffer);
      }));
      if (j.flip) for (let q = 1; q < B; q += 4) nl[q] = 255 - nl[q];
      heightLayer(j.i, nl, cl, S, S);
      c.set(cl, k * B); r.set(nl, k * B);
    }
    for (const [u, d, srgb] of [[townU.tTownC, c, true], [townU.tTownN, r, false]] as const) {
      const t = stack(S, srgb, d);
      t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      u.value.dispose();
      u.value = t;
      gl.initTexture(t);
      t.image.data = null as never; // já está na placa de vídeo
    }
  })().catch((e) => { loaded = null; console.warn('texturas da cidade não carregaram', e); });
}

const VERT_HEAD = /* glsl */ `
  attribute vec2 aUv, aOwn; attribute vec4 aTint, aInfo, aClip;
  uniform highp sampler2D tHouses;
  varying vec3 vWPos; varying vec2 vTuv; varying vec4 vTint; flat varying vec4 vInfo; varying float vYo;
  flat varying vec4 vOpen; flat varying vec4 vMore; flat varying vec4 vClip; flat varying float vHid;`;
const VERT = /* glsl */ `
  vec3 transformed = position;
  vClip = aClip / 256.; vTuv = aUv / 256.; vTint = aTint; vInfo = aInfo; vYo = position.y; vOpen = vec4(0.); vMore = vec4(0., 0., 0., aOwn.y / 100.);
  vHid = aOwn.x;
  if (aOwn.x >= 0.) {
    int hid = int(aOwn.x + .5);
    vOpen = texelFetch(tHouses, ivec2(hid, 0), 0);
    if (vOpen.w > .5) {
      vec4 more = texelFetch(tHouses, ivec2(hid, 2), 0);
      vMore = vec4(more.xy, more.w, aOwn.y / 100.);
      float f = aInfo.y;
      if (f != 4. && f < 6.5 && position.y > vOpen.x + .001) {
        float cut = f < 3.5 ? texelFetch(tHouses, ivec2(hid, 1), 0)[int(f + .5)] : f < 5.5 ? more.z : more.z + .45;
        float lim = max(vOpen.x + cut, vOpen.y);
        if (position.y > lim) { if (abs(normal.y) < .5) vTuv.y += position.y - lim; transformed.y = lim; }
      }
    }
  }
  vWPos = transformed;
  // nenhuma construção velha está no prumo: inclina um nada para um lado, diferente em cada uma
  if (aOwn.x >= 0.) transformed.xz += (fract(sin(vec2(aOwn.x * 12.99, aOwn.x * 78.23)) * 43758.5) - .5) * .034 * max(0., transformed.y);`;
const FRAG_HEAD = /* glsl */ `
  varying vec3 vWPos; varying vec2 vTuv; varying vec4 vTint; flat varying vec4 vInfo; varying float vYo;
  flat varying vec4 vOpen; flat varying vec4 vMore; flat varying vec4 vClip; flat varying float vHid;`;
/** Some com o que está acima do andar à mostra: telhado (4), enfeites (8) e andares de cima. */
const CUT = /* glsl */ `
  if (vOpen.w > .5) {
    bool closing = vOpen.y > vOpen.x + .7;
    float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));
    if (vInfo.y == 4. || vInfo.y == 8.) {
      // no sótão, a beirada do telhado fica em volta do cômodo, nunca dentro dele
      if (vWPos.y > vOpen.y + (vMore.z > 500. && insideAt(vWPos).y <= 0. ? .62 : 0.) + (closing ? grain * .5 : 0.)) discard;
      if (!closing && vInfo.y == 4. && (vMore.w > vMore.z || vMore.w > 150.)) discard;
    } else if (vInfo.y != 7. && vYo > max(vOpen.z + .01, vOpen.y)) discard;
  }`;

let mats: { main: THREE.MeshStandardMaterial; depth: THREE.MeshDepthMaterial } | null = null;
export function townMaterials(ground: GroundUniforms) {
  if (mats) return mats;
  const main = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  main.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, townU, reliefU, { tOverlay: ground.tOverlay, uTime: ground.uTime, uWet: ground.uWet, tWeather: ground.tWeather });
    sh.vertexShader = sh.vertexShader.replace('void main() {', `${VERT_HEAD}\nvoid main() {`).replace('#include <begin_vertex>', VERT);
    inside(sh, 0.12);
    sh.fragmentShader = withReliefLights(sh.fragmentShader)
      .replace('void main() {', /* glsl */ `layout(location = 1) out highp vec4 gInfo;
        ${FRAG_HEAD}
        uniform highp sampler2DArray tTownC, tTownN; uniform sampler2D tOverlay, tWeather;
        uniform float uNight, uLamps, uTime, uWet, uInside; uniform vec4 uHero;
        ${ZONE_GLSL}
        const float SC[14] = float[14](${SCALE.map((v) => v.toFixed(2)).join(',')});
        const float BU[14] = float[14](${BUMP.map((v) => v.toFixed(2)).join(',')});
        float gLay;
        ${reliefGLSL('textureGrad(tTownN, vec3(uv, gLay), rDx, rDy).a')}
        float hh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        vec3 gN2; float gR2, gFl; vec3 gE2;
        void main() {
          ${CUT}
          if (uInside >= 0. && abs(vHid - uInside) < .5 && vWPos.y > .5) discard;
          // quem está atrás de uma casa fechada continua visível: o que fica na frente se abre em volta dele
          if (uHero.w > 0. && vOpen.w < .5 && vInfo.y != 7.) {
            vec3 ax = uHero.xyz - cameraPosition, d = vWPos - cameraPosition; float L = length(ax); ax /= L;
            float t = dot(d, ax);
            if (t < L - .6 && vWPos.y > .5) {
              float q = length(d - ax * t) / (uHero.w * max(.35, t / L));
              if (q < 1. && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) > smoothstep(.62, 1., q)) discard;
            }
          }`)
      .replace('#include <color_fragment>', /* glsl */ `
        {
          int lay = int(vInfo.x + .5), fl = int(vInfo.z + .5);
          vec3 N = normalize(vNormal), tint = vTint.rgb * 1.6;
          float rnd = vInfo.w / 255.;
          gE2 = vec3(0.); gN2 = N; gR2 = .8; gFl = 0.;
          vec3 c;
          float big = texture(tWeather, vWPos.xz * .043 + vWPos.y * .031 + rnd).r, mid = texture(tWeather, (vWPos.xy + vWPos.zz * vec2(.7, .3)) * .31).r;
          if (lay < 14) {
            // reboco que caiu: aparece a alvenaria, mais no pé da parede e nas quinas
            float fall = 0., rim = 1.;
            if (lay == 0 && vInfo.y < 3.5) {
              float ed = min(vTuv.x - vClip.x, vClip.z - vTuv.x);
              fall = big * .6 + mid * .3 + .16 * texture(tWeather, vTuv * 1.7 + rnd).r + .16 * smoothstep(1.1, 0., vWPos.y) + .1 * smoothstep(.7, 0., ed) - .75;
              rim = smoothstep(0., .035, abs(fall));
              if (fall > 0.) { lay = 2; tint = vec3(.86, .8, .74); }
            }
            bool fine = (fl & 32) != 0; float zoom = SC[lay] * (fine ? 1.7 : 1.);
            vec2 uv = vTuv * zoom + rnd * 3.;
            vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 u1 = dFdx(vTuv), u2 = dFdy(vTuv);
            vec3 q1 = cross(p2, N), q2 = cross(N, p1);
            vec3 T = q1 * u1.x + q2 * u2.x, B = q1 * u1.y + q2 * u2.y;
            float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
            float rd = 0.;
            rDx = u1 * zoom; rDy = u2 * zoom; gLay = float(lay);
            #ifdef RELIEF
            if (uRelief.x > .5) {
              // o mesmo raio da masmorra, no plano de cada parede, água de telhado ou pedra
              vec3 V = normalize(vViewPosition), Tn = normalize(T), Bn = normalize(B);
              float depthUV = uReliefDepth[${TOWN_RELIEF} + lay] * zoom * (fine ? .3 : 1.);
              vec2 to = reliefMarch(uv, vec3(dot(V, Tn), dot(V, Bn), dot(V, N)), depthUV, rd);
              // passou da ponta da parede ou da beira do telhado sem achar pedra: é ar (contorno irregular)
              vec2 q = vTuv + (to - uv) / zoom;
              if (q.x < vClip.x || q.y < vClip.y || q.x > vClip.z || q.y > vClip.w) discard;
              uv = to;
              vec4 Lw = reliefLight(vWPos, viewMatrixInverse3(N));
              if (Lw.w > .015) {
                rLightV = normalize(mat3(viewMatrix) * Lw.xyz);
                rShade = reliefShadow(uv, rd, vec3(dot(rLightV, Tn), dot(rLightV, Bn), dot(rLightV, N)), depthUV);
              }
            }
            c = textureGrad(tTownC, vec3(uv, gLay), rDx, rDy).rgb * tint;
            vec4 nr = textureGrad(tTownN, vec3(uv, gLay), rDx, rDy);
            #else
            c = texture(tTownC, vec3(uv, gLay)).rgb * tint;
            vec4 nr = texture(tTownN, vec3(uv, gLay));
            #endif
            // junta e fresta escuras e úmidas: o fundo recebe pouca luz
            c *= mix(fine ? .55 : .34, 1.08, smoothstep(.02, .6, nr.a)) * mix(.45, 1., rim);
            if (fine) c = mix(c, tint * .3, .45) * mix(vec3(.42, .4, .4), vec3(1.06), smoothstep(.2, .62, mid * .6 + big * .4)); // pátina preta escorrida
            vec2 b = (nr.xy * 2. - 1.) * BU[lay] * (fine ? .45 : 1.);
            gN2 = normalize(N * sqrt(max(.05, 1. - min(.9, dot(b, b)))) + (T * b.x + B * b.y) * m);
            gR2 = clamp(nr.z, .4, 1.);
            // reboco sujo e manchado, pedra e madeira com tons largos: nada repetido de uma casa para outra
            c *= .66 + .68 * big;
            // escorrido da chuva descendo pela parede
            if (vInfo.y < 3.5) c *= mix(vec3(.58, .55, .5), vec3(1.), smoothstep(.1, .55, texture(tWeather, vec2(vTuv.x * .9 + rnd, vTuv.y * .07)).r));
            if (lay == 9) c = mix(vec3(dot(c, vec3(.33))), c, .5);
            if (lay == 0) c *= mix(vec3(.62, .55, .45), vec3(1.), smoothstep(.12, .5, mid + .15));
          } else if (lay == 14) {
            // pano (pano.ts): vTuv em metros, com a barra em v = 0; vMore.w = largura das listras
            vec2 q = vTuv, e4 = min(q - vClip.xy, vClip.zw - q); float ed = min(e4.x, e4.y);
            float n1 = texture(tWeather, q * .83 + rnd).r, n2 = texture(tWeather, q * 2.9 + rnd * 3.).r, n3 = texture(tWeather, q * 7.7 + rnd).g;
            if (ed < .03 * n2 * n2 + .012 * n3 - .006) discard; // barra desfiada
            // listras tingidas à mão: a tinta corre no fio e a borda não é reta
            vec3 raw = vec3(.205, .175, .125) * 1.6, dye = tint;
            if (vMore.w > .01) { float s = abs(fract(q.x / vMore.w * .5 + (n1 - .5) * .05 + (n3 - .5) * .035) - .5) * 4. - 1., aa = fwidth(q.x) / vMore.w * 2. + .06; dye = mix(raw, tint, smoothstep(-aa, aa, s)); }
            c = dye * (.72 + .56 * n1);
            // remendos de outro pano, com o alinhavo em volta
            vec2 g = q * vec2(1.35, 1.6) + rnd * 9., id = floor(g), f = (fract(g) - .5 - (vec2(hh(id + 5.), hh(id + 9.)) - .5) * .4) / vec2(1.35, 1.6);
            float turn = (hh(id + 2.) - .5) * .5; f = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * f;
            vec2 half2 = vec2(.07 + .07 * hh(id + 3.), .06 + .06 * hh(id + 4.)), bx = abs(f) - half2; float pd = max(bx.x, bx.y) + (n3 - .5) * .012;
            float fwq = max(fwidth(q.x), fwidth(q.y)), has = step(.8, hh(id + rnd * 31.)), patchy = has * smoothstep(.004 + fwq, -.004, pd);
            c = mix(c, mix(raw * .85, mix(dye, raw, .35) * .7, step(.5, hh(id + 7.))) * (.55 + .5 * n2), patchy);
            float thread = has * smoothstep(.009 + fwq, .003, abs(pd + .014)) * step(.45, fract((bx.x > bx.y ? f.y : f.x) * 34.)) * (1. - smoothstep(.004, .02, fwq));
            c = mix(c * (1. - .45 * has * smoothstep(.022, 0., abs(pd))), raw * 1.15, thread * .8);
            // costura entre as larguras do tecido e a bainha
            float seam = abs(fract(q.x / .62 + rnd) - .5) * .62, line = smoothstep(.007 + fwq, .002, seam) + .7 * smoothstep(.006 + fwq, .001, abs(ed - .045));
            c *= 1. - .42 * min(1., line);
            // fio grosso: riscos ao longo da trama, e a trama de perto
            float slub = texture(tWeather, vec2(q.x * 9.3, q.y * .7) + rnd).g * .5 + texture(tWeather, vec2(q.x * .7, q.y * 9.3) + rnd * 2.).g * .5;
            vec2 th = q * 88.; float fade = 1. - smoothstep(.18, .55, max(fwidth(th.x), fwidth(th.y))), over = step(.5, fract((floor(th.x) + floor(th.y)) * .5));
            vec2 tr = abs(fract(th) - .5); float weave = mix(tr.x, tr.y, over);
            c *= (.62 + .76 * slub) * (1. - fade * .5 * (weave * 2. - .5) * .8);
            // sol, chuva e lama: desbotado no alto, escorrido, mofo e barra encardida
            float lum = dot(c, vec3(.33)), run = texture(tWeather, vec2(q.x * 1.7 + rnd, q.y * .13)).r, spot = texture(tWeather, q * .41 + rnd * 7.).r;
            c = mix(c, vec3(lum * 1.12, lum * 1.05, lum * .9), .18 + .3 * smoothstep(.4, .75, n1));
            c *= mix(vec3(.5, .43, .35), vec3(1.), smoothstep(.16, .5, run));
            c = mix(c, c * vec3(.6, .56, .47), smoothstep(.42, .85, spot * .8 + n2 * .2) * .8);
            c *= mix(vec3(.55, .47, .38), vec3(1.), smoothstep(0., .16 + .2 * n2, q.y - vClip.y));
            // rugas miúdas
            vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 u1 = dFdx(q), u2 = dFdy(q);
            vec3 q1 = cross(p2, N), q2 = cross(N, p1), T = q1 * u1.x + q2 * u2.x, B = q1 * u1.y + q2 * u2.y;
            #define CREASE(o) (texture(tWeather, (q + o) * vec2(.62, .21) + rnd).r + .22 * texture(tWeather, (q + o) * vec2(.35, 1.1) + rnd).r)
            float h0 = CREASE(vec2(0.)); vec2 dh = vec2(CREASE(vec2(.03, 0.)), CREASE(vec2(0., .03))) - h0;
            gN2 = normalize(N - (T * dh.x + B * dh.y) * inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)) * 1.5 + (T * (over - .5) + B * (.5 - over)) * inversesqrt(max(dot(T, T), 1e-12)) * .22 * fade);
            gR2 = .95;
            #if NUM_DIR_LIGHTS > 0
            // o sol atravessa o pano: por baixo, o toldo acende na cor dele
            gE2 += c * mix(c, vec3(1.), .25) * directionalLights[0].color * max(0., dot(-N, directionalLights[0].direction)) * .5;
            #endif
          } else { float th = texture(tWeather, vWPos.xz * 3.1 + vWPos.y * 2.3).g; c = tint * (.62 + .4 * mid + .4 * th); }
          if ((fl & 64) != 0) {
            // mármore polido em diagonal: preto e branco na nave, claro no coro
            vec2 g = vec2(vWPos.x + vWPos.z, vWPos.x - vWPos.z) * .7072, id = floor(g), f = abs(fract(g) - .5), aa = fwidth(g);
            float black = mod(id.x + id.y, 2.), vein = texture(tWeather, vWPos.xz * .37 + hh(id) * 5.).r, thin = texture(tWeather, vWPos.zx * 1.3 + hh(id + 7.) * 3.).g;
            vec3 white = vec3(.4, .385, .355) * (.82 + .3 * vein) * (.9 + .2 * hh(id)), dark = vec3(.022, .023, .027) * (.7 + .9 * vein) + .05 * smoothstep(.62, .7, thin);
            white *= 1. - .3 * smoothstep(.6, .72, thin);
            c = lay < 14 ? mix(white, dark, black) : white * mix(1., .72, black);
            c *= tint / 1.6 * (1. - .55 * smoothstep(.485 - aa.x - aa.y, .5, max(f.x, f.y)));
            gN2 = N; gR2 = .2 + .25 * vein;
          }
          float wy = (viewMatrixInverse3(N)).y;
          if (vInfo.y == 4. && lay >= 3 && lay < 8) {
            // musgo nas águas do telhado, mais perto do beiral
            float moss = smoothstep(.5, .78, big * .55 + mid * .5 + .16 * smoothstep(1.6, 0., vYo - vMore.w));
            c = mix(c, vec3(.062, .07, .034) * (.6 + .9 * mid), moss * .5 * step(.15, wy));
          }
          if (vInfo.y < 4.) {
            c *= mix(.5, 1., smoothstep(-.05, .75, vWPos.y));           // rodapé úmido e escuro
            c = mix(c, c * vec3(.62, .7, .5), smoothstep(.9, 0., vWPos.y) * smoothstep(.45, .7, mid));
            if (vOpen.w < .5) c *= mix(.5, 1., smoothstep(0., .7, vMore.w - vYo + .12)); // sombra do beiral
          }
          if ((fl & 2) != 0) {
            // vidro em losangos de chumbo; à noite, algumas janelas acesas
            vec2 g = vTuv * ((fl & 8) != 0 ? 5. : 7.); vec2 r = abs(fract(vec2(g.x + g.y, g.x - g.y)) - .5);
            vec2 aa = fwidth(vec2(g.x + g.y, g.x - g.y)); float fade = 1. - smoothstep(.25, .7, max(aa.x, aa.y));
            float lead = (1. - smoothstep(.03, .03 + max(aa.x, aa.y), min(.5 - max(r.x, r.y), 1.))) * fade;
            bool stained = (fl & 8) != 0;
            vec2 id = floor(vec2(g.x + g.y, g.x - g.y));
            float hp = mix(.5, hh(id + rnd * 40.), fade);
            c = stained ? tint * (.12 + .5 * hp) : vec3(.035, .05, .06) * (.6 + hp);
            if ((fl & 16) != 0) { c = tint * (.5 + .25 * hp); lead *= .35; }
            else if (stained) c = mix(c, c.brg, step(.72, hh(id * 1.7 + 3.)) * fade);
            c = mix(c, vec3(.012), lead * .85);
            gR2 = .16 + .1 * hp; gN2 = normalize(N + (viewMatrix * vec4(hp - .5, .3 * (hp - .5), .5 - hp, 0.)).xyz * .12);
            float on = stained ? .75 : step(.52, rnd) * (.55 + .45 * hh(vec2(rnd, 4.)));
            gE2 = (stained ? tint * (.3 + hp) : vec3(1., .52, .16) * (.5 + .5 * hp)) * (1. - lead) * on * (stained ? max(uNight, .5) * (1.1 + 9. * vTint.a) : uNight * uLamps * 1.5);
            if (stained) gE2 += c * .1;
            // de dentro, de dia, o vidro mostra a claridade da rua
            else gE2 += vec3(.42, .5, .6) * (.5 + .5 * hp) * (1. - lead) * (1. - uNight) * insideAt(vWPos + viewMatrixInverse3(N) * .2).y;
          } else if ((fl & 4) != 0) {
            vec2 w = texture(tWeather, vWPos.xz * .7 + uTime * .03).rg - .5;
            gN2 = normalize(N + (viewMatrix * vec4(w.x, 0., w.y, 0.)).xyz * .5); gR2 = .08; c = tint * .5;
          }
          gR2 = mix(gR2, min(gR2, .5), uWet * step(.2, wy) * step(vOpen.w, .5));
          c *= 1. - .22 * uWet;
          if ((fl & 8) == 0) gE2 += vTint.a * tint * 3.;
          // piso de dentro no andar à mostra; na rua, degrau e calçamento baixos (vMore.xy é 0 ali)
          if ((fl & 1) != 0 && (vOpen.w > .5 ? abs(vYo - vOpen.x) < .25 : vYo < .3)) {
            vec4 ov = texelFetch(tOverlay, ivec2(floor(vWPos.xz) + vMore.xy), 0);
            gFl = 64. + step(.5, ov.r) * 4. + step(.5, ov.g) * 8. + step(.5, ov.b) * 16. + step(.5, ov.a) * 32.;
            gE2 += zoneGlow(ov.a, vWPos.xz, uTime);
          }
          diffuseColor.rgb = c;
        }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gE2;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR2;')
      .replace('#include <normal_fragment_maps>', 'normal = gN2;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gInfo = gFl > 0. ? vec4(fract(vWPos.x), fract(vWPos.z), gFl, ${MAT.wood.toFixed(1)}) : vec4(normal.xy, 0., ${MAT.stone.toFixed(1)});`)
      .replace('vec3 gN2;', 'vec3 viewMatrixInverse3(vec3 n){ return vec3(dot(viewMatrix[0].xyz, n), dot(viewMatrix[1].xyz, n), dot(viewMatrix[2].xyz, n)); }\n vec3 gN2;');
  };
  trackRelief(main);
  main.customProgramCacheKey = () => 'cidade';
  main.userData.matId = MAT.stone;
  main.userData.keep = true;
  // a sombra ignora o corte: o telhado recolhido continua ali para o sol, e a casa faz a mesma sombra na rua
  const depth = new THREE.MeshDepthMaterial();
  return mats = { main, depth };
}
