import { tidy } from './ids.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { engine, instance } from './runtime.mjs';
import { checkAll, ITEMS3D } from '../modelos3d/conferir.mjs';

const { connect, newDemoCampaign, reachable, pathTo, lightGrid, visionGrid, rangedField, applyIntent } = engine;
const dm = { isDm: true, playerKey: 'dm' };
const demo = newDemoCampaign('Teste de névoa e visão');
connect(instance);
assert.ok(engine.validSave(JSON.stringify(demo)));
assert.ok(!engine.validSave('{}'));
assert.equal(engine.dispatch('dm.startCombat', false), 0);
assert.equal(engine.dispatch('move', false), 2);
const types = await readFile('src/game/types.ts', 'utf8');
const actions = new Set([...types.slice(types.indexOf('export type Intent =')).matchAll(/\bt: '([^']+)'/g)].map(m => m[1]));
assert.ok(actions.size >= 55, actions.size + ' ações');
for (const name of actions) {
  assert.ok(engine.dispatch(name, true), name);
  assert.equal(!engine.dispatch(name, false), name.startsWith('dm.'), name);
}
console.log('Formato dos saves, permissões e roteamento de', actions.size, 'ações OK');

function compare(fn, label) {
  connect();
  const expected = fn();
  connect(instance);
  const actual = fn();
  assert.deepEqual(actual, expected, label);
}
for (const a of Object.values(demo.creatures)) {
  const id = a.sceneId;
  for (const diagonal of ['5-10-5', '5']) {
    compare(() => {
      const r = reachable(demo, id, a.x, a.y, 50, { ...demo.rules, diagonal }, a.id);
      const paths = [];
      r.cost.forEach((value, i) => { if (isFinite(value) && i % 11 === 0) paths.push(pathTo(r, i % r.w, Math.floor(i / r.w))); });
      return { r, paths };
    }, a.name + ' ' + diagonal);
  }
  for (const ambient of ['day', 'night', 'dusk']) {
    demo.scenes[id].ambient = ambient;
    compare(() => {
      const light = lightGrid(demo, id);
      return { light, seen: visionGrid(demo, a, light) };
    }, 'visão ' + a.name + ' ' + ambient);
  }
}
console.log('Caminhos, custos, luz e visão das duas cenas OK');

function animate(legs) {
  const joint = () => ({ rotation: { x: 0, y: 0, z: 0 } });
  const pair = () => [joint(), joint()];
  const fig = { body: { ...joint(), scale: {} }, legs: Array.from({ length: legs }, joint),
    knees: legs === 2 ? pair() : [], arms: pair(), elbows: pair(), head: joint(), cape: joint() };
  const m = { weight: 0, phase: 0, lean: 0.08, seed: 0.4 };
  const frames = [];
  for (let i = 0; i < 120; i++) {
    const lift = engine.animateFigure(fig, m, 1/60, i/60, i < 70 ? 0.06 : 0,
      i < 20 ? 1-i/20 : 0, i > 60 ? 1-(i-60)/60 : 0, i < 30 ? 1-i/30 : 0);
    frames.push(JSON.parse(JSON.stringify({ fig, m, lift }, (_, x) => {
      if (typeof x !== 'number') return x;
      assert.ok(isFinite(x));
      return +x.toFixed(8);
    })));
  }
  return frames;
}
for (const legs of [2, 4, 8]) compare(() => animate(legs), 'animação ' + legs);
console.log('360 quadros de humanoide, lobo e aranha OK');
(await import('./vallaki.mjs')).checkTown(engine, instance, compare);
(await import('./actors.mjs')).checkActors(engine, instance);
(await import('./actors.mjs')).checkBeasts(engine, instance);
(await import('./actors.mjs')).checkModels(engine, instance, demo);

function arena() {
  const s = structuredClone(demo);
  const sc = s.scenes.clareira;
  Object.assign(sc, { w: 9, h: 9, tiles: '.'.repeat(81), props: [], ambient: 'day', moonlight: false });
  const [a, t, other] = Object.values(s.creatures);
  s.creatures = { [a.id]: a, [t.id]: t, [other.id]: other };
  s.containers = {};
  Object.assign(a, { x: 1, y: 4, hostile: false, senses: {}, ownerKey: 'pc',
    spellcasting: { ability: 'int', attack: 5, dc: 13, slots: [2], used: [0], cantrips: [], spells: ['guiding_bolt'] } });
  a.stat = { ...a.stat, attacks: [{ kind: 'ranged', name: 'Teste', reach: 60, toHit: 4, damage: '1d6', damageType: 'perfurante' }] };
  Object.assign(t, { x: 7, y: 4, hostile: true, senses: {} });
  Object.assign(other, { x: 4, y: 4, hostile: false });
  return { s, sc, a, t, other };
}
for (const wasm of [undefined, instance]) {
  connect(wasm);
  for (const kind of ['attack', 'cast']) {
    for (const mode of ['wall', 'dark', 'blind', 'invisible', 'pillar', 'ally', 'enemy', 'dead', 'away', 'otherScene', 'cancel']) {
      const { s, sc, a, t, other } = arena();
      const action = kind === 'cast' ? { t: 'cast', id: a.id, targets: [t.id], spell: 'guiding_bolt', level: 1 }
        : { t: 'attack', id: a.id, target: t.id, weapon: 0 };
      if (mode === 'wall') sc.tiles = sc.tiles.slice(0, 41) + '#' + sc.tiles.slice(42);
      if (mode === 'dark') sc.ambient = 'night';
      if (mode === 'blind') a.conditions.push('cego');
      if (mode === 'invisible') t.conditions.push('invisível');
      if (mode === 'pillar') sc.props.push({ x: 3, y: 4, kind: 'pillar' });
      if (mode === 'enemy') other.hostile = true;
      if (mode === 'dead') other.dead = true;
      if (mode === 'away') other.y++;
      if (mode === 'otherScene') other.sceneId = 'templo';
      if (mode === 'cancel') t.conditions.push('paralisado');
      const blocked = ['wall', 'dark', 'blind', 'invisible', 'pillar'].includes(mode);
      if (blocked) s.combat = { order: [{ creatureId: a.id }], index: 0, turn: 0, actionUsed: false };
      const before = structuredClone(s);
      const r = applyIntent(s, action, dm);
      const label = [!!wasm, kind, mode, r.error].join(' ');
      if (blocked) {
        assert.equal(r.ok, false, label);
        assert.match(r.error, /linha de visão/, label);
        assert.deepEqual(s, before, label);
      } else {
        assert.ok(r.ok, label);
        const die = r.events.find(e => e.k === 'dice');
        const dis = mode === 'ally' || mode === 'enemy';
        assert.equal(die.faces.length, dis ? 2 : 1, label + ' ' + die.detail);
        if (dis) assert.match(die.detail, /criatura na linha/, label);
      }
    }
  }
}
console.log('44 verificações de ataques e magias, bloqueio sem gastar ação e desvantagem OK');

const pc = { isDm: false, playerKey: 'pc' };
for (const mode of ['ponte', 'rio', 'travado', 'sem-dono', 'combate', 'distante', 'fora-turno', 'teleporte', 'ocupada']) {
  const original = structuredClone(demo);
  const [a, b] = Object.values(original.creatures);
  a.ownerKey = 'pc';
  original.rules.freeMoveOutOfCombat = mode !== 'travado';
  a.x = 23; a.y = mode === 'rio' ? 13 : 16;
  const intent = { t: 'move', id: a.id, x: 31, y: a.y };
  let ctx = pc;
  if (mode === 'sem-dono') a.ownerKey = 'outro';
  if (['combate', 'distante', 'fora-turno', 'teleporte', 'ocupada'].includes(mode)) {
    original.combat = { order: [{ creatureId: a.id }, { creatureId: b.id }], turn: +(mode === 'fora-turno'),
      movedSquares: 5, disengaged: true };
    if (mode === 'combate') intent.x = 26;
    if (mode === 'teleporte' || mode === 'ocupada') {
      ctx = dm; intent.force = true;
      const sc = original.scenes.clareira;
      sc.tiles = Array.from(sc.tiles, (tile, i) => i % sc.w === 25 ? '#' : tile).join('');
      if (mode === 'ocupada') { intent.x = b.x = 31; b.y = 16; }
    }
  }
  compare(() => {
    const state = structuredClone(original);
    const result = applyIntent(state, intent, ctx);
    assert.equal(result.ok, ['ponte', 'rio', 'combate', 'teleporte'].includes(mode), mode + ' ' + result.error);
    if (result.ok) {
      const c = state.creatures[a.id];
      assert.equal(c.x, intent.x);
      if (mode === 'combate') assert.equal(state.combat.movedSquares, 20);
      if (mode === 'ponte' || mode === 'rio') {
        const expected = mode === 'rio' ? 'w' : 'b';
        assert.ok(result.events[0].path.some(p => state.scenes.clareira.tiles[p.y*40+p.x] === expected), mode);
      }
    } else assert.deepEqual(state, original);
    return { state, result };
  }, mode);
}
console.log('Movimento completo, ponte, rio, permissões, turno, reposicionamento e ocupação OK');

for (const wasm of [undefined, instance]) {
  connect(wasm);
  const game = structuredClone(demo);
  const room = crypto.randomUUID();
  const { hostGame, leaveGame, saveGame, loadSave, app, makeLocalTransport, recipient, accepts } = engine;
  assert.equal(recipient('chave', false, 'outra'), false);
  assert.equal(recipient('dm', true, 'mestre'), true);
  assert.equal(recipient('dm', false, 'jogador'), false);
  assert.equal(accepts(true, false, 9, 8), false);
  assert.equal(accepts(true, false, 9, 9), false);
  assert.equal(accepts(false, false, -1, 10), false);
  assert.equal(accepts(false, true, -1, 10), true);
  await hostGame(game, room, false);
  assert.equal(app.get().role, 'dm', app.get().error);
  let client;
  async function request(message, expected) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('Sem resposta ' + expected)), 2500);
      client.onMessage(m => {
        if (m.type === expected) { clearTimeout(timeout); resolve(m); }
      });
      client.send(message);
    });
  }
  try {
    const hello = { type: 'hello', playerKey: 'pc', name: 'Jogador', charName: 'Teste', classId: 'fighter' };
    const old = game.rev;
    client = await makeLocalTransport(room, false);
    const entry = await request(hello, 'welcome');
    assert.equal(entry.state.rev, old+1);
    const first = Object.values(entry.state.creatures).find(c => c.ownerKey === 'pc');
    assert.ok(first);
    const refused = await request({type:'intent',intent:{t:'dm.setAmbient',ambient:'day'}},'error');
    assert.match(refused.error,/mestre/);
    assert.equal(game.rev, old+1);
    const update = await request({ type:'intent', intent:{ t:'chat',text:'teste de sessão' } }, 'state');
    assert.equal(update.state.rev, old+2);
    assert.equal(update.state.log.at(-1).text, 'teste de sessão');
    client.close();
    client = await makeLocalTransport(room, false);
    const next = await request(hello, 'welcome');
    const pcs = Object.values(next.state.creatures).filter(c => c.ownerKey === 'pc');
    assert.equal(pcs.length,1);
    assert.equal(pcs[0].id,first.id);
    assert.ok(next.state.rev > update.state.rev);
    await new Promise(resolve => setTimeout(resolve, 900));
    const stored = loadSave(game.campaign.id);
    assert.deepEqual(stored, JSON.parse(JSON.stringify(game)));
    if (wasm) {
      const broken = structuredClone(game);
      broken.scenes.clareira.tiles = '';
      assert.throws(() => saveGame(broken));
      assert.deepEqual(loadSave(game.campaign.id), stored);
    }
  } finally {
    client?.close();
    leaveGame();
  }
}
console.log('Sala local, permissões, reconexão, revisão, gravação e restauração OK');
await (await import('./partida.mjs')).checkCampaign(engine, instance, demo);
await (await import('./entrada.mjs')).checkInput(engine, instance, compare, arena);
(await import('./gear.mjs')).checkGear(engine, instance, arena);
(await import('./campaign.mjs')).checkRules(engine, instance, arena);
(await import('./ability.mjs')).checkAbility(engine, instance, arena);
(await import('./combat.mjs')).checkCombat(engine, instance, arena);
(await import('./mesa.mjs')).checkHouse(engine, instance, arena);
(await import('./regras.mjs')).checkCombatRules(engine, instance, arena);
(await import('./magias.mjs')).checkEverySpell(engine, instance, arena);

