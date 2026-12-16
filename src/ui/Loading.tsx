import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { loading, loadSummary, type LoadState } from '../render/loading';

/** Linha miúda com todas as etapas que já começaram: "texturas 14/14 · relevo 7/7 · …". */
function detail(s: LoadState) {
  const out: string[] = [];
  const add = (name: string, [d, t]: [number, number]) => { if (t > 0) out.push(`${name} ${Math.min(d, t)}/${t}`); };
  add('texturas', s.tex);
  add('relevo', s.relief);
  add('modelos', s.models);
  if (s.warming && s.shaders[1] > 0) add('cena', s.shaders);
  return out.join(' · ');
}

/**
 * Progresso do preparo da cena 3D (texturas, relevo, modelos e shaders).
 * Completo: bloco central do véu da mesa. Compacto: indicador discreto no canto do menu,
 * que aparece enquanto o fundo prepara (e em preparos longos depois, ao trocar de lugar).
 */
export function LoadProgress({ compact = false, hidden = false, title }: { compact?: boolean; hidden?: boolean; title?: string }) {
  const s = useStore(loading, (x) => x);
  const { label, frac } = loadSummary(s);
  // no menu, um preparo curto (tudo já compilado) não chega a piscar o indicador
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!compact || !s.warming) { setLate(false); return; }
    const t = setTimeout(() => setLate(true), 600);
    return () => clearTimeout(t);
  }, [compact, s.warming]);
  const on = !compact || !hidden || late;
  // a barra nunca anda para trás enquanto o mesmo carregamento está na tela
  const top = useRef(0);
  top.current = on ? Math.max(top.current, frac) : 0;
  const pct = `${Math.round(top.current * 100)}%`;
  if (compact) {
    return (
      <div className={'load-mini' + (on ? ' on' : '')} aria-hidden={!on}>
        <div className="load-bar"><i style={{ width: pct }} /></div>
        <span>{label}</span>
      </div>
    );
  }
  return (
    <div className="load-box" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(top.current * 100)}>
      {title && <div className="load-title">{title}</div>}
      <div className="load-bar"><i style={{ width: pct }} /></div>
      <div className="load-step">{label}</div>
      <div className="load-detail">{detail(s)}</div>
    </div>
  );
}
