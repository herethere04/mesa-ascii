// Worker das texturas do chão: baixa e decodifica as imagens e gera as alturas do relevo
// (núcleo Rust, rust/src/relief.rs) fora da thread principal, para a página não travar na
// primeira carga. A thread principal só monta as pilhas de camadas e envia para a GPU.
// Sem o núcleo (?motor=ts ou WASM indisponível aqui) as camadas voltam sem altura e a
// thread principal faz o resto do jeito antigo.

/** `flip`: inverte o verde do relevo (o arquivo está na outra convenção). */
export interface TexJob { i: number; color: string; normal: string; flip?: boolean }
export interface TexRequest { jobs: TexJob[]; C: number; N: number; rust: boolean }
export type TexReply =
  | { k: 'img' }
  | { k: 'layer'; i: number; color: ArrayBuffer; normal: ArrayBuffer; heights: boolean }
  | { k: 'error'; message: string };

interface ReliefCore {
  memory: WebAssembly.Memory;
  relief_bytes(len: number): number;
  relief_height(layer: number, size: number, colorSize: number): number;
}

const post = (msg: TexReply, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(msg, transfer);

async function loadCore(): Promise<ReliefCore | null> {
  try {
    const modules = import.meta.glob<() => Promise<WebAssembly.Instance>>('../rust/*.wasm', { query: '?init', import: 'default' });
    const load = modules['../rust/mesa_core.wasm'];
    if (!load) return null;
    const inst = await (await load())();
    const ex = inst.exports as unknown as ReliefCore;
    return typeof ex.relief_height === 'function' ? ex : null;
  } catch {
    return null;
  }
}

async function pixels(url: string, size: number): Promise<Uint8ClampedArray> {
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob);
  const cv = new OffscreenCanvas(size, size);
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, size, size);
  bmp.close();
  const data = ctx.getImageData(0, 0, size, size).data;
  post({ k: 'img' });
  return data;
}

self.onmessage = async (e: MessageEvent<TexRequest>) => {
  const { jobs, C, N, rust } = e.data;
  try {
    const corePromise = rust ? loadCore() : Promise.resolve(null);
    // todas as imagens baixam e decodificam juntas; o relevo sai uma camada por vez, na ordem
    const layers = jobs.map((j) => Promise.all([pixels(j.color, C), pixels(j.normal, N)]));
    const core = await corePromise;
    const nb = N * N * 4, cb = C * C * 4;
    for (let k = 0; k < jobs.length; k++) {
      const [c, n] = await layers[k];
      const color = new Uint8Array(c.buffer, c.byteOffset, c.byteLength);
      const normal = new Uint8Array(n.buffer, n.byteOffset, n.byteLength);
      if (jobs[k].flip) for (let q = 1; q < nb; q += 4) normal[q] = 255 - normal[q];
      if (core) {
        const ptr = core.relief_bytes(nb + cb);
        const mem = new Uint8Array(core.memory.buffer, ptr, nb + cb);
        mem.set(normal, 0);
        mem.set(color, nb);
        core.relief_height(jobs[k].i, N, C);
        normal.set(new Uint8Array(core.memory.buffer, core.relief_bytes(nb + cb), nb));
      }
      post({ k: 'layer', i: jobs[k].i, color: color.buffer as ArrayBuffer, normal: normal.buffer as ArrayBuffer, heights: !!core }, [color.buffer as ArrayBuffer, normal.buffer as ArrayBuffer]);
    }
  } catch (err) {
    post({ k: 'error', message: String(err) });
  }
};
