import type { Creature, GameState, LogEntry } from '../game/types';
import type { MonsterDef } from '../game/dnd/monstros';
import { controllerKey } from '../game/controle';

// O que cada jogador recebe da mesa. O anfitrião guarda o estado inteiro; antes de mandar, tira o que é
// só do mestre: registro secreto, decisões, conteúdo de baús fechados, bloco de estatísticas e PV exatos
// dos monstros, e as chaves dos outros jogadores (com elas daria para entrar no lugar deles).
// As ids e o tamanho do registro ficam iguais, para o protocolo incremental continuar valendo.

/** Chave mascarada estável de outro jogador (a ordem de entrada na mesa). */
function masker(g: GameState, key: string) {
  const order = Object.keys(g.players);
  const seen = new Map<string, string>();
  return (k: string | undefined): string | undefined => {
    if (k === undefined || k === key) return k;
    let m = seen.get(k);
    if (!m) {
      const i = order.indexOf(k);
      m = `outro-${i >= 0 ? i + 1 : order.length + seen.size + 1}`;
      seen.set(k, m);
    }
    return m;
  };
}

/** Linha do registro como o jogador a recebe: as alheias perdem o texto (a id e a posição ficam). */
export function logEntryFor(l: LogEntry, key: string): LogEntry {
  if (!l.to || l.to === key) return l;
  return { id: l.id, t: l.t, kind: 'secret', text: '', to: 'dm' };
}

/** Atributos de monstro: só a Destreza (empates da iniciativa aparecem na tabela). */
const hideScores = <T extends { dex: number }>(a: T): T => ({ str: 10, dex: a.dex, con: 10, int: 10, wis: 10, cha: 10 }) as unknown as T;

/** Só o que aparece na mesa: tipo, tamanho e ND (Controlar Mortos-Vivos), sentidos e a CA já revelada. */
function publicStat(c: Creature, st: MonsterDef): MonsterDef {
  return {
    id: st.id, name: st.name, source: st.source, size: st.size, type: st.type, alignment: '',
    ac: c.acKnown ? st.ac : 0, hp: '', speed: st.speed, abilities: hideScores(st.abilities), cr: st.cr,
    senses: st.senses, attacks: [], look: st.look,
    // com a CA revelada, o escudo da ficha diz se o da mão já está contado nela
    equip: c.acKnown && st.equip?.offHand ? { offHand: st.equip.offHand } : undefined,
  };
}

function creatureFor(g: GameState, c: Creature, key: string, mask: (k?: string) => string | undefined): Creature {
  const mine = controllerKey(g, c) === key;
  const owner = mask(c.ownerKey);
  // personagens de jogadores e quem o jogador comanda vão inteiros (só a chave alheia mascarada)
  if (mine || c.kind === 'pc' || c.ownerKey) return owner === c.ownerKey ? c : { ...c, ownerKey: owner };
  // monstros e PdMs: vida só em quartos (a reação ao golpe usa a proporção), sem o bloco completo
  const quarter = c.hp <= 0 ? 0 : Math.max(1, Math.ceil((c.hp / Math.max(1, c.maxHp)) * 4)) * 25;
  return {
    ...c, ownerKey: owner, hp: quarter, maxHp: 100, tempHp: undefined, notes: undefined, saves: undefined, spellcasting: undefined,
    freeSpells: undefined, atWill: undefined, used: undefined, form: c.form && { ...c.form, saved: {} },
    fixedAc: c.acKnown ? c.fixedAc : undefined, naturalAc: c.acKnown ? c.naturalAc : undefined, gold: c.dead ? c.gold : 0,
    abilities: hideScores(c.abilities), stat: c.stat && publicStat(c, c.stat),
  };
}

const HIDDEN_ZONES = ['alarm', 'glyph_of_warding', 'symbol', 'cordon_of_arrows'];

/** Cópia do estado para o jogador `key` (o mestre continua com o original). */
export function visibleStateFor(g: GameState, key: string): GameState {
  const mask = masker(g, key);
  const players: GameState['players'] = {};
  for (const p of Object.values(g.players)) {
    const k = mask(p.key)!;
    players[k] = { ...p, key: k };
  }
  const creatures: GameState['creatures'] = {};
  for (const c of Object.values(g.creatures)) creatures[c.id] = creatureFor(g, c, key, mask);
  const containers: GameState['containers'] = {};
  for (const b of Object.values(g.containers)) containers[b.id] = b.open ? b : { ...b, items: [], gold: 0 };
  // armadilhas mágicas dos inimigos não aparecem no chão para os jogadores
  const zones = g.zones?.filter((z) => !HIDDEN_ZONES.includes(z.spell) || !g.creatures[z.by]?.hostile);
  return { ...g, zones, players, creatures, containers, decisions: [], log: g.log.map((l) => logEntryFor(l, key)) };
}
