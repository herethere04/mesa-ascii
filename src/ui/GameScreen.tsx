import { subscribeCharacterModels } from '../render/characterModels';
import { useEffect, useRef, useState } from 'react';
import { app, shownEvents, shownGame, stage, ui, useStore } from '../store';
import { takeRenderer, type Renderer } from '../render/Renderer';
import { LoadingScreen } from './Loading';
import { afterPaint } from './hooks';
import { Andares } from './Andares';
import { applyVision, controllable, handlePointer, myCreatures, setDisplayPositions, updateView } from './controller';
import { DiceStage, TurnBanner } from './DiceStage';
import { fxClock } from './present';
import { warmPortraits } from '../render/portrait';
import { send } from '../net/session';
import { preloadImages, preloadPortraits } from './preload';
import { StealCard } from './StealCard';
import { TopBar, DmPanel, LogPanel, InitiativeTable, CharPanel, Decisions, TeleportAsk, ContextMenu, Toasts, HelpOverlay, RemovedNotice } from './Hud';
import { SheetModal, LootModal, StealModal, CombatStartModal, RulesModal, SceneModal } from './Modals';

export function GameScreen({ intro, playIntro }: { intro: boolean; playIntro: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const rRef = useRef<Renderer | null>(null);
  const [ready, setReady] = useState(false);
  // véu de carregamento: cobre a cena enquanto ela é montada, os shaders compilam e as texturas chegam
  // (sem ele a página parecia travada e o mapa aparecia com cores provisórias)
  const [veil, setVeil] = useState<{ on: boolean; text: string; failed?: boolean }>({ on: true, text: 'Preparando a mesa…' });
  const role = useStore(app, (s) => s.role);
  const panel = useStore(ui, (s) => s.panel);
  const lootId = useStore(ui, (s) => s.lootId);
  const stealId = useStore(ui, (s) => s.stealTargetId);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dead = false;
    let stop: (() => void) | null = null;
    // espera o véu chegar à tela: montar a cena segura a página por um instante
    let renderer: Renderer | undefined;
    // o navegador derruba o contexto de vídeo quando falta memória ou o driver reinicia: a mesa é refeita
    // num contexto novo, sem perder a partida; se cair de novo logo em seguida, avisa
    const falls: number[] = [];
    function recover() {
      if (dead) return;
      falls.push(performance.now());
      stop?.();
      stop = null;
      setReady(false);
      if (falls.length > 2 && falls[falls.length - 1] - falls[falls.length - 3] < 120000) {
        setVeil({ on: true, failed: true, text: 'A placa de vídeo parou de responder. Feche outros programas e abas e recarregue a página.' });
        return;
      }
      setVeil({ on: true, text: 'A placa de vídeo reiniciou. Refazendo a mesa…' });
      setTimeout(run, 1000);
    }
    async function prepare(container: HTMLElement) {
      if (dead) return;
      const images = preloadImages();
      const r = renderer = takeRenderer(container);
      r.hold(true);
      r.onLost = recover;
      await Promise.all([r.assetsReady, images]);
      if (!dead && !r.lost) stop = start(r);
    }
    const run = () => void prepare(el).catch(e => {
      if (dead) return;
      console.error(e);
      setVeil({ on: true, failed: true, text: 'Falha ao preparar a mesa. Recarregue a página.' });
    });
    afterPaint(run);
    return () => { dead = true; if (stop) stop(); else renderer?.detach(); };
  }, []);

  function start(r: Renderer) {
    rRef.current = r;
    // atalho de depuração no console, só no desenvolvimento
    if (import.meta.env.DEV) (window as unknown as { __r: Renderer }).__r = r;
    let shown = false;
    const lift = () => {
      if (rRef.current !== r) return;
      if (switching) return;
      r.hold(false);
      // o véu sai quando o primeiro quadro da cena pronta já está na tela
      r.afterFrame(() => { if (rRef.current === r && !switching) { shown = true; setVeil((v) => ({ ...v, on: false })); warm(); } });
    };
    // compila e envia tudo à placa de vídeo antes de levantar o véu; os retratos usam outro contexto
    // WebGL e vêm depois, para não disputar a compilação
    const open = async () => {
      await r.warm();
      const g = shownGame();
      if (g && rRef.current === r) await preloadPortraits(g);
      lift();
    };
    r.onPointer = (p, kind) => handlePointer(r, p, kind);
    r.leftPans = () => ui.get().tool !== 'paint';
    // a visão acompanha a figura andando quadrado a quadrado (não pula para o destino no clique)
    setDisplayPositions((id) => r.displayTile(id));
    r.onTilesMoved = () => applyVision(r);
    // troca de mapa: escurece a tela primeiro, monta o mapa novo por baixo e só então mostra
    let builtScene: string | null = null;
    let switching = false;
    const sync = () => {
      if (switching) return;
      const g = shownGame();
      if (!g) return;
      if (builtScene !== null && g.activeSceneId !== builtScene) {
        switching = true;
        playIntro();
        setVeil({ on: true, text: 'preparando o mapa…' });
        r.hold(true);
        shown = false;
        afterPaint(() => {
          if (rRef.current !== r) return;
          switching = false;
          builtScene = shownGame()?.activeSceneId ?? builtScene;
          sync();
          void open();
        });
        return;
      }
      builtScene = g.activeSceneId;
      r.sync(g);
      updateView(r);
    };
    sync();
    void open();
    // foca no meu personagem
    const g = shownGame();
    if (g) {
      const mine = myCreatures(g).find((c) => c.sceneId === g.activeSceneId);
      if (mine) { r.focus(mine.x, mine.y, true); ui.set({ selectedId: mine.id }); }
    }
    // durante a rolagem dos dados a tela fica no estado congelado; quando o dado para, sincroniza
    let lastShown: unknown = null;
    const stopModels = subscribeCharacterModels(sync);
    const un1 = app.subscribe(() => { if (!stage.get().frozen) sync(); });
    const un6 = stage.subscribe(() => { const f = stage.get().frozen; if (f !== lastShown) { lastShown = f; sync(); } });
    const un2 = ui.subscribe(() => { if (!switching) updateView(r); });
    const un3 = shownEvents.on((e) => {
      if (e.k === 'move') r.animateMove(e.id, e.path);
      else if (e.k === 'warp') r.warp(e.id, e.x, e.y);
      else if (e.k === 'hit') r.hit(e.id, e.amount, e.crit);
      else if (e.k === 'miss') r.miss(e.id);
      else if (e.k === 'heal') r.heal(e.id, e.amount);
      else if (e.k === 'smite') r.smite(e.id, e.dark);
      else if (e.k === 'aspect') { r.smite(e.id, true); r.floatText(e.id, 'Aspecto Terrível', 'miss el-necrotic'); }
      else if (e.k === 'attack') fxClock.impact = r.lunge(e.id, e.target, fxClock.next);
      else if (e.k === 'spell') fxClock.impact = r.spellFx(e);
      else if (e.k === 'openLoot') ui.set({ lootId: e.container, lootAt: performance.now() + Math.max(e.wait ?? 0, app.get().role === 'dm' ? 0 : r.walkTime(ui.get().selectedId ?? '')) * 1000 });
      else if (e.k === 'combatPrompt' && app.get().role === 'dm') {
        // com combate em andamento, quem falta entra na ordem (iniciar de novo zeraria a rodada)
        const cb = app.get().game?.combat;
        if (!cb) ui.set({ panel: 'combatStart', combatPreselect: e.ids });
        else for (const id of e.ids) if (!cb.order.some((o) => o.creatureId === id)) send({ t: 'dm.addToCombat', id });
      }
      else if (e.k === 'turn') onTurn(r, e.id, e.name, e.round);
    });
    let lastScene = app.get().game?.activeSceneId;
    // fotos do HUD feitas com a tela ociosa (o primeiro clique numa criatura não espera o retrato);
    // só depois do véu: o retrato usa outro contexto WebGL e compilaria junto com a cena
    let warmT = 0;
    const warm = () => {
      if (!shown) return;
      clearTimeout(warmT);
      warmT = window.setTimeout(() => {
        const gg = app.get().game;
        if (gg) warmPortraits(Object.values(gg.creatures).filter((c) => c.sceneId === gg.activeSceneId && !c.dead));
      }, 1200);
    };
    const un4 = app.subscribe(() => {
      warm();
      const gg = shownGame();
      if (gg && gg.activeSceneId !== lastScene) {
        lastScene = gg.activeSceneId;
        if (ui.get().teleAt) ui.set({ teleAt: null });
        // saque e furto abertos eram da cena anterior
        if (ui.get().lootId || ui.get().stealTargetId) ui.set({ lootId: null, stealTargetId: null });
        const mine = myCreatures(gg).find((c) => c.sceneId === gg.activeSceneId);
        const sc = gg.scenes[gg.activeSceneId];
        r.focus(mine?.x ?? sc.spawn.x, mine?.y ?? sc.spawn.y, true);
      }
    });
    // inventário aberto: só ele recebe teclado e mouse (a camada .w3-block cobre o resto da tela)
    let wasSheet = false;
    const un7 = ui.subscribe(() => { const on = ui.get().panel === 'sheet'; if (on !== wasSheet) { wasSheet = on; r.lockInput(on); } });
    const onKey = (e: KeyboardEvent) => {
      if (!shown) return;
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select')) return;
      const k = e.key.toLowerCase();
      const u = ui.get();
      if (u.panel === 'sheet' && k !== 'escape' && k !== 'i' && k !== 'c') return;
      // abrindo um baú: nada de atalhos até a animação terminar e o saque aparecer
      if (u.lootId && performance.now() < u.lootAt) return;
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
    return () => { stopModels(); clearTimeout(warmT); un1(); un2(); un3(); un4(); un6(); un7(); window.removeEventListener('keydown', onKey); setDisplayPositions(null); r.detach(); rRef.current = null; };
  }

  return (
    <div className="game" inert={intro}>
      <div className="viewport" ref={host} />
      {!intro && veil.on && <LoadingScreen title={veil.text} progress={!veil.failed} failed={veil.failed} />}
      {ready && rRef.current && (
        <>
          <TopBar />
          {role === 'dm' && <DmPanel />}
          <div className="rightcol">
            <LogPanel />
            <Andares />
            <InitiativeTable renderer={rRef.current} />
          </div>
          <CharPanel renderer={rRef.current} />
          {role === 'dm' && <Decisions />}
          {role === 'dm' && <TeleportAsk />}
          <ContextMenu />
          <Toasts />
          <StealCard />
          <DiceStage />
          <TurnBanner />
          <HelpOverlay />
          {role === 'player' && <RemovedNotice renderer={rRef.current} />}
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
  stage.set({ banner: { key, text: mine ? 'Sua vez' : `Vez de ${name}`, mine, round } });
  setTimeout(() => { if (stage.get().banner?.key === key) stage.set({ banner: null }); }, 1900);
  if (c && (mine || isDm)) {
    ui.set({ selectedId: id, contextMenu: null });
    r.focus(c.x, c.y);
  } else if (g && !isDm) {
    // acabou o turno do morto-vivo controlado: volta para o personagem do jogador
    const sel = ui.get().selectedId ? g.creatures[ui.get().selectedId!] : null;
    const own = myCreatures(g).find((o) => o.sceneId === g.activeSceneId && !o.dead) ?? myCreatures(g)[0];
    if (sel && own && sel.ownerKey !== app.get().playerKey) { ui.set({ selectedId: own.id, contextMenu: null }); r.focus(own.x, own.y); }
  }
}
