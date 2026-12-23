import { createStore } from '../store';

// Progresso do preparo da cena 3D (texturas, relevo, modelos e shaders), lido pelas telas de
// carregamento do menu e da mesa. Cada etapa guarda [feitos, total]; total 0 = ainda não começou.

export interface LoadState {
  /** Imagens das texturas baixadas e decodificadas. */
  tex: [number, number];
  /** Camadas do relevo esculpidas (alturas geradas no Rust). */
  relief: [number, number];
  /** Modelos prontos (.glb). */
  models: [number, number];
  /** Peças da vitrine montadas (showroom.ts). */
  stock: [number, number];
  /** Imagens (ícones de itens, magias e HUD) e retratos prontos. */
  images: [number, number];
  /** Objetos da cena preparados (shaders compilados e desenhados uma vez) no preparo atual. */
  shaders: [number, number];
  /** Programas (shaders) novos compilados no preparo atual. */
  programs: number;
  /** Há um preparo de shaders em andamento. */
  warming: boolean;
}

export const loading = createStore<LoadState>({
  tex: [0, 0], relief: [0, 0], models: [0, 0], stock: [0, 0], images: [0, 0], shaders: [0, 0], programs: 0, warming: false,
});

const part = ([d, t]: [number, number]) => (t > 0 ? Math.min(1, d / t) : 0);

/** Etapa atual em texto e a fração geral (0–1) do preparo, para a barra. */
export function loadSummary(s: LoadState): { label: string; frac: number } {
  const assets = (part(s.tex) + part(s.relief) + part(s.models) + part(s.stock) + part(s.images)) / 5;
  const shaders = s.warming ? part(s.shaders) : 0;
  const frac = 0.45 * assets + 0.55 * shaders;
  const stages: [string, [number, number]][] = [['baixando texturas', s.tex], ['esculpindo o relevo', s.relief], ['trazendo os modelos', s.models], ['forjando armas e criaturas', s.stock], ['pintando os ícones', s.images]];
  const busy = stages.find(([, [d, t]]) => t > 0 && d < t);
  let label: string;
  if (s.warming && s.programs > 0) label = `acendendo as tochas · ${s.programs} shader${s.programs > 1 ? 's' : ''}`;
  else if (busy) label = `${busy[0]} ${busy[1][0]}/${busy[1][1]}`;
  else if (s.warming) label = 'acendendo as tochas';
  else label = 'montando o mapa';
  return { label, frac: Math.max(0, Math.min(1, frac)) };
}
