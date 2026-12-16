import { engine, instance } from './runtime.mjs';
import { readFile } from 'node:fs/promises';
const { connect, reachable, visionGrid, lightGrid, applyIntent, rangedField } = engine;
const s = engine.newDemoCampaign();
const actor = Object.values(s.creatures)[0];
const dm = {isDm:true,playerKey:'dm'};
const targets = Object.values(s.creatures).filter(c=>c.sceneId === actor.sceneId);
const temple = Object.values(s.creatures).find(c=>c.sceneId==='templo');
const plain = structuredClone(s);
Object.assign(plain.scenes.clareira, { w:80, h:80, tiles:'g'.repeat(6400), props:[], ambient:'day' });
const combat = structuredClone(s);
combat.combat = { round:1, turn:0, order:targets.map(c=>({creatureId:c.id,initiative:10,roll:10})) };
const spells = Object.values(engine.SPELLS);
const jobs = [
  ['mapa 80x80', 4, () => reachable(plain,'clareira',40,40,9999,{...s.rules,diagonal:'5-10-5'}).cost[8]],
  ['caminho', 15, () => reachable(s,'clareira',11,7,9999,s.rules,actor.id).cost.reduce((a,b) => a + Number.isFinite(b),0)],
  ['visão', 30, () => visionGrid(s,actor)[0]],
  ['visão no templo', 30, () => visionGrid(s,temple)[0]],
  ['luz', 120, () => lightGrid(s,'clareira')[0]],
  ['alvos', 50, () => targets.map(rangedField(s,actor)).length],
  ['turno', 250, state => applyIntent(state,{t:'dm.nextTurn'},dm).events.length, 'advance_turn'],
  ['catálogo em memória', 20, () => {
    let count = 0;
    for (const sp of spells) {
      count += engine.spellRange(sp) + engine.maxTargets(sp, 9) + engine.targetMode(sp).length;
    }
    return count;
  }, 'spell_profile'],
];
const versions = [['ts',undefined],['rust',instance]];
if (process.argv[2]) versions.splice(1,0,['base',(await WebAssembly.instantiate(await readFile(process.argv[2]),{})).instance]);
// Duas rodadas para aquecimento e nove para a mediana. A ordem alterna
// entre os motores. A preparação do combate fica fora da janela medida.
for (const [label, loops, run, required] of jobs) {
  const supported = versions.filter(([,wasm]) => !required || !wasm || wasm.exports[required]);
  const times = Object.fromEntries(supported.map(([key]) => [key,[]]));
  for (let i=0; i<11; i++) {
    for (const [key, wasm] of (i%2 ? supported.toReversed() : supported)) {
      connect(wasm);
      const state = required === 'advance_turn' ? structuredClone(combat) : undefined;
      let sum = 0;
      const start = performance.now();
      for (let j=0; j<loops; j++) sum += run(state);
      const elapsed = performance.now() - start;
      if (!Number.isFinite(sum)) throw new Error('Resultado inválido em '+label);
      if (i>=2) times[key].push(1000 * elapsed / loops);
    }
  }
  console.log(label, ...Object.entries(times).map(([k,v]) => k+' '+v.sort((a,b)=>a-b)[4].toFixed(2)+' µs'));
}
