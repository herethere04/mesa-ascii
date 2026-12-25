import { HpFill, TempHp } from './HpFill';
import { useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent as RMouseEvent, type ReactNode } from 'react';
import { weaponProficient } from '../game/armas';
import { send } from '../net/session';
import { ITEMS, SLOT_LABEL, TYPE_LABEL, item } from '../game/items';
import { armorClass } from '../game/templates';
import { attackOptions } from '../game/engine';
import { fmtMod } from '../game/dice';
import type { Creature, ItemDef, ItemInstance, Rules, Slot } from '../game/types';
import { ABILITY_LABEL } from '../game/templates';
import { attuneBlock, attuneState, instantAttune, MAGIC_SLOTS, magicActive, MAX_ATTUNED } from '../game/sintonia';
import { useFigurePortrait } from './useFigurePortrait';
import { Coin, ItemIcon } from './icones';
import { canBearAspect, capacity, carriedKg, fmtKg, gridSize, KG, LOAD_LABEL, loadOf } from '../game/carga';
import { CloseBtn } from './botoes';
import { LIGHT_SOURCES } from '../game/vision';
import { Glifo, type GlifoId } from './glifos';

const COLS = 5;

// Inventário no estilo dos RPGs de ação: grade por categorias à esquerda, o personagem no centro
// cercado pelos espaços de equipamento, vitalidade e defesa à direita e a barra de atalhos embaixo.
// Arrastar um item para um espaço equipa; arrastar do espaço para a grade guarda.

type Cat = 'all' | 'weapons' | 'armor' | 'use' | 'misc';
const CATS: { id: Cat; icon: GlifoId; label: string; types: string[] }[] = [
  { id: 'all', icon: 'mochila', label: 'Tudo', types: [] },
  { id: 'weapons', icon: 'combate', label: 'Armas', types: ['weapon', 'ammo'] },
  { id: 'armor', icon: 'escudo', label: 'Armaduras e acessórios', types: ['armor', 'shield', 'helm', 'gloves', 'boots', 'amulet', 'ring', 'cloak', 'belt', 'wondrous'] },
  { id: 'use', icon: 'pocao', label: 'Consumíveis', types: ['potion', 'food'] },
  { id: 'misc', icon: 'bau', label: 'Tesouros e diversos', types: ['treasure', 'misc'] },
];
const SECTION_OF = (d: ItemDef): Exclude<Cat, 'all'> => (CATS.find((c) => c.id !== 'all' && c.types.includes(d.type))?.id ?? 'misc') as Exclude<Cat, 'all'>;

type Sort = 'tipo' | 'nome' | 'valor' | 'peso';
const SORT_LABEL: Record<Sort, string> = { tipo: 'tipo', nome: 'nome', valor: 'valor', peso: 'peso' };

export const RARITY_LABEL: Record<string, string> = {
  comum: 'Item comum', incomum: 'Item mágico incomum', rara: 'Item mágico raro', 'muito rara': 'Item mágico muito raro',
  lendária: 'Item lendário', artefato: 'Artefato',
};
export const rarityOf = (d: ItemDef) => d.rarity ?? (d.bonus || d.extraDamage ? 'incomum' : 'comum');
export const rcls = (d: ItemDef) => 'r-' + rarityOf(d).replace(/\s|á/g, (x) => (x === 'á' ? 'a' : '-'));

