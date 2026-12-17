import type { CSSProperties, MouseEvent } from 'react';

// Peças da interface desenhadas pelo dono (src/assets/hud): moldura do HUD, abas em placa,
// botões pequenos de fechar e voltar e os ícones redondos.
const IMG = import.meta.glob('../assets/hud/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const HUD_ART = (name: string) => IMG[`../assets/hud/${name}.webp`];

interface Props {
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
  title?: string;
  className?: string;
  disabled?: boolean;
  style?: CSSProperties;
}

/** Botão pequeno de fechar (o X quadrado), usado em todas as janelas. */
export function CloseBtn({ onClick, title = 'fechar', className = '', disabled, style }: Props) {
  return (
    <button type="button" className={`art-btn art-x ${className}`} onClick={onClick} title={title} aria-label={title} disabled={disabled} style={style}>
      <img src={HUD_ART('fechar')} alt="" draggable={false} />
    </button>
  );
}

/** Botão pequeno de voltar (a seta verde), usado em todas as telas com volta. */
export function BackBtn({ onClick, title = 'voltar', className = '', disabled, style }: Props) {
  return (
    <button type="button" className={`art-btn art-back ${className}`} onClick={onClick} title={title} aria-label={title} disabled={disabled} style={style}>
      <img src={HUD_ART('voltar')} alt="" draggable={false} />
    </button>
  );
}

/** Ícone redondo (ataque, magias, inventário, itens, fechar) para listas e menus. */
export function RoundIcon({ name, className = '' }: { name: 'ataque' | 'magias' | 'inventario' | 'itens' | 'fechar'; className?: string }) {
  return <img className={`art-round ${className}`} src={HUD_ART('redondo_' + name)} alt="" draggable={false} />;
}