const editor = structuredClone(demo);
const pcId = Object.keys(editor.creatures)[0];
Object.assign(editor.creatures[pcId], { kind:'pc', ownerKey:'tester' });
const changes = [
  {t:'chat',text:'Olá, névoa! 🌑'}, {t:'chat',text:'   '},
  {t:'dm.setWeather',weather:'rain'}, {t:'dm.setAmbient',ambient:'day'},
  {t:'dm.setMoonlight',on:true}, {t:'dm.setRules',rules:{...editor.rules,freeMoveOutOfCombat:false}},
  {t:'dm.setCanMove',id:pcId,allowed:true}, {t:'dm.setCanMoveAll',allowed:false},
  {t:'dm.paint',cells:[{x:2,y:5},{x:-1,y:0},{x:0,y:200}],tile:'#'},
  {t:'dm.placeProp',kind:'tree',x:4,y:6}, {t:'dm.removeAt',x:9,y:6},
  {t:'dm.setScene',sceneId:'templo',movePlayers:true}, {t:'dm.setScene',sceneId:'ausente',movePlayers:false},
  {t:'dm.newScene',name:'Cena de teste',w:90,h:5,base:'g',ambient:'dusk'}
];
const originalTime = Date.now;
const originalRandom = Math.random;
try {
  Date.now = () => 123456789;
  Math.random = () => 0.42;
  for (const intent of changes) {
    compare(() => {
      const s = structuredClone(editor);
      const result = applyIntent(s, intent, dm);
      if (intent.t === 'dm.newScene') {
        const sc = s.scenes[s.activeSceneId];
        delete s.scenes[s.activeSceneId];
        s.activeSceneId = sc.id = 'new';
        s.scenes.new = sc;
      }
      if (intent.t === 'dm.placeProp') s.scenes.clareira.props.at(-1).id = 'test';
      return JSON.parse(JSON.stringify({result,s},(_,n) => typeof n === 'number' ? +n.toFixed(11) : n));
    }, intent.t);
  }
} finally { Date.now = originalTime; Math.random = originalRandom; }
console.log('Editor, permissões, clima, troca de cena, regras e chat OK');

