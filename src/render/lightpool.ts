import * as THREE from 'three';

// O three.js monta os shaders para um número exato de luzes: uma tocha ou um personagem a mais
// recompilava todos os materiais iluminados e congelava o jogo por segundos. Aqui as luzes do jogo
// (tochas, luz carregada, clarões) são só dados (`visible = false`, o three as ignora) e um conjunto
// fixo de luzes copia, a cada quadro, as que mais importam para o que a câmera mostra.

// shortcut: no máximo 12 luzes pontuais por vez; acima disso ficam as mais próximas do foco.
// Rever se uma cena com mais de 12 tochas ou velas à vista mostrar luz acendendo e apagando ao mover a câmera.
export const LIGHT_SLOTS = 12;

export class LightPool {
  readonly group = new THREE.Group();
  private slots = Array.from({ length: LIGHT_SLOTS }, () => new THREE.PointLight('#fff', 0));
  private sources: THREE.PointLight[] = [];
  private near: { l: THREE.PointLight; d: number }[] = [];

  constructor() { this.group.add(...this.slots); }

  /** Relê as luzes da cena (depois de criar ou tirar objetos). */
  collect(scene: THREE.Object3D) {
    this.sources.length = 0;
    scene.traverse((o) => {
      if (!(o instanceof THREE.PointLight) || o.parent === this.group) return;
      o.visible = false;
      this.sources.push(o);
    });
  }

  update(focus: THREE.Vector3) {
    const near = this.near;
    near.length = 0;
    for (const l of this.sources) {
      if (!l.intensity) continue;
      l.updateWorldMatrix(true, false);
      const e = l.matrixWorld.elements;
      // distância do foco até a borda do alcance: a luz que não chega à tela perde a vez
      near.push({ l, d: Math.hypot(e[12] - focus.x, e[14] - focus.z) - l.distance });
    }
    if (near.length > LIGHT_SLOTS) near.sort((a, b) => a.d - b.d);
    this.slots.forEach((s, i) => {
      const l = near[i]?.l;
      s.intensity = l?.intensity ?? 0;
      if (!l) return;
      s.position.setFromMatrixPosition(l.matrixWorld);
      s.color.copy(l.color);
      s.distance = l.distance;
      s.decay = l.decay;
    });
  }
}
