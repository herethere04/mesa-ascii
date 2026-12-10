import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent as RMouseEvent, type ReactNode } from 'react';
import { weaponProficient } from '../game/armas';
import { send } from '../net/session';
import { ITEMS, SLOT_LABEL, TYPE_LABEL, item } from '../game/items';
import { armorClass } from '../game/templates';
import { attackOptions } from '../game/engine';
import { fmtMod } from '../game/dice';
import type { Creature, ItemDef, ItemInstance, Rules, Slot } from '../game/types';
import { portrait } from '../render/portrait';
import { lookKey } from '../render/builders';
import { Coin, ItemIcon, UiIcon } from './icones';
import { canBearAspect, capacity, carriedKg, fmtKg, gridSize, KG, LOAD_LABEL, loadOf } from '../game/carga';

const COLS = 5;

// Inventário no estilo dos RPGs de ação: grade por categorias à esquerda, o personagem no centro
// cercado pelos espaços de equipamento, vitalidade e defesa à direita e a barra de atalhos embaixo.
// Arrastar um item para um espaço equipa; arrastar do espaço para a grade guarda.

type Cat = 'all' | 'weapons' | 'armor' | 'use' | 'misc';
const CATS: { id: Cat; label: string; types: string[] }[] = [
  { id: 'all', label: 'Tudo', types: [] },
  { id: 'weapons', label: 'Armas', types: ['weapon', 'ammo'] },
  { id: 'armor', label: 'Armaduras', types: ['armor', 'shield', 'helm', 'gloves', 'boots', 'amulet'] },
  { id: 'use', label: 'Consumíveis', types: ['potion', 'food'] },
  { id: 'misc', label: 'Tesouros e diversos', types: ['treasure', 'misc'] },
];
const SECTION_OF = (d: ItemDef): Exclude<Cat, 'all'> => (CATS.find((c) => c.id !== 'all' && c.types.includes(d.type))?.id ?? 'misc') as Exclude<Cat, 'all'>;

type Sort = 'tipo' | 'nome' | 'valor' | 'peso';
const SORT_LABEL: Record<Sort, string> = { tipo: 'tipo', nome: 'nome', valor: 'valor', peso: 'peso' };

const RARITY_LABEL: Record<string, string> = {
  comum: 'Item comum', incomum: 'Item mágico incomum', rara: 'Item mágico raro', 'muito rara': 'Item mágico muito raro',
  lendária: 'Item lendário', artefato: 'Artefato',
};
const rarityOf = (d: ItemDef) => d.rarity ?? (d.bonus || d.extraDamage ? 'incomum' : 'comum');
const rcls = (d: ItemDef) => 'r-' + rarityOf(d).replace(/\s|á/g, (x) => (x === 'á' ? 'a' : '-'));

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
  return d.slot === slot;
}

type Drag = { from: 'inv'; uid: string } | { from: 'slot'; slot: Slot };
const isHand = (s: Slot) => s === 'mainHand' || s === 'offHand';

