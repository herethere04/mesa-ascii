/** Visuais opcionais de miniaturas. A seleção faz parte da aparência, não da ficha de regras. */
export const CHARACTER_VISUALS = [
  { id: '01-elfo-encapuzado', label: 'Elfo encapuzado' },
  { id: '02-bardo-solar', label: 'Bardo solar' },
  { id: '03-elfa-solar', label: 'Elfa solar' },
  { id: '04-guerreiro-costurado', label: 'Guerreiro costurado' },
  { id: '05-pistoleiro', label: 'Pistoleiro' },
  { id: '06-lord-black-sabaath', label: 'Lord Black Sabaath' },
] as const;

export type CharacterVisualId = typeof CHARACTER_VISUALS[number]['id'];

export function characterVisual(value: unknown): CharacterVisualId | undefined {
  return CHARACTER_VISUALS.find(({ id }) => id === value)?.id;
}
