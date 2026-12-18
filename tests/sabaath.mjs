import assert from 'node:assert/strict';
import { engine, instance } from './runtime.mjs';

// O carregador usa URLs embutidas pelo Vite. O teste só precisa da geometria e do esqueleto.
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
globalThis.ProgressEvent ??= class extends Event {};
engine.connect(instance);
await engine.loadCharacterModels();
const c = {
  look: { model: '06-lord-black-sabaath', scale: 1 },
  equipment: { mainHand: { itemId: 'colossal_sword' } },
};
for (const inCombat of [false, true]) {
  const fig = engine.buildCreature(structuredClone(c));
  assert.ok(fig.twoHandedWeapon);
  assert.deepEqual(fig.gauntlets.map(b => b.name), ['HandL', 'HandR']);
  const view = {
    fig, inCombat, pos: new engine.Vector3(), queue: [], facing: 0, flash: 0, shake: 0, lunge: 0,
    motion: { weight: 0, phase: 0, seed: 0, lean: 0 },
  };
  engine.animateViews(new Map([['sabaath', view]]), 1 / 60, 1);
  fig.root.updateMatrixWorld(true);
  for (const [i, knee] of fig.knees.entries()) {
    if (inCombat) assert.ok(knee.rotation.x > 0.2 && knee.rotation.x < 0.4);
    else assert.ok(Math.abs(knee.rotation.x) < 1e-6);
    assert.ok(Math.abs(fig.legs[i].rotation.x + knee.rotation.x) < 1e-6);
    const height = (fig.legs[i].position.y + knee.position.y) * fig.body.scale.y;
    assert.ok(Math.abs(knee.getWorldPosition(new engine.Vector3()).y - height) < 1e-5);
  }
  const right = fig.gauntlets[1].getWorldPosition(new engine.Vector3());
  const left = fig.gauntlets[0].getWorldPosition(new engine.Vector3());
  if (inCombat) {
    const support = fig.twoHandedWeapon.localToWorld(new engine.Vector3(0, -0.092, 0));
    assert.ok(left.distanceTo(support) < 0.001);
    for (const facing of [0, Math.PI / 2, -Math.PI / 3]) {
      fig.root.rotation.y = view.facing = facing;
      engine.animateViews(new Map([['sabaath', view]]), 1 / 60, 1);
      fig.root.updateMatrixWorld(true);
      const local = point => fig.root.worldToLocal(point.getWorldPosition(new engine.Vector3()));
      const grip = local(fig.grip);
      const tip = local(fig.tip);
      assert.ok(Math.abs(grip.x) < 0.01 && Math.abs(tip.x) < 0.01);
      assert.ok(tip.z > grip.z && tip.y > grip.y);
    }
  } else {
    assert.ok(right.y > 1.1 && left.y < 0.7);
  }
  fig.dispose();
}
console.log('Montagem de Sabaath equipado e poses de descanso e combate OK');
