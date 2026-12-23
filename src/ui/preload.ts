import type { GameState } from '../game/types';
import { creatureFromTemplate } from '../game/templates';
import { CHARACTER_VISUALS } from '../game/visuals';
import { loading } from '../render/loading';
import { chestThumb, portrait, propThumb } from '../render/portrait';
import { UI_IMAGES } from './icones';
import { HUD_IMAGES } from './botoes';
import { PROPS, TILE_IMAGES } from './Hud';

// Tudo o que a interface mostra é baixado e decodificado sob a tela de carregamento: abrir a ficha,
// o glossário ou as magias pela primeira vez não espera arquivo nem trava decodificando imagem.

/** As imagens ficam guardadas: sem referência, o navegador pode jogá-las fora. */
const kept: HTMLImageElement[] = [];
let images: Promise<unknown> | null = null;

const step = () => loading.set((s) => ({ images: [s.images[0] + 1, s.images[1]] }));

export function preloadImages() {
  return images ??= (() => {
    const urls = [...new Set([...UI_IMAGES, ...HUD_IMAGES, ...TILE_IMAGES])];
    loading.set({ images: [0, urls.length] });
    return Promise.all(urls.map((url) => new Promise<void>((ok) => {
      const img = new Image();
      kept.push(img);
      // ícone que não baixou não impede a mesa de abrir. `decode` fica por conta do navegador:
      // ele só responde quando há quadros, e numa aba em segundo plano a mesa nunca abriria
      img.onload = img.onerror = () => { step(); ok(); void img.decode().catch(() => {}); };
      img.src = url;
    })));
  })();
}

/** Fotos do HUD (criaturas da cena, personagens e ferramentas do mestre), uma por vez, com a cena coberta. */
export async function preloadPortraits(g: GameState) {
  const jobs: (() => unknown)[] = Object.values(g.creatures)
    .filter((c) => !c.dead && (c.kind === 'pc' || c.sceneId === g.activeSceneId))
    .map((c) => () => portrait(c));
  // miniaturas prontas ainda sem dono na mesa: quem entrar depois não trava a tela dos outros
  const naked = creatureFromTemplate('villager', '', 0, 0);
  jobs.push(...CHARACTER_VISUALS.map(({ id }) => () => portrait({ ...naked, look: { ...naked.look, model: id }, equipment: {} })));
  jobs.push(() => portrait(creatureFromTemplate('skeleton', '', 0, 0), 72, 96), chestThumb, ...PROPS.map(([k]) => () => propThumb(k)));
  loading.set((s) => ({ images: [s.images[0], s.images[1] + jobs.length] }));
  for (const job of jobs) {
    try { job(); } catch { /* sem WebGL: o HUD mostra sem foto */ }
    step();
    await new Promise((ok) => setTimeout(ok)); // a barra de progresso anda entre uma foto e outra
  }
}
