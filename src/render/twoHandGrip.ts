import { Euler, Quaternion, Vector3 } from 'three';
import type { Figure } from './builders';

const axis = new Vector3(0, 1, 0);
const gripSpacing = 0.092;
const guardPosition = new Vector3(-0.09, 0.75, 0.28);
const guardAngle = new Quaternion().setFromEuler(new Euler(0.30, -0.16, 0.86));
const supportPalm = new Quaternion().setFromEuler(new Euler(-0.50, 0, 0.32));

/** Mantém os dois pulsos em pontos do mesmo cabo, inclusive durante o golpe do Rust. */
export function holdColossalSword(fig: Figure, striking: boolean) {
  const sword = fig.twoHandedWeapon;
  if (!sword || fig.hands.length < 2) return;
  fig.root.updateMatrixWorld(true);
  const bodyRotation = fig.body.getWorldQuaternion(new Quaternion()).invert();
  const orientation = striking
    ? sword.getWorldQuaternion(new Quaternion()).premultiply(bodyRotation)
    : guardAngle;
  const right = striking
    ? fig.body.worldToLocal(sword.getWorldPosition(new Vector3()))
    : guardPosition.clone();
  const leftOffset = axis.clone().applyQuaternion(orientation).multiplyScalar(-gripSpacing);
  const left = right.clone().add(leftOffset);
  const leftShoulder = fig.arms[0].position;
  const rightShoulder = fig.arms[1].position;
  const reach = (i: number) => (fig.elbows[i].position.length() + fig.hands[i].position.length()) * 0.985;
  // Os dois limites deslocam o montante inteiro, mantendo a distância entre as mãos.
  for (let pass = 0; pass < 8; pass++) {
    clampReach(left, leftShoulder, reach(0));
    right.copy(left).sub(leftOffset);
    clampReach(right, rightShoulder, reach(1));
    left.copy(right).add(leftOffset);
  }
  const swordMount = sword.quaternion.clone().invert();
  for (const [i, target] of [[0, left], [1, right]] as const) {
    const arm = fig.arms[i], elbow = fig.elbows[i], hand = fig.hands[i];
    const upper = elbow.position.length(), forearm = hand.position.length();
    const line = target.clone().sub(arm.position);
    const distance = Math.max(0.001, line.length());
    line.multiplyScalar(1 / distance);
    const along = (upper ** 2 + distance ** 2 - forearm ** 2) / (2 * distance);
    const pole = new Vector3(i ? -0.72 : 0.72, -1, -0.28);
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const bend = line.multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, upper ** 2 - along ** 2)));
    arm.quaternion.setFromUnitVectors(elbow.position.clone().normalize(), bend.clone().normalize());
    const forearmAim = target.clone().sub(arm.position).sub(bend)
      .applyQuaternion(arm.quaternion.clone().invert()).normalize();
    elbow.quaternion.setFromUnitVectors(hand.position.clone().normalize(), forearmAim);
    hand.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert().multiply(orientation)
      .multiply(i ? swordMount : supportPalm);
  }
}

function clampReach(target: Vector3, shoulder: Vector3, reach: number) {
  const delta = target.clone().sub(shoulder);
  if (delta.lengthSq() > reach * reach) target.copy(shoulder).add(delta.setLength(reach));
}
