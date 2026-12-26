import * as THREE from 'three';
import type { Town } from '../../rust/town';
import { MAT } from '../glyphs';
import { adopt, type GroundUniforms } from '../materials';
import { forestModel } from '../models';
import { woodModel } from './conifer';
import { roll } from './facade';
import { townU } from './material';

// As 13 mil árvores da mata: perto do foco, os modelos 3D do jogo; no resto, um retrato de cada espécie
// (fotografado dos próprios modelos em três alturas de câmera) sempre virado para quem olha. A mata
// inteira de longe é uma chamada de desenho só.

const KINDS = ['abeto', 'abeto2', 'seca', 'autumn', 'oak'] as const;
const SIZE = [8.2, 6.8, 5.4, 5.6, 6.2];
const model = (name: string) => woodModel(name) ?? forestModel(name);
/** Altura do modelo dentro do retrato e alturas da câmera. */
const ANGLES = [0.12, 0.62, 1.15];
const CELL = 192;
/** Quantas árvores ficam em 3D ao mesmo tempo. */
const NEAR = 100;

interface Tree { x: number; z: number; s: number; k: number; r: number; /** quanto a árvore está enterrada: da moita só sai a copa */ y: number }
/** Moita, nos objetos da cidade. */
export const BUSH = 62;

/** Abre a folhagem que fica entre a câmera e quem se acompanha. */
const OPEN = /* glsl */ `if (uFocus.w > 0.) { vec3 ax = uFocus.xyz - cameraPosition, d = vWPos - cameraPosition; float L = length(ax); ax /= L; float t = dot(d, ax), q = length(d - ax * t) / (uFocus.w * max(.35, t / L));
            if (t < L - .4 && q < 1. && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) > smoothstep(.62, 1., q)) discard; }`;
