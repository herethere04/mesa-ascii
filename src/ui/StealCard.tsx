import { useEffect, useState } from 'react';
import { app, shownEvents, useStore } from '../store';
import type { GameEvent } from '../game/engine';
import { ITEMS } from '../game/items';
import { Coin, ItemIcon } from './icones';

type Steal = Extract<GameEvent, { k: 'steal' }> & { id: number };
let sid = 0;

const TITLE: Record<Steal['outcome'], string> = {
  ok: 'Furto bem-sucedido',
  quiet: 'O furto falhou',
  noticed: 'Furto percebido!',
  failed: 'O furto falhou',
};

/** Cartão no meio da tela com o resultado do furto: ícone, quantidade e nome do que foi levado. */
export function StealCard() {
  const [card, setCard] = useState<Steal | null>(null);
  const role = useStore(app, (s) => s.role);
  useEffect(() => shownEvents.on((e: GameEvent) => {
    if (e.k !== 'steal' || (role !== 'dm' && e.to === 'dm') || (role === 'dm' && e.to !== 'dm')) return;
    setCard({ ...e, id: ++sid });
  }), [role]);
  useEffect(() => {
    if (!card) return;
    const t = setTimeout(() => setCard(null), 4500);
    return () => clearTimeout(t);
  }, [card]);
  if (!card) return null;
  const d = card.item ? ITEMS[card.item] : undefined;
  const coins = !card.item;
  const qty = card.qty > 1 || coins ? `${card.qty}× ` : '';
  const thing = coins ? (card.qty ? `${card.qty} po` : 'nada (bolsa vazia)') : `${qty}${card.name}`;
  // o mestre vê o cartão de um jogador com o nome de quem furtou
  const who = card.thief;
  const text = card.outcome === 'ok' ? <>{who ? `${who} roubou` : 'Roubou'} <b>{thing}</b> de {card.victim} sem ser notado.</>
    : card.outcome === 'quiet' ? <>{who ? `${who} não conseguiu` : 'Não conseguiu'} pegar <b>{card.name}</b> de {card.victim}, mas ninguém percebeu.</>
    : card.outcome === 'noticed' ? <>{card.victim} percebeu {who ?? 'você'} tentando pegar <b>{card.name}</b>!</>
    : <>Não conseguiu pegar <b>{card.name}</b> de {card.victim}.</>;
  return (
    <div className={`steal-card ${card.outcome}`} key={card.id} onClick={() => setCard(null)} title="clique para fechar">
      <div className="steal-title">{TITLE[card.outcome]}</div>
      <div className="steal-icon">
        {coins ? <Coin /> : <ItemIcon d={d} />}
        {card.outcome === 'ok' && !coins && card.qty > 1 && <span className="steal-qty">{card.qty}</span>}
      </div>
      <div className="steal-text">{text}</div>
    </div>
  );
}
