import * as THREE from 'three';
import { core, numbers } from '../rust/core';

// Impacto de tela ("game juice"): a decisão e o estado ficam no Rust (`rust/src/juice.rs`):
// tremor de câmera por trauma, pausa no golpe (hit-stop) e clarão curto.
// Aqui só a ponte: o Renderer chama juiceStep() uma vez por quadro e aplica o resultado.
// Sem o núcleo (?motor=ts) não há impacto de tela. Com prefers-reduced-motion, nem tremor nem pausa.

const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Tremor de câmera: soma trauma (0..1). */
export function shake(amount: number) { if (!reduced) core?.juice_shake(amount); }
/** Pausa no impacto por `ms` milissegundos. */
export function hitStop(ms: number) { if (!reduced) core?.juice_stop(ms); }
/** Clarão de tela curto (0..1). */
export function punch(amount: number) { core?.juice_punch(amount); }
/** Impacto de um acerto: o Rust escolhe tremor, pausa e clarão pelo dano e pelo crítico. */
export function hitJuice(amount: number, critical: boolean) {
  if (!core) return;
  if (reduced) { if (critical) core.juice_punch(0.5); return; }
  core.juice_hit(amount, critical);
}

const off = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const still = { scale: 1, offset: off, flash: 0 };

/** Avança um quadro (`delta` em segundos reais): escala do tempo da cena, deslocamento da câmera e clarão. */
export function juiceStep(delta: number, camera: THREE.Camera): { scale: number; offset: THREE.Vector3; flash: number } {
  off.set(0, 0, 0);
  if (!core) return still;
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  up.setFromMatrixColumn(camera.matrixWorld, 1);
  numbers(5);
  core.juice_step(delta, right.x, right.y, right.z, up.x, up.y, up.z);
  const b = numbers(5);
  off.set(b[1], b[2], b[3]);
  return { scale: b[0], offset: off, flash: b[4] };
}
