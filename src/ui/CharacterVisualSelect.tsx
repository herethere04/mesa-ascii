import { BAROVIA, CHARACTER_VISUALS, characterVisual, type CharacterVisualId } from '../game/visuals';

/** `barovia`: também oferece as miniaturas de Baróvia (editor do mestre). Um visual já escolhido aparece sempre. */
export function CharacterVisualSelect({ value, onChange, barovia }: {
  value?: CharacterVisualId;
  onChange: (id?: CharacterVisualId) => void;
  barovia?: boolean;
}) {
  const figures = BAROVIA.filter(({ id }) => barovia || id === value);
  return (
    <select aria-label="Modelo 3D" value={value ?? ''} onChange={(e) => onChange(characterVisual(e.target.value))}>
      <option value="">Aparência padrão</option>
      {CHARACTER_VISUALS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      {figures.length > 0 && (
        <optgroup label="Baróvia">
          {figures.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </optgroup>
      )}
    </select>
  );
}
