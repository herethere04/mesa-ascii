import { CHARACTER_VISUALS, characterVisual, type CharacterVisualId } from '../game/visuals';

export function CharacterVisualSelect({ value, onChange }: {
  value?: CharacterVisualId;
  onChange: (id?: CharacterVisualId) => void;
}) {
  return (
    <select aria-label="Modelo 3D" value={value ?? ''} onChange={(e) => onChange(characterVisual(e.target.value))}>
      <option value="">Aparência padrão</option>
      {CHARACTER_VISUALS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
    </select>
  );
}