const originalRng = crypto.getRandomValues;
let cursor = 0;
try {
  crypto.getRandomValues = data => {
    for (let i=0; i<data.length; i++) data[i] = ++cursor*239 + 53;
    return data;
  };
  Date.now = () => 987654321;
  for (const expr of ['d20', '4d6kh3', '3d6kl2+4', '2d8 - 1d4 + 3', '1D10+5', '-3', '5', '', '150d4', '2d6+1d4-1', '-d6+4', '2d10kh0']) {
    for (const crit of [true,false,'max']) compare(() => {
      cursor = 0;
      return engine.roll(expr,crit);
    },expr + ' crítico ' + crit);
  }
  for (const secret of [true,false]) compare(() => {
    cursor = 0;
    const s = structuredClone(demo);
    const result = applyIntent(s, { t: 'roll', expr:'4d6kh3+2', secret }, dm);
    return { result,s };
  },'rolagem de mesa');
} finally {
  crypto.getRandomValues = originalRng;
  Date.now = originalTime;
}
console.log('Dados, críticos, modificadores, seleção de faces e rolagens privadas OK');

for (const wasm of [undefined,instance]) {
  connect(wasm);
  const { s, sc, a, t, other } = arena();
  Object.assign(a, {x:1,y:1});
  Object.assign(t, {x:6,y:6});
  Object.assign(other, {x:3,y:3});
  assert.equal(rangedField(s,a)(t),'interposed');
  assert.equal(rangedField(s,t)(a),'interposed');
  other.y++;
  assert.equal(rangedField(s,a)(t),'clear');
  sc.props = [{kind:'pillar',x:1,y:2},{kind:'tower',x:2,y:1}];
  assert.equal(rangedField(s,a)(t),'blocked');
  sc.props.pop();
  assert.equal(rangedField(s,a)(t),'clear');
  sc.ambient='night';
  a.senses = { tremorsense:120 };
  assert.equal(rangedField(s,a)(t),'blocked');
  a.senses = { darkvision:60 };
  assert.equal(rangedField(s,a)(t),'clear');
  t.sceneId = 'templo';
  assert.equal(rangedField(s,a)(t),'blocked');
}
console.log('Diagonais, quinas fechadas, sentidos individuais e cenas diferentes OK');

for (const c of Object.values(demo.creatures)) {
  for (const gold of [0, 10000, 100000]) {
    const sheet = {...c, gold};
    compare(() => [engine.capacity(sheet), engine.carriedKg(sheet), engine.loadOf(sheet,'variant'), engine.speedOf(sheet)], c.name + ' carga');
  }
  for (const kind of ['knight','near']) compare(() => engine.leapCells(demo,c,kind),kind);
  for (const kind of ['knight','rook','bishop','queen']) compare(() => [
    Array.from(engine.threatened(demo,c.sceneId,c.x,c.y,kind)), engine.checkmateVictims(demo,c,kind)
  ],kind);
}
console.log('Carga, movimento, saltos e Xeque-Mate do Mestre do Tabuleiro OK');

// Mapas determinísticos, incluindo vários empates e melhorias de custo na água.
let seed = 83;
const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
for (let i=0; i<60; i++) {
  const {s,sc,a} = arena();
  const w = 9 + Math.floor(rng()*45), h = 9 + Math.floor(rng()*41);
  const tiles = Array.from({length:w*h}, () => {
    const t = rng();
    return t < .1 ? '#' : t < .35 ? 'w' : 'g';
  });
  tiles[a.y*w+a.x]='g';
  Object.assign(sc,{w,h,tiles:tiles.join('')});
  const budget = [15,30,60,9999,Infinity][i%5];
  for (const diagonal of ['5-5-5','5-10-5']) {
    compare(() => reachable(s,sc.id,a.x,a.y,budget,{...s.rules,diagonal},a.id),'grade '+i+' '+diagonal);
  }
  a.senses = [{}, {darkvision:30}, {blindsight:20}, {truesight:25}][i%4];
  if (i%5===0) a.conditions=['cego'];
  sc.ambient = ['night','dusk','day'][i%3];
  a.light = 'torch';
  compare(()=>visionGrid(s,a),'visão '+i);
}
console.log('120 mapas e orçamentos com custos e predecessores idênticos, 60 cenários de visão OK');

