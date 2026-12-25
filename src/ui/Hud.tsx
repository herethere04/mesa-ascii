import { preloadNpcModel } from '../render/characterModels';
import { BAROVIA } from '../game/visuals';
import { HpFill, TempHp } from './HpFill';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { app, events, shownEvents, ui, useStore, type Tool } from '../store';
import { useGame, useIsDm, useSeesAll } from './hooks';
import { leaveGame, exportSave, trySave, send, rejoinTable } from '../net/session';
import { remember } from '../net/characters';
import { currentCombatant, moveLeft, visibleLog, type GameEvent, speedOf } from '../game/engine';
import { abilityScore } from '../game/sintonia';
import { ActionBar } from './ActionBar';
import { SPELL } from '../game/dnd/dados';
import { createPortal } from 'react-dom';
import { armorClass, creatureFromTemplate, mod } from '../game/templates';
import { ITEMS, item } from '../game/items';
import { findMonster, listMonsters } from '../net/bestiary';
import { BUILTIN_MONSTER } from '../game/dnd/bestiario';
import { crLabel } from '../game/dnd/monstros';
import { Bestiario } from './bestiario/Bestiario';
import { dist } from '../game/grid';
import { containerAt, controllable, creatureAt, moveBudget, myCreatures, screenLight, visibleToMe } from './controller';
import { LIGHT_LABEL, sensesOf, sensesText } from '../game/vision';
import type { Renderer } from '../render/Renderer';
import type { Creature, GameState, PropKind, TileCode } from '../game/types';
import { UiIcon } from './icones';
import { ItemGlossary } from './Glossario';
import { chestThumb, portrait, propThumb } from '../render/portrait';
import { useFigurePortrait } from './useFigurePortrait';
import { CloseBtn, HUD_ART } from './botoes';
import { Glifo, type GlifoId } from './glifos';

// ------------------------------------------------------------------ barra superior

/** Olho do modo streaming: fechado, a tela do mestre fica igual à dos jogadores (para transmitir). */
function StreamEye() {
  const on = useStore(ui, (s) => s.stream);
  const flip = () => { remember('mesa-stream', on ? '0' : '1'); ui.set({ stream: !on }); };
  return (
    <button className={`stream-eye ${on ? 'on' : ''}`} onClick={flip}
      title={on ? 'Modo streaming ligado: a tela mostra só o que os jogadores veem (sem PV dos inimigos). Clique para voltar à visão do mestre.' : 'Modo streaming: deixar a tela igual à dos jogadores (visão limitada, sem PV dos inimigos)'}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {on ? <>
          <path d="M3 12c2.5-4 5.5-6 9-6s6.5 2 9 6c-2.5 4-5.5 6-9 6s-6.5-2-9-6z" opacity="0.35" />
          <path d="M4 4l16 16" />
        </> : <>
          <path d="M3 12c2.5-4 5.5-6 9-6s6.5 2 9 6c-2.5 4-5.5 6-9 6s-6.5-2-9-6z" />
          <circle cx="12" cy="12" r="3" />
        </>}
      </svg>
      {on ? ' streaming' : ''}
    </button>
  );
}

export function TopBar() {
  const g = useGame();
  const isDm = useIsDm();
  const room = useStore(app, (s) => s.roomCode);
  const online = useStore(app, (s) => s.online);
  if (!g) return null;
  const sc = g.scenes[g.activeSceneId];
  const players = Object.values(g.players);
  return (
    <div className="topbar">
      <span className="brand">Mesa Sombria</span>
      <span className="sep">|</span>
      <span title="Campanha">{g.campaign.name}</span>
      <span className="sep">/</span>
      <span className="gold">{sc.name}</span>
      <span className="sep">|</span>
      <span title="Passe este código aos jogadores" className="room" onClick={() => navigator.clipboard?.writeText(room)}>
        sala <b>{room}</b> <span className="dim">({online ? 'online' : 'local'})</span>
      </span>
      <span className="sep">|</span>
      <span className="dim">{isDm ? 'Mestre' : 'Jogador'}</span>
      {players.length > 0 && (
        <span className="players">
          {players.map((p) => <span key={p.key} className={p.online ? 'on' : 'off'} title={p.online ? 'online' : 'offline'}>{p.online ? '●' : '○'} {p.name}</span>)}
        </span>
      )}
      <span className="grow" />
      {isDm && <StreamEye />}
      {isDm && <button onClick={() => { if (trySave(app.get().game ?? g)) events.emit({ k: 'toast', to: 'all', text: 'Jogo salvo.', tone: 'good' }); }}>salvar</button>}
      {isDm && <button onClick={() => exportSave(app.get().game ?? g)}>exportar</button>}
      <button onClick={() => { if (confirm(isDm ? 'Fechar a mesa? O jogo é salvo automaticamente.' : 'Sair da mesa?')) leaveGame(); }}>sair</button>
    </div>
  );
}

// ------------------------------------------------------------------ painel do mestre

// terreno: amostra da textura de verdade de cada piso (as mesmas do chão 3D)
const TEX: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/tex/*_c.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
    .map(([path, url]) => [path.replace(/^.*\/(.+)_c\.jpg$/, '$1'), url]),
);
export const TILE_IMAGES = Object.values(TEX);
const swatch = (tex?: string, bg?: string): CSSProperties => (tex && TEX[tex] ? { backgroundImage: `url(${TEX[tex]})` } : { background: bg ?? '#000' });
const TILES: [TileCode, string, CSSProperties][] = [
  ['g', 'Grama', swatch('sparse_grass')], ['d', 'Terra', swatch('forest_ground_04')], ['s', 'Piso de pedra', swatch('mossy_cobblestone')],
  ['w', 'Água', swatch(undefined, 'radial-gradient(circle at 35% 30%, #4a6c80, #14283a 55%, #08121c)')], ['b', 'Ponte/madeira', swatch('dark_wooden_planks')],
  ['#', 'Parede', swatch('mossy_stone_wall')], [' ', 'Vazio', swatch(undefined, '#000')],
];
let npcFigure: string | null | undefined;
/** Figura 3D de uma criatura para o botão Criaturas (feita uma vez). */
const npcThumb = () => (npcFigure === undefined ? (npcFigure = portrait(creatureFromTemplate('skeleton', '', 0, 0), 72, 96)) : npcFigure);
export const PROPS: [PropKind, string][] = [['cypress', 'Cipreste'], ['tree', 'Árvore'], ['rock', 'Rocha'], ['torch', 'Tocha'], ['brazier', 'Braseiro'], ['pillar', 'Pilar'], ['ruin', 'Ruína'], ['tower', 'Torre'], ['stairs', 'Escada'], ['deadtree', 'Árvore morta'], ['grave', 'Lápide'], ['bones', 'Ossada'], ['banner', 'Estandarte']];

type DmMenu = 'tools' | 'move' | 'combat' | 'scene' | 'rest' | 'horror' | 'items';

