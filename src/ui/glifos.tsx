import type { ReactNode } from 'react';
import { GLIFOS } from './glifosDados';

// Símbolos da interface em desenho (no lugar dos caracteres ⚔, ☠, ♛...). A cor é a do texto em volta.

export type GlifoId = keyof typeof GLIFOS;

export function Glifo({ id, className }: { id: GlifoId; className?: string }) {
  return <svg className={`glifo ${className ?? ''}`} viewBox="0 0 512 512" aria-hidden="true"><path d={GLIFOS[id]} /></svg>;
}

/** Caractere que abre um rótulo ("⚔ Espada Curta", ícone de um poder) → desenho. */
const SIMBOLO: Record<string, GlifoId> = {
  '⚔': 'combate', '✦': 'faisca', '✧': 'faisca', '❤': 'coracao', '»': 'correr', '↶': 'sair', '◌': 'sombra', '◇': 'esquiva',
  '☠': 'horror', '💀': 'erguer', '♚': 'rei', '♛': 'rainha', '♜': 'torre', '♝': 'bispo', '♞': 'cavalo', '♟': 'peao', '✕': 'cancelar',
  '✚': 'cura', '🔥': 'fogo', '☼': 'sol', '☀': 'sol', '☽': 'cena', '🕯': 'vela', '✋': 'mao', '✊': 'punho', '⤳': 'evadir', '⚑': 'apontar',
  '👁': 'olho', '🐾': 'pata', '❦': 'folha', '✿': 'folha', '♆': 'asa', '⚡': 'raio', '♪': 'nota', '♫': 'nota', '⟳': 'giro', '➹': 'flecha',
  '☁': 'nevoa', '🎲': 'dados', '⚖': 'peso', '⌛': 'ampulheta',
};

/** O símbolo do começo do rótulo, em desenho; o que não tem desenho continua como caractere. */
export function Simbolo({ ch, className }: { ch: string; className?: string }) {
  const id = SIMBOLO[ch.replace(/\uFE0F/g, '')];
  return id ? <Glifo id={id} className={className} /> : <>{ch}</>;
}

/** Rótulo com o símbolo inicial trocado pelo desenho; sem símbolo conhecido, fica como veio. */
export function comGlifo(label: ReactNode): ReactNode {
  if (typeof label !== 'string') return label;
  const [first] = label;
  const id = first && SIMBOLO[first];
  return id ? <><Glifo id={id} />{label.slice(first.length).replace(/^\uFE0F?\s*/, '')}</> : label;
}
