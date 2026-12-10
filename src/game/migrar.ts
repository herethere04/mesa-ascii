import type { Creature, GameState } from './types';
import { item } from './items';
import { DND_CLASS, RACE } from './dnd/dados';
import { MC_PROFS } from './dnd/ficha';

// Atualiza mesas salvas em versões antigas do jogo, sem mexer em PV, itens nem posição.

/** Proficiências com armas deduzidas da classe e da raça (para PJs salvos antes da regra). */
function guessWeaponProfs(c: Creature): string[] | undefined {
  const cls = c.classes ?? [];
  const first = DND_CLASS[cls[0]?.id];
  if (!first) return undefined;
  const out = new Set(first.weapons ?? []);
  for (const e of cls.slice(1)) MC_PROFS[e.id]?.weapons.forEach((w) => out.add(w));
  const race = c.raceId ? RACE[c.raceId] : undefined;
  race?.weaponProfs?.forEach((w) => out.add(w));
  // sub-raça: a ficha guarda só o nome ("Elfo · Alto Elfo"), então se procura pelo nome
  const sub = race?.subraces?.find((s) => c.raceName?.includes(s.name));
  sub?.weaponProfs?.forEach((w) => out.add(w));
  return [...out];
}

export function migrateState(g: GameState) {
  for (const c of Object.values(g.creatures)) {
    if (c.kind === 'pc' && !c.weaponProfs) {
      const w = guessWeaponProfs(c);
      if (w) c.weaponProfs = w;
    }
    // Grevas Escuras passaram das pernas para os pés (são botas de placas)
    const legs = c.equipment.legs;
    if (legs && item(legs)?.slot !== 'legs') {
      c.equipment.legs = null;
      if (!c.equipment.feet) c.equipment.feet = legs;
      else c.inventory.push(legs);
    }
  }
}

/** O jogador voltou com a ficha: a peça dele na mesa pega o que vem da ficha (proficiências, talentos, estilos). */
export function refreshFromSheet(c: Creature, fresh: Creature) {
  c.weaponProfs = fresh.weaponProfs;
  c.feats = fresh.feats;
  c.styles = fresh.styles;
}
