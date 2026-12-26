import { useEffect, useMemo, useRef, useState } from 'react';
import { events } from '../store';
import { send } from '../net/session';
import { ITEMS } from '../game/items';
import type { Container, Creature, ItemDef } from '../game/types';
import { byPower, catItem, CATS, catOf, fold, itemLine, RARITY_GROUP, rarityOf, rcls, type CatId } from './catalogo';
import { ItemIcon } from './icones';

/** "Dar item" do mestre (a um personagem ou dentro de um baú): as categorias do glossário, que abrem e fecham no clique. */
export function DarItem({ c, box }: { c?: Creature; box?: Container }) {
  const [open, setOpen] = useState(false);
  const [cats, setCats] = useState<CatId[]>([]);
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  const all = useMemo(() => Object.values(ITEMS).sort(byPower), []);
  // a caixa inteira à vista ao abrir e ao escolher (o botão de dar aparece embaixo da lista)
  useEffect(() => { if (open) root.current?.scrollIntoView({ block: 'nearest' }); }, [open, pick]);

  const qf = fold(q.trim());
  const d = pick ? ITEMS[pick] : null;
  const max = d?.coin ? 9999 : 99;
  const amount = Math.max(1, Math.min(max, Math.floor(qty) || 1));
  const toggle = (id: CatId) => setCats((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const choose = (x: ItemDef) => { if (x.id !== pick) setQty(1); setPick(x.id); };
  const give = (x: ItemDef, n: number) => {
    if (box) send({ t: 'dm.addItemToContainer', container: box.id, itemId: x.id, qty: n });
    else if (c) send({ t: 'dm.giveItem', id: c.id, itemId: x.id, qty: n });
    events.emit({ k: 'toast', to: 'all', text: `${x.coin ? `${n} ${x.coin}` : n > 1 ? `${n} × ${x.name}` : x.name} → ${(box ?? c)?.name}`, tone: 'good' });
  };

  const groups = CATS.filter((k) => k.id !== 'all')
    .map((k) => ({ k, items: all.filter((x) => catOf(x) === k.id && (!qf || fold(x.name).includes(qf))) }))
    .filter((s) => s.items.length);

  return (
    <div className="w3-give" ref={root}>
      <button className="give-open" aria-expanded={open} onClick={() => setOpen(!open)}>{box ? 'Colocar item' : 'Dar item'}<i className="give-arrow" /></button>
      {open && (
        <div className="give-box">
          <input placeholder="procurar item…" aria-label="procurar item" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="give-list">
            {groups.map(({ k, items }) => {
              const on = !!qf || cats.includes(k.id);
              return (
                <div key={k.id}>
                  <button className="give-cat" aria-expanded={on} disabled={!!qf} onClick={() => toggle(k.id)}>
                    <span className="gl-cat-ic"><ItemIcon d={catItem(k, all)} /></span>
                    {k.label}
                    <span className="gl-cat-n">{items.length}</span>
                    <i className="give-arrow" />
                  </button>
                  {on && (
                    <div className="give-items">
                      {items.map((x, i) => [
                        (i === 0 || rarityOf(items[i - 1]) !== rarityOf(x)) && <div key={'h' + rarityOf(x)} className={`gl-group ${rcls(x)}`}>{RARITY_GROUP[rarityOf(x)] ?? rarityOf(x)}</div>,
                        <button key={x.id} className={`gl-row ${rcls(x)} ${pick === x.id ? 'on' : ''}`} title={x.desc} onClick={() => choose(x)} onDoubleClick={() => give(x, 1)}>
                          <span className="gl-ic"><ItemIcon d={x} /></span>
                          <span className="gl-nm"><b>{x.name}</b><span className="gl-sub">{itemLine(x)}</span></span>
                        </button>,
                      ])}
                    </div>
                  )}
                </div>
              );
            })}
            {!groups.length && <div className="hint">nenhum item com esse nome</div>}
          </div>
          {d ? (
            <div className={`give-act ${rcls(d)}`}>
              <span className="gl-ic"><ItemIcon d={d} /></span>
              <b>{d.name}</b>
              <button className="step" aria-label="menos" onClick={() => setQty(Math.max(1, amount - 1))}>−</button>
              <input type="number" aria-label="quantidade" min={1} max={max} value={qty} onChange={(e) => setQty(+e.target.value)} />
              <button className="step" aria-label="mais" onClick={() => setQty(Math.min(max, amount + 1))}>+</button>
              <button className="primary" onClick={() => give(d, amount)}>{box ? 'Colocar' : 'Dar'}</button>
            </div>
          ) : <div className="hint">Abra uma categoria e escolha o item. {box ? 'Dois cliques colocam na hora.' : 'Dois cliques dão na hora.'}</div>}
        </div>
      )}
    </div>
  );
}
