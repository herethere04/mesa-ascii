import * as THREE from 'three';

// Dentro de uma construção aberta à vista não entra a luz de fora: sol, lua, céu e lampião da rua ficam do
// outro lado da parede, mesmo com o telhado recolhido; e a lareira da casa não clareia a rua nem o andar de cima. Vale para tudo o que usa luz: `tOwner` diz de que
// construção é cada quadrado do chão, e a 4ª linha de `tHouses` o quanto ela já está aberta e em que andar.

const none = () => { const t = new THREE.DataTexture(new Int32Array([-1]), 1, 1, THREE.RedIntegerFormat, THREE.IntType); t.internalFormat = 'R32I'; t.needsUpdate = true; return t; };
export const insideU = {
  tOwner: { value: none() },
  tInside: { value: null as THREE.DataTexture | null },
  /** O que sobra lá dentro: céu (x), luz de recorte (y) e reflexo do ambiente (z). O sol é sempre zero. */
  uInsideLight: { value: new THREE.Vector3(1, 1, 1) },
};

/** Construção de cada quadrado (−1 = rua; senão id + 512 × andares que existem ali, um bit por andar) e a tabela das abertas; sem argumentos, volta a não haver nenhuma. */
export function setHouses(grid?: Int32Array, w = 0, h = 0, table: THREE.DataTexture | null = null) {
  insideU.tOwner.value.dispose();
  if (grid) {
    const t = new THREE.DataTexture(grid, w, h, THREE.RedIntegerFormat, THREE.IntType);
    t.internalFormat = 'R32I'; t.needsUpdate = true;
    insideU.tOwner.value = t;
  } else insideU.tOwner.value = none();
  insideU.tInside.value = table;
}

export const INSIDE_GLSL = /* glsl */ `
  uniform highp isampler2D tOwner; uniform highp sampler2D tInside; uniform vec3 uInsideLight;
  // x = construção neste ponto (−1: rua), y = quanto ela está aberta
  vec2 insideAt(vec3 p) {
    ivec2 c = ivec2(floor(p.xz)), s = textureSize(tOwner, 0);
    int id = any(lessThan(c, ivec2(0))) || any(greaterThanEqual(c, s)) ? -1 : texelFetch(tOwner, c, 0).r;
    if (id < 0) return vec2(-1., 0.);
    vec2 o = texelFetch(tInside, ivec2(id & 511, 3), 0).rg;
    return o.x > 0. && ((id >> 9) & int(o.y + .5)) == 0 ? vec2(-1., 0.) : vec2(float(id & 511), o.x); // o andar à mostra não chega aqui
  }`;
const HEAD = `#define INSIDE\n${INSIDE_GLSL}
  vec3 insideWorld(vec3 view) { return cameraPosition + (vec4(view, 0.) * viewMatrix).xyz; }\n`;

/** Liga o interior num material. `off`: distância à frente da face (parede: a de fora continua no sol). */
export function inside(sh: THREE.WebGLProgramParametersWithUniforms, off = 0) {
  Object.assign(sh.uniforms, insideU);
  sh.fragmentShader = `${HEAD}#define INSIDE_AT geometryPosition${off ? ` + normalize(vNormal) * ${off.toFixed(2)}` : ''}\n${sh.fragmentShader}`;
}

const chunk = (name: 'lights_fragment_begin' | 'lights_fragment_maps', pairs: [string, string][]) => {
  for (const [a, b] of pairs) {
    if (!THREE.ShaderChunk[name].includes(a)) { console.warn('luz de dentro: trecho não encontrado', a); continue; }
    THREE.ShaderChunk[name] = THREE.ShaderChunk[name].replace(a, b);
  }
};
const on = (code: string) => `\n#ifdef INSIDE\n${code}\n#endif\n`;
chunk('lights_fragment_begin', [
  ['IncidentLight directLight;', `IncidentLight directLight;${on('vec2 inHere = insideAt(insideWorld(INSIDE_AT));')}`],
  ['getPointLightInfo( pointLight, geometryPosition, directLight );', `getPointLightInfo( pointLight, geometryPosition, directLight );${on('if (directLight.visible) { vec2 from = insideAt(insideWorld(pointLight.position)); if (from.x != inHere.x) directLight.color *= (1. - inHere.y) * (1. - from.y); else if (inHere.y > 0.) { float deck = texelFetch(tInside, ivec2(int(inHere.x), 0), 0).x - .02; if ((insideWorld(pointLight.position).y > deck) != (insideWorld(INSIDE_AT).y > deck)) directLight.color *= 0.; } }')}`],
  // a primeira é o sol (ou a lua), a única com sombra; a outra é a luz de recorte
  ['getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );${on('directLight.color *= mix(1., UNROLLED_LOOP_INDEX == 0 ? 0. : uInsideLight.y, inHere.y);')}`],
  ['#if NUM_LIGHT_PROBE_GRIDS > 0', `${on('irradiance *= mix(1., uInsideLight.x, inHere.y);')}#if NUM_LIGHT_PROBE_GRIDS > 0`],
]);
chunk('lights_fragment_maps', [['radiance += iblRadiance;', `${on('iblRadiance *= mix(1., uInsideLight.z, inHere.y);')}radiance += iblRadiance;`],
  ['iblIrradiance += getIBLIrradiance( geometryNormal );', `iblIrradiance += getIBLIrradiance( geometryNormal );${on('iblIrradiance *= mix(1., uInsideLight.z, inHere.y);')}`]]);
