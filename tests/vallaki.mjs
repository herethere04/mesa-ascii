import assert from 'node:assert/strict';

// Cidade de Vallaki: andares, escadas, portas, luz, visão e salvamento compacto.
export function checkTown(engine, instance, compare) {
  const { applyIntent, reachable, pathTo, visionGrid, lightGrid, newDemoCampaign, packMaps, unpackMaps, townOf, townIndex, placeAt, tileAt, lineOfSight } = engine;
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

  // salvamento e rede: a cidade não vai junto, só as portas
  const packed = JSON.stringify(packMaps(g));
  assert.ok(packed.length < JSON.stringify(newDemoCampaign('x')).length + 5000, 'salvamento compacto');
  assert.ok(engine.validSave(packed));
  const back = unpackMaps(JSON.parse(packed));
  assert.equal(back.scenes[sc.id].tiles, sc.tiles);
  assert.equal(back.scenes[sc.id].edits, undefined);
  console.log('Vallaki:', t.houses.length, 'construções, escadas, portas, luz, visão e salvamento OK');
}
