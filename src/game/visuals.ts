/** Visuais opcionais de miniaturas. A seleção faz parte da aparência, não da ficha de regras. */
export const CHARACTER_VISUALS = [
  { id: '01-elfo-encapuzado', label: 'Elfo encapuzado' },
  { id: '02-bardo-solar', label: 'Bardo solar' },
  { id: '03-elfa-solar', label: 'Elfa solar' },
  { id: '04-guerreiro-costurado', label: 'Guerreiro costurado' },
  { id: '05-pistoleiro', label: 'Pistoleiro' },
  { id: '06-lord-black-sabaath', label: 'Lord Black Sabaath' },
] as const;

/** Miniaturas de Baróvia. `base`: ficha do bestiário; `hostile` troca a atitude que vem dela. */
export const BAROVIA = [
  { id: 'barovia-Aldea', scale: 0.95, label: 'Aldeã', base: 'commoner' },
  { id: 'barovia-Aldeao', scale: 1, label: 'Aldeão', base: 'commoner' },
  { id: 'barovia-Armadura', scale: 1.04, label: 'Armadura', base: 'animated_armor' },
  { id: 'barovia-Blinsky', scale: 1.03, label: 'Gadof Blinsky', base: 'merchant' },
  { id: 'barovia-Bluto', scale: 1.04, label: 'Bluto', base: 'commoner' },
  { id: 'barovia-Bruxa', scale: 0.98, label: 'Bruxa', base: 'night_hag' },
  { id: 'barovia-Carnical', scale: 0.92, label: 'Carniçal', base: 'ghoul' },
  { id: 'barovia-Caveira-Flamejante', scale: 0.42, label: 'Caveira flamejante', base: 'flameskull' },
  { id: 'barovia-Corvo', scale: 0.2, label: 'Corvo', base: 'raven', hostile: false },
  { id: 'barovia-Cria-de-Vampiro', scale: 1.02, label: 'Cria de vampiro', base: 'vampire_spawn' },
  { id: 'barovia-Cultista', scale: 1, label: 'Cultista', base: 'cultist' },
  { id: 'barovia-Danika', scale: 0.96, label: 'Danika', base: 'merchant' },
  { id: 'barovia-Druida', scale: 1, label: 'Druida', base: 'druid_npc' },
  { id: 'barovia-Espantalho', scale: 1.11, label: 'Espantalho', base: 'scarecrow' },
  { id: 'barovia-Espectro', scale: 1, label: 'Espectro', base: 'specter' },
  { id: 'barovia-Esqueleto', scale: 1, label: 'Esqueleto', base: 'skeleton' },
  { id: 'barovia-Fiona', scale: 0.97, label: 'Fiona', base: 'priest' },
  { id: 'barovia-Gargula', scale: 1.04, label: 'Gárgula', base: 'gargoyle' },
  { id: 'barovia-Henrik', scale: 1, label: 'Henrik', base: 'commoner' },
  { id: 'barovia-Izek', scale: 1.13, label: 'Izek', base: 'veteran', hostile: true },
  { id: 'barovia-Karl', scale: 1, label: 'Karl', base: 'noble' },
  { id: 'barovia-Lobisomem', scale: 1.17, label: 'Lobisomem', base: 'werewolf' },
  { id: 'barovia-Lobo-Atroz', scale: 0.92, label: 'Lobo atroz', base: 'dire_wolf' },
  { id: 'barovia-Lobo', scale: 0.56, label: 'Lobo', base: 'wolf' },
  { id: 'barovia-Lucian', scale: 1, label: 'Padre Lucian', base: 'priest' },
  { id: 'barovia-Lydia', scale: 0.96, label: 'Lydia', base: 'noble' },
  { id: 'barovia-Milivoj', scale: 1.07, label: 'Milivoj', base: 'commoner' },
  { id: 'barovia-Nikolai', scale: 1, label: 'Nikolai', base: 'noble' },
  { id: 'barovia-Piccolo', scale: 0.37, label: 'Piccolo', base: 'commoner' },
  { id: 'barovia-Praga-de-Gavinha', scale: 1.09, label: 'Praga de gavinha', base: 'vine_blight' },
  { id: 'barovia-Rato', scale: 0.27, label: 'Rato', base: 'giant_rat' },
  { id: 'barovia-Rictavio', scale: 1, label: 'Rictavio', base: 'priest' },
  { id: 'barovia-Sombra', scale: 1, label: 'Sombra', base: 'shadow' },
  { id: 'barovia-Stella', scale: 0.92, label: 'Stella', base: 'commoner' },
  { id: 'barovia-Strahd', scale: 1.06, label: 'Strahd von Zarovich', base: 'vampire' },
  { id: 'barovia-Udo', scale: 1, label: 'Udo', base: 'commoner' },
  { id: 'barovia-Urwin', scale: 1, label: 'Urwin', base: 'merchant' },
  { id: 'barovia-Vargas', scale: 1, label: 'Barão Vargas Vallakovich', base: 'noble' },
  { id: 'barovia-Victor', scale: 0.96, label: 'Victor', base: 'mage', hostile: false },
  { id: 'barovia-Yeska', scale: 0.69, label: 'Yeska', base: 'commoner' },
  { id: 'barovia-Zumbi', scale: 1, label: 'Zumbi', base: 'zombie' },
] as const;

export type CharacterVisualId = typeof CHARACTER_VISUALS[number]['id'] | typeof BAROVIA[number]['id'];

export function characterVisual(value: unknown): CharacterVisualId | undefined {
  return BAROVIA.find(({ id }) => id === value)?.id ?? CHARACTER_VISUALS.find(({ id }) => id === value)?.id;
}
