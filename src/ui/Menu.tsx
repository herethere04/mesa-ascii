import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { app, useStore } from '../store';
import { LoadingScreen } from './Loading';
const MenuDm = lazy(() => import('./MenuDm').then(m => ({ default: m.MenuDm })));
const MenuPlayer = lazy(() => import('./MenuPlayer').then(m => ({ default: m.MenuPlayer })));
type View = 'home' | 'dm' | 'player';
export function Menu() {
  const error = useStore(app, s => s.error);
  const connecting = useStore(app, s => s.connecting);
  const [view, setView] = useState<View>(() => (sessionStorage.getItem('mesa-menu-view') as View) || 'home');
  const [previewReady, setPreviewReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    import('../render/dungeon').then(({ drawDungeon }) => {
      if (!cancelled && canvas.current) dispose = drawDungeon(canvas.current);
    }).catch(err => console.warn('Prévia indisponível', err)).finally(() => {
      if (!cancelled) setPreviewReady(true);
    });
    return () => { cancelled = true; dispose?.(); };
  }, []);
  const go = (v: View) => {
    setView(v);
    sessionStorage.setItem('mesa-menu-view', v);
    app.set({ error: null });
  };

  return (
    <div className="menu">
      <div className="menu-bg">
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      {!previewReady && <LoadingScreen title="Abrindo o menu…" />}
      {connecting && <LoadingScreen title="Conectando à mesa…" />}
      <Suspense fallback={<LoadingScreen title="Preparando o menu…" />}>
        <div className={'menu-panel' + (view === 'dm' ? ' wide' : '')}>
          <h1 className="logo">Mesa <span>Sombria</span></h1>
          <div className="subtitle">“Acendam as tochas. A noite é longa e os dados não perdoam.”</div>

          {view === 'home' && (
            <>
              <div className="roles">
                <button className="role" onClick={() => go('dm')}>
                  <span className="glyph">♛</span>
                  <b>MESTRE</b>
                  <span>Suas campanhas, o mapa de cada uma e os lugares. Escolha onde começar e abra a mesa para o grupo.</span>
                </button>
                <button className="role" onClick={() => go('player')}>
                  <span className="glyph">⚔</span>
                  <b>JOGADOR</b>
                  <span>Seus personagens e fichas. Crie um novo ou entre na mesa de um mestre com o código da sala.</span>
                </button>
              </div>
              <div className="dim small" style={{ marginTop: 12 }}>mesa de RPG por turnos · P2P · regras SRD 5.2 + regras da casa</div>
            </>
          )}
          {view === 'dm' && <MenuDm onBack={() => go('home')} />}
          {view === 'player' && <MenuPlayer onBack={() => go('home')} />}

          {error && <div className="error">! {error}</div>}
          {view !== 'home' && <div className="foot dim">Dica: para testar sozinho, abra a mesa em modo Local e entre como jogador em outra aba.</div>}
        </div>
      </Suspense>
    </div>
  );
}