function replay(initial, actions, label, value=4) {
  const original = Math.random;
  try {
    Date.now=()=>1770000000000;
    compare(()=>{
      let index=0;
      Math.random=()=>((++index*137)%571)/571;
      crypto.getRandomValues=buffer=>{buffer.fill(value);return buffer;};
      const state=structuredClone(initial);
      return actions.map(step=>{
        const {intent,context=dm,ok=true}=typeof step==='function'?step(state):step;
        const r=applyIntent(state,intent,context);
        assert.equal(r.ok,ok,label+' '+intent.t+' '+r.error);
        return tidy(structuredClone({state,r}));
      });
    },label);
  } finally { Math.random=original; crypto.getRandomValues=originalRng; Date.now=originalTime; }
}
for (const tie of ['random','dex']) {
  const {s,a,t,other}=arena();
  s.rules.initiativeTies=tie;
  s.rules.groupNpcInitiative=true;
  a.effects=[{spell:'dodge',name:'Esquiva',by:a.id,ttlStart:true,cond:'esquivando'}];
  a.conditions=['esquivando'];
  other.conditions=['inconsciente'];
  t.effects=[{spell:'s',name:'Luz',by:t.id,ttlOwnEnds:2,ttlEnds:2,cond:'marcado',hp:2}];
  t.conditions=['marcado'];
  t.inMist=true;
  replay(s,[
    {intent:{t:'dm.startCombat',ids:[a.id,t.id]}},
    {intent:{t:'dm.addToCombat',id:other.id}},
    {intent:{t:'dm.addToCombat',id:other.id},ok:false},
    {intent:{t:'endTurn',id:other.id},context:pc,ok:false},
    ...Array.from({length:6},()=>({intent:{t:'dm.nextTurn'}})),
    state=>({intent:{t:'dm.removeCreature',id:state.combat.order[state.combat.turn].creatureId}}),
    {intent:{t:'dm.nextTurn'}},
    {intent:{t:'dm.endCombat'}},
  ],'iniciativa '+tie);
}
for (let current=0;current<3;current++) {
  for (let flags=0;flags<27;flags++) {
    const {s,a,t,other}=arena();
    const order = [a,t,other].map((c,j)=>{
      const state=Math.floor(flags/(3**j))%3;
      if (state===1) c.conditions=['inconsciente'];
      if (state===2) c.dead=true;
      return {creatureId:c.id,initiative:9,roll:7,reactionUsed:true};
    });
    s.combat={turn:current,round:2,order,actionUsed:true,bonusUsed:true,movedSquares:10,disengaged:true,attacksMade:2};
    replay(s,[{intent:{t:'dm.nextTurn'}}],'turno '+current+' '+flags);
  }
}
for (const lethal of [true,false]) {
  const {s,a,t}=arena();
  t.tempHp=9; t.maxHp=t.hp=50; t.concentration='bless';
  t.effects=[{name:'Sono',spell:'sleep',by:a.id,cond:'inconsciente'}];
  t.conditions=['inconsciente'];
  s.rules.npcDieAtZero=lethal;
  replay(s,[-5,-4,-24,-35].map(amount=>({intent:{t:'dm.heal',id:t.id,amount}})),'PV e concentração '+lethal);
}
for (const act of ['dash','dodge','disengage','cast','attack']) {
  const {s,a,t,other}=arena();
  other.y=3;
  t.maxHp=t.hp=150;
  s.combat={turn:0,round:1,order:[a,t].map(c=>({creatureId:c.id,initiative:10,roll:10})),actionUsed:false,bonusUsed:false,movedSquares:0};
  const intent=act==='cast'?{t:'cast',id:a.id,spell:'guiding_bolt',targets:[t.id],level:1}
    :act==='attack'?{t:'attack',id:a.id,target:t.id,weapon:0}:{t:'act',id:a.id,act};
  const uses = act === 'attack' ? engine.attacksPerAction(a) : 1;
  replay(s,[...Array.from({length:uses},()=>({intent})),{intent,ok:false},
    {intent:{t:'endTurn',id:a.id},context:pc},{intent,ok:false}],act,14);
}
console.log('Iniciativa, 81 combinações de turnos, efeitos, dano, concentração e ações repetidas OK');

const catalog = Object.values(engine.SPELLS);
assert.ok(catalog.length > 300);
for (const sp of catalog) {
  compare(() => ({
    time: engine.castTime(sp), range: engine.spellRange(sp), kind: engine.spellKind(sp),
    area: engine.spellArea(sp), mode: engine.targetMode(sp), ttl: engine.spellTtl(sp),
    friendly: engine.spellFriendly(sp), adds: engine.healAddsMod(sp),
    progression: Array.from({length:10}, (_, slot) => [
      engine.maxTargets(sp, slot), engine.spellHeal(sp, slot),
      ...[1,5,11,17].map(level => engine.spellDamage(sp, {level}, slot)),
    ]),
  }), 'perfil de magia '+sp.id);
}
console.log(catalog.length+' magias, 10 níveis de espaço e 4 graus de truque OK');
{
  const {s,a,t,other} = arena();
  t.dead = true;
  other.sceneId = 'outra';
  a.x = a.y = 4;
  for (let i=0;i<81;i++) {
    const id='alvo'+i;
    s.creatures[id]={id,x:i%9,y:Math.floor(i/9),sceneId:a.sceneId};
  }
  for (const shape of ['sphere','cube','line','cone']) {
    for (const fromSelf of [true,false]) {
      for (const size of [1,2,3,4,6,12]) {
        const area = {shape,fromSelf,size};
        for (let i=0;i<81;i++) {
          compare(() => engine.areaVictims(s,a,area,i%9,Math.floor(i/9)).map(c=>c.id),JSON.stringify({area,i}));
        }
      }
    }
  }
}
console.log('3.888 áreas de magia com alvos vivos, mortos e de outra cena OK');

for (const sp of catalog) {
  const {s,a,t,other}=arena();
  t.x=2;
  other.y=6;
  a.level=17;
  a.spellcasting={...a.spellcasting,slots:Array(9).fill(3),used:Array(9).fill(0),cantrips:[sp.id],spells:[sp.id]};
  if (['animal_friendship','dominate_beast'].includes(sp.id)) t.stat={...t.stat,type:'besta'};
  if (sp.id==='mage_armor') t.equipment={...t.equipment,chest:undefined};
  const intent={t:'cast',id:a.id,spell:sp.id,level:sp.level,targets:[t.id],cell:engine.targetMode(sp)==='cell'?{x:2,y:3}:undefined};
  if (['banishment','plane_shift','gate','astral_projection'].includes(sp.id)) {
    replay(s,[{intent,ok:false}],'bloqueio do domínio '+sp.id);
    s.rules.domainMagic=false;
  }
  // só entre árvores; a Contramágica é reação automática
  if (sp.id==='tree_stride') s.scenes.clareira.props=[{id:'p1',kind:'tree',x:1,y:3,rot:0}];
  replay(s,[{intent,ok:sp.id!=='counterspell'}],'conjuração '+sp.id);
}
console.log(catalog.length+' conjurações idênticas em estado e eventos e 4 bloqueios do domínio OK');

