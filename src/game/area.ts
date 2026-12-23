import type { Creature, GameState, Zone } from './types';
import type { SpellDef } from './dnd/tipos';
import { AB_NAME, addEffect, addressOf, adjustDamage, damage, dropEffect, log, rollSave, type GameEvent } from './engine';
import { harmAfterSave, push } from './usarPoder';
import { dismiss } from './invocar';
import { syncAuras } from './conjurar';
import { ZONES, zoneCells, zonesAt } from './zonas';
import { SPELL as SPELLS } from './dnd/dados';
import { fmtMod, rnd, roll } from './dice';
import { armorClass } from './templates';
import { dist } from './grid';
import { canAct } from '../rust/stance';
import { castingStats, spellArea, spellDamage, spellTtl } from './magia';

// O que as magias que ficam no mapa fazem com quem passa por elas (a tabela está em zonas.ts).

const turnKey = (s: GameState) => (s.combat ? `${s.combat.round}:${s.combat.turn}` : '');

/** Põe a zona da magia no mapa, trocando a anterior do mesmo conjurador. */
export function openZone(s: GameState, c: Creature, sp: SpellDef, L: number, at: { x: number; y: number }, along = false, type = sp.damageType) {
  const D = ZONES[sp.id], sc = s.scenes[c.sceneId], stats = castingStats(c, sp);
  const center = D.follow ? { x: c.x, y: c.y } : { x: at.x, y: at.y };
  const z: Zone = {
    id: `${c.id}:${sp.id}`, spell: sp.id, name: sp.name, by: c.id, sceneId: c.sceneId, ...center, lvl: L,
    cells: zoneCells(sc, sp, spellArea(sp), L, c, center, along),
    conc: sp.concentration || undefined, follow: D.follow, ends: sp.concentration ? undefined : D.rounds ?? spellTtl(sp), dc: stats.dc, left: D.charges && D.charges + (sp.id === 'cordon_of_arrows' ? 2 * (L - sp.level) : 0),
    dice: D.when ? D.dice ?? spellDamage(sp, c, L) ?? undefined : undefined, type: type ?? (sp.id === 'symbol' ? 'necrótico' : 'perfurante'),
    save: D.sure ? undefined : D.save ?? sp.save, half: /metade/i.test(sp.desc) || undefined, done: {},
  };
  s.zones = [...(s.zones ?? []).filter((o) => !(o.by === c.id && o.spell === sp.id)), z];
  // quem já sofreu a magia ao conjurar não sofre de novo neste turno
  if (s.combat && !D.later) for (const o of Object.values(s.creatures)) if (z.cells.includes(o.y * sc.w + o.x) && o.sceneId === z.sceneId) z.done![o.id] = turnKey(s);
  return z;
}

function hurt(s: GameState, z: Zone, t: Creature, events: GameEvent[], when: 'enter' | 'start' | 'end' | 'step') {
  const D = ZONES[z.spell], by = s.creatures[z.by], key = turnKey(s), everyStep = when === 'step';
  if (t.dead || (D.foes && (!by || !!by.hostile === !!t.hostile))) return;
  if (!everyStep && key && z.done?.[t.id] === key) return;
  if (z.left === 0) return;
  if (key) (z.done ??= {})[t.id] = key;
  if (D.alarm) {
    log(s, 'secret', `${z.name}: ${t.name} entrou na área protegida.`, { to: by ? addressOf(by) : 'dm' });
    events.push({ k: 'toast', to: by ? addressOf(by) : 'dm', text: `${z.name}: alguém entrou!`, tone: 'bad' });
    return;
  }
  if (z.left) z.left--;
  if (D.burst) {
    const w = s.scenes[z.sceneId].w;
    log(s, 'combat', `${z.name} dispara!`);
    for (const o of Object.values(s.creatures)) if (o.sceneId === z.sceneId && z.cells.includes(o.y * w + o.x)) affect(s, z, o, events, when);
  } else affect(s, z, t, events, when);
  if (z.left === 0) s.zones = s.zones?.filter((o) => o !== z);
}

function affect(s: GameState, z: Zone, t: Creature, events: GameEvent[], when: string) {
  const D = ZONES[z.spell], by = s.creatures[z.by];
  if (t.dead) return;
  if (when === 'end' && D.close) z = { ...z, ...D.close, dice: D.close.dice };
  if (z.spell === 'web' && t.effects?.some((e) => e.spell === 'web')) return;
  if (D.strike) {
    const v = rnd(20), hit = v === 20 || (v > 1 && v + z.dc - 8 >= armorClass(t));
    log(s, 'combat', `${z.name} morde ${t.name}: ${v}${fmtMod(z.dc - 8)} — ${hit ? 'acerta' : 'erra'}.`);
    if (!hit) return;
  }
  const save = z.save && !D.strike ? rollSave(s, t, z.save, z.dc, events, `Resistência de ${AB_NAME[z.save]} contra ${z.name}`, false, { magic: true, type: z.type, cond: D.cond, by }) : null;
  const parts: string[] = [];
  let harm = 0;
  if (z.dice) {
    const rr = roll(z.dice), raw = save ? harmAfterSave(s, t, rr.total, save.ok, !!z.half, z.save!, { magic: true }) : rr.total;
    const [amt, note] = adjustDamage(t, raw, z.type ?? '', true, false, { spell: true, by });
    harm = amt;
    parts.push(`${amt} de dano ${z.type ?? ''}${note} [${rr.text}]`);
    events.push({ k: 'dice', to: 'all', who: t.name, id: t.id, label: `${z.name} em ${t.name}`, value: rr.total, detail: parts[0], tone: 'bad', faces: rr.dice, mod: rr.mod });
  }
  if (!save?.ok && D.cond && addEffect(t, { spell: z.spell, name: z.name, by: z.by, cond: D.cond, conc: z.conc, escape: D.cond === 'impedido' ? z.dc : undefined, ...D.fx })) parts.push(D.cond);
  if (!save?.ok && D.push) { const n = push(s, by ?? z, t, D.push, events); if (n) parts.push('empurrado'); }
  log(s, 'combat', `${z.name}: ${t.name}${save ? ` ${save.text} vs CD ${z.dc} —` : ''} ${parts.join(', ') || (save?.ok ? 'resiste' : 'passa')}.`);
  if (harm > 0) damage(s, t, harm, events, false, { by, magic: true, type: z.type });
}

