import { HpFill, TempHp } from './HpFill';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ui, useStore } from '../store';
import { useGame, useIsDm, useSeesAll } from './hooks';
import { send } from '../net/session';
import { fmtKg, KG } from '../game/carga';
import { ITEMS, SLOT_LABEL, TYPE_LABEL } from '../game/items';
import { mod, skillBonus } from '../game/templates';
import { stealableItems } from '../game/engine';
import { crLabel } from '../game/dnd/monstros';
import { fmtMod } from '../game/dice';
import { dist } from '../game/grid';
import { DEFAULT_RULES, RULE_FIELDS, getPath, setPath } from '../game/rules';
import { controllable } from './controller';
import { boxCell, LOCK_DC } from '../game/moveis';
import { DarItem } from './DarItem';
import type { Container, ItemDef, ItemInstance, Rules, TileCode } from '../game/types';
import { Inventario } from './Inventario';
import { Ficha } from './Ficha';
import { Coin, Ic } from './icones';
import { CloseBtn } from './botoes';
import { Glifo } from './glifos';

function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`}>
        <div className="mhead">
          <span>{title}</span>
          <CloseBtn onClick={onClose} />
        </div>
        <div className="mbody">{children}</div>
      </div>
    </div>
  );
}

function ItemTip({ d, it }: { d: ItemDef; it?: ItemInstance }) {
  return (
    <div className="itemtip">
      <div className="it-name"><Ic d={d} /> {d.name}{it && it.qty > 1 ? ` x${it.qty}` : ''}</div>
      <div className="dim">{TYPE_LABEL[d.type]}{d.slot ? ` · ${SLOT_LABEL[d.slot]}` : ''} · {fmtKg(KG(d.weight))} · {d.value} po</div>
      {d.damage && <div>Dano {d.damage} {d.damageType}{d.props?.length ? ` · ${d.props.join(', ')}` : ''}</div>}
      {d.armor && <div>{d.armor.kind === 'shield' ? `+${d.armor.base} CA` : `CA ${d.armor.base}${d.armor.dexMax === null ? ' + Des' : d.armor.dexMax ? ` + Des (máx ${d.armor.dexMax})` : ''}`}</div>}
      {d.heal && <div>Cura {d.heal}</div>}
      <div className="desc">{d.desc}</div>
    </div>
  );
}

// ------------------------------------------------------------------ ficha + inventário

export function SheetModal() {
  const g = useGame();
  const dm = useIsDm();
  const seesAll = useSeesAll();
  const id = useStore(ui, (s) => s.sheetId);
  const [tab, setTab] = useState<'inv' | 'char'>('inv');
  const screen = useRef<HTMLDivElement>(null);
  // foca a janela só ao abrir (Q/E/Tab); depois não rouba o foco de campos fora dela
  const open = !!g && !!id && !!g.creatures[id];
  useEffect(() => { if (open && screen.current && !screen.current.contains(document.activeElement)) screen.current.focus(); }, [open, id]);
  const close = () => ui.set({ panel: 'none' });
  if (!g || !id || !g.creatures[id]) return null;
  const c = g.creatures[id];
  // modo streaming: a tela do mestre mostra monstros como os jogadores veem, sem os botões do mestre
  const hidden = dm && !seesAll && c.kind !== 'pc' && !c.ownerKey;
  const isDm = dm && seesAll;
  const ctrl = controllable(g, c.id) && !hidden;
  const canSee = ctrl || isDm;

  const tabs: { id: 'inv' | 'char'; label: string }[] = [{ id: 'inv', label: 'Inventário' }, { id: 'char', label: 'Personagem' }];
  const cur = tabs.findIndex((t) => t.id === tab);
  const prev = tabs[(cur + tabs.length - 1) % tabs.length], next = tabs[(cur + 1) % tabs.length];
  return (<>
    {/* camada que cobre mapa e painéis: com o inventário aberto, só ele recebe cliques */}
    <div className="w3-block" onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()} onWheel={(e) => e.stopPropagation()} />
    <div className="w3-screen" tabIndex={-1} ref={screen}
      onKeyDown={(e) => { if (e.key === 'Tab' || e.key === 'q' || e.key === 'e') { const el = e.target as HTMLElement; /* janelas abertas por cima (portal) não trocam a aba */ if (!e.currentTarget.contains(el) || /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return; e.preventDefault(); setTab(e.key === 'q' ? prev.id : next.id); } }}>
      <CloseBtn className="w3-x" onClick={close} title="fechar e voltar ao mapa (Esc)" />
      <div className="w3-top">
        <div className="w3-top-l">{c.raceName ? `${c.raceName} · ` : ''}{c.className}</div>
        <div className="w3-title">
          <button className="w3-key" onClick={() => setTab(prev.id)} title="aba anterior (Q)">Q</button>
          <div>
            <h1>{tabs[cur].label}</h1>
            <div className="w3-tabs">
              <span onClick={() => setTab(prev.id)}>{prev.label}</span>
              <span className="w3-dots">{tabs.map((t) => <i key={t.id} className={t.id === tab ? 'on' : ''} />)}</span>
              {next.id !== prev.id && <span onClick={() => setTab(next.id)}>{next.label}</span>}
            </div>
          </div>
          <button className="w3-key" onClick={() => setTab(next.id)} title="próxima aba (E)">E</button>
        </div>
        <div className="w3-top-r">
          <span className="w3-lvl">{c.stat ? 'ND' : 'Nível'}</span> <b>{c.stat ? crLabel(c.stat.cr) : c.level}</b>
          <div className="w3-hpline">{(canSee || c.kind === 'pc' || c.ownerKey) && <HpFill c={c} />}</div>
          <div className="small">{canSee || c.kind === 'pc' || c.ownerKey ? <>{c.hp}/{c.maxHp}<TempHp c={c} /></> : '?'} PV</div>
        </div>
      </div>
      <div className="w3-body">
        {tab === 'inv' ? <Inventario c={c} ctrl={ctrl} canSee={canSee} isDm={isDm} rules={g.rules} /> : (
          <Ficha g={g} c={c} isDm={isDm} ctrl={ctrl} canSee={canSee} />
        )}
      </div>
      <div className="w3-bottom">
        {tab === 'inv' && <>
          <span><kbd>2×clique</kbd> usar / equipar</span>
          <span><kbd>arrastar</kbd> para um espaço</span>
          <span><kbd>botão dir.</kbd> largar</span>
          <span><kbd>clique</kbd> detalhes</span>
        </>}
        <span><kbd>Q</kbd><kbd>E</kbd> trocar aba</span>
        <span className="w3-close" onClick={close}><kbd>Esc</kbd> fechar</span>
      </div>
    </div>
  </>);
}

// ------------------------------------------------------------------ saque (baú/corpo)

export function LootModal() {
  const g = useGame();
  const lootId = useStore(ui, (s) => s.lootId);
  const selectedId = useStore(ui, (s) => s.selectedId);
  const [hover, setHover] = useState<ItemDef | null>(null);
  const lootAt = useStore(ui, (s) => s.lootAt);
  const isDm = useIsDm();
  const [, wake] = useState(0);
  // baú fechado: espera a abertura terminar (tempo vindo do Rust); até lá quem abriu fica parado
  const waiting = !!lootId && performance.now() < lootAt;
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => wake((n) => n + 1), Math.max(0, lootAt - performance.now()) + 16);
    return () => clearTimeout(t);
  }, [waiting, lootAt]);
  const close = () => ui.set({ lootId: null });
  if (!g || !lootId) return null;
  if (waiting) return <div className="loot-wait" onContextMenu={(e) => e.preventDefault()} />;
  const box = g.containers[lootId];
  const corpse = g.creatures[lootId];
  const actor = selectedId ? g.creatures[selectedId] : null;
  if ((!box && !corpse) || (!actor && !(isDm && box))) return null;
  const items: ItemInstance[] = box ? box.items : [...corpse.inventory, ...Object.values(corpse.equipment).filter((x): x is ItemInstance => !!x)];
  const gold = box ? box.gold : corpse.gold;
  const name = box ? box.name : `Corpo de ${corpse.name}`;
  const at = actor ? boxCell(box ?? corpse, actor) : null;
  const far = !!actor && ((box ?? corpse).sceneId !== actor.sceneId || dist(actor.x, actor.y, at!.x, at!.y) > 1);
  const take = (uid: string) => actor && send({ t: 'takeFromContainer', id: actor.id, container: lootId, itemUid: uid });
  // o mestre tira direto do baú; e só saqueia quando está com uma criatura ao lado
  const drop = (uid: string) => (isDm && box ? <button className="danger" title="tirar daqui" onClick={() => send({ t: 'dm.takeOut', container: box.id, itemUid: uid })}>remover</button> : null);
  const canTake = !!actor && (!isDm || !far);
  return (
    <Modal title={name} onClose={close}>
      <div className="loot">
        {isDm && box ? <LockRow box={box} /> : actor && <div className="dim small">{actor.name} está saqueando{far ? ' (longe demais!)' : ''}</div>}
        {gold > 0 && (
          <div className="item">
            <span className="ic gold"><Coin /></span><span className="nm">{gold.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} po em moedas</span>
            <span className="acts">{canTake && <button onClick={() => take('gold')}>pegar</button>}{drop('gold')}</span>
          </div>
        )}
        {items.map((it) => {
          const d = ITEMS[it.itemId];
          return (
            <div key={it.uid} className="item" onMouseEnter={() => setHover(d)} onMouseLeave={() => setHover(null)}>
              <span className="ic"><Ic d={d} /></span>
              <span className="nm">{d.name}{it.qty > 1 ? <span className="dim"> x{it.qty}</span> : ''}</span>
              <span className="acts">{canTake && <button onClick={() => take(it.uid)}>pegar</button>}{drop(it.uid)}</span>
            </div>
          );
        })}
        {!items.length && gold <= 0 && <div className="dim">vazio</div>}
        <div className="tipbox">{hover ? <ItemTip d={hover} /> : null}</div>
        {isDm && box && <DarItem box={box} />}
        <div className="row">
          {canTake && <button className="primary" disabled={!items.length && gold <= 0} onClick={() => take('all')}>pegar tudo</button>}
          {isDm && box && <button disabled={!items.length && gold <= 0} onClick={() => send({ t: 'dm.takeOut', container: box.id, itemUid: 'all' })}>esvaziar</button>}
          <CloseBtn onClick={close} />
        </div>
      </div>
    </Modal>
  );
}

/** Fechadura do baú ou móvel: o mestre tranca, destranca e escolhe a dificuldade. */
function LockRow({ box }: { box: Container }) {
  const dc = box.dc ?? LOCK_DC;
  const step = (n: number) => send({ t: 'dm.lock', container: box.id, on: !!box.locked, dc: Math.max(1, Math.min(30, dc + n)) });
  return (
    <div className={`lockrow ${box.locked ? 'on' : ''}`}>
      <button className={box.locked ? 'on' : ''} aria-pressed={!!box.locked} onClick={() => send({ t: 'dm.lock', container: box.id, on: !box.locked, dc })}>{box.locked ? 'Trancado' : 'Destrancado'}</button>
      {box.locked ? <span className="lockdc">CD <button aria-label="menos" onClick={() => step(-1)}>−</button><b>{dc}</b><button aria-label="mais" onClick={() => step(1)}>+</button></span> : <span className="dim small">clique para trancar</span>}
      {box.locked && <div className="hint">só abre com as Ferramentas de Ladrão e o teste de Destreza</div>}
    </div>
  );
}

// ------------------------------------------------------------------ furto

export function StealModal() {
  const g = useGame();
  const targetId = useStore(ui, (s) => s.stealTargetId);
  const selectedId = useStore(ui, (s) => s.selectedId);
  const close = () => ui.set({ stealTargetId: null });
  if (!g || !targetId || !selectedId) return null;
  const v = g.creatures[targetId], thief = g.creatures[selectedId];
  if (!v || !thief) return null;
  const options = stealableItems(g, v);
  const near = v.sceneId === thief.sceneId && dist(thief.x, thief.y, v.x, v.y) <= 1;
  const bonus = skillBonus(thief, 'sleight');
  const R = g.rules.steal;
  const go = (uid: string) => { send({ t: 'steal', id: thief.id, target: v.id, itemUid: uid }); close(); };
  return (
    <Modal title={`Furtar · ${v.name}`} onClose={close}>
      <div className="steal">
        <p>
          {thief.name} tenta furtar <b>{v.name}</b> sem ser notado.<br />
          Teste de <b>Prestidigitação</b>: d20 {fmtMod(bonus)} {thief.skills.includes('sleight') ? '(proficiente)' : ''} contra {R.dc === 'contest' ? 'a Percepção do alvo (disputa)' : 'a Percepção passiva do alvo'}.
        </p>
        <p className="dim small">
          Se falhar{R.quietFailMargin > 0 ? ` por mais de ${R.quietFailMargin}` : ''}, o alvo percebe e o mestre decide a reação.
          {R.costsActionInCombat && g.combat ? ' Em combate, isso gasta sua ação.' : ''}
        </p>
        {!near && <div className="error">Chegue ao lado de {v.name} primeiro.</div>}
        <div className="items">
          <div className="item">
            <span className="ic">?</span><span className="nm">Vasculhar o bolso (item aleatório)</span>
            <span className="acts"><button disabled={!near} onClick={() => go('random')}>tentar</button></span>
          </div>
          <div className="item">
            <span className="ic gold"><Coin /></span><span className="nm">Algumas moedas de ouro</span>
            <span className="acts"><button disabled={!near} onClick={() => go('gold')}>tentar</button></span>
          </div>
          {options.map(({ it, equipped }) => {
            const d = ITEMS[it.itemId];
            return (
              <div key={it.uid} className="item" title={d.desc}>
                <span className="ic"><Ic d={d} /></span>
                <span className="nm">{d.name} <span className="dim">{equipped ? '(equipado' + (R.equippedDisadvantage ? ', desvantagem)' : ')') : ''}</span></span>
                <span className="acts"><button disabled={!near} onClick={() => go(it.uid)}>tentar</button></span>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ iniciar combate (mestre escolhe quem rola)

export function CombatStartModal() {
  const g = useGame();
  const pre = useStore(ui, (s) => s.combatPreselect);
  const [sel, setSel] = useState<Set<string> | null>(null);
  const close = () => ui.set({ panel: 'none', combatPreselect: [] });
  if (!g) return null;
  const list = Object.values(g.creatures).filter((c) => c.sceneId === g.activeSceneId && !c.dead);
  const pcs = list.filter((c) => c.kind === 'pc');
  let chosen = sel;
  if (!chosen) {
    chosen = new Set(pre);
    if (!pre.length) {
      for (const c of pcs) chosen.add(c.id);
      for (const c of list) if (c.hostile && pcs.some((p) => dist(p.x, p.y, c.x, c.y) <= 12)) chosen.add(c.id);
    }
  }
  const toggle = (id: string) => { const s = new Set(chosen); if (s.has(id)) s.delete(id); else s.add(id); setSel(s); };
  const groups: [string, typeof list][] = [
    ['Jogadores', pcs],
    ['Hostis', list.filter((c) => c.kind === 'npc' && c.hostile)],
    ['Neutros', list.filter((c) => c.kind === 'npc' && !c.hostile)],
  ];
  return (
    <Modal title="Iniciar combate · quem rola iniciativa?" onClose={close}>
      <div className="combatstart">
        {groups.map(([name, arr]) => arr.length > 0 && (
          <div key={name}>
            <h4>{name} <button className="link" onClick={() => { const s = new Set(chosen); const all = arr.every((c) => s.has(c.id)); arr.forEach((c) => (all ? s.delete(c.id) : s.add(c.id))); setSel(s); }}>todos/nenhum</button></h4>
            {arr.map((c) => {
              const near = pcs.length ? Math.min(...pcs.map((p) => dist(p.x, p.y, c.x, c.y))) : 0;
              return (
                <label key={c.id} className="chk">
                  <input type="checkbox" checked={chosen!.has(c.id)} onChange={() => toggle(c.id)} />
                  <span>{c.name}</span> <span className="dim">{c.className} · Des {fmtMod(mod(c.abilities.dex))}{c.kind === 'npc' ? ` · ${near} quadr.` : ''}</span>
                </label>
              );
            })}
          </div>
        ))}
        <div className="dim small">A iniciativa (d20 + Des) é rolada automaticamente para todos os marcados.{g.rules.groupNpcInitiative ? ' NPCs do mesmo tipo rolam juntos.' : ''}</div>
        <div className="row">
          <button className="danger" disabled={!chosen.size} onClick={() => { send({ t: 'dm.startCombat', ids: [...chosen!] }); close(); }}><Glifo id="combate" /> Rolar iniciativa ({chosen.size})</button>
          <button onClick={close}>cancelar</button>
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ regras da casa

export function RulesModal() {
  const g = useGame();
  const [draft, setDraft] = useState<Rules | null>(null);
  const close = () => ui.set({ panel: 'none' });
  if (!g) return null;
  // regras que a campanha ainda não tem aparecem com o valor padrão (o motor já as trata assim)
  const r = draft ?? { ...DEFAULT_RULES, ...g.rules };
  return (
    <Modal title="Regras da casa" onClose={close} wide>
      <div className="rules">
        <p className="dim">Padrão: SRD 5.2. Mude o que quiser; vale para esta campanha e fica salvo junto com ela.</p>
        {RULE_FIELDS.map((f) => {
          const val = getPath(r, f.path);
          return (
            <div key={f.path} className="rule">
              <div>
                <b>{f.label}</b>
                <div className="dim small">{f.help}</div>
              </div>
              {f.type === 'bool' && <button className={val ? 'on' : ''} onClick={() => setDraft(setPath(r, f.path, !val))}>{val ? 'sim' : 'não'}</button>}
              {f.type === 'number' && <input type="number" min={0} value={val as number} onChange={(e) => setDraft(setPath(r, f.path, +e.target.value))} />}
              {f.type === 'select' && (
                <select value={val as string} onChange={(e) => setDraft(setPath(r, f.path, e.target.value))}>
                  {f.options!.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              )}
            </div>
          );
        })}
        <div className="row">
          <button className="primary" disabled={!draft} onClick={() => { send({ t: 'dm.setRules', rules: draft! }); close(); }}>aplicar</button>
          <button onClick={close}>cancelar</button>
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ nova cena

export function SceneModal() {
  const [name, setName] = useState('Nova Cena');
  const [w, setW] = useState(30);
  const [h, setH] = useState(24);
  const [base, setBase] = useState<TileCode>('g');
  const [ambient, setAmbient] = useState<'night' | 'dusk' | 'day'>('night');
  const close = () => ui.set({ panel: 'none' });
  return (
    <Modal title="Nova cena" onClose={close}>
      <div className="form">
        <button className="mapa-pronto" onClick={() => { send({ t: 'dm.addMap', mapa: 'vallaki' }); close(); }}><b>Vallaki</b><span>Mapa pronto: a cidade inteira em escala real, com casas de vários andares</span></button>
        <label>Nome</label>
        <input value={name} onChange={(e) => setName(e.target.value)} />
        <div className="row2">
          <div><label>Largura</label><input type="number" min={8} max={80} value={w} onChange={(e) => setW(+e.target.value)} /></div>
          <div><label>Altura</label><input type="number" min={8} max={80} value={h} onChange={(e) => setH(+e.target.value)} /></div>
        </div>
        <label>Chão inicial</label>
        <select value={base} onChange={(e) => setBase(e.target.value as TileCode)}>
          <option value="g">grama</option><option value="d">terra</option><option value="s">piso de pedra</option><option value=" ">vazio (para masmorras)</option>
        </select>
        <label>Ambiente</label>
        <select value={ambient} onChange={(e) => setAmbient(e.target.value as typeof ambient)}>
          <option value="night">noite</option><option value="dusk">entardecer</option><option value="day">dia</option>
        </select>
        <div className="dim small">A cena nova fica ativa, mas sem os jogadores: use “trazer os jogadores para cá” no menu Cena.</div>
        <div className="row">
          <button className="primary" onClick={() => { send({ t: 'dm.newScene', name, w, h, base, ambient }); close(); }}>criar</button>
          <button onClick={close}>cancelar</button>
        </div>
      </div>
    </Modal>
  );
}
