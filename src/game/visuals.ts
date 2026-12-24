/** Visuais opcionais de miniaturas. A seleção faz parte da aparência, não da ficha de regras. */
export const CHARACTER_VISUALS = [
  { id: '01-elfo-encapuzado', label: 'Elfo encapuzado' },
  { id: '02-bardo-solar', label: 'Bardo solar' },
  { id: '03-elfa-solar', label: 'Elfa solar' },
  { id: '04-guerreiro-costurado', label: 'Guerreiro costurado' },
  { id: '05-pistoleiro', label: 'Pistoleiro' },
  { id: '06-lord-black-sabaath', label: 'Lord Black Sabaath' },
] as const;

export const BAROVIA = [
  { id: 'barovia-Aldea', label: 'Aldeã', base: 'villager' },
  { id: 'barovia-Aldeao', label: 'Aldeão', base: 'villager' },
  { id: 'barovia-Armadura', label: 'Armadura', base: 'guard' },
  { id: 'barovia-Blinsky', label: 'Gadof Blinsky', base: 'merchant' },
  { id: 'barovia-Bluto', label: 'Bluto', base: 'villager' },
  { id: 'barovia-Bruxa', label: 'Bruxa', base: 'boss_widow' },
  { id: 'barovia-Carnical', label: 'Carniçal', base: 'skeleton' },
  { id: 'barovia-Caveira-Flamejante', label: 'Caveira flamejante', base: 'bandit_captain' },
  { id: 'barovia-Corvo', label: 'Corvo', base: 'wolf' },
  { id: 'barovia-Cria-de-Vampiro', label: 'Cria de vampiro', base: 'orc' },
  { id: 'barovia-Cultista', label: 'Cultista', base: 'bandit' },
  { id: 'barovia-Danika', label: 'Danika', base: 'merchant' },
  { id: 'barovia-Druida', label: 'Druida', base: 'villager' },
  { id: 'barovia-Espantalho', label: 'Espantalho', base: 'bandit' },
  { id: 'barovia-Espectro', label: 'Espectro', base: 'bandit_captain' },
  { id: 'barovia-Esqueleto', label: 'Esqueleto', base: 'skeleton' },
  { id: 'barovia-Fiona', label: 'Fiona', base: 'villager' },
  { id: 'barovia-Gargula', label: 'Gárgula', base: 'orc' },
  { id: 'barovia-Henrik', label: 'Henrik', base: 'guard' },
  { id: 'barovia-Izek', label: 'Izek', base: 'guard' },
  { id: 'barovia-Karl', label: 'Karl', base: 'villager' },
  { id: 'barovia-Lobisomem', label: 'Lobisomem', base: 'orc' },
  { id: 'barovia-Lobo-Atroz', label: 'Lobo atroz', base: 'wolf' },
  { id: 'barovia-Lobo', label: 'Lobo', base: 'wolf' },
  { id: 'barovia-Lucian', label: 'Padre Lucian', base: 'villager' },
  { id: 'barovia-Lydia', label: 'Lydia', base: 'villager' },
  { id: 'barovia-Milivoj', label: 'Milivoj', base: 'guard' },
  { id: 'barovia-Nikolai', label: 'Nikolai', base: 'villager' },
  { id: 'barovia-Piccolo', label: 'Piccolo', base: 'villager' },
  { id: 'barovia-Praga-de-Gavinha', label: 'Praga de gavinha', base: 'orc' },
  { id: 'barovia-Rato', label: 'Rato', base: 'wolf' },
  { id: 'barovia-Rictavio', label: 'Rictavio', base: 'villager' },
  { id: 'barovia-Sombra', label: 'Sombra', base: 'bandit_captain' },
  { id: 'barovia-Stella', label: 'Stella', base: 'villager' },
  { id: 'barovia-Strahd', label: 'Strahd von Zarovich', base: 'boss_knight' },
  { id: 'barovia-Udo', label: 'Udo', base: 'villager' },
  { id: 'barovia-Urwin', label: 'Urwin', base: 'merchant' },
  { id: 'barovia-Vargas', label: 'Barão Vargas Vallakovich', base: 'villager' },
  { id: 'barovia-Victor', label: 'Victor', base: 'villager' },
  { id: 'barovia-Yeska', label: 'Yeska', base: 'villager' },
  { id: 'barovia-Zumbi', label: 'Zumbi', base: 'skeleton' },
] as const;

export type CharacterVisualId = typeof CHARACTER_VISUALS[number]['id'] | typeof BAROVIA[number]['id'];

export function characterVisual(value: unknown): CharacterVisualId | undefined {
  return BAROVIA.find(({ id }) => id === value)?.id ?? CHARACTER_VISUALS.find(({ id }) => id === value)?.id;
}
