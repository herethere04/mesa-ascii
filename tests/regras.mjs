import assert from 'node:assert/strict';
import { tidy } from './ids.mjs';

const dm = { isDm: true, playerKey: 'dm' };

// Condições, resistências, dano extra e prazos no combate (Livro do Jogador 2014).
// Cada cena roda no caminho TypeScript e no Rust com os mesmos dados e tem que dar o mesmo resultado.
export function checkCombatRules(engine, instance, arena) {
  const rng = crypto.getRandomValues, random = Math.random, now = Date.now;
  let scenes = 0;
  /** Roda as ações; `dice` são as faces dos primeiros dados (depois, sempre 10). */
  function play(s, steps, dice = []) {
    const [ts, rs] = [undefined, instance].map((wasm) => {
      engine.connect(wasm);
      const g = structuredClone(s);
      let i = 0;
      Math.random = () => 0.5;
      Date.now = () => 1800000000000;
      crypto.getRandomValues = (data) => { for (let k = 0; k < data.length; k++) data[k] = (dice[i++] ?? 10) - 1; return data; };
      return { g, out: steps.map((step) => structuredClone(engine.applyIntent(g, step, dm))) };
    });
    assert.deepEqual(tidy(rs), tidy(ts));
    scenes++;
    return { g: rs.g, out: rs.out, log: rs.g.log.map((l) => l.text).join('\n') };
  }
  const die = (r, n = 0) => r.events.filter((e) => e.k === 'dice')[n];
  function stage({ combat = true } = {}) {
    const { s, a, t, other } = arena();
    a.stat = undefined;
    Object.assign(a, { x: 4, y: 4, hostile: false, conditions: [], effects: [] });
    Object.assign(t, { x: 5, y: 4, hostile: true, hp: 200, maxHp: 200, conditions: [], effects: [], stat: undefined });
    Object.assign(other, { x: 0, y: 8, hostile: false, conditions: [], effects: [] });
    a.equipment.mainHand = { uid: 'e', itemId: 'longsword', qty: 1 };
    const L = Array(9).fill(3);
    a.spellcasting = { ...a.spellcasting, slots: L, used: Array(9).fill(0), pactSlots: undefined, pactUsed: undefined, cantrips: [], spells: [] };
    if (combat) s.combat = { round: 1, turn: 0, order: [a, t].map((c, i) => ({ creatureId: c.id, initiative: 20 - i, roll: 10 })), movedSquares: 0, actionUsed: false, bonusUsed: false };
    const cast = (id, level, targets = [t.id]) => { a.spellcasting.spells.push(id); a.spellcasting.cantrips.push(id); return { t: 'cast', id: a.id, spell: id, level, targets }; };
    return { s, a, t, other, cast, hit: { t: 'attack', id: a.id, target: t.id, weapon: 'main' }, end: { t: 'endTurn' } };
  }
  try {
    {
      const { s, t, hit } = stage();
      t.conditions = ['paralisado'];
      const { out } = play(s, [hit], [15, 3]);
      assert.equal(die(out[0]).outcome, 'crit', 'golpe colado em paralisado é crítico');
      assert.equal(die(out[0]).faces.length, 2, 'com vantagem');
    }
    for (const cond of ['atordoado', 'paralisado', 'petrificado', 'incapacitado']) {
      const { s, a, hit } = stage();
      a.conditions = [cond];
      assert.equal(play(s, [hit]).out[0].ok, false, cond + ' não ataca');
    }
    {
      const { s, a, hit } = stage();
      a.conditions = ['envenenado'];
      assert.match(die(play(s, [hit]).out[0]).detail, /desvantagem, envenenado/);
    }
    {
      // caído: levantar custa metade do deslocamento
      const { s, a } = stage();
      Object.assign(a, { conditions: ['caído'], speed: 30, x: 2 });
      const near = play(s, [{ t: 'move', id: a.id, x: 2, y: 1 }]), far = play(s, [{ t: 'move', id: a.id, x: 2, y: 0 }]);
      assert.ok(near.out[0].ok && !far.out[0].ok, 'só 4,5 m depois de levantar');
      assert.equal(near.g.combat.movedSquares, 30);
      assert.deepEqual(near.g.creatures[a.id].conditions, []);
    }
    {
      // Raio Ardente: três ataques divididos entre dois alvos, um espaço só; tudo errado, não gasta
      const { s, a, t, other, cast } = stage();
      Object.assign(other, { x: 5, y: 6, hostile: true, hp: 200, maxHp: 200 });
      const step = cast('scorching_ray', 2, [t.id, other.id]);
      const ok = play(s, [step], Array(40).fill(19)), miss = play(s, [step], Array(40).fill(2));
      assert.equal(ok.out[0].events.filter((e) => e.k === 'attack').length, 3);
      assert.equal(ok.g.creatures[a.id].spellcasting.used[1], 1);
      assert.equal(miss.g.creatures[a.id].spellcasting.used[1], 0);
      assert.match(miss.log, /não é gasto/);
    }
    {
      // Rajada Mística de 5º nível: dois raios de 1d10; Bruxaria soma em cada um
      const { s, a, t, cast } = stage();
      a.level = 5;
      t.effects = [{ spell: 'hex', name: 'Bruxaria', by: a.id, conc: true, lvl: 1 }];
      const { out, log } = play(s, [cast('eldritch_blast')], Array(40).fill(18));
      assert.equal(out[0].events.filter((e) => e.k === 'attack').length, 2);
      assert.equal(log.match(/Bruxaria\]/g).length, 2);
    }
    {
      // Imobilizar Pessoa: repete no fim do turno do alvo; passar solta e encerra a concentração
      const { s, a, t, cast, end } = stage();
      const held = play(s, [cast('hold_person', 2), end, end], [1, 1]);
      assert.ok(held.log.includes('paralisado'));
      const free = play(s, [cast('hold_person', 2), end, end], [1, 20]);
      assert.deepEqual(free.g.creatures[t.id].conditions, []);
      assert.equal(free.g.creatures[a.id].concentration, undefined);
    }
    {
      // destruição ardente: gasta no acerto, queima no começo do turno do alvo
      const { s, a, t, hit, end, cast } = stage();
      const { g, log } = play(s, [cast('searing_smite', 1), hit, end], [18, 4, 4, 1, 1]);
      assert.ok(!g.creatures[a.id].effects.some((e) => e.spell === 'searing_smite'));
      assert.ok(g.creatures[t.id].conditions.includes('em chamas'));
      assert.match(log, /sofre \d+ de dano fogo/);
    }
    {
      // Ataque Furtivo: precisa de abertura, uma vez por turno
      const { s, a, t, other, hit } = stage();
      Object.assign(a, { classes: [{ id: 'rogue', level: 5 }], level: 5 });
      a.equipment.mainHand.itemId = 'rapier';
      assert.ok(!play(s, [hit], [18]).log.includes('Furtivo'));
      Object.assign(other, { x: 5, y: 5 });
      s.rules.flanking = false;
      const { log, g } = play(s, [hit, { ...hit, reaction: true }], [18]);
      assert.match(log, /\[\d+, \d+, \d+\][^[]*Ataque Furtivo/);
      assert.deepEqual(g.combat.sneak, [a.id]);
      t.conditions = ['caído'];
      a.conditions = ['envenenado', 'cego'];
      assert.ok(play(s, [hit], [18, 18]).log.includes('Furtivo'), 'vantagem e desvantagem se anulam');
    }
    {
      // resistência a dano não mágico: prata e magia furam
      const { s, a, t, hit } = stage();
      t.stat = { attacks: [], type: 'morto-vivo', resist: ['contundente, perfurante e cortante de ataques não mágicos que não sejam de prata'] };
      assert.match(play(s, [hit], [18]).log, /resistente: metade/);
      a.equipment.mainHand.itemId = 'silvered_longsword';
      assert.ok(!play(s, [hit], [18]).log.includes('resistente'));
      a.equipment.mainHand.itemId = 'longsword';
      a.effects = [{ spell: 'magic_weapon', name: 'Arma Mágica', by: a.id, lvl: 4 }];
      const magic = play(s, [hit], [18]);
      assert.ok(!magic.log.includes('resistente'));
      assert.equal(die(magic.out[0]).mod - die(play({ ...s, creatures: { ...s.creatures, [a.id]: { ...a, effects: [] } } }, [hit], [18]).out[0]).mod, 2);
    }
    {
      // reação: uma por rodada
      const { s, a, cast } = stage();
      const shield = cast('shield', 1, [a.id]);
      const { out } = play(s, [shield, shield]);
      assert.deepEqual(out.map((r) => r.ok), [true, false]);
      assert.match(out[1].error, /reação/);
    }
    {
      // invisibilidade cai ao atacar e leva a concentração junto
      const { s, a, hit, cast } = stage({ combat: false });
      const { g } = play(s, [cast('invisibility', 2, [a.id]), hit], [18]);
      assert.ok(!g.creatures[a.id].conditions.includes('invisível'));
      assert.equal(g.creatures[a.id].concentration, undefined);
    }
    {
      // imunidade do bloco e dano junto com condição
      const { s, t, cast } = stage();
      t.x = 7; // longe: atirar colado dá desvantagem
      const ray = cast('ray_of_sickness', 1);
      assert.ok(play(s, [ray], [18, 4, 4, 1]).g.creatures[t.id].conditions.includes('envenenado'));
      t.stat = { attacks: [], type: 'morto-vivo', condImmune: ['envenenado'] };
      assert.ok(!play(s, [ray], [18, 4, 4, 1]).g.creatures[t.id].conditions.includes('envenenado'));
    }
    {
      // ficar atordoado encerra a concentração; a duração em minutos acaba sozinha
      const { s, a, cast, end } = stage();
      const bless = cast('bless', 1, [a.id]);
      const stun = play(s, [bless, { t: 'dm.setCondition', id: a.id, condition: 'atordoado', on: true }]);
      if (stun.out[1].ok) assert.equal(stun.g.creatures[a.id].concentration, undefined);
      const long = play(s, [bless, ...Array(20).fill(end)]);
      assert.equal(long.g.creatures[a.id].concentration, undefined);
      assert.deepEqual(long.g.creatures[a.id].effects, []);
    }
    {
      // Campeão crita com 19; besta tem recarga: um tiro por ação
      const { s, a, t, hit } = stage();
      Object.assign(a, { classes: [{ id: 'fighter', level: 5, sub: 'champion' }], level: 5 });
      assert.equal(die(play(s, [hit], [19]).out[0]).outcome, 'crit');
      a.equipment.mainHand.itemId = 'heavy_crossbow';
      t.x = 7;
      assert.deepEqual(play(s, [hit, hit], [15]).out.map((r) => r.ok), [true, false]);
      a.equipment.mainHand.itemId = 'longbow';
      assert.deepEqual(play(s, [hit, hit], [15]).out.map((r) => r.ok), [true, true]);
    }
    {
      // fim do combate leva o que durava rodadas; quem criou o efeito saiu da ordem: o prazo segue o alvo
      const { s, a, t, end } = stage();
      t.effects = [{ spell: 'dodge', name: 'Esquivar', by: t.id, dodge: true, cond: 'esquivando', ttlStart: true }];
      t.conditions = ['esquivando'];
      const over = play(s, [{ t: 'dm.endCombat' }]).g;
      assert.equal(over.combat, null);
      assert.deepEqual([over.creatures[t.id].effects, over.creatures[t.id].conditions], [[], []]);
      a.effects = [{ spell: 'x', name: 'X', by: 'sumiu', cond: 'envenenado', ttlEnds: 2 }];
      a.conditions = ['envenenado'];
      t.effects = [];
      assert.deepEqual(play(s, [end, end, end]).g.creatures[a.id].effects, []);
    }
    {
      // quem está na vez sai da ordem: o anterior não encerra o turno de novo
      const { s, a, t, end } = stage();
      s.combat.order.push({ creatureId: Object.keys(s.creatures).find((id) => id !== a.id && id !== t.id), initiative: 1, roll: 1 });
      a.effects = [{ spell: 'x', name: 'X', by: a.id, cond: 'envenenado', ttlEnds: 3 }];
      const g = play(s, [end, { t: 'dm.removeCreature', id: t.id }]).g;
      assert.equal(g.creatures[a.id].effects[0].ttlEnds, 2);
    }
    {
      // aliado não é parede: atravessa como terreno difícil, sem parar na casa dele; inimigo bloqueia
      const { s, a, t, other } = stage({ combat: false });
      const sc = s.scenes[a.sceneId];
      sc.w = 5; sc.h = 1; sc.tiles = 'sssss'; sc.props = []; s.containers = {};
      Object.assign(a, { x: 0, y: 0 }); Object.assign(other, { x: 1, y: 0 }); Object.assign(t, { x: 4, y: 0 });
      for (const wasm of [undefined, instance]) {
        engine.connect(wasm);
        const feet = (hostile) => { other.hostile = hostile; return [...engine.reachable(s, a.sceneId, 0, 0, 60, s.rules, a.id).cost]; };
        assert.deepEqual(feet(false), [0, Infinity, 15, 20, Infinity]);
        assert.deepEqual(feet(true), [0, Infinity, Infinity, Infinity, Infinity]);
      }
    }
    {
      // caído não bebe poção sozinho; o mestre usa por ele
      const { s, a } = stage({ combat: false });
      Object.assign(a, { hp: 0, conditions: ['inconsciente'], ownerKey: 'pc', kind: 'pc', inventory: [{ uid: 'p', itemId: 'potion_heal', qty: 2 }] });
      for (const wasm of [undefined, instance]) {
        engine.connect(wasm);
        const g = structuredClone(s), drink = { t: 'useItem', id: a.id, itemUid: 'p' };
        assert.match(engine.applyIntent(g, drink, { isDm: false, playerKey: 'pc' }).error, /não pode usar itens/);
        assert.ok(engine.applyIntent(g, drink, dm).ok);
        assert.ok(g.creatures[a.id].hp > 0);
      }
    }
    // ------------------------------------------------------------ magias que duram, repetem, mudam de forma ou são barradas
    const fx = (c, spell) => c.effects?.find((e) => e.spell === spell);
    const far = (x) => { x.s.scenes[x.a.sceneId].props = []; x.a.x = 0; x.t.x = 5; return x; };
    {
      // Guardiões Espirituais: ferem quem começa o turno na área e somem com a concentração
      const { s, a, t, cast, end } = stage();
      const { g, log } = play(s, [cast('spirit_guardians', 3), end], [10, 3, 3, 3]);
      assert.equal(g.zones.length, 1);
      assert.match(log, /Guardiões Espirituais: .*radiante/);
      assert.ok(g.creatures[t.id].hp < 200);
      const after = play(g, [{ t: 'dm.heal', id: a.id, amount: -40 }], [1]).g;
      assert.equal(after.zones.length, 0, 'sem concentração a área some');
    }
    {
      // Raio Lunar: não fere ao conjurar, anda com a ação e não gasta outro espaço
      const { s, a, t, cast, end } = far(stage());
      const move = { t: 'cast', id: a.id, spell: 'moonbeam', again: true, cell: { x: 4, y: 4 } };
      const { g, out } = play(s, [cast('moonbeam', 2), end, end, move, move], [10, 5, 5]);
      assert.deepEqual(out.map((r) => r.ok), [true, true, true, true, false], 'uma vez por turno');
      assert.equal(g.creatures[a.id].spellcasting.used[1], 1);
      assert.deepEqual([g.zones[0].x, g.creatures[t.id].hp < 200], [4, true]);
    }
    {
      // Bruxaria: só passa adiante quando o alvo cai
      const { s, a, t, other, cast, end } = stage();
      const pass = { t: 'cast', id: a.id, spell: 'hex', again: true, targets: [other.id] };
      Object.assign(other, { x: 4, y: 5, hostile: true });
      assert.equal(play(s, [cast('hex', 1), end, end, pass]).out[3].ok, false);
      const { g, out } = play(s, [cast('hex', 1), { t: 'dm.heal', id: t.id, amount: -999 }, end, pass]);
      assert.ok(out[3].ok, out[3].error);
      assert.deepEqual([!!fx(g.creatures[other.id], 'hex'), g.creatures[a.id].concentration, g.creatures[a.id].spellcasting.used[0]], [true, 'hex', 1]);
    }
    {
      // Metamorfose: vira besta, volta a 0 PV e o dano que sobra passa
      const { s, t, cast } = stage();
      t.level = 5;
      const { g, out } = play(s, [{ ...cast('polymorph', 4), option: 'giant_eagle' }, { t: 'dm.heal', id: t.id, amount: -50 }], [2]);
      assert.ok(out[0].ok, out[0].error);
      const hp = 26; // Águia gigante: 4d10+4 em média
      assert.equal(g.creatures[t.id].form, undefined);
      assert.equal(g.creatures[t.id].hp, 200 - (50 - hp));
    }
    {
      // invocação obedece, entra na iniciativa e some com a concentração
      const { s, a, cast } = stage();
      const mid = play(s, [{ ...cast('conjure_animals', 3), option: 'wolf' }]);
      const pack = Object.values(mid.g.creatures).filter((c) => c.summon);
      assert.ok(pack.length >= 4 && pack.every((c) => c.hostile === false && mid.g.combat.order.some((o) => o.creatureId === c.id)));
      const end = play(mid.g, [{ t: 'dm.heal', id: a.id, amount: -60 }], [1]).g;
      assert.equal(Object.values(end.creatures).filter((c) => c.summon).length, 0);
      assert.equal(end.combat.order.length, 2);
    }
    {
      // Contramágica automática: corta a magia, gasta o espaço de quem conjurou e a reação de quem cortou
      const { s, a, t, cast } = stage();
      t.spellcasting = { ability: 'int', attack: 5, dc: 13, slots: [0, 0, 1], used: [0, 0, 0], cantrips: [], spells: ['counterspell'] };
      t.auto = { counter: true };
      const { g, log } = play(s, [cast('fireball', 3)]);
      assert.match(log, /Contramágica contra Bola de Fogo/);
      assert.deepEqual([g.creatures[t.id].hp, g.creatures[a.id].spellcasting.used[2], g.creatures[t.id].spellcasting.used[2]], [200, 1, 1]);
      // de nível maior: precisa do teste
      assert.match(play(s, [cast('cone_of_cold', 5)], [2]).log, /vs CD 15 — não basta/);
    }
    {
      // metamágica: preço, limite de uma e ação bônus
      const { s, a, t, cast, hit } = stage();
      Object.assign(a, { classes: [{ id: 'sorcerer', level: 5 }], traits: ['Magia Acelerada', 'Magia Aumentada'] });
      const quick = { ...cast('fire_bolt'), meta: ['quick'] };
      const { g, out } = play(s, [quick, hit, { ...cast('hold_person', 2), meta: ['quick', 'height'] }]);
      assert.deepEqual(out.map((r) => r.ok), [true, true, false]);
      assert.equal(g.creatures[a.id].used.sp, 2);
      assert.match(play(s, [{ ...cast('hold_person', 2), meta: ['height'] }], [18, 2]).log, /desvantagem: 18\/2/);
      a.traits = [];
      assert.equal(play(s, [quick]).out[0].ok, false, 'metamágica que não aprendeu');
    }
    {
      // dois tipos de dano: a resistência a fogo só corta a metade de fogo
      const { s, t, cast } = stage();
      t.resist = ['fogo'];
      const { g } = play(s, [cast('flame_strike', 5)], [4, 4, 4, 4, 6, 6, 6, 6, 2]);
      assert.equal(200 - g.creatures[t.id].hp, 8 + 24);
    }
    {
      // Carne para Pedra: petrifica na terceira falha
      const { s, t, cast, end } = stage();
      const { g } = play(s, [cast('flesh_to_stone', 6), end, end, end, end, end, end], Array(9).fill(2));
      assert.ok(g.creatures[t.id].conditions.includes('petrificado'));
    }
    {
      // Vínculo Protetor divide o dano; Armadura de Agathys revida e acaba com os PV temporários
      const { s, a, t, other, cast } = stage();
      Object.assign(other, { x: 4, y: 5 });
      const { g } = play(s, [cast('warding_bond', 2, [other.id]), { t: 'dm.heal', id: other.id, amount: -6 }]);
      assert.equal(a.hp - g.creatures[a.id].hp, 6);
      const b = play(s, [cast('armor_of_agathys', 1), { t: 'endTurn' }, { t: 'attack', id: t.id, target: a.id, weapon: 'fist' }], [19]).g;
      assert.equal(200 - b.creatures[t.id].hp, 5, 'quem acerta sofre 5 de frio');
    }
    {
      // Velocidade acaba em letargia; Parar o Tempo dá turnos seguidos
      const { s, a, cast, end, hit } = stage();
      const { g, out } = play(s, [cast('haste', 3, [a.id]), { t: 'dm.heal', id: a.id, amount: -60 }, end, end, hit], [1, 10, 10]);
      assert.equal(out[4].ok, false);
      assert.ok(g.log.length);
      const t2 = play(s, [cast('time_stop', 9), end, end], [2]).g;
      assert.equal(t2.combat.order[t2.combat.turn].creatureId, a.id);
    }
    {
      // Globo de Invulnerabilidade barra até o 5º nível; Silêncio cala quem precisa de voz
      const { s, a, t, cast } = far(stage());
      s.zones = [{ id: 'z', spell: 'globe_of_invulnerability', name: 'Globo de Invulnerabilidade', by: t.id, sceneId: a.sceneId, x: 5, y: 4, cells: [4 * 9 + 5], lvl: 6, dc: 13, conc: true }];
      t.concentration = 'globe_of_invulnerability';
      assert.match(play(s, [cast('fire_bolt')]).out[0].error, /barra/);
      assert.ok(play(s, [cast('disintegrate', 6)]).out[0].ok);
      s.zones = [{ id: 'z', spell: 'silence', name: 'Silêncio', by: t.id, sceneId: a.sceneId, x: 0, y: 4, cells: [4 * 9], lvl: 2, dc: 13, conc: true }];
      t.concentration = 'silence';
      assert.match(play(s, [cast('fire_bolt')]).out[0].error, /silêncio/);
    }
    {
      // Dissipar Magia: até o nível do espaço cai direto; acima, teste contra 10 + nível
      const { s, a, t, cast } = stage();
      t.effects = [{ spell: 'foresight', name: 'Sexto Sentido', by: t.id, cond: 'Sexto Sentido', lvl: 9 }, { spell: 'shield_of_faith', name: 'Escudo da Fé', by: t.id, ac: 2, lvl: 1 }];
      a.abilities.int = 10;
      const { g } = play(s, [cast('dispel_magic', 3)], [18]);
      assert.deepEqual(g.creatures[t.id].effects.map((e) => e.spell), ['foresight']);
      assert.equal(play(s, [cast('dispel_magic', 3)], [19]).g.creatures[t.id].effects.length, 0);
    }
    {
      // teste da ficha: vantagem do Aprimorar Habilidade, dado da Orientação, mínimo da Loquacidade
      const { s, a } = stage({ combat: false });
      Object.assign(a, { skills: ['stealth'], exhaustion: 0, effects: [{ spell: 'guidance', name: 'Orientação', by: a.id, boost: 4, boostFor: 'check' }, { spell: 'enhance_ability', name: 'Aprimorar Habilidade', by: a.id, checkAdv: ['dex'] }] });
      const check = (k) => ({ t: 'roll', expr: '1d20', label: 'Teste', creature: a.id, check: k });
      const { g, log } = play(s, [check('stealth')], [5, 12, 3]);
      assert.match(log, /12.*vantagem, Aprimorar Habilidade: 5\/12; Orientação \+3/);
      assert.equal(fx(g.creatures[a.id], 'guidance'), undefined, 'a Orientação é gasta');
      a.effects = [{ spell: 'glibness', name: 'Loquacidade', by: a.id }];
      assert.match(play(s, [check('persuasion')], [3]).log, /conta como 15/);
    }
    {
      // descanso curto: dados de vida, Recuperação Arcana, Canção de Descanso; longo: metade dos dados volta
      const { s, a, t, other } = stage({ combat: false });
      Object.assign(a, { kind: 'pc', classes: [{ id: 'wizard', level: 5 }], hp: 10, maxHp: 40, used: { secondWind: 1 } });
      a.spellcasting.used = [2, 1, 1, 0, 0, 0, 0, 0, 0];
      Object.assign(other, { hostile: false, classes: [{ id: 'bard', level: 2 }] });
      const { g, log } = play(s, [{ t: 'dm.rest', ids: [a.id], kind: 'short' }], [4, 4, 4, 4, 4, 3]);
      const c = g.creatures[a.id];
      assert.match(log, /recupera espaços de magia estudando: 1 de 3º/);
      assert.match(log, /gasta 5 dados de vida/);
      assert.deepEqual([c.spellcasting.used.slice(0, 3), c.used.hitDice, c.used.secondWind, c.used.recovery], [[2, 1, 0], 5, 0, 1]);
      assert.ok(c.hp > 30);
      const d = play(g, [{ t: 'dm.rest', ids: [a.id], kind: 'long' }]).g.creatures[a.id];
      assert.deepEqual([d.hp, d.used, d.spellcasting.used.some(Boolean)], [40, { hitDice: 3 }, false]);
      assert.ok(t);
    }
    {
      // escolhas da ficha chegam à mesa: manobras, ancestral, invocações, resistências e magias com chi
      const base = { ...engine.blankSheet(), name: 'Teste', background: 'soldier' };
      const make = (classId, subclass, level, choices = {}, more = {}) => engine.sheetToCreature(engine.syncSheet({ ...base, classes: [{ classId, subclass, level }], choices, ...more }), 'pc', a0.sceneId, 0, 0);
      const { s, a: a0, t } = stage();
      const count = (cls, sub, level, label) => engine.levelChoices(engine.syncSheet({ ...base, classes: [{ classId: cls, subclass: sub, level }] })).find((x) => x.label === label)?.count;
      assert.deepEqual([3, 7, 10, 15].map((l) => count('fighter', 'battle_master', l, 'Manobras')), [3, 5, 7, 9]);
      assert.equal(count('fighter', 'champion', 7, 'Manobras'), undefined);
      const red = make('sorcerer', 'draconic', 6, { 'sorcerer:Ancestral Dracônico': ['Ancestral Vermelho'], 'sorcerer:Metamágica': ['Magia Acelerada', 'Magia Sutil'] });
      assert.deepEqual([red.dragon, red.traits], ['fogo', ['Magia Acelerada', 'Magia Sutil', 'Ancestral Vermelho']]);
      red.equipment = {};
      assert.equal(engine.armorClass(red), 13 + Math.floor((red.abilities.dex - 10) / 2));
      assert.equal(make('monk', 'shadow', 14).saves.length, 6);
      const monk = make('monk', 'shadow', 5);
      Object.assign(monk, { id: 'm', x: a0.x, y: a0.y, sceneId: a0.sceneId, ownerKey: 'pc' });
      delete s.creatures[a0.id]; s.creatures.m = monk; s.combat.order[0].creatureId = 'm';
      const cast = { t: 'cast', id: 'm', spell: 'darkvision', targets: ['m'] };
      const { g, out } = play(s, [cast, { t: 'endTurn' }, { t: 'endTurn' }, cast, { t: 'endTurn' }, { t: 'endTurn' }, cast]);
      assert.deepEqual([out[0].ok, out[3].ok, out[6].ok, g.creatures.m.used.ki], [true, true, false, 4], 'chi paga as Artes Sombrias');
      const lock = make('warlock', 'fiend', 5, { 'warlock:Invocações Místicas': ['Vigor Abissal', 'Encharcar a Mente'] });
      assert.deepEqual([lock.atWill, lock.daily, lock.spellcasting.spells.includes('false_life')], [['false_life'], ['slow'], true]);
      // armadura sem proficiência: desvantagem e nada de magias
      const mage = make('wizard', 'evocation', 3);
      Object.assign(mage, { id: 'm', x: a0.x, y: a0.y, sceneId: a0.sceneId, equipment: { chest: { uid: 'p', itemId: 'plate', qty: 1 } } });
      mage.spellcasting.cantrips = ['fire_bolt'];
      s.creatures.m = mage;
      assert.match(play(s, [{ t: 'cast', id: 'm', spell: 'fire_bolt', targets: [t.id] }]).out[0].error, /sem proficiência/);
    }
    {
      // blocos do bestiário: toda magia escrita existe, e sopros, olhares e ações lendárias funcionam
      for (const m of engine.BUILTIN_MONSTERS) assert.deepEqual(engine.unknownSpells(m), [], m.name);
      const put = (id, more) => {
        const st = stage(), m = engine.monsterToCreature(engine.BUILTIN_MONSTERS.find((x) => x.id === id), st.a.sceneId, st.a.x, st.a.y);
        Object.assign(m, { id: 'm', ownerKey: 'pc', ...more });
        delete st.s.creatures[st.a.id]; st.s.creatures.m = m; st.s.combat.order[0].creatureId = 'm';
        Object.assign(st.t, { x: m.x + 1, y: m.y, hp: 200, maxHp: 200, hostile: !m.hostile });
        st.other.y = m.y === 0 ? 8 : 0;
        return { ...st, m };
      };
      const use = (id, t, more) => ({ t: 'power', id: 'm', power: `stat:${id}`, targets: t && [t.id], ...more });
      const drake = put('young_red_dragon');
      const roar = play(drake.s, [use('a0', drake.t), { t: 'endTurn' }, { t: 'endTurn' }, use('a0', drake.t)], [], { save: 1 });
      assert.ok(roar.g.creatures[drake.t.id].hp < 200, 'o sopro fere');
      assert.match(roar.log, /Sopro de Fogo.*fogo/);
      assert.match(roar.log, /recarregou/);
      const wyrm = put('adult_red_dragon');
      const tail = use('l2', wyrm.t);
      const own = play(wyrm.s, [tail, { t: 'endTurn' }, tail, tail, tail, tail]);
      assert.deepEqual(own.out.map((o) => o.ok), [false, true, true, true, true, false], 'três ações lendárias, só fora do turno');
      const mage = put('mage');
      const bolt = play(mage.s, [{ t: 'cast', id: 'm', spell: 'fire_bolt', targets: [mage.t.id] }]);
      assert.deepEqual([bolt.out[0].ok, mage.m.spellcasting.slots], [true, [4, 3, 3, 3, 1]]);
      const lord = put('ghost');
      const scare = play(lord.s, [use('a1')], [1]);
      assert.ok(scare.g.creatures[lord.t.id].conditions.includes('amedrontado'));
    }
    {
      // Maestria em Arma de Haste: entrar no alcance provoca
      const { s, a, t } = stage();
      Object.assign(t, { x: a.x + 5, y: a.y, stat: undefined, feats: ['polearm_master'], equipment: { mainHand: { uid: 'g', itemId: 'glaive', qty: 1 } } });
      assert.match(play(s, [{ t: 'move', id: a.id, x: a.x + 3, y: a.y }]).log, /entra no alcance/);
      t.feats = [];
      assert.doesNotMatch(play(s, [{ t: 'move', id: a.id, x: a.x + 3, y: a.y }]).log, /alcance/);
    }
    {
      // pedidos forjados: chave de protótipo, número quebrado, espaço de equipamento e ataque que não existem
      const { s, a, t } = stage({ combat: false });
      a.spellcasting.spells.push('misty_step');
      const bad = play(s, [
        { t: 'unequip', id: a.id, slot: 'constructor' }, { t: 'equip', id: a.id, itemUid: 'e', slot: 'foo' },
        { t: 'promote', id: a.id, target: t.id, piece: 'constructor' }, { t: 'cast', id: a.id, spell: 'misty_step', cell: { x: 5, y: '7' } },
        { t: 'cast', id: a.id, spell: 'misty_step', level: NaN, cell: { x: 5, y: 7 } },
        { t: 'attack', id: a.id, target: t.id, weapon: 'bite', empower: 'heal' }, { t: 'attack', id: a.id, target: t.id, weapon: 'thrown' },
      ]);
      assert.deepEqual(bad.out.map((o) => o.ok), Array(7).fill(false));
      assert.ok(engine.applyIntent(structuredClone(s), { t: 'say', text: 'constructor' }, dm).error !== 'Pedido inválido.');
      Object.assign(t, { x: a.x + 2 });
      assert.match(play(s, [{ t: 'attack', id: a.id, target: t.id, weapon: 'main', maneuver: 'lunge' }]).out[0].error, /fora de alcance/);
    }
    {
      // Dons Sombrios e Reborn: simbionte, observadores, vida passada e Toque da Morte
      const test = { t: 'cast', id: 'x', spell: 'poison_spray', targets: [] };
      const { s, a, t } = stage();
      t.spellcasting = { ability: 'int', attack: 5, dc: 15, slots: [2], used: [0], cantrips: ['poison_spray'], spells: [] };
      Object.assign(a, { darkGift: 'symbiotic_being', level: 3, classes: [{ id: 'rogue', level: 3 }], abilities: { ...a.abilities, con: 10 }, saves: [], hp: 40, maxHp: 40 });
      s.combat.turn = 1;
      const kept = play(s, [{ ...test, id: t.id, targets: [a.id] }], [5, 12, 9]);
      assert.match(kept.log, /Simbiose Sustentada \+/);
      assert.equal(kept.g.creatures[a.id].used.hitDice, 1);
      const w = stage({ combat: false });
      Object.assign(w.a, { darkGift: 'watchers' });
      const eyes = play(w.s, [{ t: 'power', id: w.a.id, power: 'borrowed' }, { t: 'power', id: w.a.id, power: 'borrowed' }]);
      assert.deepEqual(eyes.out.map((o) => o.ok), [true, false]);
      const r = stage({ combat: false });
      Object.assign(r.a, { raceId: 'reborn', prof: 2 });
      const past = play(r.s, [{ t: 'power', id: r.a.id, power: 'pastLife' }, { t: 'roll', expr: '1d20', creature: r.a.id, check: 'history' }], [10, 4]);
      assert.ok(past.out.every((o) => o.ok) && !past.g.creatures[r.a.id].effects.length, 'gasta o dado no teste');
      // itens mágicos com poder próprio
      const wear = (o, slot, itemId) => { o.equipment[slot] = { uid: `u-${itemId}`, itemId, qty: 1 }; o.attuned = [...(o.attuned ?? []), `u-${itemId}`]; };
      const m = stage();
      Object.assign(m.t, { name: 'Vampiro', stat: { ...engine.BUILTIN_MONSTERS.find((x) => x.id === 'zombie'), attacks: [], condImmune: [] }, hp: 30, maxHp: 200, equipment: {} });
      wear(m.a, 'neck', 'sun_symbol');
      const pw = (id, power, more) => ({ t: 'power', id, power, ...more });
      const held = play(m.s, [pw(m.a.id, 'sunHold')], [2]);
      assert.ok(held.g.creatures[m.t.id].conditions.includes('paralisado'));
      wear(m.a, 'mainHand', 'martyr_femur');
      assert.ok(play(m.s, [m.hit], [15, 5, 1, 1, 2]).g.creatures[m.t.id].dead, 'o Fêmur destrói com 25 PV ou menos');
      wear(m.a, 'mainHand', 'crusader_blade');
      const mantle = play(m.s, [pw(m.a.id, 'bladeMantle'), pw(m.a.id, 'bladeMantle')]);
      assert.deepEqual([mantle.out.map((o) => o.ok), mantle.g.creatures[m.a.id].concentration], [[true, false], 'crusaders_mantle']);
      m.a.inventory.push({ uid: 'u-icon', itemId: 'supplicant_icon', qty: 1 }); m.a.attuned.push('u-icon'); m.a.hp = 1;
      const cured = play(m.s, [pw(m.a.id, 'iconHeal', { targets: [m.a.id] })], [2, 2, 2]);
      assert.equal(cured.g.creatures[m.a.id].hp, 10);
      const drink = stage();
      wear(drink.a, 'mainHand', 'vampiric_staff');
      Object.assign(drink.a, { hp: 1, auto: { staff: true } });
      const sip = play(drink.s, [drink.hit], [15, 4]).g;
      assert.equal(sip.creatures[drink.a.id].hp - 1, 200 - sip.creatures[drink.t.id].hp);
      // luz própria
      const lamp = stage(), dark = lamp.s.scenes[lamp.a.sceneId];
      dark.ambient = 'dungeon';
      wear(lamp.a, 'mainHand', 'flame_tongue');
      assert.equal(engine.lightGrid(lamp.s, lamp.a.sceneId)[lamp.a.y * dark.w + lamp.a.x], 2);
      // virote prateado só contra quem teme prata
      const wolf = stage();
      Object.assign(wolf.a, { kind: 'pc', x: 2, inventory: [{ uid: 'b', itemId: 'crossbow_bolts', qty: 1 }, { uid: 'sb', itemId: 'silver_bolts', qty: 1 }] });
      wolf.a.equipment.mainHand = { uid: 'e', itemId: 'light_crossbow', qty: 1 };
      wolf.t.stat = { ...engine.BUILTIN_MONSTERS.find((x) => x.id === 'werewolf'), attacks: [] };
      const shot = play(wolf.s, [wolf.hit], [15]).g;
      assert.equal(shot.creatures[wolf.a.id].used['shots:silver_bolts'], 1);
      assert.ok(shot.creatures[wolf.t.id].hp < 200);
      // ---- revisão das regras de combate
      const druid = () => { const x = stage(); Object.assign(x.t, { classes: [{ id: 'druid', level: 4 }], level: 4, hp: 38, maxHp: 38, kind: 'pc', hostile: false, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } }); x.s.combat.turn = 1; return x; };
      const shape = (x) => ({ t: 'power', id: x.t.id, power: 'shape', option: 'wolf' });
      // Metamorfose por cima da Forma Selvagem: no fim volta o corpo de verdade
      const poly = druid(), morph = { ...poly.cast('polymorph', 4), option: 'wolf' };
      const inBeast = play(poly.s, [shape(poly)]).g;
      assert.ok(inBeast.creatures[poly.t.id].form, 'virou lobo');
      Object.assign(inBeast.combat, { turn: 0, actionUsed: false, bonusUsed: false });
      const twice = play(inBeast, [morph, { t: 'power', id: poly.a.id, power: 'end', option: 'conc' }], [2]).g.creatures[poly.t.id];
      assert.deepEqual([twice.form, twice.maxHp], [undefined, 38], 'volta ao corpo do druida');
      // golpe que desfaz a forma: o vínculo divide o dano uma vez só
      const tied = druid(), wolf2 = play(tied.s, [shape(tied)]).g, body = wolf2.creatures[tied.t.id];
      body.hp = 1; body.effects.push({ spell: 'warding_bond', name: 'Vínculo', by: tied.other.id });
      Object.assign(wolf2.creatures[tied.other.id], { hp: 100, maxHp: 100 });
      Object.assign(wolf2.combat, { turn: 0, actionUsed: false, bonusUsed: false });
      const burst = play(wolf2, [tied.hit], [15, 8]).g;
      const lost = 38 - burst.creatures[tied.t.id].hp + 1;
      assert.equal(burst.creatures[tied.t.id].form, undefined);
      assert.equal(100 - burst.creatures[tied.other.id].hp, lost, 'uma vez só');
      // Velocidade que acaba fora do combate não paralisa ninguém
      const calm = stage({ combat: false });
      calm.t.hostile = false;
      const hasty = play(calm.s, [calm.cast('haste', 3), { t: 'power', id: calm.a.id, power: 'end', option: 'conc' }]).g.creatures[calm.t.id];
      assert.ok(!hasty.conditions.includes('letárgico'));
      // alvos à vontade
      const word = stage();
      const crowd = play(word.s, [word.cast('divine_word', 7, [word.t.id, word.other.id])]);
      assert.notEqual(crowd.out[0].error, 'Palavra Divina afeta no máximo 1 criatura.');
      const S = (id) => engine.SPELLS.find((x) => x.id === id);
      assert.deepEqual([engine.maxTargets(S('mass_heal'), 9), engine.spellArea(S('grease'))], [99, { shape: 'cube', size: 2, fromSelf: false }]);
      // quem dorme sofre o raio de lua mesmo perdendo a vez
      const nap = stage();
      nap.s.combat.order.push({ creatureId: nap.other.id, initiative: 1, roll: 1 });
      nap.t.conditions = ['inconsciente'];
      nap.t.effects = [{ spell: 'x', name: 'Fogo', by: nap.a.id, cond: 'em chamas', retry: { ab: 'con', dc: 30, dmg: '1d6', type: 'fogo', start: true } }];
      const slept = play(nap.s, [nap.end]).g;
      assert.ok(slept.creatures[nap.t.id].hp < 200);
      assert.equal(slept.combat.order[slept.combat.turn].creatureId, nap.other.id);
      // Constrição se escapa com a ação; Carne para Pedra, não
      const vine = stage();
      vine.t.effects = [{ spell: 'flesh_to_stone', name: 'Pedra', by: vine.a.id, cond: 'impedido', retry: { ab: 'con', dc: 15 } }];
      vine.t.conditions = ['impedido'];
      vine.s.combat.turn = 1;
      const slip = { t: 'power', id: vine.t.id, power: 'escape' };
      assert.equal(play(vine.s, [slip]).out[0].ok, false);
      vine.t.effects[0] = { spell: 'entangle', name: 'Constrição', by: vine.a.id, cond: 'impedido', escape: 5 };
      assert.ok(!play(vine.s, [slip], [15]).g.creatures[vine.t.id].conditions.includes('impedido'));
      // Palavra de Poder: Matar gasta a Proteção contra a Morte
      const pwk = stage();
      Object.assign(pwk.t, { hp: 20, effects: [{ spell: 'death_ward', name: 'Proteção', by: pwk.t.id }] });
      const spared = play(pwk.s, [pwk.cast('power_word_kill', 9)]).g.creatures[pwk.t.id];
      assert.deepEqual([spared.hp, !!spared.dead, spared.effects.length], [20, false, 0]);
      // Lentidão tira a reação enquanto dura; Marés do Caos dão vantagem na resistência; petrificado resiste
      const sluggish = stage();
      sluggish.t.effects = [{ spell: 'slow', name: 'Lentidão', by: sluggish.a.id, cond: 'lento' }];
      assert.equal(play(sluggish.s, [sluggish.end]).g.combat.order[1].reactionUsed, true);
      const tide = stage();
      tide.t.effects = [{ spell: 'tides', name: 'Marés do Caos', by: tide.t.id, nextAdv: true }];
      const lucky = play(tide.s, [tide.cast('hold_person', 2)], [3, 20]).g.creatures[tide.t.id];
      assert.ok(!lucky.conditions.includes('paralisado') && !lucky.effects.length);
      const stone = stage(), stoned = (c) => { stone.t.conditions = c; return 200 - play(stone.s, [stone.hit], [15, 15, 8]).g.creatures[stone.t.id].hp; };
      assert.ok(stoned(['petrificado']) < stoned([]));
      // Golpe Distrativo é para os aliados
      const lure = stage();
      lure.t.effects = [{ spell: 'distract', name: 'Golpe Distrativo', by: lure.a.id, adv: true, cond: 'distraído', ttlStart: true }];
      assert.ok(play(lure.s, [lure.hit]).g.creatures[lure.t.id].effects.length, 'a marca continua');
      // descanso curto encerra a concentração de um minuto
      const hour = stage({ combat: false });
      Object.assign(hour.a, { concentration: 'bless', concEnds: 10 });
      hour.a.effects = [{ spell: 'bless', name: 'Bênção', by: hour.a.id, conc: true, d4: 1 }];
      assert.equal(play(hour.s, [{ t: 'dm.rest', ids: [hour.a.id], kind: 'short' }]).g.creatures[hour.a.id].concentration, undefined);
      // Banquete de Heróis, Forma Selvagem e descanso longo: os PV máximos voltam ao normal
      const fed = druid();
      Object.assign(fed.t, { hp: 58, maxHp: 58, effects: [{ spell: 'heroes_feast', name: 'Banquete', by: fed.a.id, hp: 20 }] });
      const full = play(fed.s, [shape(fed)]).g;
      full.combat = null;
      assert.equal(play(full, [{ t: 'dm.rest', ids: [fed.t.id], kind: 'long' }]).g.creatures[fed.t.id].maxHp, 38);
      // Conjuração Focada: dano não derruba magia de conjuração
      const focus = stage();
      Object.assign(focus.a, { hp: 100, maxHp: 100, classes: [{ id: 'wizard', level: 10, sub: 'conjuration' }], concentration: 'web' });
      focus.s.combat.turn = 1;
      focus.t.equipment.mainHand = { uid: 'e', itemId: 'longsword', qty: 1 };
      const struck = play(focus.s, [{ t: 'attack', id: focus.t.id, target: focus.a.id, weapon: 'main' }], [19, 8, 1, 1]).g.creatures[focus.a.id];
      assert.ok(struck.hp < 100 && struck.concentration === 'web');
      const d = stage();
      Object.assign(d.a, { darkGift: 'touch_of_death' });
      d.s.rules.banTouchOfDeath = false;
      d.t.effects = [{ spell: 'grapple', name: 'Agarrar', by: d.a.id, cond: 'agarrado' }];
      assert.match(play(d.s, [{ t: 'endTurn' }, { t: 'endTurn' }], []).log, /Contato Fulminante/);
    }
  } finally {
    crypto.getRandomValues = rng; Math.random = random; Date.now = now;
  }
  engine.connect(instance);
  console.log(scenes, 'cenas de condições, raios, destruições, Ataque Furtivo, reações, resistências e concentração idênticas OK');
}