/** Média de uma expressão de dados simples ("2d6+1"). */
function avg(expr?: string): number {
  if (!expr) return 0;
  let t = 0;
  for (const m of expr.replace(/\s/g, '').matchAll(/([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/g)) {
    if (m[3]) t += (m[1] === '-' ? -1 : 1) * (+m[2] || 1) * ((+m[3] + 1) / 2);
    else if (m[5]) t += (m[4] === '-' ? -1 : 1) * +m[5];
  }
  return t;
}
const acOf = (d?: ItemDef) => (d?.armor ? d.armor.base + (d.bonus ?? 0) : 0);
const dmgOf = (d?: ItemDef) => (d?.damage ? avg(d.damage) + (d.bonus ?? 0) : 0);

/** Onde o item vai ao dar duplo clique / arrastar sem destino. */
const targetSlot = (d: ItemDef): Slot | undefined => d.slot;
function fits(d: ItemDef, slot: Slot) {
  if (!d.slot) return false;
  const hand = slot === 'mainHand' || slot === 'offHand';
  if (hand) {
    if (d.slot !== 'mainHand' && d.slot !== 'offHand') return false;
    if (d.armor?.kind === 'shield') return slot === 'offHand';
    if (d.props?.includes('twoHanded')) return slot === 'mainHand';
    return true;
  }
  if (slot === 'ring1' || slot === 'ring2') return d.slot === 'ring1';
  return d.slot === slot;
}

type Drag = { from: 'inv'; uid: string } | { from: 'slot'; slot: Slot };
const isHand = (s: Slot) => s === 'mainHand' || s === 'offHand';

export function Inventario({ c, ctrl, canSee, isDm, rules }: { c: Creature; ctrl: boolean; canSee: boolean; isDm: boolean; rules: Rules }) {
  // monstro visto por jogador ou na tela de transmissão: vida e defesa como "?"
  const secret = !canSee && c.kind !== 'pc' && !c.ownerKey;
  const [cat, setCat] = useState<Cat>('all');
  const [sort, setSort] = useState<Sort>('tipo');
  const [sel, setSel] = useState<{ d: ItemDef; it: ItemInstance; slot?: Slot } | null>(null);
  const [hover, setHover] = useState<{ d: ItemDef; it: ItemInstance; slot?: Slot; rect: DOMRect } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<Slot | 'grid' | null>(null);
  const [give, setGive] = useState('potion_heal');
  // item recém-guardado: a grade abre na aba dele e o destaca por um instante
  const [fresh, setFresh] = useState<string | null>(null);

  const kg = carriedKg(c);
  const cap = capacity(c);
  const load = loadOf(c, rules.encumbrance ?? 'basic');
  const atk = attackOptions(c)[0]?.info;
  // "foto" do modelo 3D com o equipamento atual (refeita quando a aparência ou o equipamento mudam)
  const photo = useFigurePortrait(c);
  const reserved = item(c.equipment.mainHand)?.requiresFreeHands;
  const handsBusy = !!(c.equipment.mainHand || c.equipment.offHand || (c.light && LIGHT_SOURCES[c.light]?.item));
  const equipBlock = (d: ItemDef) => d.requiresFreeHands && handsBusy
    ? 'Libere os dois espaços de mão para equipar a espada.'
    : reserved && d.slot && isHand(d.slot) ? 'Guarde a arma de duas mãos primeiro.' : undefined;

  // sem useMemo: no computador do host o motor altera o inventário no lugar (mesma referência),
  // e a lista em cache não mostrava o item recém-guardado até reabrir a ficha
  const list = (() => {
    const rows = c.inventory.map((it) => ({ it, d: ITEMS[it.itemId] })).filter((x): x is { it: ItemInstance; d: ItemDef } => !!x.d);
    const order = CATS.map((k) => k.id);
    const key = (x: { d: ItemDef }) => order.indexOf(SECTION_OF(x.d));
    return rows.sort((a, b) =>
      sort === 'nome' ? a.d.name.localeCompare(b.d.name)
        : sort === 'valor' ? b.d.value * b.it.qty - a.d.value * a.it.qty
          : sort === 'peso' ? b.d.weight * b.it.qty - a.d.weight * a.it.qty
            : key(a) - key(b) || a.d.type.localeCompare(b.d.type) || a.d.name.localeCompare(b.d.name));
  })();
  const sections = (cat === 'all' ? CATS.filter((k) => k.id !== 'all') : CATS.filter((k) => k.id === cat))
    .map((k) => ({ k, items: list.filter((x) => SECTION_OF(x.d) === k.id) }))
    .filter((s) => cat !== 'all' || s.items.length);

  const equip = (it: ItemInstance, slot?: Slot) => {
    const d = ITEMS[it.itemId];
    if (!d) return;
    const pick = slot === 'mainHand' || slot === 'offHand' || slot === 'ring1' || slot === 'ring2' ? slot : undefined;
    send({ t: 'equip', id: c.id, itemUid: it.uid, slot: pick });
  };
  const primary = (it: ItemInstance) => {
    const d = ITEMS[it.itemId];
    if (!d || !ctrl) return;
    if (d.type === 'food' || d.type === 'potion') send({ t: 'useItem', id: c.id, itemUid: it.uid });
    else if (targetSlot(d)) equip(it);
  };
  const drop = (it: ItemInstance) => {
    const d = ITEMS[it.itemId];
    if (!ctrl || !d) return;
    if (!confirm(`Largar ${d.name}${it.qty > 1 ? ` (x${it.qty})` : ''} no chão?`)) return;
    send({ t: 'dropItem', id: c.id, itemUid: it.uid });
    setSel(null);
  };
  const tip = (e: RMouseEvent, d: ItemDef, it: ItemInstance, slot?: Slot) => {
    setHover({ d, it, slot, rect: (e.currentTarget as HTMLElement).getBoundingClientRect() });
  };

  /** Guarda o item do espaço e abre a aba da categoria dele, com o item em destaque. */
  const stash = (slot: Slot) => {
    const it = c.equipment[slot];
    const d = item(it);
    if (!it || !d || !ctrl) return;
    send({ t: 'unequip', id: c.id, slot });
    setCat(SECTION_OF(d));
    setFresh(it.uid);
    setTimeout(() => setFresh((f) => (f === it.uid ? null : f)), 1600);
  };
  /** Arrastar de uma mão para a outra: troca (ou só muda de mão, se a outra estiver livre). */
  const handSwapOk = (from: Slot, to: Slot) => {
    if (from === to || !isHand(from) || !isHand(to)) return false;
    const a = item(c.equipment[from]), b = item(c.equipment[to]);
    return !!a && fits(a, to) && (!b || fits(b, from));
  };

  // arrastar e soltar
  const onDropSlot = (slot: Slot) => (e: DragEvent) => {
    e.preventDefault(); setOver(null);
    if (!drag || !ctrl) return;
    if (drag.from === 'inv') {
      const it = c.inventory.find((i) => i.uid === drag.uid);
      const d = item(it);
      if (it && d && fits(d, slot) && !equipBlock(d)) equip(it, slot);
    } else if (handSwapOk(drag.slot, slot)) send({ t: 'swapHands', id: c.id });
    setDrag(null);
  };
  const onDropGrid = (e: DragEvent) => {
    e.preventDefault(); setOver(null);
    if (drag?.from === 'slot') stash(drag.slot);
    setDrag(null);
  };
  const dragItem = drag?.from === 'inv' ? item(c.inventory.find((i) => i.uid === drag.uid)) : undefined;

  const slotBox = (slot: Slot, label?: string) => {
    const it = c.equipment[slot];
    const d = item(it);
    const support = slot === 'offHand' && !!reserved;
    const ok = (!!dragItem && fits(dragItem, slot) && !equipBlock(dragItem)) || (drag?.from === 'slot' && handSwapOk(drag.slot, slot));
    return (
      <div key={slot} className={`w3-slot ${d ? 'filled ' + rcls(d) : ''} ${ok ? 'can' : ''} ${over === slot ? 'over' : ''} ${sel?.slot === slot ? 'sel' : ''} ${it && attuneState(c, it) === 'idle' ? 'asleep' : ''} ${slot === 'mainHand' || slot === 'offHand' || slot === 'chest' || slot === 'legs' || slot === 'hands' || slot === 'feet' ? 'tall' : ''} ${MAGIC_SLOTS.includes(slot) ? 'small' : ''}`}
        draggable={!!d && ctrl}
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', slot); setHover(null); setDrag({ from: 'slot', slot }); }} onDragEnd={() => { setDrag(null); setOver(null); }}
        onDragOver={(e) => { if (ok) { e.preventDefault(); setOver(slot); } }} onDragLeave={() => setOver(null)} onDrop={onDropSlot(slot)}
        onMouseEnter={(e) => d && it && tip(e, d, it, slot)} onMouseLeave={() => setHover(null)}
        onClick={() => d && it && setSel({ d, it, slot })}
        onDoubleClick={() => stash(slot)}>
        <ItemIcon d={support ? item(c.equipment.mainHand) : d} />
        {it && <AttuneMark c={c} it={it} />}
        <span className="w3-sl">{support ? 'Mão esquerda ocupada' : label ?? SLOT_LABEL[slot]}</span>
      </div>
    );
  };

  const consumables = c.inventory.filter((i) => ['potion', 'food'].includes(ITEMS[i.itemId]?.type ?? '')).slice(0, 4);
  const pockets = c.inventory.filter((i) => ITEMS[i.itemId]?.type === 'ammo').slice(0, 2);
  // o item pode ter sido usado, equipado ou guardado: só mostra o que ainda está no lugar
  const here = (x: { it: ItemInstance; slot?: Slot } | null) => !!x && (x.slot ? c.equipment[x.slot]?.uid === x.it.uid : c.inventory.some((i) => i.uid === x.it.uid));
  const show = here(hover) ? hover : here(sel) ? { ...sel!, rect: undefined } : null;
  const pinned = !!show && !show.rect;

  return (
    <div className="w3-inv" onDragEnd={() => { setDrag(null); setOver(null); }}>
      {/* esquerda: categorias e grade */}
      <div className={`w3-left ${over === 'grid' ? 'over' : ''}`}
        onDragOver={(e) => { if (drag?.from === 'slot') { e.preventDefault(); setOver('grid'); } }} onDrop={onDropGrid}>
        <div className="w3-cats">
          {CATS.map((k) => (
            <button key={k.id} className={cat === k.id ? 'on' : ''} title={k.label} onClick={() => setCat(k.id)}><Glifo id={k.icon} /></button>
          ))}
          <span className="w3-sort">
            ordenar:
            {(Object.keys(SORT_LABEL) as Sort[]).map((s) => <button key={s} className={sort === s ? 'on' : ''} onClick={() => setSort(s)}>{SORT_LABEL[s]}</button>)}
          </span>
        </div>
        {!canSee ? <div className="dim w3-empty">Você não sabe o que essa criatura carrega.</div> : (
          <div className="w3-sections">
            {sections.length === 0 && <div className="dim w3-empty">Nada aqui.</div>}
            {sections.map(({ k, items }) => (
              <div key={k.id} className="w3-sec">
                <div className="w3-sec-h">{k.label}</div>
                <div className="w3-grid">
                  {items.map(({ it, d }) => (
                    <div key={it.uid} className={`w3-cell ${rcls(d)} ${sel?.it.uid === it.uid ? 'sel' : ''} ${fresh === it.uid ? 'fresh' : ''}`}
                      style={{ gridColumn: `span ${gridSize(d)[0]}`, gridRow: `span ${gridSize(d)[1]}` }}
                      draggable={ctrl && !!d.slot}
                      onDragStart={(e) => { e.dataTransfer.setData('text/plain', it.uid); setHover(null); setDrag({ from: 'inv', uid: it.uid }); }}
                      onMouseEnter={(e) => tip(e, d, it)} onMouseLeave={() => setHover(null)}
                      onClick={() => setSel({ d, it })} onDoubleClick={() => primary(it)}
                      onContextMenu={(e) => { e.preventDefault(); drop(it); }}>
                      <ItemIcon d={d} />
                      {it.qty > 1 && <span className="w3-qty">{it.qty}</span>}
                      <AttuneMark c={c} it={it} />
                    </div>
                  ))}
                  {(() => {
                    const used = items.reduce((t, x) => t + gridSize(x.d)[0] * gridSize(x.d)[1], 0);
                    const total = Math.max(cat === 'all' ? COLS * 2 : COLS * 6, Math.ceil(used / COLS) * COLS);
                    return Array.from({ length: Math.max(0, total - used) }, (_, i) => <div key={'e' + i} className="w3-cell empty" />);
                  })()}
                </div>
              </div>
            ))}
          </div>
        )}
        {isDm && (
          <div className="w3-give">
            <select value={give} onChange={(e) => setGive(e.target.value)}>
              {Object.values(ITEMS).map((d) => <option key={d.id} value={d.id}>{d.icon} {d.name}</option>)}
            </select>
            <button onClick={() => send({ t: 'dm.giveItem', id: c.id, itemId: give })}>dar item</button>
          </div>
        )}
      </div>

      {/* centro: espaços de equipamento em volta do personagem */}
      <div className="w3-doll">
        <div className="w3-col">
          <div className="w3-frame two">
            {slotBox('mainHand', 'Mão direita')}
            {slotBox('offHand', 'Mão esquerda')}
          </div>
          <div className="w3-frame two">
            {[0, 1, 2, 3].map((i) => {
              const it = consumables[i], d = item(it);
              return (
                <div key={i} className={`w3-slot small ${d ? 'filled ' + rcls(d) : ''}`}
                  onMouseEnter={(e) => d && it && tip(e, d, it)} onMouseLeave={() => setHover(null)}
                  onClick={() => d && it && setSel({ d, it })} onDoubleClick={() => it && primary(it)}>
                  <ItemIcon d={d} />
                  {it && it.qty > 1 && <span className="w3-qty">{it.qty}</span>}
                </div>
              );
            })}
            <div className="w3-cap">Consumíveis</div>
          </div>
          <div className="w3-frame two">
            {[0, 1].map((i) => {
              const it = pockets[i], d = item(it);
              return (
                <div key={i} className={`w3-slot small ${d ? 'filled ' + rcls(d) : ''}`}
                  onMouseEnter={(e) => d && it && tip(e, d, it)} onMouseLeave={() => setHover(null)} onClick={() => d && it && setSel({ d, it })}>
                  <ItemIcon d={d} />
                  {it && it.qty > 1 && <span className="w3-qty">{it.qty}</span>}
                </div>
              );
            })}
            <div className="w3-cap">Munição</div>
          </div>
        </div>

        <div className="w3-figure">
          {photo ? <img className="w3-photo" src={photo} alt={c.name} draggable={false} /> : <div className="w3-photo none" />}
          <div className="w3-figname">{c.name}</div>
          {atk && <div className="w3-figatk">{atk.name} · {fmtMod(atk.toHit)} · {atk.damage}{atk.dmgMod ? fmtMod(atk.dmgMod) : ''} {atk.damageType}</div>}
          <div className="w3-frame four magic">
            {slotBox('ring1', 'Anel')}
            {slotBox('ring2', 'Anel')}
            {slotBox('cloak', 'Capa')}
            {slotBox('belt', 'Cinto')}
            <AttuneBar c={c} />
          </div>
        </div>

        <div className="w3-col">
          <div className="w3-frame two">
            {slotBox('chest', 'Torso')}
            {slotBox('hands', 'Mãos')}
            {slotBox('legs', 'Calças')}
            {slotBox('feet', 'Pés')}
          </div>
          <div className="w3-frame two">
            {slotBox('head', 'Cabeça')}
            {slotBox('neck', 'Pescoço')}
          </div>
          <div className="w3-gauges">
            <div className="w3-gauge hp">
              <span className="w3-gl">Vitalidade</span>
              <span className="w3-gbar">{!secret && <HpFill c={c} />}</span>
              <b>{secret ? '?' : <>{c.hp}<span className="dim">/{c.maxHp}</span><TempHp c={c} /></>}</b>
              <span className="w3-gi"><Glifo id="cura" /></span>
            </div>
            <div className="w3-gauge ac">
              <span className="w3-gl">Defesa</span>
              <span className="w3-gbar"><i style={{ width: `${secret && !c.acKnown ? 0 : Math.min(100, (armorClass(c) / 25) * 100)}%` }} /></span>
              <b>CA {secret && !c.acKnown ? '?' : armorClass(c)}</b>
              <span className="w3-gi"><Glifo id="escudo" /></span>
            </div>
          </div>
        </div>
      </div>

      {/* dica do item: flutua ao lado do item sob o mouse ou fica presa ao clicar */}
      {show && <ItemCard c={c} d={show.d} it={show.it} slot={show.slot} anchor={pinned ? undefined : show.rect} pinned={pinned}
        actions={pinned && ctrl ? (
          <div className="w3-acts">
            {show.slot ? <>
              <button onClick={() => { stash(show.slot!); setSel(null); }}>Guardar</button>
              {handSwapOk(show.slot, show.slot === 'mainHand' ? 'offHand' : 'mainHand') && (
                <button onClick={() => { send({ t: 'swapHands', id: c.id }); setSel(null); }}>Passar para a mão {show.slot === 'mainHand' ? 'esquerda' : 'direita'}</button>
              )}
            </> : <>
              {(show.d.type === 'food' || show.d.type === 'potion') && <button onClick={() => { primary(show.it); setSel(null); }}>{show.d.type === 'food' ? 'Comer' : 'Beber'}</button>}
              {show.d.slot && (show.d.slot === 'mainHand' || show.d.slot === 'offHand') && show.d.armor?.kind !== 'shield' && !show.d.props?.includes('twoHanded') ? <>
                <button disabled={!!equipBlock(show.d)} title={equipBlock(show.d)} onClick={() => { equip(show.it, 'mainHand'); setSel(null); }}>Mão direita</button>
                <button disabled={!!equipBlock(show.d)} title={equipBlock(show.d)} onClick={() => { equip(show.it, 'offHand'); setSel(null); }}>Mão esquerda</button>
              </> : show.d.slot && <button disabled={!!equipBlock(show.d)} title={equipBlock(show.d)} onClick={() => { equip(show.it); setSel(null); }}>Equipar</button>}
              <button className="danger" onClick={() => drop(show.it)}>Largar</button>
            </>}
            {show.d.attune && (() => {
              const st = attuneState(c, show.it);
              if (st === 'attuning' || st === 'ending') return <button onClick={() => send({ t: 'attuneCancel', id: c.id })}>Parar</button>;
              if (st === 'attuned') return <button onClick={() => send({ t: 'unattune', id: c.id, itemUid: show.it.uid })} title={instantAttune(c) ? 'Na hora' : 'Outro descanso curto focado no item'}>Desfazer sintonização</button>;
              const why = attuneBlock(c, show.it);
              return <button className="att" disabled={!!why} title={why ?? (instantAttune(c) ? 'Na hora' : 'Descanso curto (1 hora) em contato com o item')} onClick={() => send({ t: 'attune', id: c.id, itemUid: show.it.uid })}>✦ Sintonizar</button>;
            })()}
            <CloseBtn onClick={() => setSel(null)} />
          </div>
        ) : null} />}

      {/* topo: peso e ouro (o título e as abas ficam no quadro) */}
      <div className="w3-purse">
        <span className={`w3-load ${load}`} title={`Capacidade: ${cap.factors.join(' · ')} = ${fmtKg(cap.max)}\nErguer, empurrar ou arrastar: até ${fmtKg(cap.drag)}${rules.encumbrance === 'variant' ? `\nSobrecarregado acima de ${fmtKg(cap.light)}; sobrecarga pesada acima de ${fmtKg(cap.heavy)}` : ''}\nMoedas: 100 ≈ 1 kg`}>
          {fmtKg(kg)} / {fmtKg(cap.max)} <Glifo id="peso" />
        </span>
        <span className="gold" title="Peças de ouro (100 moedas ≈ 1 kg)">{(c.gold ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} po <Coin /></span>
        <div className="w3-loadline">
          <span className="w3-loadbar"><i className={load} style={{ width: `${Math.min(100, (kg / cap.max) * 100)}%` }} /></span>
          <span className={`w3-loadtxt ${load}`}>{LOAD_LABEL[load]}</span>
          {canBearAspect(c) && (
            <label className="w3-bear" title="Guerreiro Totêmico, 6º nível: escolheu o Urso no Aspecto da Besta?">
              <input type="checkbox" checked={!!c.bearAspect} disabled={!ctrl} onChange={(e) => send({ t: 'carryAspect', id: c.id, on: e.target.checked })} /> Aspecto do Urso (carga ×2)
            </label>
          )}
        </div>
      </div>
    </div>
  );
}

function ItemCard({ c, d, it, slot, anchor, pinned, actions }: {
  c: Creature; d: ItemDef; it: ItemInstance; slot?: Slot; anchor?: DOMRect; pinned: boolean; actions: ReactNode;
}) {
  // posição colada ao item: à direita dele (ou à esquerda, se não couber), dentro da tela.
  // A janela do inventário tem backdrop-filter, então "fixed" aqui é relativo a ela: desconta a posição da janela.
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties | undefined>(anchor ? { left: 0, top: 0, visibility: 'hidden' } : undefined);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !anchor) { setStyle(undefined); return; }
    // origem real do "fixed": onde o cartão está menos o left/top que ele tem agora
    const r = el.getBoundingClientRect();
    const box = { left: r.left - (parseFloat(el.style.left) || 0), top: r.top - (parseFloat(el.style.top) || 0) };
    const w = el.offsetWidth, h = el.offsetHeight, gap = 8, m = 6;
    const vw = window.innerWidth, vh = window.innerHeight;
    let x = anchor.right + gap;
    if (x + w > vw - m) x = anchor.left - gap - w;
    x = Math.max(m, Math.min(x, vw - w - m));
    const y = Math.max(m, Math.min(anchor.top, vh - h - m));
    setStyle({ left: x - box.left, top: y - box.top });
  }, [anchor, d.id, it.uid]);
  // comparação com o que está equipado no mesmo lugar
  const where: Slot | undefined = slot ? undefined : d.slot === 'offHand' && d.armor?.kind === 'shield' ? 'offHand' : d.slot;
  const cur = where ? item(c.equipment[where]) : undefined;
  const cmp = (a: number, b: number) => (a > b ? <span className="up">▲ {+(a - b).toFixed(1)}</span> : a < b ? <span className="down">▼ {+(b - a).toFixed(1)}</span> : null);
  const r = rarityOf(d);
  return (
    <div ref={ref} className={`w3-card ${rcls(d)} ${pinned ? 'pinned' : ''}`} style={style}>
      <div className="w3-card-h">
        <div className="w3-card-n">{d.name}{it.qty > 1 ? ` ×${it.qty}` : ''}</div>
        <div className="w3-card-t">{TYPE_LABEL[d.type]}{d.slot && SLOT_LABEL[d.slot] !== TYPE_LABEL[d.type] ? ` · ${SLOT_LABEL[d.slot]}` : ''}{slot ? ' · equipado' : ''}</div>
      </div>
      <div className="w3-card-b">
        {d.damage && (
          <div className="w3-stat">
            <b>{d.damage}{d.bonus ? fmtMod(d.bonus) : ''}</b> de dano {d.damageAs ?? d.damageType}
            {cur && cur.id !== d.id && cur.damage ? <> {cmp(dmgOf(d), dmgOf(cur))}</> : null}
          </div>
        )}
        {d.armor && (
          <div className="w3-stat">
            <b>{d.armor.kind === 'shield' ? `+${d.armor.base + (d.bonus ?? 0)}` : d.armor.base + (d.bonus ?? 0)}</b> {d.armor.kind === 'shield' ? 'na CA' : `de CA${d.armor.dexMax === null ? ' + Des' : d.armor.dexMax ? ` + Des (máx ${d.armor.dexMax})` : ''}`}
            {cur && cur.id !== d.id && cur.armor ? <> {cmp(acOf(d), acOf(cur))}</> : null}
          </div>
        )}
        {d.heal && <div className="w3-stat"><b>{d.heal}</b> PV recuperados</div>}
        <MagicProps c={c} d={d} it={it} />
        {d.type === 'weapon' && !weaponProficient(c, d.id) ? <div className="w3-prop" style={{ color: '#e0857a' }}>Sem proficiência: o ataque não soma o bônus de proficiência</div> : null}
        {d.props?.length ? <div className="w3-prop">{d.props.map((p) => PROP[p] ?? p).join(' · ')}{d.range ? ` · alcance ${(d.range * 1.5).toLocaleString('pt-BR')} m` : ''}</div> : null}
        {d.silvered && <div className="w3-prop">Prateada</div>}
        <div className="w3-desc">{d.desc}</div>
        {d.attune && <AttuneInfo c={c} d={d} it={it} />}
        <div className="w3-rar">{RARITY_LABEL[r] ?? r}</div>
        <div className="w3-foot"><span>{fmtKg(KG(d.weight) * (it.qty || 1))}{it.qty > 1 ? ` (${fmtKg(KG(d.weight))} cada)` : ''} <Glifo id="peso" /></span><span>{d.value} po <Coin /></span><span className="dim">{gridSize(d).join('×')}</span></div>
        {!pinned && <div className="w3-hint">clique: fixar · duplo clique: {slot ? 'guardar' : d.type === 'food' || d.type === 'potion' ? 'usar' : d.slot ? 'equipar' : '—'}{!slot ? ' · botão direito: largar' : ''}</div>}
      </div>
      {actions}
    </div>
  );
}