for (const pactUsed of [[0,0],undefined]) {
  const {s,a,t,other}=arena();
  t.hp=t.maxHp=500;
  other.y=6;
  a.freeSpells={guiding_bolt:1};
  Object.assign(a.spellcasting,{slots:[1,1],used:[0,0],pactSlots:[1,1],pactUsed});
  const cast=(level,ok=true)=>({intent:{t:'cast',id:a.id,spell:'guiding_bolt',targets:[t.id],level},ok});
  replay(s,[cast(2),cast(2),cast(2,false),cast(undefined),cast(1),cast(1),cast(1,false)],
    'espaços, pacto e uso grátis',14);
}
console.log('Prioridade de uso grátis, espaço normal e pacto, incluindo fichas antigas OK');

// Relevo das texturas (parallax): altura no alfa do mapa de normais, normais na convenção do uv
{
  const e = instance.exports, n = 64, c = 128;
  const ptr = e.relief_bytes(n * n * 4 + c * c * 4);
  const mem = new Uint8Array(e.memory.buffer, ptr, n * n * 4 + c * c * 4);
  // pedras claras em blocos de 16 px com juntas escuras; normais planas
  for (let i = 0; i < n * n; i++) mem.set([128, 128, 255, 255], i * 4);
  for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) {
    const g = x % 32 < 4 || y % 32 < 4 ? 20 : 200;
    mem.set([g, g, g, 255], n * n * 4 + (y * c + x) * 4);
  }
  e.relief_height(6, n, c);
  const out = new Uint8Array(e.memory.buffer, e.relief_bytes(n * n * 4 + c * c * 4), n * n * 4);
  assert.ok(out[(8 * n + 8) * 4 + 3] > out[(0 * n + 0) * 4 + 3] + 100, 'pedra acima da junta');
  assert.ok(e.relief_depth(6) > e.relief_depth(2) && e.relief_depth(99) === 0);
  e.reserve(6); e.relief_settings(3);
  assert.deepEqual([...new Float64Array(e.memory.buffer, e.reserve(6), 6)].slice(0, 5), [1, 8, 32, 16, 4]);
  assert.equal(e.relief_adapt(30, 0.7, 3, 0), 2);
  // máquina lenta demais para a média (quadros > 0,24 s): também baixa
  let lv = 3;
  for (let i = 0; i < 5; i++) lv = e.relief_slow(1.0, lv);
  assert.equal(lv, 2);
  assert.equal(e.relief_slow(0.016, 2), 2);
  // contorno: faces livres de duas paredes lado a lado, pedras no topo e volta cilíndrica
  const b = new Float64Array(e.memory.buffer, e.reserve(12), 12);
  b.set([0.5, 0.95, 0.5, 0.5, 0.95, 0.5, 1.5, 0.95, 0.5, 0.5, 0.95, 0.5]);
  e.relief_box_faces(2, 0);
  const faces = [...new Float64Array(e.memory.buffer, e.reserve(12), 12)].slice(0, 2);
  assert.deepEqual(faces, [2 | 4 | 16 | 32, 1 | 4 | 16 | 32]);
  new Float64Array(e.memory.buffer, e.reserve(6), 6).set([0, 0, faces[0], 1, 0, faces[1]]);
  const stones = e.relief_crown(2, 1.9);
  assert.ok(stones >= 6, 'pedras nas bordas livres do topo');
  e.reserve(4); e.relief_round(1.3, 5.4, 1.24, 1);
  const r = new Float64Array(e.memory.buffer, e.reserve(4), 4);
  assert.ok(Math.abs(r[0] * 2 * Math.PI - Math.round(r[0] * 2 * Math.PI)) < 1e-9 && r[3] === 64 + 4);
}
console.log('Relevo das texturas: altura, profundidade, qualidade e contorno OK');
await import('./sabaath.mjs');

const bardSheet = engine.PREMADE_SHEETS.find(s => s.id === 'pronto-02-bardo-solar');
const bard = engine.sheetToCreature(bardSheet, 'local', 'camp', 0, 0);
assert.equal(bard.equipment.offHand?.itemId, 'shield');
assert.ok(!bard.equipment.mainHand);
assert.ok(!bard.inventory.some(item => item.itemId === 'rapier'));
for (const equipped of [true, false]) {
  if (!equipped) delete bard.equipment.offHand;
  const bardFigure = engine.buildCreature(bard);
  assert.ok(bardFigure.root.getObjectByName('Guitarra_Solar'));
  assert.equal(!!bardFigure.root.getObjectByName('Escudo_Solar'), equipped);
  bardFigure.dispose();
}
console.log('Bardo solar com guitarra fixa e escudo removível OK');

const elfSheet = engine.PREMADE_SHEETS.find(s => s.id === 'pronto-03-elfa-solar');
const elf = engine.sheetToCreature(elfSheet, 'local', 'camp', 0, 0);
assert.equal(elf.equipment.mainHand?.itemId, 'quarterstaff');
assert.equal(elf.equipment.offHand?.itemId, 'shield');
assert.ok(elf.inventory.some(item => item.itemId === 'mace'));
for (const equipped of [true, false]) {
  if (!equipped) delete elf.equipment.mainHand;
  const fig = engine.buildCreature(elf);
  assert.ok(fig.elbows[0].getObjectByName('Escudo_Solar'));
  assert.equal(!!fig.hands[1].getObjectByName('Cajado_Solar'), equipped);
  assert.ok(!fig.root.getObjectByName('Guitarra_Solar'));
  if (equipped) {
    const view = { fig, pos: new engine.Vector3(), queue: [], facing: 0, flash: 0, shake: 0, lunge: 0,
      motion: { weight: 0, phase: 0, travel: 0, seed: 0, lean: 0 } };
    engine.animateViews(new Map([['elf', view]]), 1 / 60, 0);
    const top = fig.tip.getWorldPosition(new engine.Vector3());
    const hand = fig.grip.getWorldPosition(new engine.Vector3());
    assert.ok(top.y > hand.y + 0.3 && Math.abs(top.z - hand.z) < 0.025);
  }
  fig.dispose();
}
console.log('Elfa solar com cajado separado e escudo compartilhado OK');

