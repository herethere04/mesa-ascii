import { useEffect, useRef, useState } from 'react';
import { app, events, ui, useStore } from '../store';
import { Renderer } from '../render/Renderer';
import { applyVision, handlePointer, myCreatures, setDisplayPositions, updateView } from './controller';
import { TopBar, DmPanel, LogPanel, InitiativeBar, ActionBar, Decisions, ContextMenu, Toasts, HelpOverlay } from './Hud';
import { SheetModal, LootModal, StealModal, CombatStartModal, RulesModal, SceneModal } from './Modals';

export function GameScreen() {
  const host = useRef<HTMLDivElement>(null);
  const rRef = useRef<Renderer | null>(null);
  const [ready, setReady] = useState(false);
  const role = useStore(app, (s) => s.role);
  const panel = useStore(ui, (s) => s.panel);
  const lootId = useStore(ui, (s) => s.lootId);
  const stealId = useStore(ui, (s) => s.stealTargetId);

  useEffect(() => {
    if (!host.current) return;
    const r = new Renderer(host.current);
    rRef.current = r;
    (window as unknown as { __r: Renderer }).__r = r;
    r.onPointer = (p, kind) => handlePointer(r, p, kind);
    r.leftPans = () => ui.get().tool !== 'paint';
    // a visão acompanha a figura andando quadrado a quadrado (não pula para o destino no clique)
    setDisplayPositions((id) => r.displayTile(id));
    r.onTilesMoved = () => applyVision(r);
    const sync = () => {
      const g = app.get().game;
      if (!g) return;
      r.sync(g);
      updateView(r);
    };
    sync();
    // foca no meu personagem
    const g = app.get().game;
    if (g) {
      const mine = myCreatures(g).find((c) => c.sceneId === g.activeSceneId);
      if (mine) { r.focus(mine.x, mine.y, true); ui.set({ selectedId: mine.id }); }
    }
    const un1 = app.subscribe(sync);
    const un2 = ui.subscribe(() => updateView(r));
    const un3 = events.on((e) => {
      if (e.k === 'move') r.animateMove(e.id, e.path);
      else if (e.k === 'hit') r.hit(e.id, e.amount, e.crit);
      else if (e.k === 'miss') r.floatText(e.id, 'errou', 'miss');
      else if (e.k === 'attack') r.lunge(e.id, e.target);
      else if (e.k === 'openLoot') ui.set({ lootId: e.container });
      else if (e.k === 'combatPrompt' && app.get().role === 'dm') ui.set({ panel: 'combatStart', combatPreselect: e.ids });
    });
    let lastScene = app.get().game?.activeSceneId;
    const un4 = app.subscribe(() => {
      const gg = app.get().game;
      if (gg && gg.activeSceneId !== lastScene) {
        lastScene = gg.activeSceneId;
        const mine = myCreatures(gg).find((c) => c.sceneId === gg.activeSceneId);
        const sc = gg.scenes[gg.activeSceneId];
        r.focus(mine?.x ?? sc.spawn.x, mine?.y ?? sc.spawn.y, true);
      }
    });
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select')) return;
      const k = e.key.toLowerCase();
      const u = ui.get();
      if (k === 'escape') ui.set({ panel: 'none', contextMenu: null, lootId: null, stealTargetId: null, ...(u.tool !== 'select' ? { tool: 'select' } : {}) });
      if (k === 'i' || k === 'c') {
        const gg = app.get().game;
        const id = u.selectedId ?? (gg ? myCreatures(gg)[0]?.id : null);
        if (id) ui.set({ panel: u.panel === 'sheet' ? 'none' : 'sheet', sheetId: id });
      }
      if (k === 'f') {
        const gg = app.get().game;
        const c = u.selectedId && gg ? gg.creatures[u.selectedId] : null;
        if (c) r.focus(c.x, c.y);
      }
      if (k === 'tab') {
        e.preventDefault();
        ui.set({ view: u.view === 'ascii' ? 'raw' : 'ascii' });
      }
    };
    window.addEventListener('keydown', onKey);
    const un5 = ui.subscribe(() => r.setRaw(ui.get().view === 'raw'));
    setReady(true);
    return () => { un1(); un2(); un3(); un4(); un5(); window.removeEventListener('keydown', onKey); setDisplayPositions(null); r.dispose(); rRef.current = null; };
  }, []);

  return (
    <div className="game">
      <div className="viewport" ref={host} />
      {ready && rRef.current && (
        <>
          <TopBar renderer={rRef.current} />
          {role === 'dm' && <DmPanel />}
          <LogPanel />
          <InitiativeBar />
          <ActionBar renderer={rRef.current} />
          {role === 'dm' && <Decisions />}
          <ContextMenu />
          <Toasts />
          <HelpOverlay />
          {panel === 'sheet' && <SheetModal />}
          {panel === 'combatStart' && <CombatStartModal />}
          {panel === 'rules' && <RulesModal />}
          {panel === 'scenes' && <SceneModal />}
          {lootId && <LootModal />}
          {stealId && <StealModal />}
        </>
      )}
    </div>
  );
}
