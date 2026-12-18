import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Figure } from './builders';

const axis = new Vector3(0, 1, 0);
const gripSpacing = 0.092;
const guardPosition = new Vector3(0, 0.764, 0.29);
const carryPosition = new Vector3(-0.271, 1.15, 0.081);

// O eixo Y percorre o cabo. X é a largura da lâmina, com o gume para cima.
function bladeAngle(y: Vector3) {
  y.normalize();
  const z = new Vector3().crossVectors(new Vector3(0, 1, 0), y).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z));
}
// Guarda alinhada ao eixo frontal local (+Z), com elevação de 17 graus.
const guardAngle = bladeAngle(new Vector3(0, 0.31, 1));
const carryAngle = bladeAngle(new Vector3(0.77, -0.19, -0.72));
const supportPalm = new Quaternion().setFromEuler(new Euler(-0.50, 0, 0.32));

/** Transporte no ombro direito e guarda de duas mãos durante a iniciativa e os golpes. */
export function holdColossalSword(fig: Figure, striking: boolean, inCombat = false, walking = 1) {
  const sword = fig.twoHandedWeapon;
  if (!sword || fig.hands.length < 2) return;
  const carry = !!fig.gauntlets && !inCombat && !striking;
  if (fig.gauntlets) {
    // Substitui a postura parada sem alterar a passada. As botas seguem a canela.
    const idle = 1 - walking;
    const bend = inCombat ? 0.30 * idle : 0;
    for (const leg of fig.legs) leg.rotation.x += 0.04 * idle - bend;
    for (const knee of fig.knees) knee.rotation.x += bend - 0.08 * idle;
    // Compensa a subida do joelho ao girar a coxa para manter a sola no chão.
    const { y, z } = fig.knees[0].position;
    fig.body.position.y = (y * (1 - Math.cos(bend)) - z * Math.sin(bend)) * fig.body.scale.y;
  }
  fig.root.updateMatrixWorld(true);
  const bodyRotation = fig.body.getWorldQuaternion(new Quaternion()).invert();
  const orientation = striking
    ? sword.getWorldQuaternion(new Quaternion()).premultiply(bodyRotation)
    : carry ? carryAngle : guardAngle;
  const right = striking
    ? fig.body.worldToLocal(sword.getWorldPosition(new Vector3()))
    : (carry ? carryPosition : guardPosition).clone();
  const leftOffset = axis.clone().applyQuaternion(orientation).multiplyScalar(-gripSpacing);
  const left = right.clone().add(leftOffset);
  const leftShoulder = fig.arms[0].position;
  const rightShoulder = fig.arms[1].position;
  const reach = (i: number) => (fig.elbows[i].position.length() + fig.hands[i].position.length()) * 0.985;
  // Os dois limites deslocam o montante inteiro, mantendo a distância entre as mãos.
  for (let pass = 0; !carry && pass < 10; pass++) {
    clampReach(left, leftShoulder, reach(0));
    right.copy(left).sub(leftOffset);
    clampReach(right, rightShoulder, reach(1));
    left.copy(right).add(leftOffset);
  }
  if (carry) left.set(0.19, 0.623, 0.084);
  const swordMount = sword.quaternion.clone().invert();
  for (const [i, target] of [[0, left], [1, right]] as const) {
    const arm = fig.arms[i], elbow = fig.elbows[i], hand = fig.hands[i];
    const upper = elbow.position.length(), forearm = hand.position.length();
    const line = target.clone().sub(arm.position);
    const distance = Math.max(0.001, line.length());
    line.multiplyScalar(1 / distance);
    const along = (upper ** 2 + distance ** 2 - forearm ** 2) / (2 * distance);
    const pole = carry && i ? new Vector3(-1, -1, 0.55) : new Vector3(i ? -0.72 : 0.72, -1, -0.28);
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const bend = line.multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, upper ** 2 - along ** 2)));
    arm.quaternion.setFromUnitVectors(elbow.position.clone().normalize(), bend.clone().normalize());
    const forearmAim = target.clone().sub(arm.position).sub(bend)
      .applyQuaternion(arm.quaternion.clone().invert()).normalize();
    elbow.quaternion.setFromUnitVectors(hand.position.clone().normalize(), forearmAim);
    hand.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert().multiply(orientation)
      .multiply(i ? swordMount : supportPalm);
    if (fig.gauntlets) {
      // O punho aponta ao cotovelo, com os dedos alinhados ao eixo do cabo.
      const z = carry && !i ? new Vector3(-1, 0, 0.18).normalize() : axis.clone().applyQuaternion(orientation);
      const x = bend.clone().add(arm.position).sub(target).multiplyScalar(i ? 1 : -1);
      x.addScaledVector(z, -x.dot(z)).normalize();
      const y = z.clone().cross(x);
      const palm = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
      fig.gauntlets[i].quaternion.copy(hand.quaternion).premultiply(elbow.quaternion)
        .premultiply(arm.quaternion).invert().multiply(palm);
    }
  }
}

function clampReach(target: Vector3, shoulder: Vector3, reach: number) {
  const delta = target.clone().sub(shoulder);
  if (delta.lengthSq() > reach * reach) target.copy(shoulder).add(delta.setLength(reach));
}