const PROP: Record<string, string> = {
  finesse: 'acuidade', light: 'leve', heavy: 'pesada', twoHanded: 'duas mãos', ranged: 'à distância', thrown: 'arremesso', reach: 'alcance', versatile: 'versátil', loading: 'recarga',
};

/** Marquinha no ícone: ✦ sintonizado, ⌛ aguardando descanso, ◦ adormecido. */
function AttuneMark({ c, it }: { c: Creature; it: ItemInstance }) {
  const st = attuneState(c, it);
  if (st === 'none') return null;
  if (st === 'attuned') return <span className="w3-att on" title="Sintonizado: poderes ativos">✦</span>;
  if (st === 'idle') return <span className="w3-att off" title="Exige sintonização: poderes adormecidos">◦</span>;
  return (
    <span className={`w3-att wait ${st}`} title={`${st === 'ending' ? 'Desfazendo a sintonização' : 'Sintonizando'}: conclui no próximo descanso curto ou longo`}>⌛</span>
  );
}

/** Contador de sintonia (3 losangos) e o item que espera o descanso. */
function AttuneBar({ c }: { c: Creature }) {
  const n = c.attuned?.length ?? 0;
  const d = c.attuning ? item([...c.inventory, ...Object.values(c.equipment)].find((x) => x?.uid === c.attuning!.uid)) : undefined;
  return (
    <div className="w3-attbar" title={`Sintonia: ${n} de ${MAX_ATTUNED} itens mágicos. ${instantAttune(c) ? 'Criatura do mestre: sintoniza na hora.' : 'Sintonizar é um descanso curto com o item: conclui quando o mestre der um descanso curto ou longo.'}`}>
      <span className="w3-attpips">{Array.from({ length: MAX_ATTUNED }, (_, i) => <i key={i} className={i < n ? 'on' : ''}>◆</i>)}</span>
      <span className="w3-attl">Sintonia {n}/{MAX_ATTUNED}</span>
      {d && (
        <div className="w3-attload">
          <span className="w3-attname">{c.attuning!.end ? 'Desfazendo' : 'Sintonizando'}: {d.name}</span>
          <span className="w3-atttime">⌛ aguardando descanso curto ou longo</span>
        </div>
      )}
    </div>
  );
}