// Regras da mesa: alcance só o da ficha e alvo à vista; quem é atacado entra no combate;
// salvaguardas contra a morte; magia de ataque que erra não gasta o espaço.
{
  const rng = crypto.getRandomValues;
  const fixed = (v) => { crypto.getRandomValues = (a) => { a.fill(v); return a; }; };
  try {
    for (const wasm of [undefined, instance]) {
      connect(wasm);
      const tag = wasm ? 'rust' : 'ts';
      // alcance da arma: 4 casas (6 m), alvo a 6 casas
      let { s, a, t } = arena();
      a.stat.attacks[0].reach = 20;
      let r = applyIntent(s, { t: 'attack', id: a.id, target: t.id, weapon: 0 }, dm);
      assert.match(r.error ?? '', /fora do alcance/, tag);
      // visão clara de 6 m: o arco alcança, mas o alvo está longe demais para ver
      ({ s, a, t } = arena());
      a.senses = { sight: 20 };
      r = applyIntent(s, { t: 'attack', id: a.id, target: t.id, weapon: 0 }, dm);
      assert.match(r.error ?? '', /visão clara/, tag);
      r = applyIntent(s, { t: 'cast', id: a.id, targets: [t.id], spell: 'guiding_bolt', level: 1 }, dm);
      assert.match(r.error ?? '', /visão clara/, tag);
      // atacado fora do combate entra na ordem (e quem atacou também)
      ({ s, a, t } = arena());
      const other = Object.values(s.creatures).find((c) => c.id !== a.id && c.id !== t.id);
      s.combat = { round: 1, turn: 0, order: [{ creatureId: other.id, initiative: 10, roll: 10 }], movedSquares: 0, actionUsed: false, bonusUsed: false };
      t.hp = t.maxHp = 500;
      r = applyIntent(s, { t: 'attack', id: a.id, target: t.id, weapon: 0 }, dm);
      assert.ok(r.ok, tag + ' ' + r.error);
      const ids = s.combat.order.map((o) => o.creatureId);
      assert.ok(ids.includes(t.id) && ids.includes(a.id), tag + ' entra no combate');
      // magia de ataque que erra (d20 = 1) não gasta o espaço; acertando (20), gasta
      ({ s, a, t } = arena());
      fixed(0);
      r = applyIntent(s, { t: 'cast', id: a.id, targets: [t.id], spell: 'guiding_bolt', level: 1 }, dm);
      assert.ok(r.ok, tag + ' ' + r.error);
      assert.equal(a.spellcasting.used[0], 0, tag + ' errou: espaço fica');
      fixed(19);
      r = applyIntent(s, { t: 'cast', id: a.id, targets: [t.id], spell: 'guiding_bolt', level: 1 }, dm);
      assert.equal(a.spellcasting.used[0], 1, tag + ' acertou: espaço gasto');
      crypto.getRandomValues = rng;
      // salvaguardas contra a morte: cai com 0 PV, rola no turno; dano caído conta falha
      ({ s, a, t } = arena());
      a.kind = 'pc'; a.hp = 3; a.maxHp = 20; t.stat.attacks = [{ kind: 'melee', name: 'Golpe', reach: 5, toHit: 30, damage: '1d4+3', damageType: 'contundente' }];
      t.x = 2;
      s.combat = { round: 1, turn: 0, order: [{ creatureId: t.id, initiative: 20, roll: 20 }, { creatureId: a.id, initiative: 5, roll: 5 }], movedSquares: 0, actionUsed: false, bonusUsed: false };
      fixed(9); // d20 = 10: acerta (+30) sem crítico
      r = applyIntent(s, { t: 'attack', id: t.id, target: a.id, weapon: 0 }, dm);
      assert.ok(r.ok && a.hp === 0 && !a.dead && a.conditions.includes('inconsciente'), tag + ' caiu ' + JSON.stringify([r.error, a.hp, a.dead, a.conditions, s.log.slice(-3).map(l => l.text)]));
      assert.deepEqual(a.deathSaves, { ok: 0, fail: 0 }, tag);
      fixed(14); // d20 = 15: sucesso
      r = applyIntent(s, { t: 'dm.nextTurn' }, dm);
      assert.equal(a.deathSaves.ok, 1, tag + ' sucesso');
      assert.ok(r.events.some((e) => e.label === 'Salvaguarda contra a morte'), tag);
      assert.equal(s.combat.order[s.combat.turn].creatureId, t.id, tag + ' a vez volta');
      fixed(9);
      r = applyIntent(s, { t: 'attack', id: t.id, target: a.id, weapon: 0 }, dm);
      assert.ok(r.ok, tag + ' ' + r.error);
      assert.ok(a.deathSaves.fail >= 1, tag + ' falha por dano');
      fixed(0); // d20 = 1: duas falhas
      applyIntent(s, { t: 'dm.nextTurn' }, dm);
      assert.ok(a.dead, tag + ' três falhas');
      assert.ok(!s.combat || !s.combat.order.some((o) => o.creatureId === a.id), tag);
      // 20 natural levanta com 1 PV e joga o turno
      ({ s, a, t } = arena());
      Object.assign(a, { kind: 'pc', hp: 0, conditions: ['inconsciente'], deathSaves: { ok: 0, fail: 1 } });
      s.combat = { round: 1, turn: 0, order: [{ creatureId: t.id, initiative: 20, roll: 20 }, { creatureId: a.id, initiative: 5, roll: 5 }], movedSquares: 0, actionUsed: false, bonusUsed: false };
      fixed(19);
      applyIntent(s, { t: 'dm.nextTurn' }, dm);
      assert.equal(a.hp, 1, tag);
      assert.equal(s.combat.order[s.combat.turn].creatureId, a.id, tag + ' joga o turno');
      crypto.getRandomValues = rng;
    }
  } finally { crypto.getRandomValues = rng; }
  console.log('Alcance e visão à distância, entrada no combate, salvaguardas contra a morte e espaço de magia ao errar OK');
}

