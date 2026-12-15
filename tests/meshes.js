import * as THREE from 'three';
import { loadModels } from '../src/render/models';
import { buildCreature, buildProp } from '../src/render/builders';
import { newDemoCampaign } from '../src/game/demo';

// Leitura das malhas já usadas na mesa. Nenhum renderizador Three.js é criado.
export async function meshes() {
  await new Promise(resolve => loadModels(resolve));
  const vertices = [];
  const point = new THREE.Vector3(), normal = new THREE.Vector3();
  const add = (root, x, z, angle) => {
    root.position.set(x, 0, z);
    root.rotation.y = angle;
    root.updateMatrixWorld(true);
    root.traverseVisible(node => {
      if (!node.isMesh) return;
      const g = node.geometry, p = g.attributes.position;
      const m = Array.isArray(node.material) ? node.material[0] : node.material;
      if (!p || !g.attributes.normal || !m?.color || m.opacity < 0.7) return;
      const n = new THREE.Matrix3().getNormalMatrix(node.matrixWorld);
      const color = m.color.clone();
      if (m.emissive) color.add(m.emissive.clone().multiplyScalar(m.emissiveIntensity ?? 1));
      const tint = new THREE.Color();
      for (let j=0; j<(g.index?.count ?? p.count); j++) {
        const i = g.index ? g.index.getX(j) : j;
        point.fromBufferAttribute(p, i).applyMatrix4(node.matrixWorld);
        normal.fromBufferAttribute(g.attributes.normal, i).applyNormalMatrix(n);
        tint.copy(color);
        if (g.attributes.color) tint.multiply(new THREE.Color().fromBufferAttribute(g.attributes.color, i));
        vertices.push(point.x, point.y, point.z, normal.x, normal.y, normal.z, tint.r, tint.g, tint.b);
      }
    });
  };
  const campaign = newDemoCampaign();
  const actors = Object.values(campaign.creatures);
  add(buildCreature(actors[0]).root, -0.5, 0.5, 0.35);
  add(buildCreature(actors[5]).root, 1.5, -0.5, -0.8);
  add(buildCreature(actors[4]).root, -1.5, -1.5, 1.0);
  for (const [x,z,kind,scale] of [[1.5,1.5,'brazier',1],[-3.5,-2.5,'cypress',1.2],[3.5,-2.5,'tree',1],[-3.5,0.5,'rock',0.7],[0.5,-3.5,'cypress',1]]) {
    const b = buildProp({kind,x,y:z,id:kind,scale,rot:0},'night');
    add(b.obj,x,z,0);
  }
  return new Float32Array(vertices);
}
