import type { Figure } from './builders';

// Guarda de quem segura arma, luz ou escudo: a mesma conta de `guard` em `rust/src/strike.rs`, usada na
// montagem da figura (retratos, primeiro quadro) e no caminho sem WASM.
const ELBOW = -1.05, SHIELD_ARM = -0.45, SHIELD_ELBOW = -0.9, SHIELD_TURN = -0.85, WRIST = 0.5;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Inclinação do escudo no antebraço que o deixa em pé quando o braço está em guarda. */
export const SHIELD_LEAN = -SHIELD_ARM - SHIELD_ELBOW;

export function guardPose(fig: Figure, lunge = 0, cast = 0) {
  const { right = 0, left = 0 } = fig.hold ?? {};
  if (fig.arms.length < 2 || !fig.hands[1]) return;
  const act = Math.max(Math.sin(Math.PI * Math.min(1, Math.max(0, lunge))), Math.min(1, cast * 4.5));
  if (right < 0) {
    const a = fig.arms[1].rotation, e = fig.elbows[1].rotation;
    a.x = mix(a.x * 0.35 + 0.1, a.x, act);
    e.x = mix(ELBOW + e.x * 0.25, e.x, act);
    fig.hands[1].rotation.x = Math.min(WRIST, Math.max(-WRIST, right - a.x - e.x)) * (1 - act);
  }
  if (left) {
    const shield = left > 0, k = act * 0.4;
    const a = fig.arms[0].rotation, e = fig.elbows[0].rotation;
    a.x = mix(a.x * 0.3 + (shield ? SHIELD_ARM : 0.1), a.x, k);
    e.x = mix((shield ? SHIELD_ELBOW : ELBOW) + e.x * 0.2, e.x, k);
    if (shield) a.y = mix(SHIELD_TURN, a.y, k);
  }
}
