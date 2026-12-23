import { useMemo, useState } from 'react';
import { events, ui, useStore } from '../store';
import { send } from '../net/session';
import { ITEMS, SLOT_LABEL, TYPE_LABEL } from '../game/items';
import { fmtMod } from '../game/dice';
import type { GameState, ItemDef } from '../game/types';
import { avgDamage } from '../game/dnd/monstros';
import { Coin, ICON_URL, ItemIcon } from './icones';
import { RARITY_LABEL, rarityOf, rcls } from './Inventario';

// Glossário de itens do mestre: todo o catálogo por categoria, com ícone e descrição.
// Um clique abre o item; dali o mestre dá para alguém da mesa ou guarda num baú da cena.

type CatId = 'all' | 'weapon' | 'ranged' | 'armor' | 'wear' | 'jewel' | 'wondrous' | 'potion' | 'food' | 'ammo' | 'treasure' | 'misc';
const CATS: { id: CatId; label: string; types: string[]; pic: string }[] = [
  { id: 'all', label: 'Todos', types: [], pic: 'explorers_pack' },
  { id: 'weapon', label: 'Armas corpo a corpo', types: ['weapon'], pic: 'longsword' },
  { id: 'ranged', label: 'Armas à distância', types: [], pic: 'longbow' },
  { id: 'armor', label: 'Armaduras e escudos', types: ['armor', 'shield'], pic: 'shield' },
  { id: 'wear', label: 'Vestimentas', types: ['helm', 'gloves', 'boots', 'cloak', 'belt'], pic: 'boots' },
  { id: 'jewel', label: 'Anéis e amuletos', types: ['ring', 'amulet'], pic: 'ring_protection' },
  { id: 'wondrous', label: 'Itens maravilhosos', types: ['wondrous'], pic: 'spellbook' },
  { id: 'potion', label: 'Poções', types: ['potion'], pic: 'potion_heal' },
  { id: 'food', label: 'Comida', types: ['food'], pic: 'ration' },
  { id: 'ammo', label: 'Munição', types: ['ammo'], pic: 'arrows' },
  { id: 'treasure', label: 'Tesouros', types: ['treasure'], pic: 'ruby' },
  { id: 'misc', label: 'Diversos', types: ['misc'], pic: 'crowbar' },
];
const isRanged = (d: ItemDef) => d.type === 'weapon' && !!d.props?.includes('ranged');
const catOf = (d: ItemDef): CatId => isRanged(d) ? 'ranged' : (CATS.find((c) => c.id !== 'all' && c.types.includes(d.type))?.id ?? 'misc');
const magical = (d: ItemDef) => rarityOf(d) !== 'comum' || !!d.attune || !!d.power;
const fold = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const STACK = ['food', 'potion', 'ammo', 'treasure', 'misc'];
const RARITIES = ['comum', 'incomum', 'rara', 'muito rara', 'lendária', 'artefato'];
const RARITY_GROUP: Record<string, string> = { comum: 'Comuns', incomum: 'Incomuns', rara: 'Raros', 'muito rara': 'Muito raros', lendária: 'Lendários', artefato: 'Artefatos' };
const PROP_LABEL: Record<string, string> = {
  finesse: 'acuidade', light: 'leve', heavy: 'pesada', twoHanded: 'duas mãos', ranged: 'à distância',
  thrown: 'arremesso', reach: 'alcance estendido', versatile: 'versátil', loading: 'recarga',
};
const ARMOR_KIND: Record<string, string> = { light: 'Armadura leve', medium: 'Armadura média', heavy: 'Armadura pesada', shield: 'Escudo' };
const po = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const m = (sq: number) => (sq * 1.5).toLocaleString('pt-BR');