// Regressões da revisão: alvo em outra cena, baú fechado/trancado, corpo proibido, /rs e /r, projeção por jogador.
{
  for (const wasm of [undefined, instance]) {
    connect(wasm);
    const tag = wasm ? 'rust' : 'ts';
    const player = { isDm: false, playerKey: 'pc' };
    // ataque e furto em quem está em outra cena (mesmas coordenadas)
    let { s, a, t } = arena();
    t.x = a.x + 1; t.y = a.y; t.sceneId = 'templo';
    let r = applyIntent(s, { t: 'attack', id: a.id, target: t.id, weapon: 0 }, dm);
    assert.match(r.error ?? '', /não está neste lugar/, tag + ' ataque');
    r = applyIntent(s, { t: 'steal', id: a.id, target: t.id, itemUid: 'random' }, dm);
    assert.match(r.error ?? '', /não está neste lugar/, tag + ' furto');
    // baú: outra cena, fechado, trancado; corpo com saque proibido
    ({ s, a } = arena());
    const chest = { id: 'bau', name: 'Baú', kind: 'chest', sceneId: a.sceneId, x: a.x + 1, y: a.y, rot: 0, items: [], gold: 10, open: false, locked: false };
    s.containers = { bau: chest };
    r = applyIntent(s, { t: 'takeFromContainer', id: a.id, container: 'bau', itemUid: 'all' }, player);
    assert.match(r.error ?? '', /Abra primeiro/, tag + ' fechado');
    chest.locked = true;
    a.inventory = a.inventory.filter((i) => i.itemId !== 'key_rusty' && i.itemId !== 'thieves_tools');
    r = applyIntent(s, { t: 'takeFromContainer', id: a.id, container: 'bau', itemUid: 'all' }, player);
    assert.match(r.error ?? '', /trancado/, tag + ' trancado');
    r = applyIntent(s, { t: 'openContainer', id: a.id, container: 'bau' }, player);
    assert.match(r.error ?? '', /trancado/, tag + ' abrir trancado');
    chest.locked = false; chest.sceneId = 'templo';
    r = applyIntent(s, { t: 'openContainer', id: a.id, container: 'bau' }, player);
    assert.match(r.error ?? '', /nada aqui/, tag + ' outra cena');
    chest.sceneId = a.sceneId;
    // o mestre põe qualquer item direto no baú, mesmo fechado
    r = applyIntent(s, { t: 'dm.addItemToContainer', container: 'bau', itemId: 'ruby', qty: 1 }, dm);
    assert.ok(r.ok && chest.items.length === 1, tag + ' mestre guarda');
    r = applyIntent(s, { t: 'openContainer', id: a.id, container: 'bau' }, player);
    assert.ok(r.ok, tag + ' ' + r.error);
    r = applyIntent(s, { t: 'takeFromContainer', id: a.id, container: 'bau', itemUid: 'all' }, player);
    assert.ok(r.ok && chest.gold === 0, tag + ' ' + r.error);
    ({ s, a, t } = arena());
    Object.assign(t, { x: a.x + 1, y: a.y, dead: true, hp: 0 });
    s.rules.corpsesLootable = false;
    r = applyIntent(s, { t: 'takeFromContainer', id: a.id, container: t.id, itemUid: 'gold' }, player);
    assert.match(r.error ?? '', /saquear/, tag + ' corpo proibido');
    // /r: tamanho e termos
    r = applyIntent(s, { t: 'roll', expr: '1'.repeat(201) }, player);
    assert.ok(!r.ok, tag + ' longa');
    r = applyIntent(s, { t: 'roll', expr: '+1'.repeat(40) }, player);
    assert.ok(!r.ok, tag + ' termos');
    assert.ok(Number.isFinite(engine.roll('1d0').total), tag + ' 1d0');
    // /rs: o registro de outro jogador chega sem o texto
    ({ s } = arena());
    r = applyIntent(s, { t: 'roll', expr: '1d20', secret: true }, player);
    assert.ok(r.ok, tag);
    const secret = s.log.at(-1);
    assert.equal(secret.to, 'dm');
    const view = engine.visibleStateFor(s, 'outro');
    assert.equal(view.log.length, s.log.length);
    assert.equal(view.log.at(-1).text, '', tag + ' /rs');
    assert.deepEqual(view.decisions, []);
  }
  // projeção: monstros sem bloco nem PV exatos; chaves alheias mascaradas; baú fechado vazio
  const { s, a, t } = arena();
  a.ownerKey = 'chave-secreta';
  s.players = { 'chave-secreta': { key: 'chave-secreta', name: 'Ana', online: true }, eu: { key: 'eu', name: 'Eu', online: true } };
  s.containers = { bau: { id: 'bau', name: 'Baú', kind: 'chest', sceneId: a.sceneId, x: 0, y: 0, rot: 0, items: [{ uid: 'i', itemId: 'ruby', qty: 1 }], gold: 9, open: false } };
  Object.assign(t, { hp: 7, maxHp: 20, atWill: ['magia-oculta'], freeSpells: { 'magia-oculta': 1 }, used: { 'magia-oculta': 1 }, form: { spell: 'polymorph', name: 'Ovelha', saved: { notes: 'magia-oculta' } } });
  const v = engine.visibleStateFor(s, 'eu');
  assert.ok(!JSON.stringify(v).includes('chave-secreta'), 'chave alheia');
  assert.ok(!JSON.stringify(v).includes('magia-oculta') && v.creatures[t.id].form, 'segredos do monstro');
  assert.ok(v.players.eu && v.creatures[a.id].ownerKey && v.creatures[a.id].ownerKey !== 'eu');
  assert.deepEqual([v.creatures[t.id].hp, v.creatures[t.id].maxHp], [50, 100]);
  assert.equal(v.creatures[t.id].stat?.attacks.length ?? 0, 0);
  assert.deepEqual([v.containers.bau.items, v.containers.bau.gold], [[], 0]);
  console.log('Outra cena, baú fechado ou trancado, corpo proibido, /r, /rs e projeção por jogador OK');
}

{
  // Movimento: fora de combate anda à vontade se liberado; "liberar todos" inclui quem o jogador comanda
  const g = engine.newDemoCampaign('Movimento livre');
  const sc = g.scenes[g.activeSceneId];
  const pc = engine.sheetToCreature(engine.PREMADE_SHEETS[0], 'p1', sc.id, 3, 17);
  pc.id = 'pc-livre'; g.creatures[pc.id] = pc;
  const pet = { ...structuredClone(pc), id: 'pet-livre', kind: 'npc', x: 3, y: 18 };
  g.creatures[pet.id] = pet;
  const p1 = { isDm: false, playerKey: 'p1' };
  assert.equal(applyIntent(g, { t: 'move', id: pc.id, x: 3, y: 19 }, p1).ok, false);
  assert.ok(applyIntent(g, { t: 'dm.setCanMoveAll', allowed: true }, dm).ok);
  assert.ok(applyIntent(g, { t: 'move', id: pc.id, x: 20, y: 17 }, p1).ok);
  assert.deepEqual([pc.x, pc.y], [20, 17]);
  const rp = applyIntent(g, { t: 'move', id: pet.id, x: 4, y: 19 }, p1); assert.ok(rp.ok, rp.error);
  assert.ok(applyIntent(g, { t: 'dm.setCanMoveAll', allowed: false }, dm).ok);
  assert.equal(applyIntent(g, { t: 'move', id: pet.id, x: 5, y: 19 }, p1).ok, false);
  console.log('Movimento livre fora de combate e "liberar todos" com companheiros OK');
}

