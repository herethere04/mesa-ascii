import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

// Miniaturas de Baróvia (arquivo, corpo e ficha) e tudo o que chega de fora: fichas, pedidos e saves quebrados.

const JUNK = [null, undefined, 0, -1, 1e9, NaN, Infinity, '', 'constructor', '__proto__', 'x'.repeat(5000), true, [], [null], [[]], {}, { a: { b: 1 } }, 123];

export async function checkInput(engine, instance, compare, arena) {
  const { connect, applyIntent, BAROVIA, BUILTIN_MONSTER, ITEMS, creatureFromTemplate, migrateSheet, blankSheet, validSave } = engine;
  connect(instance);

  // ---------------------------------------------------------------- figuras
  assert.equal(BAROVIA.length, 41);
  assert.equal(new Set(BAROVIA.map((b) => b.id)).size, 41);
  let bytes = 0;
  for (const b of BAROVIA) {
    const file = `src/assets/barovia/${b.id.slice(8)}.glb.gz`;
    assert.ok(existsSync(file), file);
    const zip = await readFile(file);
    bytes += zip.length;
    const glb = gunzipSync(zip), json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
    assert.equal(glb.toString('latin1', 0, 4), 'glTF', b.id);
    const { rig } = json.scenes[0].extras;
    assert.equal(json.skins[0].joints.length, rig.bones.length, b.id);
    assert.ok(json.accessors[json.meshes[0].primitives[0].indices].count / 3 <= 60_000, `${b.id}: triângulos demais`);
    assert.ok(json.images.every((i) => i.mimeType === 'image/webp'), b.id);

    const def = BUILTIN_MONSTER[b.base];
    assert.ok(def, `${b.id}: ${b.base} não está no bestiário`);
    const c = creatureFromTemplate(b.id, 's', 1, 2);
    assert.equal(c.look.model, b.id);
    assert.equal(c.stat.look.model, b.id);
    assert.equal(c.name, b.label);
    assert.equal(c.stat.cr, def.cr);
    assert.equal(c.stat.type, def.type);
    assert.deepEqual(c.abilities, def.abilities, b.id);
    assert.ok(c.hp > 0 && c.hp === c.maxHp, b.id);
    assert.equal(c.hostile, b.hostile ?? def.hostile !== false, b.id);
    for (const it of [...c.inventory, ...Object.values(c.equipment)]) assert.ok(it && ITEMS[it.itemId], b.id);
    // sem o GLB (baixando ou com falha) a peça aparece com o corpo da ficha
    let meshes = 0;
    const fig = engine.buildCreature(c);
    fig.root.traverse((o) => { if (o.isMesh) meshes++; });
    assert.ok(meshes > 3 && fig.height > 0.2, `${b.id}: ${meshes} malhas sem o GLB`);
    fig.dispose?.();
    // mãos livres: só o cajado da Druida e a arma ritual do Cultista
    const held = ['mainHand', 'offHand'].map((k) => c.equipment[k]).filter((it) => it && ITEMS[it.itemId].look?.shape !== 'none');
    assert.equal(held.length, Number(['barovia-Druida', 'barovia-Cultista'].includes(b.id)), `${b.id}: ${held.map((i) => i.itemId)}`);
  }
  assert.ok(bytes < 25e6, `miniaturas com ${(bytes / 1e6).toFixed(1)} MB`);
  console.log(`As 41 miniaturas de Baróvia têm arquivo (${(bytes / 1e6).toFixed(1)} MB), esqueleto e a ficha do bestiário OK`);

  // ---------------------------------------------------------------- fichas
  const dm = { isDm: true, playerKey: 'dm' };
  const good = migrateSheet({ ...blankSheet(), createdAt: 1 });
  assert.deepEqual(migrateSheet(good), good, 'limpar duas vezes dá o mesmo');
  let sheets = 0;
  for (const key of [...Object.keys(good), 'fearSeeds', 'flavor', 'feat', 'subrace', 'darkGift', 'inventado']) for (const junk of JUNK) {
    compare(() => {
      const s = migrateSheet({ ...structuredClone(good), [key]: junk });
      sheets++;
      if (!s) return s;
      assert.ok(s.classes.length && s.classes.reduce((t, c) => t + c.level, 0) <= 20, key);
      assert.ok(Object.values(s.base).every((v) => Number.isInteger(v) && v >= 1 && v <= 20), key);
      const c = engine.sheetToCreature(s, 'p', 's', 1, 1);
      assert.ok(Number.isFinite(c.maxHp) && c.maxHp > 0&& Number.isFinite(engine.armorClass(c)), `${key}: ${c.maxHp} PV`);
      if (typeof junk === 'number' || key === 'id') { delete s.id; delete s.createdAt; }
      return s;
    }, `ficha com ${key} = ${String(junk).slice(0, 20)}`);
  }
  for (const raw of JUNK) assert.doesNotThrow(() => migrateSheet(raw));
  for (const raw of JUNK) assert.equal(applyIntent(arena().s, raw, dm).ok, false);
  const huge = migrateSheet({ ...good, classes: [{ classId: 'wizard', level: 1e4 }, { classId: 'fighter', level: 1e4 }], base: { str: 999, dex: -5, con: [], int: {}, wis: '18', cha: 15.7 } });
  assert.deepEqual(huge.classes.map((c) => c.level), [20]);
  assert.deepEqual(huge.base, { str: 20, dex: 1, con: 10, int: 10, wis: 10, cha: 15 });
  const photo = (v) => migrateSheet({ ...good, look: { ...good.look, photo: v } }).look.photo;
  const real = 'data:image/webp;base64,' + 'A'.repeat(20_000);
  assert.equal(photo(real), real);
  for (const v of ['https://exemplo.test/foto.png', 'data:image/svg+xml;base64,AAAA', 'data:text/html;base64,AAAA', 'data:image/webp;base64,' + 'A'.repeat(200_000), 7, {}]) assert.equal(photo(v), undefined, String(v).slice(0, 30));
  console.log(`${sheets / 2} fichas quebradas viram fichas jogáveis ou são recusadas, iguais no TS e no Rust OK`);

  // ---------------------------------------------------------------- pedidos
  const player = { isDm: false, playerKey: 'p1' };
  const shapes = {
    move: { x: 2, y: 2 }, attack: { target: 't', weapon: 'main' }, steal: { target: 't', itemUid: 'random' }, openContainer: { container: 'k' },
    takeFromContainer: { container: 'k', itemUid: 'all' }, equip: { itemUid: 'i', slot: 'mainHand' }, attune: { itemUid: 'i' }, unattune: { itemUid: 'i' },
    attuneCancel: {}, attuneDone: {}, swapHands: {}, cast: { spell: 'fireball', targets: ['t'], level: 3, cell: { x: 1, y: 1 }, meta: [], option: 'a' },
    power: { power: 'rage', targets: ['t'], option: 'a', cell: { x: 1, y: 1 } }, auto: { auto: 'a', on: true }, act: { act: 'dash', target: 't' },
    promote: { target: 't', piece: 'rook' }, unpromote: { target: 't' }, leap: { x: 1, y: 1, kind: 'king' }, unequip: { slot: 'mainHand' }, useItem: { itemUid: 'i' },
    dropItem: { itemUid: 'i' }, endTurn: {}, light: { source: 'torch' }, chat: { text: 'oi' }, roll: { expr: '1d20', label: 'x', creature: 'a', check: 'stealth' }, carryAspect: { on: true },
  };
  let asked = 0;
  for (const [t, extra] of Object.entries(shapes)) {
    const { s, a, t: target } = arena();
    a.ownerKey = 'p1';
    for (const f of ['id', ...Object.keys(extra)]) for (const junk of JUNK) {
      const intent = { t, id: a.id, ...extra, ...('target' in extra ? { target: target.id } : {}), ...('targets' in extra ? { targets: [target.id] } : {}), [f]: junk };
      const g = structuredClone(s);
      let r;
      assert.doesNotThrow(() => { r = applyIntent(g, intent, player); }, `${t}.${f} = ${JSON.stringify(junk)}`);
      assert.equal(typeof r.ok, 'boolean');
      assert.ok(!Object.values(g.creatures).some((c) => [c.x, c.y, c.hp, c.maxHp].some((v) => !Number.isFinite(v))), `${t}.${f}: número quebrado na mesa`);
      asked++;
    }
  }
  const { s } = arena();
  for (const f of ['text']) for (const junk of [123, null, {}, []]) assert.equal(applyIntent(s, { t: 'chat', [f]: junk }, player).ok, false);
  assert.ok(applyIntent(s, { t: 'chat', text: 'constructor' }, player).ok, 'no chat pode escrever qualquer palavra');
  console.log(`${asked} pedidos quebrados de jogador não derrubam o motor nem estragam a mesa OK`);

  // ---------------------------------------------------------------- saves
  const save = arena().s, first = Object.keys(save.creatures)[0], scene = save.activeSceneId;
  const change = (fn) => { const g = structuredClone(save); fn(g); return JSON.stringify(g); };
  const cases = {
    bom: [JSON.stringify(save), true],
    vazio: ['', false], 'texto solto': ['oi', false], nulo: ['null', false], lista: ['[]', false], objeto: ['{}', false], cortado: [JSON.stringify(save).slice(0, -20), false],
    'versão 2': [change((g) => { g.version = 2; }), false],
    'campanha sem nome': [change((g) => { delete g.campaign.name; }), false],
    'cena ativa inexistente': [change((g) => { g.activeSceneId = 'nada'; }), false],
    'cena ativa "constructor"': [change((g) => { g.activeSceneId = 'constructor'; }), false],
    'revisão negativa': [change((g) => { g.rev = -1; }), false],
    'revisão quebrada': [change((g) => { g.rev = 1.5; }), false],
    'criaturas em lista': [change((g) => { g.creatures = []; }), false],
    'criatura nula': [change((g) => { g.creatures[first] = null; }), false],
    'inventário objeto': [change((g) => { g.creatures[first].inventory = {}; }), false],
    'sem equipamento': [change((g) => { delete g.creatures[first].equipment; }), false],
    'registro objeto': [change((g) => { g.log = {}; }), false],
    'mapa curto': [change((g) => { g.scenes[scene].tiles = g.scenes[scene].tiles.slice(1); }), false],
    'largura zero': [change((g) => { g.scenes[scene].w = 0; }), false],
    'largura texto': [change((g) => { g.scenes[scene].w = String(g.scenes[scene].w); }), false],
    'objetos fora de lista': [change((g) => { g.scenes[scene].props = {}; }), false],
    'jogadores nulo': [change((g) => { g.players = null; }), false],
    'campo desconhecido': [change((g) => { g.futuro = 1; }), true],
  };
  for (const [label, [raw, ok]] of Object.entries(cases)) compare(() => { const r = validSave(raw); assert.equal(r, ok, `save ${label}`); return r; }, `save ${label}`);
  console.log(`Validação de ${Object.keys(cases).length} saves igual no TS e no Rust OK`);
}