/** Força aproximada do item, só para ordenar a lista do mais fraco ao mais forte dentro da raridade. */
function strength(d: ItemDef): number {
  if (d.coin) return -1; // moedas primeiro nos tesouros, da menor para a maior pelo valor
  let s = 0;
  if (d.damage) s += avgDamage(d.damage) + (d.bonus ?? 0) * 1.5;
  if (d.extraDamage) s += avgDamage(d.extraDamage.dice) * (d.extraDamage.vs ? 0.5 : 1);
  if (d.armor) s += d.armor.kind === 'shield' ? 2 + (d.bonus ?? 0) : d.armor.base + (d.bonus ?? 0) + (d.armor.dexMax === null ? 3 : Math.min(3, d.armor.dexMax));
  if (d.heal) s += avgDamage(d.heal);
  s += (d.acBonus ?? 0) * 4 + (d.saveBonus ?? 0) * 4 + (d.resist?.length ?? 0) * 3;
  if (d.setScore) s += Object.values(d.setScore).reduce((a, v) => a + (v ?? 0) - 10, 0) / 2;
  return s;
}
const rank = (d: ItemDef) => { const i = RARITIES.indexOf(rarityOf(d)); return i < 0 ? RARITIES.length : i; };
const byPower = (a: ItemDef, b: ItemDef) => rank(a) - rank(b) || strength(a) - strength(b) || a.value - b.value || a.name.localeCompare(b.name, 'pt-BR');

/** Ícone da categoria: o do item de exemplo, ou o do primeiro item da categoria que tiver imagem. */
function catPic(c: (typeof CATS)[number], list: ItemDef[]) {
  const d = ITEMS[c.pic] && ICON_URL[c.pic] ? ITEMS[c.pic] : list.find((x) => (c.id === 'all' || c.types.includes(x.type)) && ICON_URL[x.id]);
  return <ItemIcon d={d} />;
}

