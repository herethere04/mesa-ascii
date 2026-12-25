// Compacta os GLB do jogo: junta peças do mesmo material, tira triângulos que não se notam, texturas em WebP,
// malha em Meshopt e gzip por fora. O resultado é <nome>.glb.gz; o arquivo solto (.glb) é apagado.
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
//   node modelos3d/compactar.mjs                                (tudo o que ainda não está compactado)
//   node modelos3d/compactar.mjs src/assets/armas3d/dagger.glb  (só estes)
// Os itens de armas3d/ passam antes pelo polir.py. Fora do repositório: COMPACTAR_LIBS=<pasta com node_modules>.
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const require = createRequire(process.env.COMPACTAR_LIBS ? join(process.env.COMPACTAR_LIBS, 'x.js') : import.meta.url);
const load = async (name) => { const m = await import(pathToFileURL(require.resolve(name))); return m.default && !m.NodeIO && !m.meshopt && !m.MeshoptEncoder && !m.EXTTextureWebP ? m.default : m; };
const [{ NodeIO }, { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization }, fn, { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier }, sharp] =
  await Promise.all(['@gltf-transform/core', '@gltf-transform/extensions', '@gltf-transform/functions', 'meshoptimizer', 'sharp'].map(load));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);

const assets = fileURLToPath(new URL('../src/assets/', import.meta.url));
/** Teto de triângulos do arquivo e erro aceito (fração do tamanho da malha): o que vier primeiro. */
const LIMITS = { armas3d: [9000, 0.0015], weapons: [36000, 0.0012], characters: [80000, 0.0012] };

const io = new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

/** O Three só lê o primeiro conjunto de quatro ossos: descarta os outros e fecha a soma dos pesos em 1, como já aparecia no jogo. */
function fourBones(doc, prim) {
  const sets = [0, 1, 2, 3].filter((k) => prim.getAttribute(`JOINTS_${k}`));
  if (!sets.length) return;
  const J = sets.map((k) => prim.getAttribute(`JOINTS_${k}`)), W = sets.map((k) => prim.getAttribute(`WEIGHTS_${k}`)), n = J[0].getCount();
  const joints = new Uint8Array(n * 4), weights = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const j = J[0].getElement(i, []), w = W[0].getElement(i, []), sum = w.reduce((a, b) => a + b, 0) || 1;
    const q = w.map((x) => Math.round(x / sum * 255));
    q[q.indexOf(Math.max(...q))] += 255 - q.reduce((a, b) => a + b, 0);
    joints.set(j, i * 4); weights.set(q, i * 4);
  }
  const buffer = doc.getRoot().listBuffers()[0], old = [...J, ...W];
  for (const k of sets) prim.setAttribute(`JOINTS_${k}`, null).setAttribute(`WEIGHTS_${k}`, null);
  prim.setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(joints).setBuffer(buffer))
    .setAttribute('WEIGHTS_0', doc.createAccessor().setType('VEC4').setArray(weights).setNormalized(true).setBuffer(buffer));
  for (const a of old) if (a.listParents().length < 2) a.dispose();
}

function reduce(doc, [max, error]) {
  const prims = [...new Set(doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()))];
  const total = prims.reduce((t, p) => t + p.getIndices().getCount() / 3, 0);
  for (const p of total > max ? prims : []) {
    const index = Uint32Array.from(p.getIndices().getArray()), position = Float32Array.from(p.getAttribute('POSITION').getArray());
    const parts = [['NORMAL', 3, 0.5], ['TEXCOORD_0', 2, 1]].filter(([k]) => p.getAttribute(k)), n = position.length / 3, wide = parts.reduce((t, x) => t + x[1], 0);
    const extra = new Float32Array(n * wide), weight = [];
    let at = 0;
    for (const [k, size, w] of parts) {
      const a = p.getAttribute(k).getArray();
      for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) extra[i * wide + at + c] = a[i * size + c];
      at += size;
      for (let c = 0; c < size; c++) weight.push(w);
    }
    const goal = Math.floor(index.length / 3 * max / total) * 3;
    const [out] = MeshoptSimplifier.simplifyWithAttributes(index, position, 3, extra, wide, weight, null, goal, error, []);
    p.getIndices().setArray(n > 65535 ? out : Uint16Array.from(out));
  }
}

async function textures(doc, max) {
  for (const t of doc.getRoot().listTextures()) {
    const [w, h] = t.getSize() ?? [0, 0];
    if (t.getMimeType() === 'image/webp' && Math.max(w, h) <= max) continue;
    const slots = fn.listTextureSlots(t), color = slots.some((s) => /baseColor|emissive/i.test(s));
    const side = color || slots.includes('normalTexture') ? max : max / 2;
    const image = await sharp(t.getImage()).resize(side, side, { fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
      .webp({ quality: 90, effort: 6, smartSubsample: true }).toBuffer();
    t.setImage(new Uint8Array(image)).setMimeType('image/webp');
  }
  if (doc.getRoot().listTextures().length) doc.createExtension(EXTTextureWebP).setRequired(true);
}

const triangles = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((t, p) => t + p.getIndices().getCount() / 3, 0);

async function pack(path) {
  const file = readFileSync(path), raw = file[0] === 0x1f ? gunzipSync(file) : file;
  const doc = await io.readBinary(new Uint8Array(raw));
  if (doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) return;
  doc.setLogger({ debug() {}, info() {}, warn: console.warn, error: console.error });
  const kind = path.replaceAll('\\', '/').split('/').at(-2), skinned = doc.getRoot().listSkins().length > 0;
  // o jogo acende o material "lamina" pelo nome: nos itens, nomes diferentes não se fundem
  await doc.transform(fn.dedup({ keepUniqueNames: kind === 'armas3d' }));
  if (!skinned) await doc.transform(fn.flatten(), fn.join({ keepNamed: false }));
  await doc.transform(fn.weld());
  const before = triangles(doc);
  if (skinned) for (const p of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) fourBones(doc, p);
  reduce(doc, LIMITS[kind] ?? [Infinity, 0]);
  await textures(doc, kind === 'characters' ? 2048 : 1024);
  await doc.transform(fn.prune({ keepLeaves: true, keepAttributes: true }), fn.meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }));
  const out = gzipSync(await io.writeBinary(doc), { level: 9 });
  writeFileSync(path.replace(/\.gz$/, '') + '.gz', out);
  if (path.endsWith('.glb')) rmSync(path);
  console.log(`${path.split(/[\\/]/).at(-1)}: ${file.length >> 10} -> ${out.length >> 10} KB, ${before} -> ${triangles(doc)} triângulos, ${doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).length} malhas`);
}

const asked = process.argv.slice(2);
const all = ['armas3d', 'weapons', 'characters', 'models'].map((d) => join(assets, d)).filter(existsSync)
  .flatMap((d) => readdirSync(d).filter((f) => /\.glb(\.gz)?$/.test(f)).map((f) => join(d, f)));
for (const path of asked.length ? asked : all) await pack(path);
