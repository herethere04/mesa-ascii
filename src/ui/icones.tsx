import type { ItemDef } from '../game/types';

// Ícones em imagem: um arquivo por item em src/assets/itens/<id>.webp (ou .png/.jpg; prompts em ICONES.md e
// ICONES_FALTANDO.md). Sem o arquivo, fica o glifo de texto do item. `gold_coin` é a moeda de ouro da interface.
export const ICON_URL: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/itens/*.{webp,png,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
    .map(([path, url]) => [path.replace(/^.*\/(.+)\.(webp|png|jpg)$/, '$1'), url]),
);

/** Ícone grande, preenchendo a célula do inventário. */
export function ItemIcon({ d }: { d?: ItemDef }) {
  if (!d) return <span className="w3-glyph" />;
  const url = ICON_URL[d.id];
  if (url) return <img className="w3-img" src={url} alt={d.name} draggable={false} />;
  return <span className="w3-glyph" style={d.look?.color ? { color: d.look.color } : undefined}>{d.icon}</span>;
}

/** Ícone pequeno, no meio do texto (barra de ações, saque, mãos). */
export function Ic({ d }: { d?: ItemDef }) {
  if (!d) return null;
  const url = ICON_URL[d.id];
  if (url) return <img className="ic-img" src={url} alt="" draggable={false} />;
  return <span className="ic-glyph" style={d.look?.color ? { color: d.look.color } : undefined}>{d.icon}</span>;
}

/** Moeda de ouro (imagem `gold_coin` quando existir). */
export function Coin() {
  const url = ICON_URL.gold_coin;
  return url ? <img className="ic-img coin" src={url} alt="po" draggable={false} /> : <span className="ic-glyph gold">◉</span>;
}