export function ItemGlossary({ g }: { g: GameState }) {
  const all = useMemo(() => Object.values(ITEMS).sort(byPower), []);
  const selectedId = useStore(ui, (s) => s.selectedId);
  const [cat, setCat] = useState<CatId>('all');
  const [q, setQ] = useState('');
  const [onlyMagic, setOnlyMagic] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [to, setTo] = useState<string>('');
  const [box, setBox] = useState<string>('');

  const counts = useMemo(() => {
    const n: Record<string, number> = { all: all.length };
    for (const d of all) n[catOf(d)] = (n[catOf(d)] ?? 0) + 1;
    return n;
  }, [all]);
  const qf = fold(q.trim());
  const list = all.filter((d) => (cat === 'all' || catOf(d) === cat) && (!onlyMagic || magical(d)) && (!qf || fold(d.name).includes(qf) || fold(d.desc).includes(qf)));
  const d = pick ? ITEMS[pick] : null;

  // quem pode receber: criaturas da cena atual (jogadores primeiro); baús e saquinhos da cena
  const people = Object.values(g.creatures)
    .filter((c) => c.sceneId === g.activeSceneId)
    .sort((a, b) => (a.kind === 'pc' ? 0 : 1) - (b.kind === 'pc' ? 0 : 1) || a.name.localeCompare(b.name, 'pt-BR'));
  const boxes = Object.values(g.containers).filter((b) => b.sceneId === g.activeSceneId && b.kind !== 'corpse');
  const target = people.find((c) => c.id === to) ?? people.find((c) => c.id === selectedId) ?? people.find((c) => c.kind === 'pc') ?? people[0];
  const chest = boxes.find((b) => b.id === box) ?? boxes[0];
  const maxQty = d?.coin ? 9999 : 99;
  const amount = Math.max(1, Math.min(maxQty, qty || 1));
  const many = d?.coin ? `${amount} ${d.coin}` : d && amount > 1 ? `${amount} × ${d.name}` : d?.name;

  const give = () => {
    if (!d || !target) return;
    send({ t: 'dm.giveItem', id: target.id, itemId: d.id, qty: amount });
    events.emit({ k: 'toast', to: 'all', text: `${many} → ${target.name}`, tone: 'good' });
  };
  const store = () => {
    if (!d || !chest) return;
    send({ t: 'dm.addItemToContainer', container: chest.id, itemId: d.id, qty: amount });
    events.emit({ k: 'toast', to: 'all', text: `${many} guardado em ${chest.name}`, tone: 'good' });
  };

  return (
    <div className="gl">
      <div className="gl-cats">
        {CATS.filter((c) => counts[c.id]).map((c) => (
          <button key={c.id} className={`gl-cat ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)} title={c.label}>
            <span className="gl-cat-ic">{catPic(c, all)}</span>
            <span className="gl-cat-l">{c.label}</span>
            <span className="gl-cat-n">{counts[c.id] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="gl-mid">
        <div className="gl-search">
          <input placeholder="procurar item…" value={q} onChange={(e) => setQ(e.target.value)} />
          <label className="gl-magic" title="só itens mágicos (raridade incomum ou maior, sintonização ou poder)">
            <input type="checkbox" checked={onlyMagic} onChange={(e) => setOnlyMagic(e.target.checked)} /> mágicos
          </label>
        </div>
        <div className="gl-list">
          {list.map((x, i) => [
            (i === 0 || rarityOf(list[i - 1]) !== rarityOf(x)) && (
              <div key={'h' + rarityOf(x)} className={`gl-group ${rcls(x)}`}>{RARITY_GROUP[rarityOf(x)] ?? rarityOf(x)}</div>
            ),
            <button key={x.id} className={`gl-row ${rcls(x)} ${pick === x.id ? 'on' : ''}`} onClick={() => { setPick(x.id); setQty(1); }}>
              <span className="gl-ic"><ItemIcon d={x} /></span>
              <span className="gl-nm">
                <b>{x.name}</b>
                <span className="gl-sub">{x.coin ? `moeda · 1 ${x.coin} = ${po(x.value)} po` : x.damage ? `${x.damage}${x.bonus ? fmtMod(x.bonus) : ''} ${x.damageAs ?? x.damageType ?? ''}` : x.armor ? (x.armor.kind === 'shield' ? `+${x.armor.base + (x.bonus ?? 0)} CA` : `CA ${x.armor.base + (x.bonus ?? 0)}`) : x.heal ? `cura ${x.heal}` : TYPE_LABEL[x.type] ?? x.type}{magical(x) ? ` · ${rarityOf(x)}` : ''}{x.coin ? '' : ` · ${po(x.value)} po`}</span>
              </span>
            </button>,
          ])}
          {!list.length && <div className="hint">nenhum item com esse filtro</div>}
        </div>
      </div>

      <div className="gl-detail">
        {!d ? (
          <div className="gl-empty">Escolha um item na lista para ver a descrição e dar para alguém ou guardar num baú.</div>
        ) : (
          <>
            <div className="gl-info">
              <div className={`gl-head ${rcls(d)}`}>
                <span className="gl-big"><ItemIcon d={d} /></span>
                <div className="gl-name">{d.name}</div>
                <div className="gl-type">{d.coin ? `Moeda (${d.coin})` : d.armor ? ARMOR_KIND[d.armor.kind] : isRanged(d) ? 'Arma à distância' : d.type === 'weapon' ? 'Arma corpo a corpo' : TYPE_LABEL[d.type] ?? d.type}{d.slot && SLOT_LABEL[d.slot] !== TYPE_LABEL[d.type] ? ` · ${SLOT_LABEL[d.slot]}` : ''}</div>
                <div className="gl-rar">{RARITY_LABEL[rarityOf(d)] ?? rarityOf(d)}{d.attune ? ` · exige sintonização${typeof d.attune === 'string' ? ` (${d.attune})` : ''}` : ''}</div>
              </div>
              <div className="gl-stats">
                {d.damage && <div><b>{d.damage}{d.bonus ? fmtMod(d.bonus) : ''}</b> de dano {d.damageAs ?? d.damageType}</div>}
                {d.bonus && d.type === 'weapon' ? <div><b>{fmtMod(d.bonus)}</b> para acertar</div> : null}
                {d.range ? <div>Alcance <b>{m(d.range)} m</b></div> : null}
                {d.props?.length ? <div>Propriedades: {d.props.map((p) => PROP_LABEL[p] ?? p).join(', ')}</div> : null}
                {d.armor && <div><b>{d.armor.kind === 'shield' ? `+${d.armor.base + (d.bonus ?? 0)}` : d.armor.base + (d.bonus ?? 0)}</b> {d.armor.kind === 'shield' ? 'na CA' : `de CA${d.armor.dexMax === null ? ' + Des' : d.armor.dexMax ? ` + Des (máx ${d.armor.dexMax})` : ''}`}</div>}
                {d.heal && <div><b>{d.heal}</b> PV recuperados</div>}
                {d.acBonus ? <div><b>+{d.acBonus}</b> na CA</div> : null}
                {d.saveBonus ? <div><b>+{d.saveBonus}</b> nos testes de resistência</div> : null}
                {d.extraDamage && <div><b>+{d.extraDamage.dice}</b> de dano {d.extraDamage.type}{d.extraDamage.vs === 'undead' ? ' contra mortos-vivos' : d.extraDamage.vs ? ' contra mortos-vivos e ínferos' : ''}</div>}
                {d.resist?.length ? <div>Resistência a dano {d.resist.join(', ')}</div> : null}
                {d.setScore && <div>Fixa {Object.entries(d.setScore).map(([k, v]) => `${k.toUpperCase()} em ${v}`).join(', ')}</div>}
                {d.coin && <div>Cada <b>1 {d.coin}</b> vale <b>{po(d.value)} po</b>; 50 moedas pesam 1 lb</div>}
                {d.coin && <div>Dada ou guardada, entra na bolsa: <b>{amount} {d.coin}</b> = <b>{po(Math.round(amount * d.value * 100) / 100)} po</b></div>}
                {d.silvered && !/prata/i.test(d.desc) && <div>Prateada: vence a resistência de licantropos</div>}
                {d.killTempHp && <div><b>{d.killTempHp}</b> PV temporários ao derrubar alguém</div>}
              </div>
              <p className="gl-desc">{d.desc}</p>
              {d.power && <p className="gl-desc gl-power"><b>Poder:</b> {d.power}</p>}
              <div className="gl-foot"><span>{d.weight} lb</span><span>{d.value} po <Coin /></span>{d.coin ? <span className="dim">vai para a bolsa</span> : STACK.includes(d.type) && <span className="dim">empilha</span>}</div>
            </div>

            <div className="gl-act">
              <div className="gl-qty">
                <span>Quantidade</span>
                <button onClick={() => setQty(Math.max(1, amount - 1))}>−</button>
                <input type="number" min={1} max={maxQty} value={qty} onChange={(e) => setQty(+e.target.value)} />
                <button onClick={() => setQty(Math.min(maxQty, amount + 1))}>+</button>
              </div>
              <div className="gl-to">
                <span>Dar para</span>
                <select value={target?.id ?? ''} onChange={(e) => setTo(e.target.value)} disabled={!people.length}>
                  {people.map((c) => <option key={c.id} value={c.id}>{c.name}{c.kind === 'pc' ? '' : c.hostile ? ' (inimigo)' : ' (PdM)'}{c.dead ? ' †' : ''}</option>)}
                </select>
                <button className="primary" disabled={!target} onClick={give}>Dar</button>
              </div>
              <div className="gl-to">
                <span>Guardar em</span>
                <select value={chest?.id ?? ''} onChange={(e) => setBox(e.target.value)} disabled={!boxes.length}>
                  {boxes.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.items.length} {b.items.length === 1 ? 'item' : 'itens'})</option>)}
                </select>
                <button disabled={!chest} onClick={store}>Guardar</button>
              </div>
              {!people.length && <div className="hint">ninguém nesta cena</div>}
              {!boxes.length && <div className="hint">nenhum baú nesta cena: coloque um em Ferramentas › Baú</div>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