/** Linhas das propriedades mágicas; apagadas enquanto o item não estiver sintonizado. */
function MagicProps({ c, d, it }: { c: Creature; d: ItemDef; it: ItemInstance }) {
  const lines: string[] = [];
  if (d.bonus && d.damage) lines.push(`+${d.bonus} para acertar e no dano`);
  if (d.extraDamage) lines.push(`+${d.extraDamage.dice} de ${d.extraDamage.type}${d.extraDamage.vs === 'undead' ? ' contra mortos-vivos' : d.extraDamage.vs === 'undeadFiend' ? ' contra mortos-vivos e ínferos' : ''}`);
  if (d.bonus && d.armor) lines.push(`+${d.bonus} na CA (mágico)`);
  if (d.acBonus) lines.push(`+${d.acBonus} na CA`);
  if (d.saveBonus) lines.push(`+${d.saveBonus} em todos os testes de resistência`);
  for (const [a, v] of Object.entries(d.setScore ?? {})) lines.push(`${ABILITY_LABEL[a as keyof typeof ABILITY_LABEL] ?? a} passa a ser ${v}`);
  if (d.resist?.length) lines.push(`Resistência a dano de ${d.resist.join(', ')}`);
  if (d.killTempHp) lines.push(`Ao derrubar alguém: ${d.killTempHp} PV temporários`);
  if (d.power) lines.push(d.power);
  if (!lines.length) return null;
  const on = magicActive(c, it);
  return (
    <div className={`w3-magic ${on ? '' : 'asleep'}`}>
      {lines.map((l) => <div key={l} className="w3-prop">✦ {l}</div>)}
      {!on && <div className="w3-asleep">adormecido até sintonizar</div>}
    </div>
  );
}