const TOOL_LABEL: Record<Tool, string> = { select: 'Selecionar', paint: 'Terreno', prop: 'Objetos', npc: 'Criaturas', chest: 'Baú', erase: 'Apagar' } as Record<Tool, string>;

export function DmPanel() {
  const g = useGame();
  const tool = useStore(ui, (s) => s.tool);
  const paintTile = useStore(ui, (s) => s.paintTile);
  const propKind = useStore(ui, (s) => s.propKind);
  const npcTemplate = useStore(ui, (s) => s.npcTemplate);
  const brush = useStore(ui, (s) => s.brush);
  const selectedId = useStore(ui, (s) => s.selectedId);
  const dmVisionId = useStore(ui, (s) => s.dmVisionId);
  const [menu, setMenu] = useState<DmMenu | null>(null);
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.overlay')) setMenu(null); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [menu]);
  if (!g) return null;
  const sc = g.scenes[g.activeSceneId];
  const pcs = Object.values(g.creatures).filter((c) => c.kind === 'pc');
  const scenePcs = pcs.filter((c) => c.sceneId === g.activeSceneId && !c.dead);
  const sel = selectedId ? g.creatures[selectedId] : null;
  const freeCount = pcs.filter((c) => g.canMove[c.id]).length;
  const T = (t: Tool, label: string, pic: ReactNode) => (
    <button className={`tl-btn ${tool === t ? 'on' : ''}`} onClick={() => ui.set({ tool: t })}><span className="tl-pic">{pic}</span>{label}</button>
  );
  const img = (url: string | null) => (url ? <img src={url} alt="" draggable={false} /> : null);
  const B = (id: DmMenu, icon: GlifoId, label: string, status: string, cls = '') => (
    <button className={`dm-btn ${menu === id ? 'on' : ''} ${cls}`} onClick={() => setMenu(menu === id ? null : id)}>
      <span className="dm-ic"><Glifo id={icon} /></span>
      <span className="dm-l">{label}<span className="dm-s">{status}</span></span>
      <span className="dm-arrow">›</span>
    </button>
  );
  const AMBIENT: Record<string, string> = { night: 'noite', dusk: 'entardecer', day: 'dia', dungeon: 'masmorra' };

  let fly: ReactNode = null;
  // ferramentas: os botões numa caixa; as opções da ferramenta escolhida abrem numa caixa à parte, ao lado
  let sub: ReactNode = null;
  if (menu === 'tools') {
    fly = (
      <>
        <h4>Ferramentas</h4>
        <div className="tl-col">
          {T('select', 'Selecionar', <UiIcon id="tool_select" />)}
          {T('paint', 'Terreno', <span className="tl-sw" style={TILES[0][2]} />)}
          {T('prop', 'Objetos', img(propThumb('torch')))}
          {T('npc', 'Criaturas', img(npcThumb()))}
          {T('chest', 'Baú', img(chestThumb()))}
          {T('erase', 'Apagar', <UiIcon id="tool_erase" />)}
        </div>
        {tool === 'select' && <div className="hint">clique numa criatura para selecionar; clique num adversário dela para agir</div>}
        {tool === 'chest' && <div className="hint">clique no mapa para colocar um baú com saque aleatório</div>}
        {tool === 'erase' && <div className="hint">clique para remover objetos e baús</div>}
      </>
    );
    if (tool === 'paint') sub = (
      <>
        <h4>Terreno</h4>
        <div className="grid2">
          {TILES.map(([k, n, st]) => <button key={k} className={`tl-btn ${paintTile === k ? 'on' : ''}`} onClick={() => ui.set({ paintTile: k })}><span className="tl-pic"><span className="tl-sw" style={st} /></span>{n}</button>)}
        </div>
        <label className="dim">pincel {brush}<input type="range" min={1} max={5} value={brush} onChange={(e) => ui.set({ brush: +e.target.value })} /></label>
        <div className="hint">clique e arraste no mapa</div>
      </>
    );
    else if (tool === 'prop') sub = (
      <>
        <h4>Objetos</h4>
        <div className="grid2">{PROPS.map(([k, n]) => <button key={k} className={`tl-btn ${propKind === k ? 'on' : ''}`} onClick={() => ui.set({ propKind: k })}><span className="tl-pic">{img(propThumb(k))}</span>{n}</button>)}</div>
        <div className="hint">clique no mapa para colocar</div>
      </>
    );
    else if (tool === 'npc') sub = (
      <>
        <h4>Criaturas</h4>
        <NpcPicker current={npcTemplate} />
      </>
    );
  }
  if (menu === 'move') fly = (
    <>
      <h4>Movimento dos jogadores</h4>
      <div className="row">
        <button onClick={() => send({ t: 'dm.setCanMoveAll', allowed: true })}>liberar todos</button>
        <button onClick={() => send({ t: 'dm.setCanMoveAll', allowed: false })}>travar todos</button>
      </div>
      {pcs.length === 0 && <div className="hint">nenhum jogador ainda</div>}
      {pcs.map((c) => (
        <div key={c.id} className="pcrow">
          <span className={g.players[c.ownerKey ?? '']?.online ? '' : 'dim'}>{c.name}</span>
          <button className={g.canMove[c.id] ? 'on' : ''} onClick={() => send({ t: 'dm.setCanMove', id: c.id, allowed: !g.canMove[c.id] })}>
            {g.canMove[c.id] ? 'pode andar' : 'travado'}
          </button>
        </div>
      ))}
      {g.rules.freeMoveOutOfCombat && <div className="hint">regra da casa: fora de combate todos andam livremente</div>}
    </>
  );
  else if (menu === 'combat') fly = (
    <>
      <h4>Combate</h4>
      {!g.combat ? (
        <button className="danger wide" onClick={() => { ui.set({ panel: 'combatStart', combatPreselect: [] }); setMenu(null); }}><Glifo id="combate" /> Iniciar combate</button>
      ) : (
        <>
          <div className="dim small">Rodada {g.combat.round} · vez de <span className="gold">{currentCombatant(g)?.name ?? '—'}</span></div>
          <div className="row">
            <button className="primary" onClick={() => send({ t: 'dm.nextTurn' })}>Próximo turno</button>
            <button className="danger" onClick={() => { if (confirm('Encerrar o combate?')) send({ t: 'dm.endCombat' }); }}>Encerrar</button>
          </div>
          {sel && !sel.dead && !g.combat.order.some((o) => o.creatureId === sel.id) && (
            <button className="wide" onClick={() => send({ t: 'dm.addToCombat', id: sel.id })}>+ colocar {sel.name} no combate</button>
          )}
        </>
      )}
      <div className="hint">clique numa criatura e depois num adversário dela para atacar; as ações ficam na barra de baixo</div>
    </>
  );
  else if (menu === 'scene') fly = (
    <>
      <h4>Cena</h4>
      <select value={g.activeSceneId} onChange={(e) => { if (confirm('Trocar de cena e levar os jogadores junto?')) send({ t: 'dm.setScene', sceneId: e.target.value, movePlayers: true }); }}>
        {Object.values(g.scenes).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      {pcs.some((c) => c.sceneId !== g.activeSceneId) && <button onClick={() => send({ t: 'dm.setScene', sceneId: g.activeSceneId, movePlayers: true })}>trazer os jogadores para cá</button>}
      <div className="dim small">Ambiente</div>
      <div className="grid2">
        {Object.entries(AMBIENT).map(([k, n]) => <button key={k} className={sc.ambient === k ? 'on' : ''} onClick={() => send({ t: 'dm.setAmbient', ambient: k as typeof sc.ambient })}>{n}</button>)}
      </div>
      <div className="row">
        <button className={sc.weather === 'rain' ? 'on' : ''} onClick={() => send({ t: 'dm.setWeather', weather: sc.weather === 'rain' ? 'clear' : 'rain' })}>chuva</button>
        {sc.ambient === 'night' && (
          <button className={sc.moonlight ? 'on' : ''} title="Lua cheia brilhante: a noite fica em penumbra em vez de escuridão" onClick={() => send({ t: 'dm.setMoonlight', on: !sc.moonlight })}>lua cheia</button>
        )}
      </div>
      <button className={`wide ${dmVisionId ? 'on' : ''}`} disabled={!dmVisionId && !selectedId}
        title="Mostra a mesa como a criatura selecionada enxerga (névoa, penumbra, visão no escuro)"
        onClick={() => ui.set({ dmVisionId: dmVisionId ? null : selectedId })}>
        {dmVisionId ? `vendo como ${g.creatures[dmVisionId]?.name ?? '?'} (voltar)` : 'ver pela visão do selecionado'}
      </button>
      <div className="row">
        <button onClick={() => ui.set({ panel: 'scenes' })}>+ nova cena</button>
        <button onClick={() => ui.set({ panel: 'rules' })}>regras da casa</button>
      </div>
    </>
  );
  else if (menu === 'rest') fly = (
    <>
      <h4>Descanso</h4>
      <div className="dim small">Personagens na cena: {scenePcs.map((c) => c.name).join(', ') || 'nenhum'}</div>
      <button className="wide" disabled={!scenePcs.length || !!g.combat} onClick={() => send({ t: 'dm.rest', ids: scenePcs.map((c) => c.id), kind: 'short' })}><Glifo id="descanso" /> Descanso curto (1 hora)</button>
      <div className="hint">gasta dados de vida para curar; volta o que é de descanso curto (chi, manobras, pacto...) e conclui a sintonia</div>
      <button className="wide" disabled={!scenePcs.length || !!g.combat} onClick={() => { if (confirm('Descanso longo para o grupo?')) send({ t: 'dm.rest', ids: scenePcs.map((c) => c.id), kind: 'long' }); }}><Glifo id="noite" /> Descanso longo (8 horas)</button>
      <div className="hint">todos os PV, espaços, habilidades e metade dos dados de vida; acabam magias ativas e conclui a sintonia</div>
      {sel && <div className="row">
        <button disabled={!!g.combat} onClick={() => send({ t: 'dm.rest', ids: [sel.id], kind: 'short' })}>só {sel.name}: curto</button>
        <button disabled={!!g.combat} onClick={() => send({ t: 'dm.rest', ids: [sel.id], kind: 'long' })}>só {sel.name}: longo</button>
      </div>}
      {g.combat && <div className="hint">não dá para descansar durante o combate</div>}
    </>
  );

  else if (menu === 'horror') fly = <HorrorMenu g={g} sel={sel} scenePcs={scenePcs} />;
  else if (menu === 'items') fly = <><h4>Glossário de itens</h4><ItemGlossary g={g} /></>;

  const misty = scenePcs.filter((c) => c.inMist).length;
  return (
    <div className="dmpanel">
      <div className="phead">Mestre</div>
      <div className="dm-btns">
        {B('tools', 'ferramentas', 'Ferramentas', TOOL_LABEL[tool] ?? tool)}
        {B('move', 'movimento', 'Movimento', pcs.length ? `${freeCount}/${pcs.length} liberados` : 'sem jogadores')}
        {B('combat', 'combate', 'Combate', g.combat ? `rodada ${g.combat.round}` : 'fora de combate', g.combat ? 'hot' : '')}
        {B('scene', 'cena', 'Cena', `${sc.name} · ${AMBIENT[sc.ambient] ?? sc.ambient}${sc.weather === 'rain' ? ' · chuva' : ''}`)}
        {B('rest', 'descanso', 'Descanso', 'curto ou longo')}
        {B('horror', 'horror', 'Horror', misty ? `${misty} na névoa` : 'medo, estresse, névoa, cartas')}
        {B('items', 'itens', 'Itens', `glossário · ${Object.keys(ITEMS).length} itens`)}
      </div>
      {fly && (
        <div className={`dm-fly ${menu === 'tools' ? 'tools' : ''} ${menu === 'items' ? 'glossary' : ''}`}>
          <CloseBtn className="dm-x" onClick={() => setMenu(null)} title="fechar (Esc)" />
          {fly}
        </div>
      )}
      {sub && (
        <div className="dm-fly dm-sub">
          <CloseBtn className="dm-x" onClick={() => ui.set({ tool: 'select' })} title="voltar para Selecionar" />
          {sub}
        </div>
      )}
    </div>
  );
}

/** Ferramentas de horror gótico: estresse, exaustão, Teste de Medo, Névoa, maldições e cartas. */
function HorrorMenu({ g, sel, scenePcs }: { g: GameState; sel: Creature | null; scenePcs: Creature[] }) {
  const [who, setWho] = useState<'sel' | 'group'>(sel ? 'sel' : 'group');
  const [dc, setDc] = useState(15);
  const [curse, setCurse] = useState({ name: '', burden: '', resolution: '' });
  const [curseForm, setCurseForm] = useState(false);
  const targets = who === 'sel' ? (sel ? [sel] : []) : scenePcs;
  const ids = targets.map((c) => c.id);
  const none = !ids.length;
  const stressOn = g.rules.stress !== false;
  const mistOn = g.rules.deadlyMist !== false;
  /** Marcadores: cheios até `n`, num total de `max` (cresce se passar). */
  const pips = (n: number, max: number, cls: string) => (
    <span className={`hz-pips ${cls}`}>{Array.from({ length: Math.max(max, n) }, (_, k) => <i key={k} className={k < n ? 'on' : ''} />)}</span>
  );
  const step = (label: string, title: string, t: 'dm.stress' | 'dm.exhaustion') => (
    <div className="hz-step" title={title}>
      <span>{label}</span>
      <div>
        <button disabled={none} onClick={() => send({ t, ids, delta: -1 })}>−</button>
        <button disabled={none} onClick={() => send({ t, ids, delta: 1 })}>+</button>
      </div>
    </div>
  );
  return (
    <div className="hz">
      <h4>Horror</h4>
      <div className="hz-seg">
        <button className={who === 'sel' ? 'on' : ''} disabled={!sel} onClick={() => setWho('sel')}>{sel ? sel.name : 'ninguém selecionado'}</button>
        <button className={who === 'group' ? 'on' : ''} onClick={() => setWho('group')}>grupo ({scenePcs.length})</button>
      </div>

      <div className="hz-list">
        {targets.map((c) => (
          <div key={c.id} className={`hz-who ${c.inMist ? 'mist' : ''}`}>
            <div className="hz-name">
              <b>{c.name}</b>
              {c.inMist && <span className="hz-tag">na névoa</span>}
            </div>
            {stressOn && <div className="hz-meter"><span>estresse</span>{pips(c.stress ?? 0, 5, 'stress')}<em>{c.stress ?? 0}</em></div>}
            <div className="hz-meter"><span>exaustão</span>{pips(c.exhaustion ?? 0, 6, 'exh')}<em>{c.exhaustion ?? 0}/6</em></div>
            {!!c.fearSeeds?.length && <div className="hz-fears">teme {c.fearSeeds.join(', ')}</div>}
          </div>
        ))}
        {none && <div className="hint">{who === 'sel' ? 'Selecione alguém no mapa.' : 'Nenhum personagem de jogador nesta cena.'}</div>}
      </div>

      <div className="hz-sec">Ajustar</div>
      <div className="hz-steps">
        {stressOn && step('Estresse', 'cada ponto tira 1 dos testes de resistência e ataques', 'dm.stress')}
        {step('Exaustão', 'níveis de exaustão (6 = morte)', 'dm.exhaustion')}
      </div>

      <div className="hz-sec">Teste de Medo</div>
      <div className="hz-fear">
        <span>Sab · CD</span>
        <input type="number" min={5} max={30} value={dc} onChange={(e) => setDc(+e.target.value || 15)} />
        {[10, 15, 20].map((v) => <button key={v} className={`hz-dc ${dc === v ? 'on' : ''}`} onClick={() => setDc(v)}>{v}</button>)}
        <button className="hz-go" disabled={none} onClick={() => send({ t: 'dm.fear', ids, dc })}>rolar</button>
      </div>

      {mistOn && (
        <>
          <div className="hz-sec">Névoa mortal</div>
          <div className="hz-seg">
            <button disabled={none} onClick={() => send({ t: 'dm.mist', ids, on: true })}><Glifo id="nevoa" /> entrar</button>
            <button disabled={none} onClick={() => send({ t: 'dm.mist', ids, on: false })}>sair</button>
          </div>
          <div className="hint">Con CD 20 no começo de cada turno ou +1 de exaustão; descanso longo não tira exaustão.</div>
        </>
      )}

      {sel && who === 'sel' && (
        <>
          <div className="hz-sec">Maldições</div>
          {(sel.curses ?? []).map((k, i) => (
            <div key={i} className="hz-curse">
              <div><b>{k.name}</b><span>{k.burden}</span>{k.resolution && <span className="dim">fim: {k.resolution}</span>}</div>
              <button className="link" title="tirar a maldição" onClick={() => send({ t: 'dm.curse', id: sel.id, remove: i })}>✕</button>
            </div>
          ))}
          {!(sel.curses ?? []).length && !curseForm && <div className="hint">{sel.name} não carrega maldições.</div>}
          {curseForm ? (
            <div className="hz-form">
              <input placeholder="nome da maldição" value={curse.name} onChange={(e) => setCurse({ ...curse, name: e.target.value })} />
              <input placeholder="o fardo (efeito)" value={curse.burden} onChange={(e) => setCurse({ ...curse, burden: e.target.value })} />
              <input placeholder="como se livrar (opcional)" value={curse.resolution} onChange={(e) => setCurse({ ...curse, resolution: e.target.value })} />
              <div className="hz-seg">
                <button onClick={() => setCurseForm(false)}>cancelar</button>
                <button className="on" disabled={!curse.name.trim() || !curse.burden.trim()}
                  onClick={() => { send({ t: 'dm.curse', id: sel.id, curse: { name: curse.name.trim(), burden: curse.burden.trim(), resolution: curse.resolution.trim() || undefined } }); setCurse({ name: '', burden: '', resolution: '' }); setCurseForm(false); }}>
                  amaldiçoar
                </button>
              </div>
            </div>
          ) : (
            <button className="hz-add" onClick={() => setCurseForm(true)}>+ nova maldição</button>
          )}
        </>
      )}

      <button className="hz-cards" onClick={() => send({ t: 'dm.tarokka' })}><Glifo id="cartas" /> Ler as cartas <span>só você vê</span></button>
    </div>
  );
}

// ------------------------------------------------------------------ registro / chat

export function LogPanel() {
  const g = useGame();
  // no modo streaming o registro esconde o que é só do mestre (rolagens secretas etc.)
  const isDm = useSeesAll();
  const key = useStore(app, (s) => s.playerKey);
  const [text, setText] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(true);
  const entries = g ? visibleLog(g, isDm, key).slice(-120) : [];
  useEffect(() => { box.current?.scrollTo(0, 1e9); }, [entries[entries.length - 1]?.id, open]);
  const submit = () => {
    const t = text.trim();
    if (!t) return;
    const m = t.match(/^\/(r|rs|roll)\s+(.+)$/i);
    if (m) send({ t: 'roll', expr: m[2], secret: m[1].toLowerCase() === 'rs' });
    else send({ t: 'chat', text: t });
    setText('');
  };
  return (
    <div className={`logpanel ${open ? '' : 'closed'}`}>
      <div className="phead" onClick={() => setOpen(!open)}>Registro<span className="seta">{open ? '−' : '+'}</span></div>
      {open && (
        <>
          <div className="log" ref={box}>
            {entries.map((l) => (
              <div key={l.id} className={`le ${l.kind}`}>
                {l.who && l.kind === 'chat' && <b>{l.who}: </b>}
                {l.text}
              </div>
            ))}
          </div>
          <div className="dicebar">
            {['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'].map((d) => <button key={d} onClick={() => send({ t: 'roll', expr: '1' + d })}>{d}</button>)}
          </div>
          <input className="chat" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder="mensagem · /r 2d6+3 · /rs (secreto)" />
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ iniciativa (tabela na direita)

const ft = (feet: number) => `${(feet * 0.3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;

export function InitiativeTable({ renderer }: { renderer: Renderer }) {
  const g = useGame();
  const isDm = useIsDm();
  const streaming = useStore(ui, (s) => s.stream);
  const [open, setOpen] = useState(true);
  // lista maior que a tela: a linha de quem joga agora fica à vista
  const row = useRef<HTMLTableRowElement>(null);
  const turn = g?.combat?.turn;
  useEffect(() => { row.current?.scrollIntoView({ block: 'nearest' }); }, [turn, open]);
  if (!g?.combat) return null;
  const cb = g.combat;
  const cur = currentCombatant(g);
  const mine = !!cur && controllable(g, cur.id) && !isDm;
  const all = !streaming && isDm;
  const curSeen = !!cur && (all || visibleToMe(g, cur));
  return (
    <div className={`inittable ${open ? '' : 'closed'}`}>
      <div className="phead" onClick={() => setOpen(!open)}>Iniciativa · rodada {cb.round}<span className="seta">{open ? '−' : '+'}</span></div>
      {open && (
        <>
          <div className="itlist"><table>
            <thead><tr><th /><th>nome</th><th title="d20 + Destreza">ini</th><th>d20</th><th>PV</th></tr></thead>
            <tbody>
              {cb.order.map((o, i) => {
                const c = g.creatures[o.creatureId];
                if (!c) return null;
                // quem o jogador não vê aparece só como um vulto
                const seen = all || visibleToMe(g, c);
                const own = controllable(g, c.id);
                const prev = cb.order[i - 1], next = cb.order[i + 1];
                const tied = (prev && prev.initiative === o.initiative) || (next && next.initiative === o.initiative);
                const m = mod(abilityScore(c, 'dex'));
                const out = c.conditions.includes('inconsciente');
                return (
                  <tr key={o.creatureId} ref={i === cb.turn ? row : undefined}
                    className={`${i === cb.turn ? 'cur' : ''} ${c.hostile ? 'hostile' : c.kind === 'pc' ? 'pc' : ''} ${out ? 'out' : ''}`}
                    onClick={() => {
                      if (!seen) return;
                      // jogador só seleciona os próprios; os outros só centralizam a câmera
                      if (own) ui.set({ selectedId: c.id });
                      renderer.focus(c.x, c.y);
                    }}>
                    <td className="mk">{i === cb.turn ? '▶' : i + 1}</td>
                    <td className="nm">{seen ? c.name : '??? (na escuridão)'}{out && seen ? <span className="dim"> (caído)</span> : null}</td>
                    <td className="n">{o.initiative}</td>
                    <td className="dim" title={tied && seen ? `Empate: Destreza ${c.abilities.dex}` : undefined}>
                      {o.roll}{m >= 0 ? `+${m}` : m}{tied && seen ? <span className="tie"> DES {c.abilities.dex}</span> : null}
                    </td>
                    <td className="hp">{seen && (all || c.kind === 'pc' || c.ownerKey || (own && !streaming))
                      ? <span className="hpnum">{c.hp}/{c.maxHp}<TempHp c={c} /></span>
                      : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
          {cur && (
            <div className="itnow">
              {mine ? <b className="yourturn">Sua vez</b> : <span>Vez de <b className="gold">{curSeen ? cur.name : '???'}</b></span>}
              {(mine || isDm) && (
                <div className="econ">
                  <span className={cb.actionUsed ? 'used' : 'free'}>● ação</span>
                  <span className={cb.bonusUsed ? 'used' : 'free'}>● bônus</span>
                  <span className={moveLeft(cb, cur, g.rules) > 0 ? 'free' : 'used'}>● mov {ft(moveLeft(cb, cur, g.rules))}</span>
                </div>
              )}
              <div className="row">
                {mine && <button className="primary" onClick={() => send({ t: 'endTurn', id: cur.id })}>Fim do turno</button>}
                {isDm && <button className="primary" onClick={() => send({ t: 'dm.nextTurn' })}>Próximo turno</button>}
                {isDm && <button className="danger" onClick={() => { if (confirm('Encerrar o combate?')) send({ t: 'dm.endCombat' }); }}>Encerrar</button>}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ painel do personagem (parte de baixo)

/** De quem é o painel: jogador vê só o próprio (o selecionado, se for dele); mestre vê o selecionado. */
function panelCreature(g: GameState, selectedId: string | null, isDm: boolean): Creature | null {
  const sel = selectedId ? g.creatures[selectedId] : null;
  if (isDm) return sel ?? null;
  if (sel && controllable(g, sel.id)) return sel;
  return myCreatures(g).find((c) => c.sceneId === g.activeSceneId) ?? myCreatures(g)[0] ?? null;
}

/** Resumo de cada condição, para a dica ao passar o mouse no HUD. */
const CONDITION_TIP: Record<string, string> = {
  amedrontado: 'Amedrontado: desvantagem em ataques e testes enquanto vê a fonte do medo; não se aproxima dela',
  envenenado: 'Envenenado: desvantagem em jogadas de ataque e testes de atributo',
  caído: 'Caído: só rasteja; ataques corpo a corpo contra ele têm vantagem',
  agarrado: 'Agarrado: deslocamento 0',
  impedido: 'Impedido: deslocamento 0, desvantagem nos ataques, ataques contra ele com vantagem',
  cego: 'Cego: não enxerga; desvantagem nos ataques, ataques contra ele com vantagem',
  surdo: 'Surdo: não ouve',
  enfeitiçado: 'Enfeitiçado: não ataca quem o enfeitiçou',
  atordoado: 'Atordoado: incapacitado, falha em Força e Destreza',
  paralisado: 'Paralisado: incapacitado; golpes de perto contra ele são críticos',
  inconsciente: 'Inconsciente: incapacitado, caído, não percebe nada',
  incapacitado: 'Incapacitado: sem ações nem reações',
  invisível: 'Invisível: vantagem nos ataques, ataques contra ele com desvantagem',
  petrificado: 'Petrificado: transformado em pedra',
  esquivando: 'Esquivando: ataques contra ele com desvantagem',
};

/** Tem alguma condição ou efeito para mostrar no HUD? */
function hasFx(c: Creature) {
  return c.dead || c.conditions.length > 0 || !!c.effects?.length || !!c.concentration || !!c.stress || !!c.exhaustion
    || !!c.inMist || !!c.curses?.length || !!c.attuning;
}

const HUD_FRAME = HUD_ART('moldura');

/** Coração da barra de vida. */
const Heart = () => (
  <svg className="hud-heart" viewBox="0 0 24 22" aria-hidden="true">
    <defs><linearGradient id="hudheart" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff5a48" /><stop offset="1" stopColor="#8a120c" /></linearGradient></defs>
    <path d="M12 21.5 2.6 12.3A5.9 5.9 0 0 1 12 4.6a5.9 5.9 0 0 1 9.4 7.7Z" fill="url(#hudheart)" stroke="#2a0806" strokeWidth="1" />
  </svg>
);

/** "⌛ sintonia" no HUD: o item espera o próximo descanso. */
function AttuneChip({ c }: { c: Creature }) {
  const d = item([...c.inventory, ...Object.values(c.equipment)].find((x) => x?.uid === c.attuning?.uid));
  if (!c.attuning) return null;
  return <span className="att" title={`${c.attuning.end ? 'Desfazendo a sintonização com' : 'Sintonizando com'} ${d?.name ?? 'o item'}: conclui no próximo descanso curto ou longo`}><Glifo id="ampulheta" /> sintonia</span>;
}

export function CharPanel({ renderer }: { renderer: Renderer }) {
  const g = useGame();
  const isDm = useIsDm();
  const selectedId = useStore(ui, (s) => s.selectedId);
  const seesAll = useSeesAll();
  const c = g ? panelCreature(g, selectedId, isDm) : null;
  const photo = useFigurePortrait(c);
  if (!g || !c) return null;
  const ctrl = controllable(g, c.id);
  const budget = moveBudget(g, c.id);
  const sc = g.scenes[c.sceneId];
  const lv = c.sceneId === g.activeSceneId && sc ? screenLight(g)[c.y * sc.w + c.x] : 2;
  const senses = sensesOf(c);
  const cb = g.combat;
  const inCombat = !!cb?.order.some((o) => o.creatureId === c.id);
  const myTurn = !!cb && currentCombatant(g)?.id === c.id;
  const pct = Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100));
  // modo streaming: a vida de quem não é dos jogadores fica escondida, como na tela deles
  const hideHp = !seesAll && c.kind !== 'pc' && !c.ownerKey;
  const lightTip = `${LIGHT_LABEL[lv]}${lv === 1 && !senses.darkvision ? ' · desvantagem em Percepção' : ''}${lv === 0 && !senses.darkvision && !c.light ? ' · não enxerga' : ''} · ${sensesText(senses)}`;
  return (
    <div className={`hud ${myTurn ? 'myturn' : ''}`}>
      <img className="hud-frame" src={HUD_FRAME} alt="" draggable={false} decoding="sync" />
      <div className="hud-portrait" onClick={() => renderer.focus(c.x, c.y)} title="centralizar">
        {c.look.photo ? <img className="photo" src={c.look.photo} alt="" draggable={false} /> : photo && <img src={photo} alt="" draggable={false} />}
      </div>
      <div className="hud-id">
        <div className={`hud-name ${c.name.length > 22 ? 'long' : c.name.length > 17 ? 'mid' : ''}`} onClick={() => renderer.focus(c.x, c.y)} title="centralizar">{c.name}</div>
        <div className="hud-lvl">{c.stat ? `${c.className} · ND ${crLabel(c.stat.cr)}` : [c.raceName, c.className, `Nível ${c.level}`].filter(Boolean).join(' · ')}</div>
        {hideHp ? (
          <div className="hud-hp"><Heart /><span className="hud-hpn">? / ?</span></div>
        ) : (
          <div className={`hud-hp ${pct <= 25 ? 'low' : ''}`}>
            <Heart />
            <span className="hud-hpbar"><HpFill c={c} /></span>
            <span className="hud-hpn">{c.hp} / {c.maxHp}<TempHp c={c} /></span>
          </div>
        )}
        <div className="hud-chips">
          <span title="Classe de Armadura">CA <b>{hideHp && !c.acKnown ? '?' : armorClass(c)}</b></span>
          <span title={ctrl && !inCombat ? (budget.can ? 'clique no chão para andar' : budget.why) : 'Deslocamento'}>{ft(inCombat && myTurn && cb ? moveLeft(cb, c, g.rules) : speedOf(c))}</span>
          {inCombat && cb && (myTurn ? <>
            <span className={`eco ${cb.actionUsed && !cb.attacksLeft ? 'used' : ''}`} title="Ação: atacar, conjurar, Disparada, Esquivar...">ação{cb.attacksLeft ? ` +${cb.attacksLeft}` : ''}</span>
            <span className={`eco ${cb.bonusUsed ? 'used' : ''}`} title="Ação bônus">bônus</span>
          </> : <span className="dim">aguardando a vez</span>)}
          <span className={`lv lv${lv}`} title={lightTip}>{lv === 2 ? 'luz' : lv === 1 ? 'penumbra' : 'escuro'}</span>
        </div>
      </div>
      {/* lado direito do painel: condições e efeitos (medo, veneno, concentração, maldição...) */}
      <div className="hud-fx">
        <div className="hud-fx-t">Condições e efeitos</div>
        <div className="hud-fx-l">
          {c.dead && <span className="cond">morto</span>}
          {!c.dead && c.hp <= 0 && c.deathSaves && (
            <span className="cond" title="Salvaguardas contra a morte: no começo de cada turno rola d20 (10+ sucesso, 1 conta duas falhas, 20 levanta com 1 PV). Três sucessos estabilizam; três falhas matam. Dano enquanto caído conta uma falha (crítico, duas).">
              {c.deathSaves.stable ? 'estável' : `morte ✔${c.deathSaves.ok}/3 ✖${c.deathSaves.fail}/3`}
            </span>
          )}
          {c.effects?.map((e, i) => <span key={'e' + i} className={e.cond ? 'cond' : 'eff'} title={e.cond ? CONDITION_TIP[e.cond] ?? e.cond : e.name}>{e.name}{e.cond ? ` · ${e.cond}` : ''}</span>)}
          {c.conditions.filter((k) => !c.effects?.some((e) => e.cond === k)).map((k) => <span key={k} className="cond" title={CONDITION_TIP[k] ?? k}>{k}</span>)}
          {c.attuning && <AttuneChip c={c} />}
          {c.concentration && <span className="conc" title="Concentração: sofrer dano pede teste de Constituição">{SPELL[c.concentration]?.name ?? c.concentration}</span>}
          {c.stress ? <span className="cond" title="Estresse: penalidade nas jogadas de ataque, testes e resistências">estresse {c.stress}</span> : null}
          {c.exhaustion ? <span className="cond" title="Exaustão: 1 desvantagem em testes · 2 deslocamento pela metade · 3 desvantagem em ataques e resistências · 4 PV máx. pela metade · 5 deslocamento 0 · 6 morte">exaustão {c.exhaustion}</span> : null}
          {c.inMist ? <span className="cond" title="Na névoa mortal: Con CD 20 todo turno">névoa</span> : null}
          {c.curses?.length ? <span className="cond" title={c.curses.map((k) => `${k.name}: ${k.burden}`).join('\n')}>maldição ×{c.curses.length}</span> : null}
          {!hasFx(c) && <span className="none">nenhuma</span>}
        </div>
      </div>
      <ActionBar g={g} c={c} isDm={isDm} ctrl={ctrl} renderer={renderer} />
    </div>
  );
}

// ------------------------------------------------------------------ decisões do mestre (furto percebido etc.)

export function Decisions() {
  const g = useGame();
  if (!g || !g.decisions.length) return null;
  return (
    <div className="decisions">
      {g.decisions.map((d) => (
        <div key={d.id} className="decision">
          <div className="dt">! {d.text}</div>
          <div className="dim small">Como {g.creatures[d.victimId]?.name ?? 'o alvo'} reage?</div>
          <div className="row">
            <button className="danger" onClick={() => send({ t: 'dm.resolveDecision', id: d.id, action: 'combat' })}><Glifo id="combate" /> Atacar (combate)</button>
            <button onClick={() => send({ t: 'dm.resolveDecision', id: d.id, action: 'ignore' })}>deixar passar</button>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Lista compacta do bestiário na ferramenta de criaturas, com busca e atalho para o bestiário completo. */
/** Losango da lista: chefe, hostil ou neutro. */
const moodMark = (boss: boolean | undefined, hostile: boolean) => (
  <i className={`np-mark ${boss ? 'boss' : hostile ? 'foe' : 'calm'}`} title={boss ? 'chefe' : hostile ? 'hostil' : 'neutro'} />
);

function NpcPicker({ current }: { current: string }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [rev, bump] = useState(0);
  const [filter, setFilter] = useState('');
  const figure = BAROVIA.find((m) => m.id === current);
  // abre a gaveta de quem está escolhido; depois quem manda é o clique
  const [first] = useState(figure ? 'barovia' : 'bestiario');
  useEffect(() => { preloadNpcModel(figure?.id); }, [figure]);
  const list = useMemo(() => listMonsters()
    .map((e) => e.def)
    .filter((m) => !q || m.name.toLowerCase().includes(q.toLowerCase()) || m.type.toLowerCase().includes(q.toLowerCase()) || !!m.tags?.some((t) => t.includes(q.toLowerCase())))
    .sort((a, b) => a.cr - b.cr || a.name.localeCompare(b.name, 'pt-BR')), [q, rev]);
  return (
    <div className="tlist">
      <div className="hint">clique no mapa para colocar: <b>{current === 'random' ? 'NPC aleatório' : figure?.label ?? findMonster(current)?.name ?? '—'}</b></div>
      <details className="npc-group" open={first === 'barovia'}>
        <summary>Baróvia 3D</summary>
        <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="buscar em Baróvia" />
        <div className="tlist-scroll">
        {BAROVIA.filter(m => (m.label + ' ' + m.id).toLowerCase().includes(filter.trim().toLowerCase())).map(m => {
          const def = BUILTIN_MONSTER[m.base], hostile = 'hostile' in m ? m.hostile : def.hostile !== false;
          return (
            <button key={m.id} className={`${current === m.id ? 'on' : ''} ${hostile ? 'hostile' : ''}`} title={`Ficha: ${def.name}`}
              onClick={() => ui.set({ npcTemplate: m.id, tool: 'npc' })}>
              {moodMark(def.boss, hostile)}{m.label} <span className="dim">ND {crLabel(def.cr)}</span>
            </button>
          );
        })}
        </div>
      </details>
      <details className="npc-group" open={first === 'bestiario'}>
        <summary>Bestiário</summary>
      <button className="on" onClick={() => setOpen(true)}>Abrir bestiário (ver / criar / editar)</button>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="buscar criatura" />
      <button className={current === 'random' ? 'on' : ''} onClick={() => ui.set({ npcTemplate: 'random' })}><i className="np-mark rnd" />NPC aleatório</button>
      <div className="tlist-scroll">
        {list.map((m) => (
          <button key={m.id} className={`${current === m.id ? 'on' : ''} ${m.hostile === false ? '' : 'hostile'}`} onClick={() => ui.set({ npcTemplate: m.id })}>
            {moodMark(m.boss, m.hostile !== false)}{m.name} <span className="dim">ND {crLabel(m.cr)}</span>
          </button>
        ))}
      </div>
      </details>
      {open && createPortal(
        <div className="overlay">
          <Bestiario onClose={() => { setOpen(false); bump((n) => n + 1); }} pickLabel="escolher para pôr no mapa"
            onPick={(m) => { ui.set({ npcTemplate: m.id, tool: 'npc' }); setOpen(false); bump((n) => n + 1); }} />
        </div>,
        document.body,
      )}
    </div>
  );
}

// ------------------------------------------------------------------ menu de contexto

/** Ícones redondos do HUD (`src/assets/hud/redondo_*.webp`). */
type Redondo = 'ataque' | 'fechar' | 'inventario' | 'magias';

export function ContextMenu() {
  const g = useGame();
  const cm = useStore(ui, (s) => s.contextMenu);
  const selectedId = useStore(ui, (s) => s.selectedId);
  const isDm = useIsDm();
  const seesAll = useSeesAll();
  const box_ = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  // a caixa abre onde clicou, mas nunca sai da tela: encosta na borda e, se for mais alta que a tela, rola por dentro
  useLayoutEffect(() => {
    const el = box_.current;
    if (!el || !cm) { setPos(null); return; }
    // mede solta no canto (encostada na borda a caixa encolhe e a medida sai errada)
    el.style.left = '0px'; el.style.top = '0px';
    const m = 8, w = el.offsetWidth, h = el.offsetHeight;
    const left = Math.max(m, Math.min(cm.x + 6, innerWidth - w - m));
    const top = cm.y + 6 + h > innerHeight - m ? Math.max(m, Math.min(cm.y - h - 6, innerHeight - h - m)) : cm.y + 6;
    // aplica já: abrindo de novo no mesmo ponto o React não vê mudança e a caixa ficaria presa no canto
    el.style.left = `${left}px`; el.style.top = `${top}px`;
    setPos({ left, top });
  }, [cm]);
  if (!g || !cm) return null;
  const t = creatureAt(g, cm.cell.x, cm.cell.y);
  const box = containerAt(g, cm.cell.x, cm.cell.y);
  const sel = selectedId ? g.creatures[selectedId] : null;
  const actor = sel && controllable(g, sel.id) ? sel : null;
  const close = () => ui.set({ contextMenu: null });
  const items: [string, () => void, string?, (Redondo | 'ficha')?][] = [];
  if (t && actor && t.id !== actor.id) {
    const d = dist(actor.x, actor.y, t.x, t.y);
    if (!t.dead) {
      // ataques e magias ficam só em Ações; aqui só o furto
      items.push([`Furtar (Prestidigitação)${d > 1 ? ' — chegue ao lado' : ''}`, () => ui.set({ stealTargetId: t.id }), '', 'inventario']);
    } else if (g.rules.corpsesLootable) items.push(['Saquear corpo', () => send({ t: 'openContainer', id: actor.id, container: t.id }), '', 'inventario']);
  }
  if (box && actor) items.push([`Abrir ${box.name}`, () => send({ t: 'openContainer', id: actor.id, container: box.id }), '', 'inventario']);
  if (t && (isDm || controllable(g, t.id))) items.push(['Ver ficha', () => ui.set({ panel: 'sheet', sheetId: t.id }), '', 'ficha']);
  if (t && isDm) {
    if (!t.dead && sel?.id !== t.id) items.push(['Selecionar / controlar', () => ui.set({ selectedId: t.id }), '', 'magias']);
    if (g.combat && !g.combat.order.some((o) => o.creatureId === t.id) && !t.dead) items.push(['Colocar no combate', () => send({ t: 'dm.addToCombat', id: t.id }), '', 'ataque']);
    items.push([t.hostile ? 'Tornar neutro' : 'Tornar hostil', () => send({ t: 'dm.updateCreature', id: t.id, patch: { hostile: !t.hostile } }), '', 'ataque']);
    items.push(['Remover criatura', () => { if (confirm(`Remover ${t.name}?`)) send({ t: 'dm.removeCreature', id: t.id }); }, 'danger', 'fechar']);
  }
  if (isDm && box) items.push(['Remover baú', () => send({ t: 'dm.removeAt', x: box.x, y: box.y }), 'danger', 'fechar']);
  if (!items.length) {
    if (!actor) items.push(['Selecione um personagem seu primeiro.', () => {}]);
    else return null;
  }
  return (
    <div ref={box_} className="ctxmenu" style={pos ?? { left: 0, top: 0, visibility: 'hidden' }} onMouseLeave={close}>
      {t && <div className="ctitle">{t.name}{t.dead ? ' (morto)' : ''} <span className="dim">{t.className}</span></div>}
      {!t && box && <div className="ctitle">{box.name}</div>}
      {t && isDm && (
        // vida no topo, sempre à vista (antes ficava no fim da lista e saía da tela)
        <div className="ctx-hp">
          {/* modo streaming: monstro com a vida escondida (os botões de ajuste também mostrariam) */}
          {!seesAll && t.kind !== 'pc' && !t.ownerKey ? <span className="ctx-hpv"><Glifo id="coracao" /> ?</span> : <>
            <span className="ctx-hpv"><Glifo id="coracao" /> {t.hp}/{t.maxHp}<TempHp c={t} /></span>
            {[-5, -1, 1, 5].map((n) => <button key={n} className={n < 0 ? 'minus' : 'plus'} onClick={() => send({ t: 'dm.heal', id: t.id, amount: n })}>{n > 0 ? `+${n}` : `−${-n}`}</button>)}
            <button className="plus" disabled={t.hp >= t.maxHp} onClick={() => send({ t: 'dm.heal', id: t.id, amount: t.maxHp })} title="curar tudo">cheio</button>
          </>}
        </div>
      )}
      {items.map(([label, fn, cls, art], i) => <button key={i} className={cls ?? ''} onClick={() => { fn(); close(); }}><i className="ctx-ic">{art === 'ficha' ? <Glifo id="ficha" /> : art && <img src={HUD_ART(`redondo_${art}`)} alt="" draggable={false} />}</i>{label}</button>)}
    </div>
  );
}

// ------------------------------------------------------------------ avisos e dados

interface ToastItem { id: number; text: string; tone?: string }
let tid = 0;

export function Toasts() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const key = useStore(app, (s) => s.playerKey);
  const role = useStore(app, (s) => s.role);
  useEffect(() => shownEvents.on((e: GameEvent) => {
    if (e.k !== 'toast') return;
    // no anfitrião, eventos 'dm' são do mestre; no cliente só chegam os nossos
    if (role !== 'dm' && e.to === 'dm') return;
    const id = ++tid;
    setItems((s) => [...s.slice(-5), { id, text: e.text, tone: e.tone }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 3200);
  }), [key, role]);
  return (
    <div className="toasts">
      {items.map((t) => <div key={t.id} className={`toast ${t.tone ?? ''}`}>{t.text}</div>)}
    </div>
  );
}

/**
 * Jogador sem personagem na mesa (o mestre retirou a peça): em vez de uma tela preta sem saída,
 * oferece voltar à mesa (a peça é criada de novo pela ficha) ou sair para o menu.
 */
export function RemovedNotice({ renderer }: { renderer: Renderer }) {
  const g = useGame();
  const isDm = useIsDm();
  const [asked, setAsked] = useState(false);
  const mine = g && !isDm ? myCreatures(g).filter((c) => !c.summon) : [];
  const gone = !!g && !isDm && mine.length === 0;
  const firstId = mine[0]?.id;
  // voltou: seleciona e mostra o personagem novo
  useEffect(() => {
    if (!asked || !firstId || !g) return;
    const c = g.creatures[firstId];
    ui.set({ selectedId: firstId, contextMenu: null, panel: 'none' });
    if (c && c.sceneId === g.activeSceneId) renderer.focus(c.x, c.y, true);
    setAsked(false);
  }, [asked, firstId, g, renderer]);
  if (!gone) return null;
  return (
    <div className="modal-bg removed-bg">
      <div className="modal removed">
        <div className="mhead"><span>Fora da mesa</span></div>
        <div className="mbody">
          <p>Seu personagem não está mais na mesa: o mestre o retirou.</p>
          <p className="dim small">Você continua na sala. Pode voltar quando quiser: o personagem entra de novo pela ficha, perto do ponto de chegada do mapa.</p>
          <div className="row">
            <button className="primary" style={{ marginTop: 0 }} disabled={asked} onClick={() => { if (rejoinTable()) setAsked(true); }}>{asked ? 'voltando…' : 'Voltar à mesa'}</button>
            <button onClick={() => leaveGame()}>Sair para o menu</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HelpOverlay() {
  const [show, setShow] = useState(() => !localStorage.getItem('mesa-help-seen'));
  const isDm = useIsDm();
  if (!show) return <button className="helpbtn" onClick={() => setShow(true)}>?</button>;
  const keys: [string, string][] = [
    ['Clique esquerdo', 'selecionar, andar e agir'],
    ['Clique direito', 'ações no alvo (furtar, saquear)'],
    ...(isDm ? [['Arrastar com o esquerdo', 'andar pelo mapa'] as [string, string]]
      : [['Abas do painel', 'Ações, Magias e Inventário: clique para ver as opções'] as [string, string]]),
    ['Arrastar com o direito', 'girar e inclinar a câmera'],
    ['Q / E', 'girar a câmera'],
    ['Roda do mouse', 'zoom'],
    ...(isDm ? [['WASD / setas', 'mover a câmera'], ['F', 'focar no selecionado'], ['Esc', 'desselecionar (ou o botão no painel de baixo)']] as [string, string][] : []),
    ['I', 'ficha e inventário'],
    ['/r 1d20+5 no chat', 'rolar dados'],
  ];
  return (
    <div className="help" onClick={() => { remember('mesa-help-seen', '1'); setShow(false); }}>
      <div className="help-box">
        <h4>Controles</h4>
        <dl>{keys.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl>
        {!isDm && <p>A câmera acompanha o seu personagem; gire e incline em volta dele. Você só vê o que ele enxerga: no escuro, acenda uma tocha (barra de baixo) ou confie na visão no escuro da sua raça (em cinza).</p>}
        <div className="dim small">clique para fechar</div>
      </div>
    </div>
  );
}

export type { Creature, GameState };
