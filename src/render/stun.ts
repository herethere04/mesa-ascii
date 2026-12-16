import * as THREE from 'three';
import { core, numbers } from '../rust/core';
import { glow } from './materials';

// Estrelinhas do atordoamento (crítico): giram sobre a cabeça de quem cambaleia. Posição, giro
// e tamanho vêm do Rust (`stun_stars` em strike.rs); aqui só um conjunto pequeno de malhas.

const PER = 5;
const POOL = 4 * PER;

function starGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.42 : 1;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false });
  g.translate(0, 0, -0.175);
  return g;
}

export class Stars {
  readonly group = new THREE.Group();
  private meshes: THREE.Mesh[] = [];
  private used = 0;

  constructor() {
    const geo = starGeometry();
    const mat = glow('#ffd65a');
    for (let i = 0; i < POOL; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      m.castShadow = m.receiveShadow = false;
      this.group.add(m);
      this.meshes.push(m);
    }
  }

  begin() { this.used = 0; }

  /** Uma roda de estrelas sobre a cabeça (`root` = pés da figura, `height` = altura). */
  place(root: THREE.Vector3, height: number, amount: number, t: number) {
    if (!core?.stun_stars || this.used + PER > POOL || amount <= 0.01) return;
    numbers(PER * 4);
    core.stun_stars(t, amount, PER);
    const b = numbers(PER * 4);
    for (let i = 0; i < PER; i++) {
      const m = this.meshes[this.used++];
      m.position.set(root.x + b[i * 4], root.y + height + 0.14 + b[i * 4 + 1], root.z + b[i * 4 + 2]);
      m.scale.setScalar(0.055 * b[i * 4 + 3]);
      m.rotation.set(0.3, t * 4 + i, 0);
      m.visible = true;
    }
  }

  end() { for (let i = this.used; i < POOL; i++) this.meshes[i].visible = false; }

  dispose() {
    this.meshes[0]?.geometry.dispose();
    (this.meshes[0]?.material as THREE.Material | undefined)?.dispose();
    this.group.clear();
    this.meshes.length = 0;
  }
}
