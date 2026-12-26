import type { ItemDef } from '../game/types';

// Ícones em imagem: um arquivo por item em src/assets/itens/<id>.webp (ou .png/.jpg; prompts em ICONES.md e
// ICONES_FALTANDO.md). Sem o arquivo, fica o glifo de texto do item. `gold_coin` é a moeda de ouro da interface.
export const ICON_URL: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/itens/*.{webp,png,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
    .map(([path, url]) => [path.replace(/^.*\/(.+)\.(webp|png|jpg)$/, '$1'), url]),
);

/** Ícones das magias e truques: src/assets/magias/<id>.webp (prompts em ICONES_MAGIAS.md). */
export const SPELL_ICON_URL: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/magias/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
    .map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]),
);

/** Ícone da magia; sem imagem, o símbolo ✦ (truque) ou ✧ (magia). */
export function SpellIcon({ id, level, className }: { id: string; level: number; className?: string }) {
  const url = SPELL_ICON_URL[id];
  if (url) return <img className={`sp-ic ${className ?? ''}`} src={url} alt="" draggable={false} />;
  return <span className={`sp-ic glyph ${className ?? ''}`}>{level ? '✧' : '✦'}</span>;
}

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

// Ícones da interface (ficha e ferramentas do mestre): src/assets/interface/<id>.webp, prompts em ICONES_INTERFACE.md.
// Enquanto um não existe, usa o ícone de um item parecido (UI_FALLBACK); sem nenhum dos dois, não mostra nada.
const UI_URL: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/interface/*.{webp,png,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
    .map(([path, url]) => [path.replace(/^.*\/(.+)\.(webp|png|jpg)$/, '$1'), url]),
);
/** Todas as imagens de ícone (preload.ts). */
export const UI_IMAGES = [ICON_URL, SPELL_ICON_URL, UI_URL].flatMap((m) => Object.values(m));
const UI_FALLBACK: Record<string, string> = {
  hp: 'potion_heal', ac: 'shield', speed: 'boots', spells: 'spellbook', attack: 'longsword', gear: 'explorers_pack', unarmed: 'gauntlets',
  tool_select: 'gloves', tool_erase: 'crowbar',
};

/** Imagem da interface pelo id, sem provisório. */
export const UI_ICON = (id: string): string | undefined => UI_URL[id];

/** Ícone da interface pelo id (ver ICONES_INTERFACE.md). */
export function UiIcon({ id, className }: { id: string; className?: string }) {
  const url = UI_URL[id] ?? ICON_URL[UI_FALLBACK[id] ?? ''];
  return url ? <img className={`ui-ic ${className ?? ''}`} src={url} alt="" draggable={false} /> : null;
}
