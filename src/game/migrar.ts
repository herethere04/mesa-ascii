import { core, request } from '../rust/core';
import type { Creature, GameState } from './types';
import { item } from './items';
import { attuneBlock, carried, instantAttune } from './sintonia';
import { DND_CLASS, RACE } from './dnd/dados';
import { MC_PROFS } from './dnd/ficha';
import { statCasting } from './dnd/bloco';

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
  // a cidade pronta pode ter mudado de versão: quem ficou dentro de uma parede volta para a entrada
  for (const c of Object.values(g.creatures)) {
    const sc = g.scenes[c.sceneId];
    if (sc?.mapa && 'Mj '.includes(sc.tiles[c.y * sc.w + c.x] ?? ' ')) Object.assign(c, sc.spawn);
  }
  // a masmorra virou a noite padrão
  for (const sc of Object.values(g.scenes)) if ((sc.ambient as string) === 'dungeon') { sc.ambient = 'night'; sc.weather = 'clear'; delete sc.moonlight; }
  // o crítico em dobro era o padrão antigo ('doubleDice'); agora o padrão é máximo + rolagem
  // e o dobro virou regra da casa com outro nome, para não confundir com a escolha antiga
  if (g.rules && (g.rules.crit as string) === 'doubleDice') g.rules.crit = 'maxPlusRoll';
  // criaturas do mestre não esperam mais o descanso: conclui a sintonia que estava pendente
  for (const c of Object.values(g.creatures)) {
    const wait = c.attuning;
    if (!wait || !instantAttune(c)) continue;
    delete c.attuning;
    const it = carried(c).find((x) => x.uid === wait.uid);
    if (wait.end) c.attuned = c.attuned?.filter((u) => u !== wait.uid);
    else if (it && !attuneBlock(c, it)) c.attuned = [...(c.attuned ?? []), it.uid];
  }
  // conjuradores do bestiário postos na mesa antes de o jogo ler as magias do bloco
  for (const c of Object.values(g.creatures)) if (c.stat && !c.form && !c.spellcasting) Object.assign(c, statCasting(c.stat));
  if (core?.persistence) {
    // Mantém as referências originais dos itens e das criaturas na mesa.
    const pending = Object.values(g.creatures).filter(c =>
      (c.kind === 'pc' && !c.weaponProfs) || c.equipment.legs);
    if (!pending.length) return;
    const actors = pending.map(c => {
      const cls = c.classes ?? [];
      const first = c.kind === 'pc' && !c.weaponProfs && DND_CLASS[cls[0]?.id];
      const race = c.raceId ? RACE[c.raceId] : undefined;
      return {
        legs: !!c.equipment.legs, slot: item(c.equipment.legs)?.slot, feet: !!c.equipment.feet,
        initial: first ? first.weapons ?? [] : undefined,
        multi: cls.slice(1).map(e => MC_PROFS[e.id]?.weapons),
        raceName: c.raceName, race: race?.weaponProfs,
        subraces: race?.subraces?.map(s => ({ name: s.name, skills: s.weaponProfs })),
      };
    });
    type Patch = { weaponProfs?: string[]; moveTo?: 'feet' | 'inventory' };
    const patches = request<Patch[]>(JSON.stringify({ op: 'actors', actors }), e => e.persistence());
    patches.forEach(({ weaponProfs, moveTo }, i) => {
      const c = pending[i], legs = c.equipment.legs;
      if (weaponProfs) c.weaponProfs = weaponProfs;
      if (moveTo && legs) {
        if (moveTo === 'feet') c.equipment.feet = legs;
        else c.inventory.push(legs);
        c.equipment.legs = null;
      }
    });
    return;
  }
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

/** O jogador voltou com a ficha: a peça dele na mesa pega o que vem da ficha (proficiências, talentos, estilos, subclasse, magias). */
export function refreshFromSheet(c: Creature, fresh: Creature) {
  c.weaponProfs = fresh.weaponProfs;
  c.armorProfs = fresh.armorProfs;
  c.toolProfs = fresh.toolProfs;
  c.feats = fresh.feats;
  c.styles = fresh.styles;
  c.invocations = fresh.invocations;
  c.traits = fresh.traits;
  c.breath = fresh.breath;
  c.dragon = fresh.dragon;
  c.saves = fresh.saves;
  // juramento/subclasse e magias da ficha (ex.: Quebrador de Juramento); espaços gastos continuam
  // nível diferente: quem sobe o personagem na mesa é o mestre; classes e magias novas esperam
  const same = fresh.level === c.level;
  if (same && fresh.classes) c.classes = fresh.classes;
  if (same && c.spellcasting && fresh.spellcasting) {
    c.spellcasting.cantrips = fresh.spellcasting.cantrips;
    c.spellcasting.spells = fresh.spellcasting.spells;
    c.atWill = fresh.atWill;
    c.daily = fresh.daily;
    c.kiSpells = fresh.kiSpells;
    c.freeSpells = fresh.freeSpells;
    c.spellStats = fresh.spellStats;
  }
  c.look.model = fresh.look.model;
  c.look.photo = fresh.look.photo;
}