/** Regras de sintonização do item e o estado para este personagem. */
function AttuneInfo({ c, d, it }: { c: Creature; d: ItemDef; it: ItemInstance }) {
  const st = attuneState(c, it);
  return (
    <div className={`w3-attinfo ${st}`}>
      <div className="w3-atth">Exige sintonização{typeof d.attune === 'string' ? ` ${d.attune}` : ''}</div>
      {st === 'attuned' && <div className="w3-attst on">✦ Sintonizado com {c.name}: poderes ativos</div>}
      {(st === 'attuning' || st === 'ending') && (
        <div className="w3-attst run">
          ⌛ {st === 'ending' ? 'Desfazendo a sintonização' : 'Sintonizando'}: conclui no próximo descanso curto ou longo que o mestre der
        </div>
      )}
      {st === 'idle' && <div className="w3-attst off">Não sintonizado: funciona só como item comum.</div>}
      <ul className="w3-attrules">
        <li>{instantAttune(c) ? 'Criatura do mestre: sintoniza na hora, sem descanso.' : 'Sintonizar é um descanso curto (1 hora) em contato com o item: conclui quando o mestre der um descanso curto ou longo. O combate interrompe e tem de recomeçar.'}</li>
        <li>No máximo {MAX_ATTUNED} itens sintonizados ({c.attuned?.length ?? 0} agora) e só uma cópia de cada.</li>
        <li>Acaba se o item sair das mãos do portador ou se ele morrer; desfazer de propósito é {instantAttune(c) ? 'na hora' : 'outro descanso curto'}.</li>
      </ul>
    </div>
  );
}
