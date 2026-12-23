import assert from 'node:assert/strict';

const dm = { isDm: true, playerKey: 'dm' };

/** Magias que dependem da narração do mestre: não há regra numérica a aplicar na mesa. */
const NARRADAS = `mending druidcraft minor_illusion message prestidigitation thaumaturgy create_or_destroy_water illusory_script identify silent_image
purify_food_and_drink augury magic_mouth find_traps locate_animals_or_plants locate_object animal_messenger gentle_repose rope_trick sending speak_with_dead major_image
divination leomunds_secret_chest fabricate locate_creature stone_shape mordenkainens_private_sanctum hallucinatory_terrain commune commune_with_nature legend_lore creation
passwall awaken scrying planar_ally contingency programmed_illusion drawmijs_instant_summons move_earth guards_and_wards mordenkainens_magnificent_mansion mirage_arcane clone
demiplane gate astral_projection`.split(/\s+/);

/** Conjura as 361 magias e exige que cada uma mude algo na mesa (PV, condição, efeito, área, criatura...) ou esteja em NARRADAS. */
export function checkEverySpell(engine, instance, arena) {
  const rng = crypto.getRandomValues;
  engine.connect(instance);
  const idle = [], extra = [];
  try {
    for (const sp of engine.SPELLS) {
      if (sp.id === 'counterspell') continue; // reação automática: tem cena própria em regras.mjs
      let worked = false;
      const mode = engine.targetMode(sp);
      for (const face of [2, 19]) for (const who of ['t', 'other', 'a']) for (const state of ['', 'beast', 'dead', 'dying', 'far']) {
        if (worked) continue;
        const x = arena(), { s, a, t, other } = x;
        crypto.getRandomValues = (d) => { for (let k = 0; k < d.length; k++) d[k] = face - 1; return d; };
        s.rules.domainMagic = false;
        s.scenes.clareira.props = [[0, 4], [0, 8]].map(([px, py], i) => ({ id: `p${i}`, kind: 'tree', x: px, y: py, rot: 0 }));
        s.containers = { b: { id: 'b', name: 'Baú', kind: 'chest', sceneId: a.sceneId, x: 2, y: 2, rot: 0, items: [], gold: 0, open: false, locked: sp.id !== 'arcane_lock' } };
        for (const c of [a, t, other]) c.stat = undefined;
        Object.assign(a, { x: 1, y: 3, level: 17, hp: 100, maxHp: 200, exhaustion: 1, conditions: [], effects: [] });
        Object.assign(t, { x: 2, y: 3, hp: 300, maxHp: 300, conditions: [], effects: [], creatureType: state === 'beast' ? 'besta' : undefined });
        // o aliado já tem algo a curar, a dissipar e uma maldição
        Object.assign(other, { x: 1, y: 4, hp: 10, maxHp: 100, conditions: ['cego', 'amaldiçoado'], effects: [{ spell: 'bestow_curse', name: 'Rogar Maldição', by: t.id, cond: 'amaldiçoado', lvl: 1 }] });
        other.equipment = { ...other.equipment, chest: undefined };
        if (state === 'dead') Object.assign(other, { dead: true, hp: 0, conditions: ['morto'], effects: [] });
        if (state === 'far') t.x = 8;
        if (state === 'dying') { t.hp = 20; Object.assign(other, { hp: 0, conditions: ['inconsciente'], deathSaves: { ok: 0, fail: 0 }, effects: [] }); }
        a.spellcasting = { ability: 'int', attack: 9, dc: 17, slots: Array(9).fill(3), used: Array(9).fill(0), cantrips: [sp.id], spells: [sp.id] };
        if (engine.castTime(sp) !== 'long') s.combat = { round: 1, turn: 0, order: [a, t, other].map((c, i) => ({ creatureId: c.id, initiative: 20 - i, roll: 10 })), movedSquares: 0, actionUsed: false, bonusUsed: false };
        const view = () => JSON.stringify([s.zones, Object.keys(s.creatures), s.containers, s.scenes.clareira.weather, Object.values(s.creatures).map((c) => [c.hp, c.maxHp, c.tempHp, c.x, c.y, c.dead, c.conditions, c.effects, c.exhaustion, c.light, c.form?.name, c.deathSaves, c.inventory.length])]);
        const before = view();
        const r = engine.applyIntent(s, { t: 'cast', id: a.id, spell: sp.id, level: sp.level || undefined, targets: [x[who].id], cell: mode === 'cell' ? { x: 1, y: 7 } : undefined }, dm);
        worked = r.ok && view() !== before;
      }
      if (!worked && !NARRADAS.includes(sp.id) && sp.id !== 'wish') idle.push(sp.id);
      if (worked && NARRADAS.includes(sp.id)) extra.push(sp.id);
    }
  } finally { crypto.getRandomValues = rng; }
  assert.deepEqual(idle, [], 'magias que não mudam nada na mesa');
  assert.deepEqual(extra, [], 'já têm efeito: saem de NARRADAS');
  console.log(`${engine.SPELLS.length - NARRADAS.length} magias mudam a mesa e ${NARRADAS.length} ficam com a narração do mestre OK`);
}
