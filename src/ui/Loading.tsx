import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { loading, loadSummary, type LoadState } from '../render/loading';

/** Linha miúda com todas as etapas que já começaram: "texturas 14/14 · relevo 7/7 · …". */
function detail(s: LoadState) {
  const out: string[] = [];
  const add = (name: string, [d, t]: [number, number]) => { if (t > 0) out.push(`${name} ${Math.min(d, t)}/${t}`); };
  add('texturas', s.tex);
  add('relevo', s.relief);
  add('modelos', s.models);
  add('peças', s.stock);
  add('imagens', s.images);
  if (s.warming && s.shaders[1] > 0) add('cena', s.shaders);
  return out.join(' · ');
}


/** O diálogo nativo cobre inclusive os painéis e impede interações sob o véu. */
export function LoadingScreen({ title, progress = false, failed = false }: { title: string; progress?: boolean; failed?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 45000);
    return () => clearTimeout(timer);
  }, []);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="loading-veil" aria-label={title} onCancel={e => e.preventDefault()}>
      <div className="load-box">
        <div className="load-brand">Mesa Sombria</div>
        <div className="load-title" role="status">{title}</div>
        {!failed && (progress ? <Progress /> : <div className="load-bar pending"><i /></div>)}
        {(slow || failed) && <button onClick={() => location.reload()}>Recarregar página</button>}
      </div>
    </dialog>
  );
}

function Progress() {
  const state = useStore(loading, x => x);
  const { label, frac } = loadSummary(state);
  const top = useRef(0);
  top.current = Math.max(top.current, Math.min(99, Math.round(frac * 100)));
  return <>
    <div className="load-bar" role="progressbar" aria-label="Preparação da cena" aria-valuenow={top.current}>
      <i style={{ width: top.current + '%' }} />
    </div>
    <div className="load-step">{label}</div>
    <div className="load-detail">{detail(state)}</div>
  </>;
}
