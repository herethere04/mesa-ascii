import { useEffect, useRef, useState } from 'react';
import { app, shownEvents, shownGame, stage, ui, useStore } from '../store';
import { Renderer } from '../render/Renderer';
import { applyVision, controllable, handlePointer, myCreatures, setDisplayPositions, updateView } from './controller';
import { DiceStage, TurnBanner } from './DiceStage';
import { TopBar, DmPanel, LogPanel, InitiativeTable, CharPanel, Decisions, ContextMenu, Toasts, HelpOverlay } from './Hud';
import { SheetModal, LootModal, StealModal, CombatStartModal, RulesModal, SceneModal } from './Modals';

export function GameScreen() {
  const host = useRef<HTMLDivElement>(null);
  const rRef = useRef<Renderer | null>(null);
  const [ready, setReady] = useState(false);
  // texturas e modelos ainda chegando: um véu escuro cobre a cena (antes ela aparecia com cores provisórias)
  const [loaded, setLoaded] = useState(false);
  const role = useStore(app, (s) => s.role);
  const panel = useStore(ui, (s) => s.panel);
  const lootId = useStore(ui, (s) => s.lootId);
  const stealId = useStore(ui, (s) => s.stealTargetId);

  useEffect(() => {
    if (!host.current) return;
    const r = new Renderer(host.current);
    rRef.current = r;
    (window as unknown as { __r: Renderer }).__r = r;
    r.assetsReady.then(() => { if (rRef.current === r) setTimeout(() => setLoaded(true), 250); });
    r.onPointer = (p, kind) => handlePointer(r, p, kind);
    r.leftPans = () => ui.get().tool !== 'paint';
    // a visão acompanha a figura andando quadrado a quadrado (não pula para o destino no clique)
    setDisplayPositions((id) => r.displayTile(id));
    r.onTilesMoved = () => applyVision(r);
    const sync = () => {
      const g = shownGame();
      if (!g) return;
      r.sync(g);
      updateView(r);
    };
    sync();
    // foca no meu personagem
    const g = shownGame();
    if (g) {
      const mine = myCreatures(g).find((c) => c.sceneId === g.activeSceneId);
      if (mine) { r.focus(mine.x, mine.y, true); ui.set({ selectedId: mine.id }); }
    }
    // durante a rolagem dos dados a tela fica no estado congelado; quando o dado para, sincroniza
    let lastShown: unknown = null;
    const un1 = app.subscribe(() => { if (!stage.get().frozen) sync(); });
    const un6 = stage.subscribe(() => { const f = stage.get().frozen; if (f !== lastShown) { lastShown = f; sync(); } });
    const un2 = ui.subscribe(() => updateView(r));
    const un3 = shownEvents.on((e) => {
      if (e.k === 'move') r.animateMove(e.id, e.path);
      else if (e.k === 'hit') r.hit(e.id, e.amount, e.crit);
      else if (e.k === 'miss') r.floatText(e.id, 'errou', 'miss');
      else if (e.k === 'attack') r.lunge(e.id, e.target);
      else if (e.k === 'openLoot') ui.set({ lootId: e.container });
      else if (e.k === 'combatPrompt' && app.get().role === 'dm') ui.set({ panel: 'combatStart', combatPreselect: e.ids });
      else if (e.k === 'turn') onTurn(r, e.id, e.name, e.round);
    });
    let lastScene = app.get().game?.activeSceneId;
    const un4 = app.subscribe(() => {
      const gg = shownGame();
      if (gg && gg.activeSceneId !== lastScene) {
        lastScene = gg.activeSceneId;
        const mine = myCreatures(gg).find((c) => c.sceneId === gg.activeSceneId);
        const sc = gg.scenes[gg.activeSceneId];
        r.focus(mine?.x ?? sc.spawn.x, mine?.y ?? sc.spawn.y, true);
      }
    });
    // inventário aberto: só ele recebe teclado e mouse (a camada .w3-block cobre o resto da tela)
    let wasSheet = false;
    const un7 = ui.subscribe(() => { const on = ui.get().panel === 'sheet'; if (on !== wasSheet) { wasSheet = on; r.lockInput(on); } });
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select')) return;
      const k = e.key.toLowerCase();
      const u = ui.get();
      if (u.panel === 'sheet' && k !== 'escape' && k !== 'i' && k !== 'c') return;
      // Esc cancela o salto escolhido antes de tudo
      if (k === 'escape' && u.leap) { ui.set({ leap: null }); return; }
      // Esc com nada aberto: o mestre tira a seleção
      if (k === 'escape' && app.get().role === 'dm' && u.selectedId && u.panel === 'none' && !u.contextMenu && u.tool === 'select'
        && !document.querySelector('.ab-pop, .dm-fly')) ui.set({ selectedId: null });
      if (k === 'escape') ui.set({ panel: 'none', contextMenu: null, lootId: null, stealTargetId: null, ...(u.tool !== 'select' ? { tool: 'select' } : {}) });
      if (k === 'i' || k === 'c') {
        const gg = shownGame();
        const id = u.selectedId ?? (gg ? myCreatures(gg)[0]?.id : null);
        if (id) ui.set({ panel: u.panel === 'sheet' ? 'none' : 'sheet', sheetId: id });
      }
      if (k === 'f') {
        const gg = shownGame();
        const c = u.selectedId && gg ? gg.creatures[u.selectedId] : null;
        if (c) r.focus(c.x, c.y);
      }
    };
    window.addEventListener('keydown', onKey);
    setReady(true);
    return () => { un1(); un2(); un3(); un4(); un6(); un7(); window.removeEventListener('keydown', onKey); setDisplayPositions(null); r.dispose(); rRef.current = null; };
  }, []);

  return (
    <div className="game">
      <div className="viewport" ref={host} />
      <div className={`loading-veil ${loaded ? 'done' : ''}`}><span>acendendo as tochas…</span></div>
      {ready && rRef.current && (
        <>
          <TopBar renderer={rRef.current} />
          {role === 'dm' && <DmPanel />}
          <div className="rightcol">
            <LogPanel />
            <InitiativeTable />
          </div>
          <CharPanel renderer={rRef.current} />
          {role === 'dm' && <Decisions />}
          <ContextMenu />
          <Toasts />
          <DiceStage />
          <TurnBanner />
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

/** Começo de um turno: aviso grande na tela; seleciona e mostra quem joga (se for meu, ou o mestre). */
let bannerKey = 0;
function onTurn(r: Renderer, id: string, name: string, round: number) {
  const g = shownGame();
  const isDm = app.get().role === 'dm';
  const mine = !!g && controllable(g, id) && !isDm;
  const c = g?.creatures[id];
  const key = ++bannerKey;
  stage.set({ banner: { key, text: mine ? 'SUA VEZ' : `Vez de ${name}`, mine, round } });
  setTimeout(() => { if (stage.get().banner?.key === key) stage.set({ banner: null }); }, 1900);
  if (c && (mine || isDm)) {
    ui.set({ selectedId: id, contextMenu: null });
    r.focus(c.x, c.y);
  }
}