export function Inventario({ c, ctrl, canSee, isDm, rules }: { c: Creature; ctrl: boolean; canSee: boolean; isDm: boolean; rules: Rules }) {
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
  const lk = lookKey(c);
  // "foto" do modelo 3D com o equipamento atual (refeita quando a aparência ou o equipamento mudam)
  const photo = useMemo(() => portrait(c), [lk]); // eslint-disable-line react-hooks/exhaustive-deps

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
    const hand = slot === 'mainHand' || slot === 'offHand' ? slot : undefined;
    send({ t: 'equip', id: c.id, itemUid: it.uid, slot: hand });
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
    if (confirm(`Largar ${d.name}${it.qty > 1 ? ` (x${it.qty})` : ''} no chão?`)) send({ t: 'dropItem', id: c.id, itemUid: it.uid });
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
      if (it && d && fits(d, slot)) equip(it, slot);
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
    const ok = (!!dragItem && fits(dragItem, slot)) || (drag?.from === 'slot' && handSwapOk(drag.slot, slot));
    return (
      <div key={slot} className={`w3-slot ${d ? 'filled ' + rcls(d) : ''} ${ok ? 'can' : ''} ${over === slot ? 'over' : ''} ${sel?.slot === slot ? 'sel' : ''} ${slot === 'mainHand' || slot === 'offHand' || slot === 'chest' || slot === 'legs' || slot === 'hands' || slot === 'feet' ? 'tall' : ''}`}
        draggable={!!d && ctrl}
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', slot); setHover(null); setDrag({ from: 'slot', slot }); }} onDragEnd={() => { setDrag(null); setOver(null); }}
        onDragOver={(e) => { if (ok) { e.preventDefault(); setOver(slot); } }} onDragLeave={() => setOver(null)} onDrop={onDropSlot(slot)}
        onMouseEnter={(e) => d && it && tip(e, d, it, slot)} onMouseLeave={() => setHover(null)}
        onClick={() => d && it && setSel({ d, it, slot })}
        onDoubleClick={() => stash(slot)}>
        <ItemIcon d={d} />
        <span className="w3-sl">{label ?? SLOT_LABEL[slot]}</span>
      </div>
    );
  };

  const consumables = c.inventory.filter((i) => ['potion', 'food'].includes(ITEMS[i.itemId]?.type ?? '')).slice(0, 4);
  const pockets = c.inventory.filter((i) => ITEMS[i.itemId]?.type === 'ammo').slice(0, 2);
  const show = hover ?? (sel ? { ...sel, rect: undefined } : null);
  const pinned = !hover && !!sel;

  return (
    <div className="w3-inv" onDragEnd={() => { setDrag(null); setOver(null); }}>
      {/* esquerda: categorias e grade */}
      <div className={`w3-left ${over === 'grid' ? 'over' : ''}`}
        onDragOver={(e) => { if (drag?.from === 'slot') { e.preventDefault(); setOver('grid'); } }} onDrop={onDropGrid}>
        <div className="w3-cats">
          {CATS.map((k) => (
            <button key={k.id} className={cat === k.id ? 'on' : ''} title={k.label} onClick={() => setCat(k.id)}><UiIcon id={'cat_' + k.id} /></button>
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
                      {d.attune && <span className="w3-dot" title="exige sintonização" />}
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
              {Object.values(ITEMS).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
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
              <span className="w3-gbar"><i style={{ width: `${Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100))}%` }} /></span>
              <b>{c.hp}<span className="dim">/{c.maxHp}</span>{c.tempHp ? <span className="gold"> +{c.tempHp}</span> : null}</b>
              <span className="w3-gi"><UiIcon id="hp" /></span>
            </div>
            <div className="w3-gauge ac">
              <span className="w3-gl">Defesa</span>
              <span className="w3-gbar"><i style={{ width: `${Math.min(100, (armorClass(c) / 25) * 100)}%` }} /></span>
              <b>CA {armorClass(c)}</b>
              <span className="w3-gi"><UiIcon id="ac" /></span>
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
                <button onClick={() => { equip(show.it, 'mainHand'); setSel(null); }}>Mão direita</button>
                <button onClick={() => { equip(show.it, 'offHand'); setSel(null); }}>Mão esquerda</button>
              </> : show.d.slot && <button onClick={() => { equip(show.it); setSel(null); }}>Equipar</button>}
              <button className="danger" onClick={() => drop(show.it)}>Largar</button>
            </>}
            <button className="link" onClick={() => setSel(null)}>fechar</button>
          </div>
        ) : null} />}

      {/* topo: peso e ouro (o título e as abas ficam no quadro) */}
      <div className="w3-purse">
        <span className={`w3-load ${load}`} title={`Capacidade: ${cap.factors.join(' · ')} = ${fmtKg(cap.max)}\nErguer, empurrar ou arrastar: até ${fmtKg(cap.drag)}${rules.encumbrance === 'variant' ? `\nSobrecarregado acima de ${fmtKg(cap.light)}; sobrecarga pesada acima de ${fmtKg(cap.heavy)}` : ''}\nMoedas: 100 ≈ 1 kg`}>
          <UiIcon id="weight" /> {fmtKg(kg)} / {fmtKg(cap.max)}
        </span>
        <span className="gold" title="Peças de ouro (100 moedas ≈ 1 kg)">{c.gold} po <Coin /></span>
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
        <div className="w3-card-t">{TYPE_LABEL[d.type]}{d.slot ? ` · ${SLOT_LABEL[d.slot]}` : ''}{slot ? ' · equipado' : ''}</div>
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
        {d.bonus && d.damage ? <div className="w3-prop">+{d.bonus} para acertar e no dano</div> : null}
        {d.extraDamage && <div className="w3-prop">+{d.extraDamage.dice} {d.extraDamage.type}{d.extraDamage.vs === 'undead' ? ' contra mortos-vivos' : d.extraDamage.vs === 'undeadFiend' ? ' contra mortos-vivos e ínferos' : ''}</div>}
        {d.type === 'weapon' && !weaponProficient(c, d.id) ? <div className="w3-prop" style={{ color: '#e0857a' }}>Sem proficiência: o ataque não soma o bônus de proficiência</div> : null}
        {d.props?.length ? <div className="w3-prop">{d.props.map((p) => PROP[p] ?? p).join(' · ')}{d.range ? ` · alcance ${(d.range * 1.5).toLocaleString('pt-BR')} m` : ''}</div> : null}
        {d.silvered && <div className="w3-prop">Prateada</div>}
        {d.killTempHp && <div className="w3-prop">Ao derrubar alguém: {d.killTempHp} PV temporários</div>}
        <div className="w3-desc">{d.desc}</div>
        {d.attune && <div className="w3-prop">Exige sintonização{typeof d.attune === 'string' ? ` ${d.attune}` : ''}</div>}
        <div className="w3-rar">{RARITY_LABEL[r] ?? r}</div>
        <div className="w3-foot"><span>{fmtKg(KG(d.weight) * (it.qty || 1))}{it.qty > 1 ? ` (${fmtKg(KG(d.weight))} cada)` : ''} ⚖</span><span>{d.value} po <Coin /></span><span className="dim">{gridSize(d).join('×')}</span></div>
        {!pinned && <div className="w3-hint">clique: fixar · duplo clique: {slot ? 'guardar' : d.type === 'food' || d.type === 'potion' ? 'usar' : d.slot ? 'equipar' : '—'}{!slot ? ' · botão direito: largar' : ''}</div>}
      </div>
      {actions}
    </div>
  );
}

const PROP: Record<string, string> = {
  finesse: 'acuidade', light: 'leve', heavy: 'pesada', twoHanded: 'duas mãos', ranged: 'à distância', thrown: 'arremesso', reach: 'alcance', versatile: 'versátil',
};
