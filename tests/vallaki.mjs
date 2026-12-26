import assert from 'node:assert/strict';

// Cidade de Vallaki: andares, escadas, portas, luz, visão e salvamento compacto.
export function checkTown(engine, instance, compare) {
  const { applyIntent, reachable, pathTo, visionGrid, lightGrid, newDemoCampaign, packMaps, unpackMaps, townOf, townIndex, placeAt, tileAt, lineOfSight } = engine;
  engine.connectTown(instance); // no motor em TypeScript a cidade ainda vem do Rust
  const dm = { isDm: true, playerKey: 'dm' };
  const g = newDemoCampaign('Vallaki');
  const at = (label, f) => { const t = performance.now(), r = f(); if (process.env.TEMPO) console.log('  ', label, (performance.now() - t).toFixed(1), 'ms'); return r; };
  assert.ok(at('montar', () => applyIntent(g, { t: 'dm.addMap', mapa: 'vallaki' }, dm)).ok);
  const sc = g.scenes[g.activeSceneId], t = townOf(sc);
  const c = Object.values(g.creatures).find((o) => o.kind === 'npc') ?? Object.values(g.creatures)[0];
  Object.assign(c, { sceneId: sc.id, ...sc.spawn, conditions: [] });

  // uma casa com sótão: do portão até lá em cima, a pé
  const house = t.houses.find((h) => h.levels.at(-1).kind === 'sotao' && h.levels.some((l) => l.kind === 'andar'));
  const top = house.levels.at(-1), stair = t.stairs.filter((s) => s.house === house.id).at(-1);
  const door = { x: house.x + house.door.x, y: house.y + house.door.y };
  assert.equal(tileAt(sc, door.x, door.y), 'D');
  let r = at('caminho até a porta', () => applyIntent(g, { t: 'door', id: c.id, ...door }, { isDm: false, playerKey: 'x' }));
  assert.ok(!r.ok, 'jogador sem a peça não abre');
  assert.ok(applyIntent(g, { t: 'door', id: '', ...door }, dm).ok);
  assert.equal(tileAt(sc, door.x, door.y), 'O');
  for (const i of [...sc.tiles.matchAll(/D/g)].map((m) => m.index)) if (townIndex(t).house[i] === house.id) applyIntent(g, { t: 'door', id: '', x: i % sc.w, y: Math.floor(i / sc.w) }, dm);
  const reach = at('alcance livre', () => reachable(g, sc.id, c.x, c.y, 9999, g.rules, c.id));
  const path = pathTo(reach, stair.bx, stair.by);
  assert.ok(path, 'caminho até o sótão');
  assert.equal(placeAt(sc, stair.bx, stair.by).level, house.levels.length - 1);
  at('alcance de 400 pés', () => reachable(g, sc.id, c.x, c.y, 400, g.rules, c.id));
  Object.assign(c, { x: stair.ax, y: stair.ay });
  compare(() => { const q = reachable(g, sc.id, c.x, c.y, 40, g.rules, c.id); return { cost: q.cost, path: pathTo(q, stair.bx, stair.by) }; }, 'escada');

  // luz e visão iguais nos dois motores, de dia, de noite e no porão
  for (const ambient of ['day', 'night']) for (const p of [sc.spawn, { x: stair.bx, y: stair.by }]) {
    sc.ambient = ambient;
    Object.assign(c, p);
    compare(() => { const light = lightGrid(g, sc.id); return { light, seen: visionGrid(g, c, light) }; }, 'visão ' + ambient);
  }
  at('luz', () => lightGrid(g, sc.id));
  const light = lightGrid(g, sc.id);
  const seen = at('visão', () => visionGrid(g, c, light));
  assert.ok(seen.some((v, i) => v && townIndex(t).house[i] === house.id));
  assert.ok(!seen.some((v, i) => v && townIndex(t).house[i] !== house.id), 'do sótão não se vê outra casa');
  sc.ambient = 'day';
  const cellar = t.houses.find((h) => h.levels[0].kind === 'porao' && h.kind === 'casa').levels[0];
  assert.equal(lightGrid(g, sc.id)[(cellar.y + 1) * sc.w + cellar.x + 1], 0);
  assert.ok(lineOfSight(sc, c.x, c.y, c.x, c.y));

  // teleporte do mestre: cada um numa casa livre, todos juntos e do mesmo lado das paredes
  const ids = Object.values(g.creatures).filter((o) => !o.dead).slice(0, 4).map((o) => o.id), room = placeAt(sc, stair.bx, stair.by);
  for (const p of [sc.spawn, { x: stair.bx, y: stair.by }]) compare(() => engine.gatherCells(g, sc.id, ids, p.x, p.y), 'teleporte');
  assert.ok(!applyIntent(g, { t: 'dm.teleport', ids, ...sc.spawn }, { isDm: false, playerKey: 'x' }).ok, 'só o mestre teleporta');
  assert.ok(!applyIntent(g, { t: 'dm.teleport', ids: [], ...sc.spawn }, dm).ok);
  assert.ok(at('teleporte', () => applyIntent(g, { t: 'dm.teleport', ids, x: stair.bx, y: stair.by }, dm)).ok);
  const spots = ids.map((id) => g.creatures[id]);
  assert.equal(new Set(spots.map((o) => o.y * sc.w + o.x)).size, ids.length, 'uma casa para cada');
  assert.ok(spots.every((o) => o.sceneId === sc.id && placeAt(sc, o.x, o.y)?.house.id === house.id && placeAt(sc, o.x, o.y).level === room.level));

  // móveis: todo armário, barril e caixote se abre; o estado só guarda os que alguém mexeu
  const { boxAt, boxOf, furnitureAt, atHand, fixtureAt, townLamps } = engine;
  const near = (it) => { for (let y = it.y - 1; y <= it.y + it.h; y++) for (let x = it.x - 1; x <= it.x + it.w; x++) if (engine.isWalkableTile(sc.tiles[y * sc.w + x]) && atHand(sc, it, { x, y }) && townIndex(t).house[y * sc.w + x] === it.house) return { x, y }; };
  const chests = t.items.filter((it) => furnitureAt(sc, it.x, it.y) === it);
  assert.ok(chests.length > 800, `${chests.length} móveis`);
  assert.ok(chests.filter(near).length > chests.length * 0.95, 'dá para chegar ao lado deles');
  assert.equal(Object.values(g.containers).filter((b) => b.kind === 'movel').length, 0);
  const shut = chests.find((it) => it.kind === 3 && near(it)), pc = Object.values(g.creatures).find((o) => o.kind === 'pc' && !o.dead) ?? c, own = { isDm: false, playerKey: 'dono' };
  Object.assign(pc, near(shut), { ownerKey: 'dono', sceneId: sc.id, inventory: [], conditions: [] });
  const box = boxAt(g, sc.id, shut.x, shut.y).id, act = (i, ctx = dm) => at(i.t, () => applyIntent(g, i, ctx));
  assert.equal(boxOf(g, `movel:${sc.id}:0`), undefined);
  assert.ok(!act({ t: 'dm.lock', container: box, on: true }, own).ok, 'só o mestre tranca');
  assert.ok(!act({ t: 'dm.lock', container: box, on: true, dc: 31 }).ok);
  assert.ok(act({ t: 'dm.lock', container: box, on: true, dc: 30 }).ok);
  assert.ok(act({ t: 'dm.takeOut', container: box, itemUid: 'all' }).ok && act({ t: 'dm.addItemToContainer', container: box, itemId: 'ruby', qty: 1 }).ok);
  assert.equal(g.containers[box].items.length, 1);
  const open = { t: 'openContainer', id: pc.id, container: box };
  assert.match(act(open, own).error, /Ferramentas de Ladrão/);
  pc.inventory.push({ itemId: 'thieves_tools', uid: 'gazua', qty: 1 });
  const dex = pc.abilities.dex, tryLock = () => { const r = act(open, own); assert.ok(r.ok, r.error); return [r.events.some((e) => e.k === 'dice'), r.events.some((e) => e.k === 'openLoot')]; };
  pc.abilities.dex = 1;
  assert.deepEqual(tryLock(), [true, false], 'CD 30 não cede');
  assert.ok(g.containers[box].locked && !g.containers[box].open);
  assert.equal(engine.visibleStateFor(g, 'dono').containers[box].items.length, 0, 'fechado, o jogador não sabe o que tem');
  act({ t: 'dm.lock', container: box, on: true, dc: 1 });
  pc.abilities.dex = 20;
  assert.deepEqual(tryLock(), [true, true]);
  assert.ok(!g.containers[box].locked && g.containers[box].open);
  assert.ok(act({ t: 'takeFromContainer', id: pc.id, container: box, itemUid: 'all' }, own).ok && pc.inventory.some((i) => i.itemId === 'ruby'));
  pc.abilities.dex = dex;
  // sorteio igual nos dois motores
  compare(() => { const { getRandomValues } = crypto; crypto.getRandomValues = (b) => b.fill(7); try { return chests.slice(0, 60).map((it) => boxOf(g, boxAt(g, sc.id, it.x, it.y).id)).map((b) => [b.name, b.gold, b.items.map((i) => i.itemId)]); } finally { crypto.getRandomValues = getRandomValues; } }, 'recheio dos móveis');

  // luzes: o mestre apaga tudo; cada fonte se acende sozinha, por quem está ao lado
  sc.ambient = 'night';
  const lamps = townLamps(sc), lamp = t.items.find((it) => it.kind === 33 && near(it)), spot = near(lamp), level = () => { compare(() => lightGrid(g, sc.id), 'luzes'); return lightGrid(g, sc.id)[spot.y * sc.w + spot.x]; };
  assert.ok(level() === 2);
  assert.ok(!act({ t: 'dm.lights', on: false }, own).ok);
  assert.ok(act({ t: 'dm.lights', on: false }).ok);
  assert.equal(townLamps(sc).length, 0);
  assert.equal(level(), 0);
  const turn = (on, ctx = own) => act({ t: 'lamp', id: pc.id, x: lamp.x, y: lamp.y, on }, ctx);
  Object.assign(pc, sc.spawn);
  assert.match(turn(true).error, /ao lado/);
  Object.assign(pc, spot);
  assert.ok(turn(true).ok && fixtureAt(sc, lamp.x, lamp.y).lit && level() === 2);
  assert.ok(turn(false).ok && level() === 0);
  assert.ok(act({ t: 'lamp', id: '', x: lamp.x, y: lamp.y, on: true }).ok && level() === 2, 'o mestre acende de longe');
  assert.ok(act({ t: 'dm.lights', on: true }).ok);
  assert.equal(townLamps(sc).length, lamps.length);
  assert.equal(sc.luzes, undefined);
  assert.ok(turn(false).ok && townLamps(sc).length < lamps.length);
  turn(true);

  // lampião, braseiro e lanterna da rua: apagados de dia, acesos ao entardecer e de noite; a lareira segue acesa
  const post = t.items.find((it) => it.kind === 21), hearth = t.items.find((it) => it.kind === 9), lit = (it) => { let v; compare(() => (v = fixtureAt(sc, it.x, it.y).lit), 'lampião'); return v; };
  const hour = (ambient) => assert.ok(act({ t: 'dm.setAmbient', ambient }).ok);
  hour('day'); assert.deepEqual([lit(post), lit(hearth)], [false, true]);
  assert.ok(act({ t: 'lamp', id: '', x: post.x, y: post.y, on: true }).ok && lit(post), 'aceso à mão de dia');
  hour('dusk'); assert.ok(lit(post) && sc.luzes === undefined);
  hour('night'); assert.ok(lit(post));
  assert.ok(!act({ t: 'dm.setAmbient', ambient: 'dungeon' }).ok, 'a masmorra virou a noite');
  sc.ambient = 'day';

  // salvamento e rede: a cidade não vai junto, só as portas
  const packed = JSON.stringify(packMaps(g));
  assert.ok(packed.length < JSON.stringify(newDemoCampaign('x')).length + 5000, 'salvamento compacto');
  assert.ok(engine.validSave(packed));
  const back = unpackMaps(JSON.parse(packed));
  assert.equal(back.scenes[sc.id].tiles, sc.tiles);
  assert.equal(back.scenes[sc.id].edits, undefined);
  console.log('Vallaki:', t.houses.length, 'construções, escadas, portas, luz, visão,', chests.length, 'móveis que abrem, luzes e salvamento OK');
}