/** Começo ou fim do turno dentro de uma área. */
export function zoneTurn(s: GameState, c: Creature, when: 'start' | 'end', events: GameEvent[]) {
  for (const z of zonesAt(s, c.sceneId, c.x, c.y)) if (ZONES[z.spell].when?.includes(when) && !c.dead) hurt(s, z, c, events, when);
}

/** Percorre o caminho pelas áreas; devolve o passo em que a criatura parou (caiu ou ficou presa) ou -1. */
export function crossZones(s: GameState, c: Creature, path: { x: number; y: number }[], events: GameEvent[]): number {
  if (!s.zones?.length) return -1;
  const x = c.x, y = c.y;
  let stop = -1;
  for (let i = 1; i < path.length && stop < 0; i++) {
    const was = zonesAt(s, c.sceneId, path[i - 1].x, path[i - 1].y);
    c.x = path[i].x; c.y = path[i].y;
    for (const z of zonesAt(s, c.sceneId, c.x, c.y)) {
      const when = ZONES[z.spell].when;
      if (when?.includes('step')) hurt(s, z, c, events, 'step');
      else if (when?.includes('enter') && !was.includes(z)) hurt(s, z, c, events, 'enter');
    }
    if (c.dead || c.hp <= 0 || !canAct(c) || c.conditions.some((k) => k === 'impedido' || k === 'caído')) stop = i;
  }
  c.x = x; c.y = y;
  return stop;
}

/** Começo do turno do conjurador: a Névoa Mortal e a Nuvem Incendiária se afastam 3 m dele. */
export function driftZones(s: GameState, c: Creature) {
  for (const z of s.zones ?? []) {
    if (z.by !== c.id || (z.spell !== 'cloudkill' && z.spell !== 'incendiary_cloud')) continue;
    z.x += 2 * Math.sign(z.x - c.x); z.y += 2 * Math.sign(z.y - c.y);
    const sp = SPELLS[z.spell];
    z.cells = zoneCells(s.scenes[z.sceneId], sp, spellArea(sp), z.lvl, c, z);
    s.zones = [...s.zones!];
  }
}

/** O conjurador terminou o turno: as áreas sem concentração contam o prazo. */
export function zoneClock(s: GameState, by: string) {
  if (!s.zones?.some((z) => z.by === by && z.ends !== undefined)) return;
  s.zones = s.zones.filter((z) => z.by !== by || z.ends === undefined || --z.ends > 0);
}

/** Depois de cada ação: áreas sem dono somem, as que andam seguem o conjurador, agarrões desfeitos soltam. */
export function areaUpkeep(s: GameState): boolean {
  let changed = false;
  if (s.zones?.length) {
    const keep = s.zones.filter((z) => {
      const by = s.creatures[z.by];
      if (!by || !s.scenes[z.sceneId]) return false;
      return z.conc ? by.concentration === z.spell : !z.follow || !by.dead;
    });
    if (keep.length !== s.zones.length) { s.zones = keep; changed = true; }
    for (const z of s.zones) {
      const by = s.creatures[z.by], sc = s.scenes[z.sceneId], sp = SPELLS[z.spell];
      if (!z.follow || (by.x === z.x && by.y === z.y) || by.sceneId !== z.sceneId) continue;
      z.x = by.x; z.y = by.y;
      z.cells = zoneCells(sc, sp, spellArea(sp), z.lvl, by, by);
      s.zones = [...s.zones];
      changed = true;
    }
  }
  changed = syncAuras(s, addEffect, dropEffect) || changed;
  for (const c of Object.values(s.creatures)) {
    if (c.summon && c.dead) {
      // a criatura chamada some; se a vez era dela, a ordem já andou
      if (!s.combat?.order.some((o) => o.creatureId === c.id)) { delete s.creatures[c.id]; delete s.canMove[c.id]; changed = true; }
      continue;
    }
    for (const e of c.effects ?? []) {
      if (e.spell !== 'grapple') continue;
      const by = s.creatures[e.by];
      if (by && canAct(by) && by.sceneId === c.sceneId && dist(by.x, by.y, c.x, c.y) <= 1) continue;
      dropEffect(c, e);
      changed = true;
    }
  }
  return changed;
}

/** A concentração acabou: somem as áreas e as criaturas que dependiam dela. */
export function dropConcentration(s: GameState, caster: Creature) {
  if (s.zones?.some((z) => z.by === caster.id && z.conc)) s.zones = s.zones.filter((z) => z.by !== caster.id || !z.conc);
  dismiss(s, caster.id, undefined, true);
}

