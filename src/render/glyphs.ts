import * as THREE from 'three';

// Atlas de caracteres + "rampas" por material.
// Cada material escolhe caracteres do mais escuro ao mais claro, como nos vídeos:
// pedra usa Q O 0 @ &, cota de malha usa anéis c o 3 S 8, tecido usa S, etc.

export const MAT = {
  none: 0,
  default: 1,
  grass: 2,
  stone: 3,
  floor: 4,
  water: 5,
  wood: 6,
  foliage: 7,
  skin: 8,
  cloth: 9,
  chain: 10,
  plate: 11,
  leather: 12,
  bone: 13,
  fire: 14,
  dirt: 15,
  fur: 16,
  gold: 17,
  hair: 18,
  ring: 19,
  moss: 20,
  web: 21,
} as const;

export const RAMPS: Record<number, string> = {
  [MAT.default]: ' .:-=+*#%@',
  [MAT.grass]: ' .,\'`"',
  [MAT.stone]: ' .:;oO0Q8@&',
  [MAT.floor]: ' .,:-=+*#',
  [MAT.water]: ' .-~=',
  [MAT.wood]: ' .:;!|lI#',
  [MAT.foliage]: ' .:;*%&#@',
  [MAT.skin]: ' .:-+oO@',
  [MAT.cloth]: ' .:;sS$S',
  [MAT.chain]: ' .,co(s3S8',
  [MAT.plate]: ' .:-=%#@',
  [MAT.leather]: ' .:=x%#',
  [MAT.bone]: ' .:;)(%#',
  [MAT.fire]: ' .,:*^%#@',
  [MAT.dirt]: ' .,-:;=+',
  [MAT.fur]: ' .\'`"/\\|',
  [MAT.gold]: ' .:$%&@',
  [MAT.hair]: ' .:"~/\\',
  [MAT.ring]: ' -=#',
  [MAT.moss]: ' .,:;*%',
  [MAT.web]: ' .:/\\x*',
};

const SPECIAL = '+.[]~-_|/\\,\'`*o="^x#';

export interface GlyphAtlas {
  texture: THREE.CanvasTexture;
  ramps: THREE.DataTexture;
  cols: number;
  rows: number;
  defines: Record<string, string>;
}

export function buildAtlas(): GlyphAtlas {
  const chars = new Set<string>([' ']);
  for (const r of Object.values(RAMPS)) for (const c of r) chars.add(c);
  for (const c of SPECIAL) chars.add(c);
  const list = [...chars];
  const index = new Map(list.map((c, i) => [c, i]));
  const cols = 16;
  const rows = Math.ceil(list.length / cols);
  const cw = 48, ch = 72;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cw;
  canvas.height = rows * ch;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold 58px "Cascadia Mono", Consolas, "DejaVu Sans Mono", "Courier New", monospace`;
  list.forEach((c, i) => {
    const x = (i % cols) * cw + cw / 2;
    const y = Math.floor(i / cols) * ch + ch / 2 + 3;
    g.fillText(c, x, y);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.flipY = false;
  texture.needsUpdate = true;

  // rampas: largura 16 (col 0 = comprimento), altura 32 (id do material)
  const data = new Uint8Array(16 * 32 * 4);
  for (const [id, ramp] of Object.entries(RAMPS)) {
    const row = +id;
    const glyphs = [...ramp].slice(0, 15);
    data[(row * 16) * 4] = glyphs.length;
    glyphs.forEach((c, i) => { data[(row * 16 + i + 1) * 4] = index.get(c)!; });
  }
  const ramps = new THREE.DataTexture(data, 16, 32, THREE.RGBAFormat, THREE.UnsignedByteType);
  ramps.needsUpdate = true;

  const named: Record<string, string> = {
    G_PLUS: '+', G_DOT: '.', G_LBR: '[', G_RBR: ']', G_TILDE: '~', G_DASH: '-', G_UNDER: '_', G_PIPE: '|',
    G_SLASH: '/', G_BSLASH: '\\', G_COMMA: ',', G_QUOTE: "'", G_TICK: '`', G_STAR: '*', G_O: 'o', G_EQ: '=',
    G_DQUOTE: '"', G_CARET: '^', G_X: 'x', G_HASH: '#', G_SPACE: ' ',
  };
  const defines: Record<string, string> = {};
  for (const [k, c] of Object.entries(named)) defines[k] = index.get(c)!.toFixed(1);
  for (const [k, v] of Object.entries(MAT)) defines['M_' + k.toUpperCase()] = v.toFixed(1);
  return { texture, ramps, cols, rows, defines };
}
