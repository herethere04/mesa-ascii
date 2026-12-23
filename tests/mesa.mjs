import assert from 'node:assert/strict';

const dm = { isDm: true, playerKey: 'dm' };

// Regras da mesa: flanqueamento, arma arremessada e visão clara da ficha.
// Cada caso roda no caminho TypeScript e no Rust com os mesmos dados.
export function checkHouse(engine, instance, arena) {
  const rng = crypto.getRandomValues, random = Math.random, now = Date.now;
  let checked = 0;
  function run(s, intent, seed) {
    return [undefined, instance].map((wasm) => {
      const copy = structuredClone(s);
      let draws = 0, ties = 0;
      engine.connect(wasm);
      Date.now = () => 1800000000000;
      Math.random = () => ((19 * ties++ + seed) % 31) / 31;
      crypto.getRandomValues = (data) => { for (let i = 0; i < data.length; i++) data[i] = (draws++ * 7 + seed) % 60; return data; };
      const result = engine.applyIntent(copy, intent, dm);
      return { s: copy, result };
    });
  }
  // atacante corpo a corpo com espada (sem o bloco do bestiário)
  function melee() {
    const { s, a, t, other } = arena();
    a.stat = undefined;
    a.equipment.mainHand = { uid: 'espada', itemId: 'longsword', qty: 1 };
    Object.assign(a, { x: 6, y: 4 });
    return { s, a, t, other };
  }
  try {
    for (let seed = 0; seed < 12; seed++) {
      for (const mode of ['flank', 'alone', 'far', 'down', 'off']) {
        const { s, a, t, other } = melee();
        // o aliado fica do outro lado do alvo (7,4)
        Object.assign(other, { x: 8, y: 5, hostile: false, dead: false, conditions: [] });
        if (mode === 'alone') other.hostile = true;
        if (mode === 'far') other.x = 4;
        if (mode === 'down') other.conditions = ['inconsciente'];
        if (mode === 'off') s.rules.flanking = false;
        const [ts, rs] = run(s, { t: 'attack', id: a.id, target: t.id, weapon: 'main' }, seed);
        assert.deepEqual(rs.result, ts.result, 'flanqueamento ' + mode);
        assert.deepEqual(rs.s, ts.s, 'flanqueamento ' + mode);
        assert.ok(rs.result.ok, mode);
        const dice = rs.result.events.find((e) => e.k === 'dice');
        assert.equal(/flanqueado/.test(dice.detail), mode === 'flank', mode + ': ' + dice.detail);
        checked++;
      }
      // inimigos cercando um jogador também ganham vantagem
      {
        const { s, a, t, other } = melee();
        Object.assign(t, { x: 6, y: 4, hostile: true });
        Object.assign(a, { x: 7, y: 4, hostile: false });
        Object.assign(other, { x: 8, y: 3, hostile: true, dead: false, conditions: [] });
        const [ts, rs] = run(s, { t: 'attack', id: t.id, target: a.id, weapon: 'main' }, seed);
        assert.deepEqual(rs.s, ts.s, 'flanqueamento de inimigos');
        const dice = rs.result.events.find((e) => e.k === 'dice');
        if (dice) assert.ok(/flanqueado/.test(dice.detail), dice.detail);
        checked++;
      }
      // adaga arremessada: acerto vai para o alvo, erro se perde; a mão saca outra da mochila
      for (const pack of [0, 1, 2]) {
        const { s, a, t } = melee();
        Object.assign(a, { x: 3, y: 4 });
        a.equipment.mainHand = { uid: 'adaga', itemId: 'dagger', qty: 1 };
        a.inventory = [{ uid: 'pao', itemId: 'bread', qty: 1 }];
        if (pack) a.inventory.push({ uid: 'mochila', itemId: 'dagger', qty: pack });
        t.inventory = [];
        const [ts, rs] = run(s, { t: 'attack', id: a.id, target: t.id, weapon: 'thrown' }, seed);
        // a recarga tirada de uma pilha ganha um uid novo (o contador de uids não volta entre as execuções)
        const noUid = (x) => JSON.parse(JSON.stringify(x, (k, v) => k === 'uid' ? undefined : v));
        assert.deepEqual(rs.result, ts.result, 'arremesso ' + pack);
        assert.deepEqual(noUid(rs.s), noUid(ts.s), 'arremesso ' + pack);
        const after = rs.s.creatures;
        const hit = rs.result.events.some((e) => e.k === 'hit' || (e.k === 'dice' && /^Dano/.test(e.label)));
        const withTarget = after[t.id].inventory.filter((i) => i.itemId === 'dagger').length;
        assert.equal(withTarget, hit ? 1 : 0, 'adaga com o alvo');
        assert.ok(!Object.values(rs.s.containers).some((b) => b.items.some((i) => i.itemId === 'dagger')), 'nada no chão');
        const hand = after[a.id].equipment.mainHand;
        const left = after[a.id].inventory.filter((i) => i.itemId === 'dagger').reduce((n, i) => n + i.qty, 0);
        assert.equal(hand?.itemId === 'dagger', pack > 0, 'saca outra');
        assert.equal(left, Math.max(0, pack - 1), 'mochila');
        checked++;
      }
    }
    // Destruição Divina: gasta o espaço só no acerto; nível 11 soma a Aprimorada
    let smiteHits = 0;
    for (let seed = 0; seed < 12; seed++) {
      for (const [lv, slot, pact] of [[4, 1, false], [4, 2, false], [11, 0, false], [5, 1, true], [1, 1, false], [4, 3, false]]) {
        const { s, a, t } = melee();
        a.classes = [{ id: 'paladin', level: lv }];
        a.spellcasting = { ability: 'cha', dc: 13, attack: 5, slots: pact ? [] : [2, 1], used: pact ? [] : [0, 0], cantrips: [], spells: [] };
        if (pact) Object.assign(a.spellcasting, { pactSlots: [1], pactUsed: [0] });
        const [ts, rs] = run(s, { t: 'attack', id: a.id, target: t.id, weapon: 'main', smite: slot || undefined }, seed);
        assert.deepEqual(rs.result, ts.result, `destruição ${lv}/${slot}`);
        assert.deepEqual(rs.s, ts.s, `destruição ${lv}/${slot}`);
        const sc = rs.s.creatures[a.id].spellcasting;
        if (lv < 2 || slot === 3) { assert.equal(rs.result.ok, false, 'recusa ' + lv + '/' + slot); checked++; continue; }
        const hit = rs.result.events.some((e) => e.k === 'dice' && /^Dano/.test(e.label));
        const spent = pact ? sc.pactUsed[0] : slot ? sc.used[slot - 1] : 0;
        assert.equal(spent, hit && slot ? 1 : 0, 'espaço gasto só no acerto');
        if (hit) {
          smiteHits++;
          const line = rs.s.log.map((l) => l.text).find((x) => /radiante/.test(x));
          assert.ok(line && /Destruição Divina/.test(line), 'linha do dano radiante');
          const dice = rs.result.events.filter((e) => e.k === 'dice').at(-1);
          const d8 = dice.faces.filter((f) => f.sides === 8).length;
          if (d8) assert.ok(d8 >= (slot ? Math.min(slot + 1, 5) : 1));
        }
        checked++;
      }
    }
    assert.ok(smiteHits > 0, 'algum acerto com Destruição Divina');
    // Mestre de Armas Grandes: golpe poderoso só com o talento e arma pesada; ataque bônus só no turno
    for (let seed = 0; seed < 12; seed++) {
      for (const [feat, weapon, power, cleave] of [[true, 'greatsword', true, false], [true, 'longsword', true, false], [false, 'greatsword', true, false], [true, 'greatsword', false, false], [true, 'greatsword', false, true]]) {
        const { s, a, t } = melee();
        a.feats = feat ? ['great_weapon_master'] : [];
        a.equipment.mainHand = { uid: 'arma', itemId: weapon, qty: 1 };
        const [ts, rs] = run(s, { t: 'attack', id: a.id, target: t.id, weapon: 'main', power, cleave }, seed);
        assert.deepEqual(rs.result, ts.result, `armas grandes ${feat}/${weapon}/${power}/${cleave}`);
        assert.deepEqual(rs.s, ts.s, `armas grandes ${feat}/${weapon}/${power}/${cleave}`);
        const ok = !cleave && (!power || (feat && weapon === 'greatsword'));
        assert.equal(rs.result.ok, ok, `armas grandes ${feat}/${weapon}/${power}/${cleave}`);
        if (ok && power) assert.ok(rs.s.log.some((l) => /Golpe poderoso/.test(l.text)) || !rs.result.events.some((e) => e.k === 'dice' && /^Dano/.test(e.label)), 'golpe poderoso no registro');
        checked++;
      }
    }
    // Combate com Armas Grandes: 1 e 2 rolam de novo (só arma corpo a corpo de duas mãos)
    let rerolled = 0;
    for (let seed = 0; seed < 24; seed++) {
      for (const weapon of ['greatsword', 'longsword']) {
        const { s, a, t } = melee();
        a.styles = ['Combate com Armas Grandes'];
        a.equipment.mainHand = { uid: 'arma', itemId: weapon, qty: 1 };
        // versátil só conta como de duas mãos com a outra mão livre
        a.equipment.offHand = weapon === 'longsword' ? { uid: 'escudo', itemId: 'shield', qty: 1 } : undefined;
        a.classes = [{ id: 'paladin', level: 4, sub: 'oathbreaker' }];
        a.spellcasting = { ability: 'cha', dc: 13, attack: 5, slots: [2], used: [0], cantrips: [], spells: [] };
        const [ts, rs] = run(s, { t: 'attack', id: a.id, target: t.id, weapon: 'main', smite: 1 }, seed);
        assert.deepEqual(rs.result, ts.result, 'armas grandes ' + weapon);
        assert.deepEqual(rs.s, ts.s, 'armas grandes ' + weapon);
        const line = rs.s.log.map((l) => l.text).find((x) => /Armas Grandes\)/.test(x));
        if (weapon === 'longsword') assert.ok(!line, 'espada longa de uma mão não rerrola');
        if (line) rerolled++;
        const smite = rs.result.events.findIndex((e) => e.k === 'smite');
        if (smite >= 0) {
          assert.equal(rs.result.events[smite - 1].k, 'attack', 'brilho logo depois do golpe');
          assert.equal(rs.result.events[smite].dark, true, 'Quebrador de Juramento: sombra');
        }
        checked++;
      }
    }
    assert.ok(rerolled > 0, 'algum dado rolado de novo');
    // Aura de Ódio: Quebrador de Juramento 7º+ soma o Car ao próprio dano corpo a corpo e ao de mortos-vivos perto
    for (let seed = 0; seed < 12; seed++) {
      for (const [lv, far, down] of [[7, false, false], [4, false, false], [7, true, false], [18, true, false], [7, false, true]]) {
        const { s, a, t, other } = melee();
        a.classes = [{ id: 'paladin', level: lv, sub: 'oathbreaker' }];
        a.abilities.cha = 16;
        if (down) a.conditions = ['atordoado'];
        Object.assign(other, { hostile: a.hostile, dead: false, conditions: [], x: far ? a.x - 4 : a.x - 1, y: a.y });
        other.stat = { ...(other.stat ?? {}), type: 'morto-vivo', attacks: other.stat?.attacks ?? [] };
        for (const who of [a, other]) {
          if (who === other && !other.stat.attacks.length) continue;
          const copy = structuredClone(s);
          const [ts, rs] = run(copy, { t: 'attack', id: who.id, target: t.id, weapon: who === a ? 'main' : 0 }, seed);
          assert.deepEqual(rs.result, ts.result, `aura ${lv}/${far}/${down}`);
          assert.deepEqual(rs.s, ts.s, `aura ${lv}/${far}/${down}`);
          const line = rs.s.log.some((l) => /Aura de Ódio/.test(l.text));
          const hit = rs.result.events.some((e) => e.k === 'dice' && /^Dano/.test(e.label));
          const expect = hit && lv >= 7 && (who === a ? !down : !down && (!far || lv >= 18));
          assert.equal(line, expect, `aura ${lv}/${far}/${down}/${who === a ? 'paladino' : 'morto-vivo'}`);
          checked++;
        }
      }
    }
    // Aspecto Terrível: inimigos a 9 m que veem o paladino testam Sabedoria; um uso por descanso
    let scared = 0;
    for (let seed = 0; seed < 12; seed++) {
      for (const [lv, far, sub] of [[4, false, 'oathbreaker'], [4, true, 'oathbreaker'], [4, false, 'vengeance'], [2, false, 'oathbreaker']]) {
        const { s, a, t, other } = melee();
        a.classes = [{ id: 'paladin', level: lv, sub }];
        a.abilities.cha = 16;
        Object.assign(t, { hostile: !a.hostile, dead: false, conditions: [], x: far ? a.x + 8 : a.x + 2, y: a.y });
        Object.assign(other, { hostile: a.hostile, dead: false, conditions: [], x: a.x - 1, y: a.y });
        const [ts, rs] = run(s, { t: 'act', id: a.id, act: 'aspect' }, seed);
        assert.deepEqual(rs.result, ts.result, `aspecto ${lv}/${far}/${sub}`);
        assert.deepEqual(rs.s, ts.s, `aspecto ${lv}/${far}/${sub}`);
        assert.equal(rs.result.ok, lv >= 3 && sub === 'oathbreaker', `aspecto ${lv}/${sub}`);
        if (rs.result.ok) {
          const saved = rs.result.events.filter((e) => e.k === 'dice');
          assert.equal(saved.length, far ? 0 : 1, 'só o inimigo perto testa');
          assert.ok(!rs.s.creatures[other.id].effects?.some((e) => e.aspect), 'aliado não se assusta');
          if (rs.s.creatures[t.id].effects?.some((e) => e.aspect && e.cond === 'amedrontado')) scared++;
          const again = run(rs.s, { t: 'act', id: a.id, act: 'aspect' }, seed);
          assert.deepEqual(again[1].result, again[0].result, 'segundo uso');
          assert.equal(again[1].result.ok, false, 'um uso por descanso');
        }
        checked++;
      }
    }
    assert.ok(scared > 0, 'algum inimigo amedrontado');
    // amedrontado: não anda para mais perto de quem o assustou; para longe ou de lado, anda
    for (const [dx, dy, ok] of [[1, 0, false], [-1, 0, true], [0, 1, true], [1, 1, false], [-2, 1, true]]) {
      const { s, a, t } = melee();
      Object.assign(a, { x: 3, y: 4, conditions: ['amedrontado'], effects: [{ spell: 'dread_aspect', name: 'Aspecto Terrível', by: t.id, cond: 'amedrontado', ttlOwnEnds: 10, aspect: 13 }] });
      Object.assign(t, { x: 7, y: 4, dead: false, conditions: [] });
      s.combat = null; s.rules.freeMoveOutOfCombat = true;
      const [ts, rs] = run(s, { t: 'move', id: a.id, x: a.x + dx, y: a.y + dy }, 1);
      assert.deepEqual(rs.result, ts.result, `medo ${dx},${dy}`);
      assert.deepEqual(rs.s, ts.s, `medo ${dx},${dy}`);
      assert.equal(rs.result.ok, ok, `medo ${dx},${dy}: ${rs.result.error ?? ''}`);
      checked++;
    }
    // Controlar Mortos-Vivos: o morto-vivo que falha obedece ao jogador do paladino; ND alto é imune
    let ruled = 0;
    for (let seed = 0; seed < 12; seed++) {
      for (const [type, cr, far] of [['morto-vivo', 0.25, false], ['morto-vivo', 5, false], ['besta', 0.25, false], ['morto-vivo', 0.25, true]]) {
        const { s, a, t } = melee();
        a.classes = [{ id: 'paladin', level: 4, sub: 'oathbreaker' }];
        a.abilities.cha = 16;
        t.stat = { ...(t.stat ?? {}), type, cr, attacks: t.stat?.attacks ?? [] };
        Object.assign(t, { x: far ? a.x + 7 : a.x + 2, y: a.y, dead: false, conditions: [], ownerKey: undefined, kind: 'npc' });
        const [ts, rs] = run(s, { t: 'act', id: a.id, act: 'control', target: t.id }, seed);
        assert.deepEqual(rs.result, ts.result, `controlar ${type}/${cr}/${far}`);
        assert.deepEqual(rs.s, ts.s, `controlar ${type}/${cr}/${far}`);
        assert.equal(rs.result.ok, type === 'morto-vivo' && !far, `controlar ${type}/${far}: ${rs.result.error ?? ''}`);
        const ctl = rs.s.creatures[t.id].effects?.find((e) => e.control);
        if (cr >= 4) assert.ok(!ctl, 'ND alto não obedece');
        if (ctl) {
          ruled++;
          const g = rs.s;
          assert.equal(!!g.creatures[t.id].hostile, !!a.hostile, 'passa para o lado do paladino');
          g.combat = null; g.rules.freeMoveOutOfCombat = true;
          const mv = engine.applyIntent(g, { t: 'move', id: t.id, x: g.creatures[t.id].x, y: g.creatures[t.id].y + 1 }, { isDm: false, playerKey: a.ownerKey });
          assert.ok(mv.ok, 'o jogador do paladino comanda o morto-vivo: ' + (mv.error ?? ''));
          const other = engine.applyIntent(g, { t: 'move', id: t.id, x: g.creatures[t.id].x, y: g.creatures[t.id].y + 1 }, { isDm: false, playerKey: 'outro' });
          assert.equal(other.ok, false, 'outro jogador não comanda');
        }
        checked++;
      }
    }
    assert.ok(ruled > 0, 'algum morto-vivo dominado');
    // CA secreta: o escudo mostra "?" até um ataque alcançar a CA; aí a criatura fica com a CA revelada
    for (let seed = 0; seed < 20; seed++) {
      for (const known of [false, true]) {
        const { s, a, t } = melee();
        Object.assign(t, { kind: 'npc', ownerKey: undefined, acKnown: known || undefined });
        const [ts, rs] = run(s, { t: 'attack', id: a.id, target: t.id, weapon: 'main' }, seed);
        assert.deepEqual(rs.result, ts.result, 'ca secreta');
        assert.deepEqual(rs.s, ts.s, 'ca secreta');
        const dice = rs.result.events.find((e) => e.k === 'dice');
        if (dice) {
          const reached = dice.value >= dice.vs;
          assert.equal(!!dice.acHidden, !known, 'escudo com ?');
          assert.equal(!!dice.acBreak, !known && reached, 'escudo quebra');
          assert.equal(!!rs.s.creatures[t.id].acKnown, known || reached, 'CA revelada');
          assert.equal(/CA \?/.test(dice.detail), !known && !reached, dice.detail);
        }
        checked++;
      }
    }
    // ataque à distância: inimigo inconsciente ao lado não dá desvantagem
    for (const cond of [[], ['inconsciente']]) {
      const { s, a, t, other } = melee();
      a.equipment.mainHand = { uid: 'arco', itemId: 'shortbow', qty: 1 };
      Object.assign(a, { x: 2, y: 4 });
      Object.assign(other, { hostile: !a.hostile, dead: false, conditions: cond, x: 3, y: 4 });
      const [ts, rs] = run(s, { t: 'attack', id: a.id, target: t.id, weapon: 'main' }, 3);
      assert.deepEqual(rs.s, ts.s, 'distância ' + cond);
      const dice = rs.result.events.find((e) => e.k === 'dice');
      if (dice) assert.equal(/inimigo adjacente/.test(dice.detail), !cond.length, dice.detail);
      checked++;
    }
    // visão clara: alcance da ficha, ou o maior sentido, no mínimo 18 m
    const { a } = arena();
    for (const senses of [{}, { darkvision: 120 }, { sight: 30, darkvision: 120 }, { blindsight: 10 }, { truesight: 90 }]) {
      a.senses = senses;
      engine.connect();
      const ts = engine.sightRange(a);
      engine.connect(instance);
      assert.equal(engine.sightRange(a), ts, JSON.stringify(senses));
      checked++;
    }
    engine.connect(instance);
    a.senses = {};
    assert.equal(engine.sightRange(a), 60);
  } finally {
    crypto.getRandomValues = rng; Math.random = random; Date.now = now;
  }
  console.log(`${checked} casos de flanqueamento, arma arremessada, Destruição Divina, Mestre de Armas Grandes, Combate com Armas Grandes, Aura de Ódio, Aspecto Terrível, Controlar Mortos-Vivos, medo, CA secreta, ataque à distância e visão clara idênticos OK`);
}