// Segunda revisão: concentração só troca se a magia de ataque acertar; salvaguardas somem ao curar;
// todos caídos e estáveis não anunciam a vez; Controlar Mortos-Vivos em alvo morto ou longe; cena inválida.
{
  const rng = crypto.getRandomValues;
  const fixed = (v) => { crypto.getRandomValues = (a) => { a.fill(v); return a; }; };
  try {
    for (const wasm of [undefined, instance]) {
      connect(wasm);
      const tag = wasm ? 'rust' : 'ts';
      // Raio de Bruxa que erra: Bênção continua
      let { s, a, t } = arena();
      t.x = a.x + 3;
      a.spellcasting.spells.push('witch_bolt');
      a.concentration = 'bless';
      fixed(0);
      let r = applyIntent(s, { t: 'cast', id: a.id, targets: [t.id], spell: 'witch_bolt', level: 1 }, dm);
      assert.ok(r.ok, tag + ' ' + r.error);
      assert.equal(a.concentration, 'bless', tag + ' errou: concentração anterior fica');
      t.hp = t.maxHp = 500;
      fixed(19);
      r = applyIntent(s, { t: 'cast', id: a.id, targets: [t.id], spell: 'witch_bolt', level: 1 }, dm);
      assert.ok(r.ok, tag + ' ' + r.error);
      assert.equal(a.concentration, 'witch_bolt', tag + ' acertou: troca a concentração');
      crypto.getRandomValues = rng;
      // curar quem está caído limpa as salvaguardas contra a morte
      ({ s, a, t } = arena());
      Object.assign(a, { hp: 0, conditions: ['inconsciente'], deathSaves: { ok: 1, fail: 2 } });
      r = applyIntent(s, { t: 'dm.heal', id: a.id, amount: 5 }, dm);
      assert.ok(r.ok, tag);
      assert.ok(!('deathSaves' in a), tag + ' cura limpa');
      Object.assign(a, { hp: 0, conditions: ['inconsciente'], deathSaves: { ok: 2, fail: 0 } });
      r = applyIntent(s, { t: 'dm.rest', ids: [a.id], kind: 'long' }, dm);
      assert.ok(r.ok, tag + ' ' + r.error);
      assert.ok(!('deathSaves' in a), tag + ' descanso limpa');
      // todos caídos e estáveis: a vez não é anunciada como se alguém pudesse agir
      ({ s, a, t } = arena());
      const down = { hp: 0, conditions: ['inconsciente'], deathSaves: { ok: 3, fail: 0, stable: true } };
      Object.assign(a, structuredClone(down)); Object.assign(t, structuredClone(down));
      s.combat = { round: 1, turn: 0, order: [{ creatureId: a.id, initiative: 10, roll: 10 }, { creatureId: t.id, initiative: 5, roll: 5 }], movedSquares: 0, actionUsed: false, bonusUsed: false };
      r = applyIntent(s, { t: 'dm.nextTurn' }, dm);
      assert.ok(r.ok, tag + ' ' + r.error);
      assert.ok(!r.events.some((e) => e.k === 'turn'), tag + ' sem anúncio de vez');
      assert.ok(s.log.some((l) => /Ninguém na iniciativa pode agir/.test(l.text)), tag + ' aviso ao mestre');
      // Controlar Mortos-Vivos: alvo destruído ou em outra cena
      ({ s, a, t } = arena());
      a.classes = [{ id: 'paladin', sub: 'oathbreaker', level: 3 }];
      t.x = a.x + 1; t.dead = true;
      r = applyIntent(s, { t: 'act', id: a.id, act: 'control', target: t.id }, dm);
      assert.match(r.error ?? '', /destruído/, tag + ' controle morto');
      t.dead = false; t.sceneId = 'templo';
      r = applyIntent(s, { t: 'act', id: a.id, act: 'control', target: t.id }, dm);
      assert.match(r.error ?? '', /Escolha um morto-vivo/, tag + ' controle outra cena');
      // Poupar os Moribundos estabiliza: para de rolar salvaguardas
      ({ s, a, t } = arena());
      const ally = Object.values(s.creatures).find((o) => o.id !== a.id && o.id !== t.id);
      Object.assign(ally, { x: a.x + 1, y: a.y, hp: 0, conditions: ['inconsciente'], deathSaves: { ok: 0, fail: 2 } });
      a.spellcasting.cantrips = ['spare_the_dying'];
      r = applyIntent(s, { t: 'cast', id: a.id, targets: [ally.id], spell: 'spare_the_dying' }, dm);
      assert.ok(r.ok, tag + ' ' + r.error);
      assert.equal(ally.deathSaves?.stable, true, tag + ' estabilizado');
      // cena nova com ambiente inválido
      r = applyIntent(s, { t: 'dm.newScene', name: 'X', w: 10, h: 10, base: 'g', ambient: 'meio-dia' }, dm);
      assert.equal(r.ok, false, tag + ' ambiente inválido');
    }
  } finally { crypto.getRandomValues = rng; }
  console.log('Concentração ao errar, salvaguardas ao curar, todos estáveis, controle em alvo inválido e cena inválida OK');
}

{
  // O .wasm compilado precisa ter toda função obrigatória que a ponte declara em core.ts
  // (as opcionais, com "?", têm caminho em TS quando faltam).
  const src = await readFile('src/rust/core.ts', 'utf8');
  const body = src.slice(src.indexOf('{', src.indexOf('interface')), src.indexOf('\n}', src.indexOf('interface')));
  const required = [...body.matchAll(/^\s{2}([a-z_0-9]+)\(/gm)].map((m) => m[1]);
  assert.ok(required.length > 50, required.length + ' funções');
  const missing = required.filter((name) => typeof instance.exports[name] !== 'function');
  assert.deepEqual(missing, [], 'faltam no .wasm: ' + missing.join(', '));
  console.log('Núcleo Rust exporta as', required.length, 'funções obrigatórias da ponte OK');
}

{
  // Modelos dos itens de mão: a lista do pedido bate com o catálogo e todo GLB entregue serve.
  const { ITEMS } = engine;
  for (const x of ITEMS3D) assert.equal(ITEMS[x.id]?.name, x.nome, 'modelos3d/itens.json: ' + x.id);
  const { lines, errors, missing } = checkAll();
  assert.deepEqual(errors, [], 'modelos em src/assets/armas3d');
  // toda arma diz o formato: sem ele, besta e alabarda apareceriam como espada na mão
  const bare = Object.values(ITEMS).filter((d) => d.type === 'weapon' && !d.look?.shape).map((d) => d.id);
  assert.deepEqual(bare, [], 'armas sem look.shape');
  console.log('Modelos dos itens de mão:', lines.length, 'prontos e', missing.length, 'faltando; catálogo com formato em todas as armas OK');
}