/** Cópia do material da árvore com o vão da câmera e folhas iluminadas por igual dos dois lados. */
const copies = new Map<THREE.Material, THREE.Material>();
function openable(src: THREE.MeshStandardMaterial) {
  let m = copies.get(src) as THREE.MeshStandardMaterial | undefined;
  if (m) return m;
  const id = (src.userData.matId as number) ?? MAT.foliage, leaf = src.alphaTest > 0 || src.side === THREE.DoubleSide;
  m = adopt(src.clone(), id);
  const inner = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    inner(sh, r);
    sh.uniforms.uFocus = townU.uFocus;
    const own = /varying vec3 vWPos/.test(sh.fragmentShader);
    if (!own) sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vWPos;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform vec4 uFocus; ${own ? '' : 'varying vec3 vWPos;'}\nvoid main() {\n${OPEN}`);
    if (leaf) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => `mata-3d-${leaf}`;
  copies.set(src, m);
  return m;
}

const HEAD = /* glsl */ `
  attribute vec4 aTree; attribute vec2 aRnd; uniform vec4 uNear; varying vec2 vCell; varying vec3 vWPos, vBall; varying float vRnd; flat varying vec2 vRow;`;
const BODY = /* glsl */ `
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), back = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  float s = aTree.z, sp = aTree.w, el = asin(clamp(back.y, 0., 1.));
  // o retrato mais próximo da altura da câmera e o quanto do seguinte entra
  float row = el < .37 ? 0. : el < .88 ? 1. : 2.;
  vec2 q = position.xy * (aRnd.x > .5 ? vec2(-1., 1.) : vec2(1.));
  vCell = vec2((sp + q.x * .5 + .5) / ${KINDS.length}., (row + position.y * .5 + .5) / 3.);
  vRow = vec2(sp, row); vRnd = aRnd.x;
  // cartão de lado .57 em volta do meio da árvore
  vec3 transformed = vec3(aTree.x, s * .5 + aRnd.y, aTree.y) + (right * position.x + up * position.y) * s * .57;
  vBall = right * position.x + up * position.y + back * .55;
  vWPos = transformed;
  if (distance(aTree.xy, uNear.xy) * (aRnd.y < 0. ? 1.8 : 1.) < uNear.z) transformed = vec3(0., -1e4, 0.);`;

export class Forest {
  readonly group = new THREE.Group();
  private trees: Tree[] = [];
  private uNear = { value: new THREE.Vector4(0, 0, 0, 0) };
  private atlas: THREE.WebGLRenderTarget | null = null;
  private near: { mesh: THREE.InstancedMesh; kind: number; local: THREE.Matrix4 }[] = [];
  private at = new THREE.Vector2(1e9, 0);
  private grid = new Map<number, Tree[]>();
  private card: THREE.InstancedBufferGeometry | null = null;

  constructor(town: Town) {
    const t = town;
    for (let y = 0; y < t.groundH; y++) for (let x = 0; x < t.w; x++) if (t.tiles[y * t.w + x] === 't') this.plant(x + 0.5, y + 0.5, t);
    // moitas: a copa das mesmas árvores, pequena e rente ao chão
    for (const it of t.items) if (it.kind === BUSH) { const a = roll(it.x + 31, it.y + 57), b = roll(it.x + 91, it.y + 23), s = 1.5 + b * 1.5; this.add({ x: it.x + 0.25 + a * 0.5, z: it.y + 0.25 + b * 0.5, s, k: a < 0.24 ? 1 : a < 0.32 ? 3 : 4, r: roll(it.x, it.y + 7), y: -s * (a < 0.24 ? 0.08 : a < 0.32 ? 0.5 : 0.42) }); }
    // a mata continua um pouco além da borda do mapa
    for (let y = -44; y < t.groundH + 44; y += 3) for (let x = -44; x < t.w + 44; x += 3) if (x < -1 || y < -1 || x > t.w || y > t.groundH) { const e = Math.max(-x, x - t.w, -y, y - t.groundH); if (roll(x + 100, y + 100) < 0.75 - e * 0.004) this.plant(x + roll(x + 60, y + 61) * 2.4, y + roll(x + 62, y + 63) * 2.4, t); }
  }
  private plant(x: number, z: number, t: Town) {
    const i = Math.floor(x), j = Math.floor(z), a = roll(i + 200, j + 211), b = roll(i + 340, j + 317);
    let n = 0;
    for (const [p, q] of [[-3, 0], [3, 0], [0, 3], [0, -3], [2, 2], [-2, -2], [2, -2], [-2, 2]]) for (const [e, f] of [[0, 0], [1, 0], [0, 1]]) if (t.tiles[(j + q + f) * t.w + i + p + e] === 't') n++;
    const wood = n >= 2 || i < 0 || j < 0 || i >= t.w || j >= t.groundH;
    const k = wood ? (a < 0.46 ? 0 : a < 0.78 ? 1 : a < 0.84 ? 2 : a < 0.9 ? 3 : 4) : (a < 0.1 ? 1 : a < 0.24 ? 2 : a < 0.6 ? 3 : 4);
    const tree = { x: x + (b - 0.5) * 0.4, z: z + (roll(i + 71, j + 77) - 0.5) * 0.4, s: SIZE[k] * (wood ? 0.72 + b * 0.5 : 0.62 + b * 0.25), k, r: roll(i + 13, j + 517), y: 0 };
    this.add(tree);
  }
  private add(tree: Tree) {
    const { x, z } = tree;
    this.trees.push(tree);
    const key = Math.floor(x / 16) * 1000 + Math.floor(z / 16), c = this.grid.get(key);
    if (c) c.push(tree); else this.grid.set(key, [tree]);
  }

  /** Fotografa as espécies (os modelos já carregaram) e monta a mata. */
  build(gl: THREE.WebGLRenderer, ground: GroundUniforms) {
    if (this.card || KINDS.some((k) => !model(k))) return;
    this.atlas = new THREE.WebGLRenderTarget(CELL * KINDS.length, CELL * 3, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.bake(gl);
    const n = this.trees.length, a = new Float32Array(n * 4), r = new Float32Array(n * 2), g = this.card = new THREE.InstancedBufferGeometry();
    this.trees.forEach((t, i) => { a.set([t.x, t.z, t.s, t.k], i * 4); r.set([t.r, t.y], i * 2); });
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aTree', new THREE.InstancedBufferAttribute(a, 4));
    g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(r, 2));
    g.instanceCount = n;
    const map = { value: this.atlas.texture }, uni = { uNear: this.uNear, tAtlas: map, uFocus: townU.uFocus, uWet: ground.uWet };
    const main = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
    main.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader.replace('void main() {', `${HEAD}\nvoid main() {`).replace('#include <begin_vertex>', BODY);
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', `layout(location = 1) out highp vec4 gInfo; uniform sampler2D tAtlas; uniform vec4 uFocus; uniform float uWet; varying vec2 vCell; varying vec3 vWPos, vBall; varying float vRnd; flat varying vec2 vRow;
          vec4 leaf(vec2 c) { vec4 t = texture(tAtlas, c); return vec4(t.rgb * t.rgb, t.a); }
          void main() {
          ${OPEN}`)
        .replace('#include <color_fragment>', `vec4 lf = leaf(vCell); if (lf.a < .42) discard;
          diffuseColor.rgb = lf.rgb / max(lf.a, .5) * mix(vec3(.72, .8, .74), vec3(1.16, 1.1, .92), vRnd) * (vRow.x > 2.5 ? vec3(.62, .58, .56) : vec3(1.)) * mix(.45, 1.12, smoothstep(-.9, .7, vBall.y)) * (1. - .2 * uWet);`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vBall * vec3(1., .8, 1.) + vec3(0., .35, 0.)), 0.)).xyz);')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gInfo = vec4(normal.xy, 0., ${MAT.foliage.toFixed(1)});`);
    };
    main.customProgramCacheKey = () => 'mata';
    main.userData.matId = MAT.foliage;
    const depth = new THREE.MeshDepthMaterial();
    depth.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader.replace('void main() {', `${HEAD}\nvoid main() {`).replace('#include <begin_vertex>', BODY);
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform sampler2D tAtlas; varying vec2 vCell;\nvoid main() { if (texture(tAtlas, vCell).a < .5) discard;');
    };
    depth.customProgramCacheKey = () => 'mata-sombra';
    const mesh = new THREE.Mesh(g, main);
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    // árvores 3D: uma malha por parte de cada espécie
    KINDS.forEach((name, kind) => {
      const m = model(name)!;
      m.updateMatrixWorld(true);
      m.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const im = new THREE.InstancedMesh(o.geometry, openable(o.material as THREE.MeshStandardMaterial), NEAR);
        im.count = 0; im.frustumCulled = false; for (let i = 0; i < NEAR; i++) im.setColorAt(i, kind > 2 ? new THREE.Color(0.6, 0.56, 0.54) : new THREE.Color(1, 0.94, 0.78)); im.castShadow = im.receiveShadow = true;
        this.near.push({ mesh: im, kind, local: o.matrixWorld.clone() });
        this.group.add(im);
      });
    });
    this.at.x = 1e9;
  }

  private bake(gl: THREE.WebGLRenderer) {
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.57, 0.57, 0.57, -0.57, 0.01, 10), rt = this.atlas!, old = gl.getRenderTarget(), auto = gl.autoClear, color = gl.getClearColor(new THREE.Color()), alpha = gl.getClearAlpha(), shadows = gl.shadowMap.autoUpdate, need = gl.shadowMap.needsUpdate;
    const temp: THREE.Material[] = [];
    gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = false;
    gl.setRenderTarget(rt); gl.setClearColor(0x2a3320, 0); gl.clear(); gl.autoClear = false;
    KINDS.forEach((name, i) => {
      const src = model(name)!;
      src.updateMatrixWorld(true);
      const g = new THREE.Group();
      src.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const m = o.material as THREE.MeshStandardMaterial;
        const b = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: m.map }, on: { value: m.map ? 1 : 0 }, c: { value: m.color }, cut: { value: m.alphaTest || (m.transparent ? 0.5 : 0) }, vc: { value: o.geometry.attributes.color ? 1 : 0 } },
          vertexShader: `varying vec2 u; varying vec3 n; varying vec3 k; ${o.geometry.attributes.color ? 'attribute vec3 color;' : ''} void main(){ u = uv; n = normalize(mat3(modelMatrix) * normal); k = ${o.geometry.attributes.color ? 'color' : 'vec3(1.)'}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
          fragmentShader: 'uniform sampler2D map; uniform float on, cut; uniform vec3 c; varying vec2 u; varying vec3 n; varying vec3 k; void main(){ vec4 t = on > .5 ? texture2D(map, u) : vec4(1.); if (t.a < cut) discard; gl_FragColor = vec4(sqrt(t.rgb * c * k * (.8 + .2 * n.y)), 1.); }' });
        temp.push(b);
        const q = new THREE.Mesh(o.geometry, b);
        q.matrixAutoUpdate = false; q.matrix.copy(o.matrixWorld);
        q.frustumCulled = false;
        g.add(q);
      });
      scene.add(g);
      ANGLES.forEach((e, j) => {
        cam.position.set(0, 0.5 + Math.sin(e) * 4, Math.cos(e) * 4); cam.lookAt(0, 0.5, 0); cam.updateMatrixWorld();
        rt.viewport.set(i * CELL, j * CELL, CELL, CELL); rt.scissor.set(i * CELL, j * CELL, CELL, CELL); rt.scissorTest = true;
        gl.setRenderTarget(rt);
        gl.render(scene, cam);
      });
      scene.remove(g);
    });
    rt.viewport.set(0, 0, rt.width, rt.height); rt.scissorTest = false;
    gl.setRenderTarget(old); gl.autoClear = auto; gl.setClearColor(color, alpha); gl.shadowMap.autoUpdate = shadows; gl.shadowMap.needsUpdate = need;
    temp.forEach((m) => m.dispose());
  }

  /** Troca as árvores 3D conforme o foco anda. Devolve se algo mudou. */
  update(focus: THREE.Vector3, dist: number) {
    if (!this.card) return false;
    const on = dist < 42;
    if (!on) { if (!this.uNear.value.z) return false; this.uNear.value.z = 0; for (const n of this.near) n.mesh.count = 0; this.at.x = 1e9; return true; }
    if (Math.hypot(this.at.x - focus.x, this.at.y - focus.z) < 3) return false;
    this.at.set(focus.x, focus.z);
    const list: { t: Tree; d: number }[] = [], i = Math.floor(focus.x / 16), j = Math.floor(focus.z / 16);
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (const t of this.grid.get((i + a) * 1000 + j + b) ?? []) { const d = Math.hypot(t.x - focus.x, t.z - focus.z); if (d < 46) list.push({ t, d: t.y ? d * 1.8 : d }); }
    list.sort((a, b) => a.d - b.d);
    const use = list.slice(0, NEAR);
    this.uNear.value.set(focus.x, focus.z, list.length > NEAR ? (list[NEAR - 1].d + list[NEAR].d) / 2 : 46, 0);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (const n of this.near) {
      let c = 0;
      for (const { t } of use) if (t.k === n.kind) { m.compose(p.set(t.x, t.y, t.z), q.setFromAxisAngle(up, t.r * 6.283), s.setScalar(t.s)).multiply(n.local); n.mesh.setMatrixAt(c++, m); }
      n.mesh.count = c;
      n.mesh.instanceMatrix.needsUpdate = true;
    }
    return true;
  }

  dispose() { this.card?.dispose(); this.atlas?.dispose(); for (const n of this.near) n.mesh.dispose(); }
}
