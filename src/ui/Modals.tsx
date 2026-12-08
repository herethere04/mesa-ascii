import { useState, type ReactNode } from 'react';
import { ui, useStore } from '../store';
import { useGame, useIsDm } from './hooks';
import { send } from '../net/session';
import { ITEMS, SLOT_LABEL, TYPE_LABEL, item } from '../game/items';
import { LIGHT_SOURCES, sensesOf, sensesText } from '../game/vision';
import { ABILITY_LABEL, SKILL_ABILITY, SKILL_LABEL, armorClass, mod, passivePerception, saveBonus, skillBonus } from '../game/templates';
import { attackOptions, stealableItems } from '../game/engine';
import { createPortal } from 'react-dom';
import { crLabel, statPatch } from '../game/dnd/monstros';
import { MonsterEditor } from './bestiario/MonsterEditor';
import { StatBlock } from './bestiario/StatBlock';
import { fmtMod } from '../game/dice';
import { dist } from '../game/grid';
import { RULE_FIELDS, getPath, setPath } from '../game/rules';
import { controllable } from './controller';
import { SLOTS, type ItemDef, type ItemInstance, type Rules, type Skill, type TileCode } from '../game/types';
import { SPELL } from '../game/dnd/dados';

function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`}>
        <div className="mhead">
          <span>┌─ {title} ─</span>
          <button onClick={onClose}>[x]</button>
        </div>
        <div className="mbody">{children}</div>
      </div>
    </div>
  );
}

function ItemTip({ d, it }: { d: ItemDef; it?: ItemInstance }) {
  return (
    <div className="itemtip">
      <div className="it-name">{d.icon} {d.name}{it && it.qty > 1 ? ` x${it.qty}` : ''}</div>
      <div className="dim">{TYPE_LABEL[d.type]}{d.slot ? ` · ${SLOT_LABEL[d.slot]}` : ''} · {d.weight} lb · {d.value} po</div>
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
  const isDm = useIsDm();
  const id = useStore(ui, (s) => s.sheetId);
  const [hover, setHover] = useState<{ d: ItemDef; it?: ItemInstance } | null>(null);
  const [give, setGive] = useState('potion_heal');
  const [editStat, setEditStat] = useState(false);
  const close = () => ui.set({ panel: 'none' });
  if (!g || !id || !g.creatures[id]) return null;
  const c = g.creatures[id];
  const ctrl = controllable(g, c.id);
  const canSee = ctrl || isDm;
  const atks = attackOptions(c).map((o) => o.info);
  const players = Object.values(g.players);
  const weight = c.inventory.reduce((s, i) => s + (ITEMS[i.itemId]?.weight ?? 0) * i.qty, 0) + Object.values(c.equipment).reduce((s, i) => s + (i ? ITEMS[i.itemId]?.weight ?? 0 : 0), 0);

  return (
    <Modal title={`FICHA · ${c.name}`} onClose={close} wide>
      <div className="sheet">
        <div className="col stats">
          {isDm ? (
            <input className="nameedit" value={c.name} onChange={(e) => send({ t: 'dm.updateCreature', id: c.id, patch: { name: e.target.value } })} />
          ) : <h2>{c.name}</h2>}
          <div className="dim">{c.raceName ? `${c.raceName} · ` : ''}{c.className} · {c.stat ? `ND ${crLabel(c.stat.cr)}` : `nível ${c.level}`} · {c.kind === 'pc' ? 'jogador' : c.hostile ? 'hostil' : 'neutro'}{c.boss ? ' · CHEFE' : ''}</div>
          <div className="bigstats">
            <div><b>{c.hp}</b>/{c.maxHp}<span>PV</span></div>
            <div><b>{armorClass(c)}</b><span>CA</span></div>
            <div><b>{c.speed / 5}</b><span>quadr.</span></div>
            <div><b>{passivePerception(c)}</b><span>perc. pass.</span></div>
          </div>
          <div className="hpbar big"><div style={{ width: `${(c.hp / c.maxHp) * 100}%` }} /></div>
          {c.conditions.length > 0 && <div className="cond">{c.conditions.join(', ')}</div>}
          <div className="small senses-line">
            <b>Sentidos:</b> {sensesText(sensesOf(c))}{c.light ? ` · ${LIGHT_SOURCES[c.light].name} acesa` : ''}
            {isDm && (
              <label className="dim" title="Alcance da visão no escuro em metros (0 = não tem)">
                {' '}· visão no escuro{' '}
                <input type="number" min={0} step={3} style={{ width: 52 }} value={Math.round((sensesOf(c).darkvision ?? 0) * 0.3)}
                  onChange={(e) => send({ t: 'dm.updateCreature', id: c.id, patch: { senses: { ...sensesOf(c), darkvision: Math.round((+e.target.value || 0) / 0.3 / 5) * 5 || undefined } } })} /> m
              </label>
            )}
          </div>
          <div className="abil">
            {(Object.keys(ABILITY_LABEL) as (keyof typeof ABILITY_LABEL)[]).map((a) => (
              <div key={a} className="ab">
                <span className="dim">{ABILITY_LABEL[a]}</span>
                <b>{fmtMod(mod(c.abilities[a]))}</b>
                <span>{c.abilities[a]}</span>
              </div>
            ))}
          </div>
          {atks.map((atk, i) => (
            <div key={i} className="attack">{i === 0 ? 'Ataque' : 'ou'}: <b>{atk.name}</b> {fmtMod(atk.toHit)} · {atk.damage}{atk.dmgMod ? fmtMod(atk.dmgMod) : ''} {atk.damageType}{atk.extra ? <span className="dim"> · {atk.extra}</span> : null}</div>
          ))}
          {isDm && c.stat && (
            <details className="sb-details">
              <summary>Bloco de estatísticas · ND {crLabel(c.stat.cr)}</summary>
              <button onClick={() => setEditStat(true)}>editar esta criatura</button>
              <span className="dim small"> (só esta peça; para todas as próximas, edite no bestiário)</span>
              <StatBlock m={c.stat} hp={{ now: c.hp, max: c.maxHp }} />
            </details>
          )}
          {editStat && c.stat && createPortal(
            <div className="overlay">
              <div className="creator bestiary"><div className="cr-body solo">
                <MonsterEditor initial={c.stat} onCancel={() => setEditStat(false)}
                  onSave={(m) => { send({ t: 'dm.updateCreature', id: c.id, patch: statPatch(c, m) }); setEditStat(false); }} />
              </div></div>
            </div>,
            document.body,
          )}
          {canSee && c.saves && (
            <div className="small saves">
              Resistência:{' '}
              {(Object.keys(ABILITY_LABEL) as (keyof typeof ABILITY_LABEL)[]).map((a) => (
                <span key={a} className={c.saves!.includes(a) ? 'gold' : 'dim'} title="clique para rolar"
                  onClick={() => ctrl && send({ t: 'roll', expr: `1d20${fmtMod(saveBonus(c, a))}`, label: `Resistência de ${ABILITY_LABEL[a]} (${c.name})` })}>
                  {ABILITY_LABEL[a]} {fmtMod(saveBonus(c, a))}{' '}
                </span>
              ))}
            </div>
          )}
          {canSee && c.spellcasting && (
            <div className="small spells">
              {(c.spellcasting.sources && c.spellcasting.sources.length > 1
                ? c.spellcasting.sources.map((x) => <div key={x.className}>{x.className}: CD <b>{x.dc}</b> · ataque <b>{fmtMod(x.attack)}</b></div>)
                : [<div key="m">Magia: CD <b>{c.spellcasting.dc}</b> · ataque <b>{fmtMod(c.spellcasting.attack)}</b></div>])}
              {c.spellcasting.slots.some(Boolean) && (
                <div>Espaços{' '}
                  {c.spellcasting.slots.map((n, i) => (n ? <span key={i}>{i + 1}º {'◆'.repeat(Math.max(0, n - (c.spellcasting!.used[i] ?? 0)))}{'◇'.repeat(c.spellcasting!.used[i] ?? 0)} </span> : null))}
                </div>
              )}
              {c.spellcasting.pactSlots && (
                <div>Pacto{' '}
                  {c.spellcasting.pactSlots.map((n, i) => (n ? <span key={i}>{i + 1}º {'◆'.repeat(Math.max(0, n - (c.spellcasting!.pactUsed?.[i] ?? 0)))}{'◇'.repeat(c.spellcasting!.pactUsed?.[i] ?? 0)} </span> : null))}
                </div>
              )}
              {c.spellcasting.cantrips.length > 0 && <div><span className="dim">Truques:</span> {c.spellcasting.cantrips.map((id) => SPELL[id]?.name ?? id).join(', ')}</div>}
              {c.spellcasting.spells.length > 0 && <div><span className="dim">Magias:</span> {c.spellcasting.spells.map((id) => SPELL[id]?.name ?? id).join(', ')}</div>}
            </div>
          )}
          {canSee && (
            <div className="skills">
              {(Object.keys(SKILL_LABEL) as Skill[]).map((s) => (
                <div key={s} className={c.skills.includes(s) ? 'prof' : ''} onClick={() => ctrl && send({ t: 'roll', expr: `1d20${fmtMod(skillBonus(c, s))}`, label: `${SKILL_LABEL[s]} (${c.name})` })} title="clique para rolar">
                  <span>{c.expertise?.includes(s) ? '◉' : c.skills.includes(s) ? '●' : '○'} {SKILL_LABEL[s]} <span className="dim">({ABILITY_LABEL[SKILL_ABILITY[s]]})</span></span>
                  <b>{fmtMod(skillBonus(c, s))}</b>
                </div>
              ))}
            </div>
          )}
          {isDm && (
            <div className="dmedit">
              <div className="row">
                <button onClick={() => send({ t: 'dm.heal', id: c.id, amount: -1 })}>−1 PV</button>
                <button onClick={() => send({ t: 'dm.heal', id: c.id, amount: 1 })}>+1 PV</button>
                <button onClick={() => send({ t: 'dm.heal', id: c.id, amount: c.maxHp })}>curar tudo</button>
              </div>
              <div className="row">
                <button className={c.hostile ? 'danger' : ''} onClick={() => send({ t: 'dm.updateCreature', id: c.id, patch: { hostile: !c.hostile } })}>{c.hostile ? 'hostil' : 'neutro'}</button>
                <select value={c.ownerKey ?? ''} onChange={(e) => send({ t: 'dm.assign', id: c.id, ownerKey: e.target.value || null })}>
                  <option value="">controlado pelo mestre</option>
                  {players.map((p) => <option key={p.key} value={p.key}>jogador: {p.name}</option>)}
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="col equip">
          <h4>Equipamento</h4>
          <div className="paperdoll">
            {SLOTS.map((slot) => {
              const it = c.equipment[slot];
              const d = item(it);
              return (
                <div key={slot} className={`slot ${d ? 'filled' : ''}`} onMouseEnter={() => d && setHover({ d, it: it! })} onMouseLeave={() => setHover(null)}
                  onClick={() => d && ctrl && send({ t: 'unequip', id: c.id, slot })} title={d && ctrl ? 'clique para desequipar' : ''}>
                  <span className="sl dim">{SLOT_LABEL[slot]}</span>
                  <span className="si">{d ? `${d.icon} ${d.name}` : '—'}</span>
                </div>
              );
            })}
          </div>
          <div className="dim small">peso total {weight.toFixed(1)} lb</div>
          <div className="tipbox">{hover ? <ItemTip d={hover.d} it={hover.it} /> : <div className="dim">passe o mouse num item para ver detalhes</div>}</div>
        </div>

        <div className="col inv">
          <h4>Inventário <span className="gold">{c.gold} po</span></h4>
          {canSee ? (
            <div className="items">
              {c.inventory.length === 0 && <div className="dim">vazio</div>}
              {c.inventory.map((it) => {
                const d = ITEMS[it.itemId];
                if (!d) return null;
                return (
                  <div key={it.uid} className="item" onMouseEnter={() => setHover({ d, it })} onMouseLeave={() => setHover(null)}>
                    <span className="ic">{d.icon}</span>
                    <span className="nm">{d.name}{it.qty > 1 ? <span className="dim"> x{it.qty}</span> : ''}</span>
                    {ctrl && (
                      <span className="acts">
                        {d.type === 'weapon' && !d.props?.includes('twoHanded') ? <>
                          <button title="empunhar na mão direita" onClick={() => send({ t: 'equip', id: c.id, itemUid: it.uid, slot: 'mainHand' })}>mão dir.</button>
                          <button title="empunhar na mão esquerda" onClick={() => send({ t: 'equip', id: c.id, itemUid: it.uid, slot: 'offHand' })}>mão esq.</button>
                        </> : d.slot && <button onClick={() => send({ t: 'equip', id: c.id, itemUid: it.uid })}>{d.type === 'weapon' ? 'empunhar' : 'equipar'}</button>}
                        {(d.type === 'food' || d.type === 'potion') && <button onClick={() => send({ t: 'useItem', id: c.id, itemUid: it.uid })}>{d.type === 'food' ? 'comer' : 'beber'}</button>}
                        <button className="dim" onClick={() => send({ t: 'dropItem', id: c.id, itemUid: it.uid })} title="largar no chão">v</button>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : <div className="dim">Você não sabe o que essa criatura carrega.</div>}
          {isDm && (
            <div className="row give">
              <select value={give} onChange={(e) => setGive(e.target.value)}>
                {Object.values(ITEMS).map((d) => <option key={d.id} value={d.id}>{d.icon} {d.name}</option>)}
              </select>
              <button onClick={() => send({ t: 'dm.giveItem', id: c.id, itemId: give })}>dar item</button>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ saque (baú/corpo)

export function LootModal() {
  const g = useGame();
  const lootId = useStore(ui, (s) => s.lootId);
  const selectedId = useStore(ui, (s) => s.selectedId);
  const [hover, setHover] = useState<ItemDef | null>(null);
  const close = () => ui.set({ lootId: null });
  if (!g || !lootId) return null;
  const box = g.containers[lootId];
  const corpse = g.creatures[lootId];
  const actor = selectedId ? g.creatures[selectedId] : null;
  if ((!box && !corpse) || !actor) return null;
  const items: ItemInstance[] = box ? box.items : [...corpse.inventory, ...Object.values(corpse.equipment).filter((x): x is ItemInstance => !!x)];
  const gold = box ? box.gold : corpse.gold;
  const name = box ? box.name : `Corpo de ${corpse.name}`;
  const tx = box ? box.x : corpse.x, ty = box ? box.y : corpse.y;
  const far = dist(actor.x, actor.y, tx, ty) > 1;
  return (
    <Modal title={name} onClose={close}>
      <div className="loot">
        <div className="dim small">{actor.name} está saqueando{far ? ' (longe demais!)' : ''}</div>
        {gold > 0 && (
          <div className="item">
            <span className="ic gold">$</span><span className="nm">{gold} peças de ouro</span>
            <span className="acts"><button onClick={() => send({ t: 'takeFromContainer', id: actor.id, container: lootId, itemUid: 'gold' })}>pegar</button></span>
          </div>
        )}
        {items.map((it) => {
          const d = ITEMS[it.itemId];
          return (
            <div key={it.uid} className="item" onMouseEnter={() => setHover(d)} onMouseLeave={() => setHover(null)}>
              <span className="ic">{d.icon}</span>
              <span className="nm">{d.name}{it.qty > 1 ? <span className="dim"> x{it.qty}</span> : ''}</span>
              <span className="acts"><button onClick={() => send({ t: 'takeFromContainer', id: actor.id, container: lootId, itemUid: it.uid })}>pegar</button></span>
            </div>
          );
        })}
        {!items.length && gold <= 0 && <div className="dim">vazio</div>}
        <div className="tipbox">{hover ? <ItemTip d={hover} /> : null}</div>
        <div className="row">
          <button className="primary" disabled={!items.length && gold <= 0} onClick={() => send({ t: 'takeFromContainer', id: actor.id, container: lootId, itemUid: 'all' })}>pegar tudo</button>
          <button onClick={close}>fechar</button>
        </div>
      </div>
    </Modal>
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
  const near = dist(thief.x, thief.y, v.x, v.y) <= 1;
  const bonus = skillBonus(thief, 'sleight');
  const R = g.rules.steal;
  const go = (uid: string) => { send({ t: 'steal', id: thief.id, target: v.id, itemUid: uid }); close(); };
  return (
    <Modal title={`FURTAR · ${v.name}`} onClose={close}>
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
            <span className="ic gold">$</span><span className="nm">Algumas moedas de ouro</span>
            <span className="acts"><button disabled={!near} onClick={() => go('gold')}>tentar</button></span>
          </div>
          {options.map(({ it, equipped }) => {
            const d = ITEMS[it.itemId];
            return (
              <div key={it.uid} className="item" title={d.desc}>
                <span className="ic">{d.icon}</span>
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
    <Modal title="INICIAR COMBATE · quem rola iniciativa?" onClose={close}>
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
          <button className="danger" disabled={!chosen.size} onClick={() => { send({ t: 'dm.startCombat', ids: [...chosen!] }); close(); }}>⚔ rolar iniciativa ({chosen.size})</button>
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
  const r = draft ?? g.rules;
  return (
    <Modal title="REGRAS DA CASA" onClose={close} wide>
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
              {f.type === 'number' && <input type="number" value={val as number} onChange={(e) => setDraft(setPath(r, f.path, +e.target.value))} />}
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
  const [ambient, setAmbient] = useState<'night' | 'dusk' | 'day' | 'dungeon'>('night');
  const close = () => ui.set({ panel: 'none' });
  return (
    <Modal title="NOVA CENA" onClose={close}>
      <div className="form">
        <label>Nome</label>
        <input value={name} onChange={(e) => setName(e.target.value)} />
        <div className="row2">
          <div><label>Largura</label><input type="number" value={w} onChange={(e) => setW(+e.target.value)} /></div>
          <div><label>Altura</label><input type="number" value={h} onChange={(e) => setH(+e.target.value)} /></div>
        </div>
        <label>Chão inicial</label>
        <select value={base} onChange={(e) => setBase(e.target.value as TileCode)}>
          <option value="g">grama</option><option value="d">terra</option><option value="s">piso de pedra</option><option value=" ">vazio (para masmorras)</option>
        </select>
        <label>Ambiente</label>
        <select value={ambient} onChange={(e) => setAmbient(e.target.value as typeof ambient)}>
          <option value="night">noite</option><option value="dusk">entardecer</option><option value="day">dia</option><option value="dungeon">masmorra</option>
        </select>
        <div className="dim small">A cena nova fica ativa, mas os jogadores continuam na cena antiga até você levá-los (seletor de cena).</div>
        <div className="row">
          <button className="primary" onClick={() => { send({ t: 'dm.newScene', name, w, h, base, ambient }); close(); }}>criar</button>
          <button onClick={close}>cancelar</button>
        </div>
      </div>
    </Modal>
  );
}
