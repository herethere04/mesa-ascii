import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';

/** Tamanho máximo do arquivo escolhido e o lado da foto final (quadrada, recortada em círculo no HUD). */
const MAX_BYTES = 500 * 1024;
const OUT = 256;
/** Lado do quadro do editor (px). */
const S = 220;

interface Draft { url: string; img: HTMLImageElement; zoom: number; x: number; y: number }

/**
 * Foto do retrato no HUD: a pessoa escolhe um arquivo (até 500 KB), arrasta e aproxima para enquadrar
 * o círculo, e a foto vira um quadrado pequeno (webp 256 px) guardado na ficha.
 */
export function FotoHud({ value, onChange }: { value?: string; onChange: (photo: string | undefined) => void }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [err, setErr] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  useEffect(() => () => { if (draft) URL.revokeObjectURL(draft.url); }, [draft?.url]);

  const pick = (f?: File) => {
    setErr('');
    if (!f) return;
    if (!f.type.startsWith('image/')) return setErr('Escolha um arquivo de imagem.');
    if (f.size > MAX_BYTES) return setErr(`A imagem tem ${Math.round(f.size / 1024)} KB; o máximo é 500 KB.`);
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => setDraft({ url, img, zoom: 1, x: 0, y: 0 });
    img.onerror = () => { URL.revokeObjectURL(url); setErr('Não foi possível abrir essa imagem.'); };
    img.src = url;
  };

  // geometria: a imagem cobre o quadro no zoom 1; o deslocamento é limitado para nunca sobrar borda vazia
  const geo = (d: Draft) => {
    const base = S / Math.min(d.img.naturalWidth, d.img.naturalHeight);
    const w = d.img.naturalWidth * base * d.zoom, h = d.img.naturalHeight * base * d.zoom;
    const mx = (w - S) / 2, my = (h - S) / 2;
    const x = Math.max(-mx, Math.min(mx, d.x)), y = Math.max(-my, Math.min(my, d.y));
    return { w, h, left: (S - w) / 2 + x, top: (S - h) / 2 + y, x, y };
  };
  const set = (p: Partial<Draft>) => setDraft((d) => {
    if (!d) return d;
    const n = { ...d, ...p };
    const g = geo(n);
    return { ...n, x: g.x, y: g.y };
  });

  const save = () => {
    if (!draft) return;
    const g = geo(draft), k = OUT / S;
    const cv = document.createElement('canvas');
    cv.width = cv.height = OUT;
    cv.getContext('2d')!.drawImage(draft.img, g.left * k, g.top * k, g.w * k, g.h * k);
    let out = cv.toDataURL('image/webp', 0.85);
    if (!out.startsWith('data:image/webp')) out = cv.toDataURL('image/jpeg', 0.85);
    onChange(out);
    setDraft(null);
  };

  const down = (e: RPointerEvent) => {
    if (!draft) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: draft.x, y: draft.y };
  };
  const move = (e: RPointerEvent) => {
    const d = drag.current;
    if (d) set({ x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py });
  };

  const input = <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />;

  if (draft) {
    const g = geo(draft);
    return (
      <div className="foto-hud">
        {input}
        <div className="foto-stage" style={{ width: S, height: S }} onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }}
          onWheel={(e) => set({ zoom: Math.max(1, Math.min(5, draft.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))) })}>
          <img src={draft.url} alt="" draggable={false} style={{ left: g.left, top: g.top, width: g.w, height: g.h }} />
          <div className="foto-mask" />
        </div>
        <div className="foto-ctl">
          <span className="hint">Arraste para enquadrar; a roda ou a barra aproximam. O círculo é o que aparece no HUD.</span>
          <label>Zoom <input type="range" min={1} max={5} step={0.01} value={draft.zoom} onChange={(e) => set({ zoom: +e.target.value })} /></label>
          <div className="row">
            <button className="primary" onClick={save}>Usar esta foto</button>
            <button onClick={() => file.current?.click()}>Outra imagem</button>
            <button onClick={() => setDraft(null)}>Cancelar</button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="foto-hud">
      {input}
      <div className="foto-prev">{value ? <img src={value} alt="" /> : <span className="dim small">sem foto</span>}</div>
      <div className="foto-ctl">
        <span className="hint">Imagem sua (até 500 KB) para o retrato redondo do HUD. Sem foto, o HUD mostra o modelo 3D.</span>
        <div className="row">
          <button onClick={() => file.current?.click()}>{value ? 'Trocar foto' : 'Escolher foto'}</button>
          {value && <button onClick={() => onChange(undefined)}>Remover</button>}
        </div>
        {err && <div className="foto-err">{err}</div>}
      </div>
    </div>
  );
}
