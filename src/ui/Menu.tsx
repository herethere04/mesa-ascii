import { useCallback, useEffect, useRef, useState } from 'react';
import { app, useStore } from '../store';
import { Renderer } from '../render/Renderer';
import { newDemoCampaign } from '../game/demo';
import type { GameState } from '../game/types';
import { MenuDm } from './MenuDm';
import { MenuPlayer } from './MenuPlayer';
import { afterPaint } from './hooks';

type View = 'home' | 'dm' | 'player';

export function Menu() {
  const bg = useRef<HTMLDivElement>(null);
  const rend = useRef<Renderer | null>(null);
  const demo = useRef<GameState | null>(null);
  const error = useStore(app, (s) => s.error);
  const [view, setView] = useState<View>(() => (sessionStorage.getItem('mesa-menu-view') as View) || 'home');

  // cena de fundo girando devagar
  // o menu aparece na hora; a cena é montada depois e surge aos poucos quando os shaders e texturas ficam prontos
  const [bgOn, setBgOn] = useState(false);
  useEffect(() => {
    const el = bg.current;
    if (!el) return;
    let r: Renderer | null = null;
    let t = 0;
    let dead = false;
    afterPaint(() => {
      if (dead) return;
      const rr = new Renderer(el);
      r = rr;
      rend.current = rr;
      demo.current = newDemoCampaign();
      rr.sync(demo.current);
      rr.focus(14, 15, true);
      t = window.setInterval(() => rr.rotate(0.0025), 16);
      rr.warm().then(() => rr.assetsReady).then(() => rr.warm()).then(() => { if (!dead) setBgOn(true); });
    });
    return () => { dead = true; clearInterval(t); r?.dispose(); rend.current = null; };
  }, []);

  /** Mostra no fundo um lugar de uma campanha (ou a demonstração, se nada for escolhido). */
  const preview = useCallback((g: GameState | null, sceneId?: string) => {
    const r = rend.current;
    if (!r) return;
    const base = g ?? demo.current;
    if (!base) return;
    const sid = sceneId && base.scenes[sceneId] ? sceneId : base.activeSceneId;
    r.sync({ ...base, activeSceneId: sid });
    const sc = base.scenes[sid];
    if (g) r.focus(sc.spawn.x, sc.spawn.y, true);
    else r.focus(14, 15, true);
  }, []);

  const go = (v: View) => {
    setView(v);
    sessionStorage.setItem('mesa-menu-view', v);
    app.set({ error: null });
    if (v !== 'dm') preview(null);
  };

  return (
    <div className="menu">
      <div className={'menu-bg' + (bgOn ? ' on' : '')} ref={bg} />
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
        {view === 'dm' && <MenuDm onBack={() => go('home')} preview={preview} />}
        {view === 'player' && <MenuPlayer onBack={() => go('home')} />}

        {error && <div className="error">! {error}</div>}
        {view !== 'home' && <div className="foot dim">Dica: para testar sozinho, abra a mesa em modo Local e entre como jogador em outra aba.</div>}
      </div>
    </div>
  );
}
