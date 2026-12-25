// Confere os modelos prontos: node conferir.mjs (no repositório: npm run armas3d)
// Olha src/assets/armas3d ou, fora do repositório, a pasta pronto/. Sai com erro se algum arquivo não serve.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = new URL('.', import.meta.url), game = new URL('../src/assets/armas3d/', here);
const dir = existsSync(game) ? game : new URL('pronto/', here);
export const ITEMS3D = JSON.parse(readFileSync(new URL('itens.json', here), 'utf8'));

const mul = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((t, k) => t + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0));
function local({ matrix, translation: [x, y, z] = [0, 0, 0], rotation: [a, b, c, d] = [0, 0, 0, 1], scale: [i, j, k] = [1, 1, 1] }) {
  return matrix ?? [(1 - 2 * (b * b + c * c)) * i, 2 * (a * b + c * d) * i, 2 * (a * c - b * d) * i, 0, 2 * (a * b - c * d) * j, (1 - 2 * (a * a + c * c)) * j, 2 * (b * c + a * d) * j, 0,
    2 * (a * c + b * d) * k, 2 * (b * c - a * d) * k, (1 - 2 * (a * a + b * b)) * k, 0, x, y, z, 1];
}

/** Largura e altura de um PNG, JPEG ou WebP. */
function size(b) {
  if (b.toString('latin1', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  }
  for (let i = 2; b[0] === 0xff && i < b.length; i += 2 + b.readUInt16BE(i + 2)) if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
  return [0, 0];
}

/** Problemas de um GLB (lista vazia = serve) e as medidas dele. */
export function checkItem(bytes, item) {
  const bad = [], raw = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes;
  if (raw.toString('latin1', 0, 4) !== 'glTF') return { bad: ['não é um GLB'] };
  const len = raw.readUInt32LE(12), json = JSON.parse(raw.subarray(20, 20 + len)), bin = raw.subarray(28 + len);
  for (const e of json.extensionsRequired ?? []) if (!['EXT_texture_webp', 'EXT_meshopt_compression', 'KHR_mesh_quantization'].includes(e)) bad.push(`extensão que o jogo não abre: ${e}`);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  let tris = 0;
  const walk = (i, up) => {
    const n = json.nodes[i], m = up ? mul(up, local(n)) : local(n);
    for (const p of n.mesh === undefined ? [] : json.meshes[n.mesh].primitives) {
      const a = json.accessors[p.attributes.POSITION], unit = a.normalized ? { 5122: 32767, 5120: 127, 5123: 65535, 5121: 255 }[a.componentType] : 1;
      tris += (p.indices === undefined ? a.count : json.accessors[p.indices].count) / 3;
      if (p.attributes.TEXCOORD_0 === undefined) bad.push('malha sem UV');
      for (let c = 0; c < 8; c++) {
        const v = [0, 1, 2].map((k) => (c >> k & 1 ? a.max : a.min)[k] / unit);
        for (let k = 0; k < 3; k++) { const w = m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k]; lo[k] = Math.min(lo[k], w); hi[k] = Math.max(hi[k], w); }
      }
    }
    for (const k of n.children ?? []) walk(k, m);
  };
  for (const i of json.scenes[json.scene ?? 0].nodes) walk(i);
  const tall = hi[1] - lo[1], hang = item.categoria === 'pendurado';
  if (!(tall > 0)) bad.push('sem malha');
  else {
    if (Math.abs(tall / item.comprimento - 1) > 0.35) bad.push(`altura ${tall.toFixed(2)}, esperada ${item.comprimento}`);
    const grip = -lo[1] / tall, want = hang ? 0 : item.punho;
    if (Math.abs(grip - want) > 0.2) bad.push(`punho a ${(grip * 100).toFixed(0)}% da altura, esperado ${(want * 100).toFixed(0)}%`);
    if (item.categoria !== 'escudo' && [0, 2].some((k) => lo[k] > 0.03 || hi[k] < -0.03)) bad.push('a origem está fora da peça (a mão seguraria o ar)');
  }
  if (tris > item.triangulos * 1.5) bad.push(`${tris} triângulos (limite ${item.triangulos * 1.5})`);
  for (const im of json.images ?? []) {
    const v = json.bufferViews[im.bufferView], [w, h] = v ? size(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)) : [0, 0];
    if (!w) bad.push('textura fora do GLB ou em formato desconhecido');
    else if (Math.max(w, h) > 1024) bad.push(`textura de ${w}×${h} (máximo 1024)`);
  }
  if (!json.images?.length) bad.push('sem textura');
  if (bytes.length > 1.5e6) bad.push(`${(bytes.length / 1e6).toFixed(1)} MB (máximo 1,5)`);
  return { bad, tris, tall, kb: Math.round(bytes.length / 1024), light: !!json.extensionsUsed?.includes('EXT_meshopt_compression') };
}

export function checkAll() {
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /\.glb(\.gz)?$/.test(f)) : [], done = new Set(), errors = [], lines = [];
  for (const f of files) {
    const id = f.replace(/\.glb(\.gz)?$/, ''), item = ITEMS3D.find((x) => x.id === id);
    if (!item) { errors.push(`${f}: esse id não está em itens.json`); continue; }
    done.add(id);
    const { bad, tris, tall, kb, light } = checkItem(readFileSync(new URL(f, dir)), item);
    if (bad.length) errors.push(`${f}: ${bad.join('; ')}`);
    else lines.push(`ok  ${id}: ${tris} triângulos, altura ${tall.toFixed(2)}, ${kb} KB${light ? '' : ' (falta compactar: node modelos3d/compactar.mjs)'}`);
  }
  return { lines, errors, missing: ITEMS3D.filter((x) => !done.has(x.id)).map((x) => x.id) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { lines, errors, missing } = checkAll();
  for (const l of lines) console.log(l);
  for (const e of errors) console.error('ERRO ' + e);
  console.log(`${lines.length} prontos, ${errors.length} com problema, ${missing.length} faltando${missing.length ? ': ' + missing.join(', ') : ''}`);
  process.exitCode = errors.length ? 1 : 0;
}
