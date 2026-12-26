import { templarSun } from './sol';
import { BAROVIA } from '../game/visuals';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Container, Creature, ItemDef, LookMaterial, Prop, Slot } from '../game/types';
import { ITEMS } from '../game/items';
import { LIGHT_SOURCES } from '../game/vision';
import { MAT } from './glyphs';
import { glow, lit, radiant, wallMaterial, type Pattern } from './materials';
import { LAYER, sharedTextures } from './textures';
import { fires as fireMesh } from './fogo';
import { bladeFire } from './chama';
import { engrave } from './runas';
import { reliefBoxes, reliefPlain, reliefRound } from './relief';
import { forestProp, modelPiece, pieceMesh } from './models';
import { disposeCharacterModel, hasCharacterModel, hasColossalSword, hasItemFile, hasItemModel, hasItemProp, makeCharacterModel, makeColossalSword, makeItemModel, makeItemProp, makeSolarShield, makeSolarStaff } from './characterModels';
import { closeFists, gripCenter, sleeveWidth } from './fist';
import { FIGURE_SCALE, type FigureRig } from './figureRig';
import { guardPose, SHIELD_LEAN } from './hold';
import { holdColossalSword } from './twoHandGrip';

// Monta tudo em 3D a partir de formas procedurais (torno, extrusão, tubos).
// Silhuetas fortes leem bem de cima: por isso capas, ombreiras,
// capuzes e armas têm formas marcadas, e as cores seguem uma paleta dark fantasy.

const LOOK_MAT: Record<LookMaterial, { mat: number; pattern: Pattern; rough: number; metal: number }> = {
  cloth: { mat: MAT.cloth, pattern: 'noise', rough: 0.95, metal: 0 },
  leather: { mat: MAT.leather, pattern: 'noise', rough: 0.7, metal: 0 },
  chain: { mat: MAT.chain, pattern: 'rings', rough: 0.45, metal: 0.8 },
  plate: { mat: MAT.plate, pattern: 'none', rough: 0.32, metal: 0.9 },
  steel: { mat: MAT.plate, pattern: 'none', rough: 0.25, metal: 0.95 },
  bone: { mat: MAT.bone, pattern: 'noise', rough: 0.8, metal: 0 },
  wood: { mat: MAT.wood, pattern: 'bark', rough: 0.9, metal: 0 },
  gold: { mat: MAT.gold, pattern: 'none', rough: 0.3, metal: 1 },
  fur: { mat: MAT.fur, pattern: 'noise', rough: 1, metal: 0 },
  skin: { mat: MAT.skin, pattern: 'none', rough: 0.8, metal: 0 },
  fire: { mat: MAT.fire, pattern: 'none', rough: 1, metal: 0 },
};

/** Paleta dark fantasy: cores dessaturadas e um pouco mais escuras. */
export function grim(color: THREE.ColorRepresentation, sat = 0.6, val = 0.86) {
  const c = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return c.setHSL(hsl.h, hsl.s * sat, hsl.l * val);
}

export function lookMaterial(l: LookMaterial, color: string) {
  if (l === 'fire') return glow(color, MAT.fire);
  const d = LOOK_MAT[l];
  const col = l === 'gold' ? grim(color, 0.85, 0.95) : grim(color);
  return lit({ color: col, mat: d.mat, pattern: d.pattern, roughness: d.rough, metalness: d.metal });
}

// ---------------------------------------------------------------- utilidades de geometria

const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (rt: number, rb: number, h: number, seg = 10, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
const sph = (r: number, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
const dome = (r: number, part = 0.5, w = 14, h = 7) => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI * part);

/** Sólido de revolução a partir de pares [raio, altura]. phiStart/phiLength abrem a frente. */
function lathe(pts: number[][], seg = 16, phiStart = 0, phiLength = Math.PI * 2) {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), seg, phiStart, phiLength);
}

/** Forma 2D (plano XY) extrudada em Z e centrada. */
function extrude(pts: number[][], depth: number, bevel = 0.004) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

function tube(points: number[][], r: number, seg = 20, radial = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(curve, seg, r, radial, false);
}

function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

/** Cilindro ligando dois pontos (membros de aranha, galhos). */
function segment(a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material, seg = 6) {
  const d = b.clone().sub(a);
  const o = mesh(cyl(r2, r1, d.length(), seg), m);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return o;
}

function jitterGeom(g: THREE.BufferGeometry, amt: number, seed: number) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const r = rng(seed + 1);
  const map = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!map.has(key)) map.set(key, [(r() - 0.5) * amt, (r() - 0.5) * amt, (r() - 0.5) * amt]);
    const d = map.get(key)!;
    pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
  }
  g.computeVertexNormals();
  return g;
}

/** Dobras verticais num sólido de revolução (mantos, saias, folhagem). */
function foldGeom(g: THREE.BufferGeometry, freq: number, amp: number, y0: number, y1: number) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = THREE.MathUtils.clamp((y1 - y) / (y1 - y0), 0, 1); // mais dobra embaixo
    const s = 1 + Math.sin(Math.atan2(x, z) * freq) * amp * k;
    pos.setXYZ(i, x * s, y, z * s);
  }
  g.computeVertexNormals();
  return g;
}

/** Capa: uma faixa curva atrás do corpo, aberta na frente, com barra rasgada. */
function cloakGeometry(len: number, rTop: number, rBot: number, spread: number, seed: number) {
  const cols = 36, rows = 16;
  const g = new THREE.PlaneGeometry(1, 1, cols, rows);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const ph = rng(seed)() * 6;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5;
    const v = pos.getY(i) + 0.5; // 0 = barra, 1 = ombros
    const a = (u - 0.5) * spread;
    const fold = (0.016 * Math.sin(u * 29 + ph + v * 1.1) + 0.006 * Math.cos(u * 51 - v)) * (1.1 - v);
    const r = rTop + (rBot - rTop) * (1 - v) + fold;
    const rag = v < 0.11 ? (Math.sin(u * 41 + ph) * 0.5 + 0.5) * 0.07 : 0;
    pos.setXYZ(i, Math.sin(a) * r, -len * (1 - v) + rag, -Math.cos(a) * r - 0.094 * (1 - v) ** 2);
  }
  g.computeVertexNormals();
  return g;
}

function partMat(def: ItemDef | undefined, fallback: THREE.Material) {
  return def?.look ? lookMaterial(def.look.material, def.look.color) : fallback;
}

const COMMON = {
  brass: () => lit({ color: '#c89b54', mat: MAT.gold, metalness: 0.88, roughness: 0.33 }),
  iron: () => lit({ color: '#3d3f45', mat: MAT.plate, metalness: 0.85, roughness: 0.5 }),
  grip: () => lit({ color: '#24170e', mat: MAT.leather, pattern: 'noise' }),
  darkLeather: () => lit({ color: '#251810', mat: MAT.leather, pattern: 'noise', roughness: 0.75 }),
  haft: () => lit({ color: '#3e2a1a', mat: MAT.wood, pattern: 'bark' }),
  void: () => lit({ color: '#000000', mat: MAT.default }),
};

// ---------------------------------------------------------------- armas

// Junta detalhes rígidos do mesmo material sem acrescentar uma chamada por rebite.
function studs(points: number[][], r: number, mat: THREE.Material) {
  return mesh(mergeGeometries(points.map(([x,y,z]) => sph(r, 7, 5).translate(x,y,z))), mat);
}

// Cada face tem uma normal própria. A faixa de luz acompanha o giro da miniatura.
function facetedBlade(w: number, len: number) {
  const verts: number[] = [];
  const profile = [[-1,0],[-0.71,-0.21],[0,-0.42],[0.71,-0.21],[1,0],[0.71,0.21],[0,0.42],[-0.71,0.21]];
  const point = (i: number, y: number, k: number) => {
    const [x,z] = profile[i % profile.length];
    return [x * w * k, y * len, z * w * k];
  };
  for (let i=0; i<profile.length; i++) {
    const a = point(i,0,1), b = point(i+1,0,1);
    const c = point(i,0.78,0.76), d = point(i+1,0.78,0.76);
    verts.push(...a,...c,...b, ...b,...c,...d, ...d,...c,0,len,0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts,3));
  geo.computeVertexNormals();
  return geo;
}

/** Cor da luz que cada arma acesa joga em volta; as outras usam a do fogo. */
const BLADE_LIGHT: Record<string, string> = { sun_blade: '#ffd070', crusader_blade: '#bcd4ff', martyr_femur: '#ffe2ae' };

/** Força, contraste e luz de base da lâmina acesa (`radiant`). */
const BLADE_GLOW: Record<string, [string, number, number, number]> = {
  sun_blade: ['#ffb84a', 2, 9, 0.07],
  ember_blade: ['#ff5a14', 5, 0.9, 0.05],
  crusader_blade: ['#a9c8ff', 1.8, 1, 0.12],
  martyr_femur: ['#ffecd0', 2.6, 1.3, 0.05],
  flame_tongue: ['#ff6a1c', 3.4, 1.1, 0.03],
};

/** Arma luminosa: a parte da malha com o material "lamina" (separada em `modelos3d/polir.py`) emite luz com a textura dela. */
function lightBlade(own: THREE.Group, def: ItemDef) {
  const lamp = def.look?.material === 'fire' || !!def.glow;
  engrave(own, def.id);
  if (!lamp) return;
  own.userData.fire = true;
  own.userData.light = BLADE_LIGHT[def.id];
  const [color, power, contrast, base] = BLADE_GLOW[def.id] ?? [def.look?.color ?? '#ffffff', 1.5, 1.2, 0.1];
  own.traverse((o) => { if (o instanceof THREE.Mesh && o.material.name === 'lamina') radiant(o.material, color, power, contrast, base); });
}

function weaponMesh(def: ItemDef): THREE.Group | null {
  const own = makeItemModel(def.id) ?? makeItemProp(def.look?.prop);
  if (own) {
    lightBlade(own, def);
    return own;
  }
  const shape = def.look?.shape ?? 'sword';
  const fire = def.look?.material === 'fire';
  const blade = lookMaterial(def.look?.material ?? 'steel', def.look?.color ?? '#c8ccd2');
  const g = new THREE.Group();
  const lenOf: Record<string, number> = { dagger: 0.24, sword: 0.5, longsword: 0.66, greatsword: 0.92 };
  if (shape in lenOf) {
    const L = lenOf[shape];
    const w = shape === 'greatsword' ? 0.046 : shape === 'dagger' ? 0.028 : 0.034;
    const gripL = shape === 'greatsword' ? 0.22 : shape === 'dagger' ? 0.08 : 0.12;
    const base = gripL / 2 + 0.03;
    g.add(mesh(facetedBlade(w, L), blade, 0, base, 0));
    const gm = COMMON.brass();
    if (shape !== 'dagger') {
      const inlay = fire ? glow('#ffe79e') : COMMON.iron();
      const diamond = [[0, 0], [w*0.19,L*0.085], [0,L*0.56], [-w*0.19,L*0.085]];
      g.add(mesh(extrude(diamond, w*0.82, 0.0005), inlay, 0, base + L*0.03, 0));
    }
    const gw = shape === 'dagger' ? 0.1 : shape === 'greatsword' ? 0.28 : 0.2;
    const guard = [[-0.56,0.18],[-0.43,0.02],[-0.16,-0.05],[0,-0.15],[0.16,-0.05],[0.43,0.02],[0.56,0.18],[0.36,0.11],[0.13,0.09],[0,0.2],[-0.13,0.09],[-0.36,0.11]];
    g.add(mesh(extrude(guard.map(([x,y]) => [x*gw,y*gw]),0.03,0.003),gm,0,base-0.009,0));
    const gem = mesh(new THREE.OctahedronGeometry(0.023), fire ? blade : lookMaterial('gold','#b03126'),0,base,0);
    gem.scale.set(0.82,1.35,1.18);
    g.add(gem);
    g.add(mesh(cyl(0.016, 0.018, gripL, 8), COMMON.grip(), 0, 0, 0));
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.TorusGeometry(0.019, 0.004, 4, 10), gm, 0, -gripL / 2 + gripL * (0.25 + i * 0.25), 0).rotateX(Math.PI / 2));
    g.add(mesh(sph(0.028, 8, 6), gm, 0, -gripL / 2 - 0.022, 0));
    if (fire) g.userData.fire = true;
    if (fire) g.userData.light = BLADE_LIGHT[def.id];
  } else if (shape === 'mace') {
    g.add(mesh(cyl(0.017, 0.02, 0.52), COMMON.haft(), 0, 0.16, 0));
    g.add(mesh(sph(0.05, 10, 8), blade, 0, 0.44, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const fl = mesh(extrude([[0, -0.07], [0.055, -0.03], [0.055, 0.04], [0, 0.07]], 0.012, 0.002), blade, Math.cos(a) * 0.03, 0.44, Math.sin(a) * 0.03);
      fl.rotation.y = -a;
      g.add(fl);
    }
    g.add(mesh(new THREE.ConeGeometry(0.02, 0.07, 6), blade, 0, 0.53, 0));
  } else if (shape === 'axe' || shape === 'greataxe') {
    const L = shape === 'axe' ? 0.48 : 1.0;
    g.add(mesh(cyl(0.019, 0.024, L), COMMON.haft(), 0, L / 2 - 0.08, 0));
    const bit = [[0, -0.05], [0.06, -0.07], [0.15, -0.15], [0.19, -0.06], [0.2, 0.02], [0.18, 0.12], [0.14, 0.16], [0.06, 0.07], [0, 0.05]];
    const big = shape === 'greataxe' ? 1.35 : 0.8;
    for (const s of shape === 'greataxe' ? [1, -1] : [1]) {
      const head = mesh(extrude(bit.map(([x, y]) => [x * big, y * big]), 0.016, 0.004), blade, 0, L - 0.16, 0);
      head.rotation.y = s * -Math.PI / 2;
      g.add(head);
    }
    g.add(mesh(cyl(0.03, 0.03, 0.09, 8), COMMON.iron(), 0, L - 0.16, 0));
  } else if (shape === 'spear') {
    g.add(mesh(cyl(0.017, 0.019, 1.5), COMMON.haft(), 0, 0.5, 0));
    g.add(mesh(extrude([[0, 0], [0.034, 0.06], [0.028, 0.17], [0, 0.26], [-0.028, 0.17], [-0.034, 0.06]], 0.01, 0.004), lookMaterial('steel', '#c0c6cc'), 0, 1.25, 0));
    g.add(mesh(cyl(0.024, 0.02, 0.06, 8), COMMON.iron(), 0, 1.24, 0));
    const tassel = mesh(new THREE.ConeGeometry(0.03, 0.12, 6), lit({ color: '#5a1515', mat: MAT.cloth }), 0, 1.15, 0);
    tassel.rotation.x = Math.PI;
    g.add(tassel);
  } else if (shape === 'staff') {
    const wood = lookMaterial('wood', def.look?.color ?? '#5a4030');
    g.add(mesh(jitterGeom(cyl(0.02, 0.026, 1.35, 7), 0.012, 9), wood, 0, 0.45, 0));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const claw = segment(new THREE.Vector3(0, 1.1, 0), new THREE.Vector3(Math.cos(a) * 0.06, 1.25, Math.sin(a) * 0.06), 0.014, 0.006, wood);
      g.add(claw);
    }
    const brass = COMMON.brass();
    g.add(mesh(new THREE.TorusGeometry(0.086,0.007,6,24),brass,0,1.21,0));
    g.add(mesh(lathe([[0.023,1.02],[0.032,1.04],[0.026,1.10],[0.048,1.14]],12),brass));
    const orb = mesh(new THREE.OctahedronGeometry(0.048), glow('#88d7ff', MAT.fire), 0, 1.21, 0);
    orb.scale.y = 1.57;
    orb.castShadow = false;
    g.add(orb);
    g.userData.orb = orb;
  } else if (shape === 'bow') {
    const wood = lookMaterial('wood', def.look?.color ?? '#5a4030');
    g.add(mesh(tube([[0, -0.47, -0.02], [0, -0.38, 0.03], [0, -0.2, 0.07], [0, 0, 0.08], [0, 0.2, 0.07], [0, 0.38, 0.03], [0, 0.47, -0.02]], 0.013, 28, 5), wood));
    g.add(mesh(cyl(0.003, 0.003, 0.94, 3), lit({ color: '#cfc8b8', mat: MAT.default }), 0, 0, -0.02));
    g.add(mesh(cyl(0.018, 0.018, 0.1, 8), COMMON.grip(), 0, 0, 0.08));
  } else if (shape === 'crossbow') {
    // coronha para a frente (+y), arco deitado em x
    const wood = lookMaterial('wood', def.look?.color ?? '#5a4030'), iron = COMMON.iron();
    g.add(mesh(cyl(0.017, 0.024, 0.52, 6), wood, 0, 0.08, 0));
    g.add(mesh(tube([[-0.2, 0.2, 0], [-0.1, 0.28, 0], [0, 0.3, 0], [0.1, 0.28, 0], [0.2, 0.2, 0]], 0.011, 20, 5), iron));
    g.add(mesh(cyl(0.003, 0.003, 0.4, 3), lit({ color: '#cfc8b8', mat: MAT.default }), 0, 0.2, 0).rotateZ(Math.PI / 2));
  } else if (shape === 'blowgun') {
    g.add(mesh(cyl(0.012, 0.012, 0.92, 8), lookMaterial('wood', def.look?.color ?? '#5a4030'), 0, 0.35, 0));
  } else return null; // funda, rede e chicote só aparecem com modelo próprio
  return g;
}

/** Sol templário em malhas: raios, disco e traços do rosto. `z` acompanha a superfície onde ele fica. */
function sunMesh(R: number, detail: 0 | 1 | 2, mats: { gold: THREE.Material; line: THREE.Material; ray?: THREE.Material }, z: (x: number, y: number) => number = () => 0): THREE.Group {
  const g = new THREE.Group(), to = { ray: [] as number[], gold: [] as number[], line: [] as number[] };
  templarSun((a, b, c, part, layer) => { const out = to[part === 'line' ? 'line' : part === 'disc' || part === 'cheek' ? 'gold' : 'ray']; for (const [x, y] of [a, b, c]) out.push(x, y, z(x, y) + layer * 0.0012); }, R, detail);
  for (const k of ['ray', 'gold', 'line'] as const) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(to[k], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(to[k].flatMap((_, i) => i % 3 ? [] : [to[k][i], to[k][i + 1]]), 2));
    geo.computeVertexNormals();
    g.add(mesh(geo, mats[k] ?? mats.gold));
  }
  return g;
}

function shieldMesh(def: ItemDef): THREE.Group {
  const own = makeItemModel(def.id) ?? makeItemProp(def.look?.prop);
  if (own) { lightBlade(own, def); return own; }
  const g = new THREE.Group();
  const face = lookMaterial(def.look?.material ?? 'wood', def.look?.color ?? '#5a4030');
  const rim = COMMON.iron();
  const heater = [[-0.17, 0.21], [0.17, 0.21], [0.17, 0.03], [0.12, -0.13], [0, -0.25], [-0.12, -0.13], [-0.17, 0.03]];
  g.add(mesh(extrude(heater, 0.024, 0.008), face));
  g.add(mesh(extrude(heater.map(([x, y]) => [x * 1.07, y * 1.07 + 0.003]), 0.012, 0.004), rim, 0, 0, -0.008));
  // sol templário de bronze sobre campo carmesim
  const brass = COMMON.brass();
  const field = heater.map(([x,y]) => [x*0.83,y*0.85]);
  g.add(mesh(extrude(field,0.003,0.001),lit({color:'#731e26',mat:MAT.leather}),0,0,0.022));
  const sun = sunMesh(0.118, 1, { gold: brass, line: lit({ color: '#24120c', mat: MAT.default }) });
  sun.position.set(0, 0.019, 0.029);
  g.add(sun);
  g.add(studs(heater.map(([x,y]) => [x*0.93,y*0.93,0.022]),0.009,brass));
  return g;
}

// ---------------------------------------------------------------- criaturas

export interface Figure {
  root: THREE.Group;
  body: THREE.Group;
  dead: boolean;
  elbows: THREE.Object3D[];
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  /** Ângulo pedido para os braços que seguram algo (`hold.ts`); esquerdo positivo = escudo. */
  hold?: { right?: number; left?: number };
  /** Pulsos (filhos dos cotovelos): a arma fica em `hands[1]`. Vazio em quem não tem mãos. */
  hands: THREE.Object3D[];
  /** Marcas sem malha na ponta da arma e na empunhadura (no punho, sem arma): o golpe lê daqui. */
  tip: THREE.Object3D | null;
  grip: THREE.Object3D | null;
  twoHandedWeapon?: THREE.Group;
  gauntlets?: THREE.Object3D[];
  /** Grupos dos joelhos (dobram ao andar). */
  knees: THREE.Object3D[];
  /** Capa (balança com o vento e ao andar). */
  longDress?: boolean;
  /** Abertura dos braços em repouso (rad); sem ela, 0,1. */
  splay?: number;
  /** Cajado ou bengala que faz parte do modelo, preso à mão direita. */
  staffHand?: boolean;
  /** Corpo que não é de gente: ossos na ordem que `rust/src/beast.rs` espera. */
  beast?: { kind: number; bones: THREE.Object3D[]; pace: number };
  solarStaff?: THREE.Group;
  cape: THREE.Object3D | null;
  head: THREE.Object3D | null;
  materials: THREE.Material[];
  lights: THREE.PointLight[];
  fires: THREE.Object3D[];
  height: number;
  dispose?: () => void;
}

/** Libera as malhas da figura na placa de vídeo (as compartilhadas ficam). */
export function freeGeometry(root: THREE.Object3D) {
  root.traverse((o) => { if (o instanceof THREE.Mesh && !o.geometry.userData.shared) o.geometry.dispose(); });
}

/** Tocha, lanterna, lâmpada ou vela acesa: fica na mão esquerda, se estiver livre. */
const litItem = (c: Creature) => (c.light && !c.equipment.offHand ? LIGHT_SOURCES[c.light]?.item : undefined);

export function lookKey(c: Creature): string {
  // só o que a figura desenha: trocar anel ou capa não refaz o modelo nem a foto
  const worn: Slot[] = hasCharacterModel(c.look.model) ? ['mainHand', 'offHand'] : ['mainHand', 'offHand', 'chest', 'legs', 'feet', 'hands', 'head', 'neck'];
  const eq = worn.map((k) => { const id = c.equipment[k]?.itemId ?? ''; return hasItemModel(id) ? id + '**' : hasItemProp(ITEMS[id]?.look?.prop) ? id + '*' : id; }).join(',') + (hasItemFile(litItem(c)) ? `|${litItem(c)}${hasItemModel(litItem(c)) ? '**' : ''}` : '');
  const sword = !!ITEMS[c.equipment.mainHand?.itemId ?? '']?.requiresFreeHands && hasColossalSword();
  return `${c.look.body}|${c.look.skin}|${c.look.hair}|${c.look.scale}|${c.look.model ?? ''}|${hasCharacterModel(c.look.model)}|${eq}|${sword}|${c.dead ? 1 : 0}|${c.boss ? 1 : 0}`;
}

const CLOAKS = ['#5e2226', '#323a48', '#4c3b26', '#34472e', '#48324e', '#444240'];
const TABARDS = ['#5c1d1d', '#22304a', '#cfc6ae', '#2a3a22'];

function emptyFigure(): Figure {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  return { root, body, dead: false, elbows: [], legs: [], arms: [], hands: [], tip: null, grip: null, knees: [], cape: null, head: null, materials: [], lights: [], fires: [], height: 1.2 };
}

// Junta peças rígidas do mesmo material apenas dentro da mesma articulação.
// Preserva os pivôs, o equipamento móvel, transparências e a hierarquia das luzes.
function batchFigure(fig: Figure) {
  const pivots = new Set<THREE.Object3D>([fig.body, ...fig.legs, ...fig.knees,
    ...fig.arms, ...fig.elbows, ...fig.hands, ...fig.fires]);
  if (fig.head) pivots.add(fig.head);
  if (fig.cape) pivots.add(fig.cape);
  batchRigid(pivots);
}

function batchRigid(pivots: Set<THREE.Object3D>) {
  for (const pivot of pivots) {
    const batches = new Map<THREE.Material, THREE.Mesh[]>();
    function visit(node: THREE.Object3D) {
      for (const o of node.children) {
        if (pivots.has(o)) continue;
        if (o instanceof THREE.Mesh && !Array.isArray(o.material) && !o.material.transparent &&
            o.castShadow && o.receiveShadow && !o.children.length && o.geometry.attributes.normal) {
          const group = batches.get(o.material) ?? [];
          group.push(o);
          batches.set(o.material, group);
        } else visit(o);
      }
    }
    visit(pivot);
    for (const [mat, parts] of batches) {
      if (parts.length < 2) continue;
      const geos = parts.map(part => {
        const matrix = new THREE.Matrix4();
        for (let o: THREE.Object3D = part; o !== pivot; o = o.parent!) {
          o.updateMatrix();
          matrix.premultiply(o.matrix);
        }
        const g = part.geometry.clone();
        if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_,i) => i));
        // Os materiais procedurais usam a posição local, sem coordenadas UV.
        for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
        return g.applyMatrix4(matrix);
      });
      const joined = mergeGeometries(geos);
      if (!joined) continue;
      for (const o of parts) o.removeFromParent();
      pivot.add(mesh(joined,mat));
    }
  }
}

export function buildCreature(c: Creature): Figure {
  const F = emptyFigure();
  F.dead = !!c.dead;
  const model = makeCharacterModel(c.look.model);
  if (model?.userData.rig) buildBaroviaFigure(c, F, model, model.userData.rig as FigureRig);
  else if (model) buildSkinnedHumanoid(c, F, model);
  // enquanto o GLB não chega (ou se falhar), vale o corpo procedural da ficha
  else if (c.look.body === 'spider') buildSpider(c, F);
  else if (c.look.body === 'wolf') buildWolf(c, F);
  else buildHumanoid(c, F);

  // As fichas de origem incluem chefes gigantes. Corrige também as cenas já salvas.
  const scale = BAROVIA.find(m => m.id === c.look.model)?.scale ?? c.look.scale;
  F.root.scale.setScalar(scale);
  if (c.dead) {
    F.body.rotation.x = -Math.PI / 2;
    F.body.position.y = 0.12;
    F.body.position.z = -0.25;
    if (F.beast) fallBeast(F);
  }
  F.root.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (m && !Array.isArray(m)) {
      if (!F.materials.includes(m)) F.materials.push(m);
      if (m.userData.objFlag && !c.dead) m.userData.objFlag.value = 128;
      // leve brilho próprio: personagens continuam legíveis mesmo no escuro
      const sm = m as THREE.MeshStandardMaterial;
      if (sm.isMeshStandardMaterial && sm.emissive.getHex() === 0) {
        sm.emissive.copy(sm.color).multiplyScalar(c.dead ? 0.035 : 0.14 - sm.metalness * 0.075);
        sm.userData.baseEmissive = sm.emissive.clone();
      }
    }
  });
  if (!model) batchFigure(F);
  if (!F.dead) holdColossalSword(F, false);
  F.height *= scale;
  return F;
}

/**
 * O GLB usa T-pose. Os controles do jogo formam uma cadeia em repouso
 * com os braços abaixados, nos mesmos eixos do modelo procedural.
 * O Rust lê as translações locais dessa cadeia para calcular o golpe.
 */
function buildSkinnedHumanoid(c: Creature, F: Figure, model: THREE.Group) {
  F.body.add(model);
  F.dispose = () => disposeCharacterModel(model);
  const bone = (name: string) => model.getObjectByName(name)!;
  // joint transfere os braços para F.body. Guarde as mãos antes de removê-las do modelo.
  if (c.look.model === '06-lord-black-sabaath') F.gauntlets = [bone('HandL'), bone('HandR')];
  const shieldOffset = Math.abs(bone('HandL').position.x) * 0.5;
  const z = new THREE.Vector3(0, 0, 1);
  for (const [suffix, side] of [['L', 1], ['R', -1]] as const) {
    const arm = bone('Arm' + suffix);
    const elbow = bone('Elbow' + suffix);
    const hand = bone('Hand' + suffix);
    const rest = -side * 1.43;
    const shoulder = F.body.worldToLocal(arm.getWorldPosition(new THREE.Vector3()));
    const forearm = elbow.position.clone().applyAxisAngle(z, rest);
    const wrist = hand.position.clone().applyAxisAngle(z, rest);
    const joint = (parent: THREE.Object3D, part: THREE.Object3D, offset: THREE.Vector3) => {
      const pivot = new THREE.Group();
      pivot.position.copy(offset);
      parent.add(pivot);
      pivot.add(part);
      part.position.set(0, 0, 0);
      part.rotation.z = rest;
      return pivot;
    };
    const armPivot = joint(F.body, arm, shoulder);
    const elbowPivot = joint(armPivot, elbow, forearm);
    F.arms.push(armPivot);
    F.elbows.push(elbowPivot);
    F.hands.push(joint(elbowPivot, hand, wrist));
    F.legs.push(bone('Leg' + suffix));
    F.knees.push(bone('Knee' + suffix));
  }
  F.head = bone('Head');
  F.longDress = c.look?.model === '03-elfa-solar';
  F.cape = model.getObjectByName('Cape') ?? null;
  F.height = c.look.model === '06-lord-black-sabaath' ? 1.84 / 1.5 : 1.28;
  addHeldEquipment(c, F, F.hands, F.elbows[0], shieldOffset, () => sleeveWidth(F.body, F.elbows[0], shieldOffset));
}

const BEASTS = ['lobo', 'corvo', 'rato', 'gargula', 'caveira', 'espectro'];

/** Figuras de Baróvia: ossos e pesos vêm no próprio GLB (`figureRig.ts`). */
function buildBaroviaFigure(c: Creature, F: Figure, model: THREE.Group, rig: FigureRig) {
  F.body.add(model);
  F.height = 1.28;
  F.dispose = () => disposeCharacterModel(model);
  const bone = (name: string) => model.getObjectByName(name)!;
  // miniatura pequena dá mais passos por quadrado (número inteiro: a passada fecha a volta)
  const pace = Math.max(1, Math.min(3, Math.round(0.8 / c.look.scale)));
  if (rig.kind !== 'humano') {
    F.beast = { kind: BEASTS.indexOf(rig.kind), bones: rig.bones.map(([name]) => bone(name)), pace };
    F.head = bone('Head');
    F.legs = ['LegL', 'LegR', 'HindL', 'HindR'].map(bone).filter(Boolean);
    return;
  }
  const rest = rig.rest!;
  F.splay = rig.splay;
  F.longDress = rig.dress;
  F.staffHand = rig.hold === 'staff';
  const palms: THREE.Vector3[] = [];
  for (const [suffix, side] of [['L', 1], ['R', -1]] as const) {
    let parent: THREE.Object3D = F.body, offset = F.body.worldToLocal(bone('Arm' + suffix).getWorldPosition(new THREE.Vector3()));
    const chain = ['Arm', 'Elbow', 'Hand'].map((name) => bone(name + suffix)), next = chain.map((b) => b.position.clone());
    const pivots = chain.map((part, i) => {
      // o controle fica nos eixos da mesa; o osso, dentro dele, com a rotação que põe o braço para baixo
      const turn = new THREE.Quaternion(...rest[['Arm', 'Elbow', 'Hand'][i] + suffix] as [number, number, number, number]).normalize();
      const pivot = new THREE.Group();
      pivot.position.copy(offset);
      parent.add(pivot);
      pivot.add(part);
      part.position.set(0, 0, 0);
      part.quaternion.copy(turn);
      if (i < 2) offset = next[i + 1].applyQuaternion(turn);
      parent = pivot;
      return pivot;
    });
    pivots[0].rotation.z = F.staffHand && side < 0 ? 0 : side * (rig.splay ?? 0.1);
    F.arms.push(pivots[0]);
    F.elbows.push(pivots[1]);
    F.hands.push(pivots[2]);
    F.legs.push(bone('Leg' + suffix));
    F.knees.push(bone('Knee' + suffix));
    palms.push(new THREE.Vector3(...rest['palm' + suffix] as [number, number, number]).multiplyScalar(FIGURE_SCALE * 0.92));
  }
  F.head = bone('Head');
  if (rig.float) F.beast = { kind: 5, bones: ['LegL', 'KneeL', 'LegR', 'KneeR'].map(bone), pace };
  const middle = Math.abs(F.hands[0].position.y) * 0.55;
  addHeldEquipment(c, F, F.hands, F.elbows[0], middle, () => sleeveWidth(F.body, F.elbows[0], middle), { palms, busy: !!rig.hold });
}

/** Bicho caído: de lado, com as patas encolhidas; a caveira tomba no chão. */
function fallBeast(F: Figure) {
  const { kind, bones } = F.beast!;
  const turn = (i: number, x: number) => { bones[i].rotation.x = x; };
  if (kind === 5) return;
  F.body.position.z = 0;
  if (kind === 4) {
    F.body.rotation.set(-0.5, 0, 0.35);
    F.body.position.y = -0.58;
    turn(2, 1.2); turn(3, 0.4);
    return;
  }
  F.body.rotation.set(0, 0, Math.PI / 2);
  F.body.position.set(0.4, [0.16, 0.24, 0.24, 0.34][kind], 0);
  if (kind === 0) { [2, 4, 6, 8].forEach((i, k) => turn(i, [-0.3, -0.05, 0.2, 0.4][k])); [3, 5].forEach((i) => turn(i, 0.5)); turn(1, 0.25); }
  if (kind === 1) { turn(2, 0.5); turn(4, 0.2); turn(1, -0.3); bones[7].rotation.z = 0.7; }
  if (kind === 2) { turn(2, -0.4); turn(6, 0.3); turn(8, 0.6); turn(1, -0.3); }
}

/** Na mão ocupada pelo cajado ou brinquedo do personagem não entra outra arma: ela vai para a esquerda. */
interface Grips { palms: THREE.Vector3[]; busy: boolean }

/**
 * Como a mão segura cada arma. `tilt` é o ângulo entre o cabo e o antebraço (90° = punho fechado normal);
 * `aim` é a inclinação da arma na guarda (0 = de pé, 90° = apontada para a frente).
 */
function holdOf({ look, slot }: ItemDef) {
  const shape = look?.shape;
  if (look?.hang) return { tilt: Math.PI, aim: undefined }; // pende da mão, com o braço solto
  if (shape === 'bow') return { tilt: 1.35, aim: 0.12 };
  if (shape === 'staff') return { tilt: 1.45, aim: 0.06 };
  if (shape === 'spear') return { tilt: 1.5, aim: 0.42 };
  if (shape === 'crossbow') return { tilt: 2.45, aim: 1.48 };
  if (shape === 'dagger') return { tilt: 1.65, aim: 0.8 };
  return slot === 'mainHand' || shape ? { tilt: 1.57, aim: 0.58 } : { tilt: 1.4, aim: 0.05 };
}

/** Põe a arma no punho `side` (1 = direita) e pede a guarda para esse braço. */
function hold(F: Figure, w: THREE.Object3D, def: ItemDef, hands: THREE.Object3D[], side: number, grips?: Grips) {
  const { tilt, aim } = holdOf(def), inward = side ? 1 : -1;
  if (grips) w.position.copy(aim === undefined ? grips.palms[side] : gripCenter(grips.palms[side], inward));
  else w.position.set(0, -0.03, 0.01);
  // espada tem o fio de lado no desenho: a cruzeta gira para o fio ir na direção do golpe
  const size = new THREE.Box3().setFromObject(w).getSize(new THREE.Vector3());
  const edge = /sword|dagger/.test(def.look?.shape ?? '') && size.x > size.z * 1.3;
  w.rotation.set(tilt, edge ? -inward * Math.PI / 2 : 0, 0);
  w.userData.item = true;
  hands[side].add(w);
  if (aim === undefined) return;
  F.hold ??= {};
  F.hold[side ? 'right' : 'left'] = aim - tilt;
  // a mão esquerda não tem canal próprio na animação: o pulso fica no ângulo da guarda parada
  if (!side) w.rotation.x += Math.max(-0.5, Math.min(0.5, aim - tilt + 0.95));
}

function addHeldEquipment(c: Creature, F: Figure, hands: THREE.Object3D[], shieldMount: THREE.Object3D, shieldOffset: number, sleeve: () => number, grips?: Grips) {
  const main = c.equipment.mainHand && ITEMS[c.equipment.mainHand.itemId];
  const off = c.equipment.offHand && ITEMS[c.equipment.offHand.itemId];
  if (main) {
    const staff = c.look.model === '03-elfa-solar' && main.id === 'quarterstaff' ? makeSolarStaff() : undefined;
    const w = staff ?? (main.requiresFreeHands ? makeColossalSword() : weaponMesh(main));
    if (w && grips?.busy) {
      if (!off && !(F.staffHand && main.look?.shape === 'staff')) hold(F, w, main, hands, 0, grips);
      else freeGeometry(w);
    } else if (w) {
      // marcas do golpe: empunhadura na origem da arma, ponta no fim da lâmina (+y local)
      const top = new THREE.Box3().setFromObject(w).max.y;
      if (main.requiresFreeHands || staff) hands[1].add(w);
      else hold(F, w, main, hands, 1, grips);
      if (main.requiresFreeHands) w.rotation.x = 1.15;
      F.grip = new THREE.Object3D();
      F.tip = new THREE.Object3D();
      F.tip.position.y = Math.max(0.1, top);
      w.add(F.grip, F.tip);
      const fire = bladeFire(main.id, top);
      if (fire) w.add(fire);
      if (staff) {
        F.solarStaff = staff;
        staff.position.set(0.01, -0.058, 0);
        F.arms[1].rotation.order = 'YXZ';
        F.arms[1].rotation.y = -0.58;
        staff.rotation.y = 0.58;
        staff.rotation.x = Math.PI / 2;
        F.elbows[1].rotation.x = -Math.PI / 2;
      }
      if (!main.requiresFreeHands && !main.look?.hang) closeFingers(hands[1], 'Right');
      if (main.requiresFreeHands) F.twoHandedWeapon = w;
      if (w.userData.fire) {
        const l = new THREE.PointLight(w.userData.light ?? '#ff7a2a', 1.2, 3, 1.6);
        l.position.set(0, 0.4, 0);
        w.add(l);
        F.lights.push(l);
      }
    }
  }
  // com a mão ocupada não há marcas: o golpe é o avanço genérico, sem torcer o cajado
  if (!F.tip && !grips?.busy) {
    // sem arma: o golpe sai do punho (garras/soco curtos)
    F.grip = new THREE.Object3D();
    F.grip.position.set(0, -0.03, 0);
    F.tip = new THREE.Object3D();
    F.tip.position.set(0, -0.2, 0.05);
    hands[1].add(F.grip, F.tip);
  }
  if (off?.type === 'weapon') {
    // segunda arma (Combater com Duas Armas) na mão esquerda
    const w = weaponMesh(off);
    if (w) {
      hold(F, w, off, hands, 0, grips);
      closeFingers(hands[0], 'Left');

    }
  } else if (off?.type === 'shield') {
    const solar = (c.look.model === '02-bardo-solar' || c.look.model === '03-elfa-solar') && off.id === 'shield' ? makeSolarShield() : undefined;
    const sg = solar ?? shieldMesh(off);
    // as costas encostam no lado de fora do antebraço; na guarda o escudo fica em pé, virado para a frente
    const back = solar ? -new THREE.Box3().setFromObject(sg).min.z * 0.6 : 0;
    const lean = SHIELD_LEAN, normal = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(0, Math.cos(lean), Math.sin(lean));
    sg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(normal), up, normal));
    sg.position.set(sleeve() + back, -shieldOffset, 0);
    if (F.dead) {
      // caído de costas: o escudo fica largado no chão, com a frente para cima, ao lado do corpo
      const at = F.body.worldToLocal(shieldMount.getWorldPosition(new THREE.Vector3()));
      sg.quaternion.identity();
      sg.position.set(at.x + 0.2, at.y - shieldOffset, 0.02 - 0.12 + back);
      F.body.add(sg);
    } else shieldMount.add(sg);
    (F.hold ??= {}).left = 1;
    closeFingers(hands[0], 'Left');
  }
  // luz carregada: em pé na mão esquerda (só aparece com modelo próprio; o clarão é do Renderer)
  const light = F.hold?.left ? undefined : litItem(c), lit = makeItemModel(light);
  if (lit) {
    hold(F, lit, { ...ITEMS[light!], look: undefined, slot: 'offHand' }, hands, 0, grips);
    closeFingers(hands[0], 'Left');
  }
  if (grips) {
    const held = [F.hold?.left && 0, F.hold?.right && 1].filter((x): x is number => typeof x === 'number');
    closeFists(F.body, hands, grips.palms, held);
  }
  if (F.dead) {
    // caído, a arma e o escudo ficam deitados ao lado do corpo
    for (const side of [0, 1]) for (const o of hands[side].children) if (o.userData.item) o.rotation.x = Math.PI;
    F.hold = undefined;
  }
  guardPose(F);
}

/** Modelos com ossos nos dedos: fecha as falanges em volta do cabo, no eixo transversal da mão. */
function closeFingers(hand: THREE.Object3D, side: 'Left' | 'Right') {
  if (!hand.getObjectByName(side + 'HandIndex1')) return;
  const axis = new THREE.Vector3(0, 0, side === 'Right' ? 1 : -1).applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()));
  for (const digit of ['Index', 'Middle', 'Ring', 'Pinky']) {
    for (const i of [1, 2, 3]) {
      const joint = hand.getObjectByName(side + 'Hand' + digit + i);
      if (!joint) continue;
      const local = axis.clone().applyQuaternion(joint.getWorldQuaternion(new THREE.Quaternion()).invert());
      joint.rotateOnAxis(local, i === 1 ? 1.15 : 1.35);
    }
  }
}

function buildHumanoid(c: Creature, F: Figure) {
  const L = c.look;
  const H = hashStr(c.id);
  const goblin = L.body === 'goblin', orc = L.body === 'orc', dwarf = L.body === 'dwarf', elf = L.body === 'elf', skel = L.body === 'skeleton';
  const eq = (s: keyof Creature['equipment']) => (c.equipment[s] ? ITEMS[c.equipment[s]!.itemId] : undefined);
  const chest = eq('chest'), legsI = eq('legs'), feetI = eq('feet'), handsI = eq('hands'), headI = eq('head'), neckI = eq('neck');
  const cm = chest?.look?.material;
  const helmShape = headI?.look?.shape;

  // proporções heroicas (~7,5 cabeças)
  const bw = orc ? 1.3 : dwarf ? 1.22 : goblin ? 0.82 : elf ? 0.9 : skel ? 0.92 : 1;
  const lf = skel ? 0.5 : orc ? 1.22 : goblin ? 0.85 : elf ? 0.9 : 1; // grossura dos membros
  const legL = dwarf ? 0.4 : goblin ? 0.42 : elf ? 0.66 : 0.6;
  const torsoH = dwarf ? 0.38 : goblin ? 0.32 : orc ? 0.45 : 0.42;
  const headR = goblin ? 0.118 : dwarf ? 0.104 : orc ? 0.108 : 0.095;

  const skin = skel ? lookMaterial('bone', L.skin) : lit({ color: grim(L.skin, 0.75, 0.95), mat: MAT.skin, roughness: 0.75 });
  const hairM = lit({ color: grim(L.hair, 0.8, 1), mat: MAT.hair });
  const cloth = lit({ color: ['#2b2620', '#25272b', '#2e2420', '#1f241f'][H % 4], mat: MAT.cloth, pattern: 'noise' });
  const darkLeather = COMMON.darkLeather();
  const brass = COMMON.brass();
  const chestM = chest ? partMat(chest, cloth) : null;
  const torsoM = chestM ?? skin;
  const legM = legsI ? partMat(legsI, cloth) : cm === 'plate' ? chestM! : skel ? skin : orc || goblin ? darkLeather : cloth;
  const bootM = feetI ? partMat(feetI, darkLeather) : goblin || orc || skel ? skin : darkLeather;
  const upperArmM = cm === 'plate' || cm === 'chain' || cm === 'cloth' ? chestM! : cm === 'leather' ? (skel ? skin : cloth) : skin;
  const foreArmM = chestM ?? skin;
  const handM = handsI ? partMat(handsI, skin) : skin;

  // ---- pernas (quadril > joelho > canela > pé)
  const thighL = legL * 0.5, shinL = legL * 0.42;
  for (const side of [1, -1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.082 * bw, legL, 0);
    leg.add(mesh(cyl(0.062 * lf * bw, 0.046 * lf, thighL, 10), legM, 0, -thighL / 2, 0));
    const knee = new THREE.Group();
    knee.position.y = -thighL;
    leg.add(knee);
    knee.add(mesh(sph(0.046 * lf, 8, 6), legM));
    if (cm === 'plate') knee.add(mesh(dome(0.05, 0.5, 10, 5), chestM!, 0, 0, 0.022).rotateX(Math.PI / 2));
    knee.add(mesh(cyl(0.046 * lf, 0.035 * lf, shinL, 10), legM, 0, -shinL / 2, 0));
    if (feetI || cm === 'plate') {
      const bootTop = shinL * 0.58;
      knee.add(mesh(cyl(0.05 * Math.max(lf, 0.8), 0.044 * Math.max(lf, 0.8), bootTop, 10), cm === 'plate' && !feetI ? chestM! : bootM, 0, -shinL + bootTop / 2, 0));
      knee.add(mesh(cyl(0.056, 0.05, 0.03, 10), bootM, 0, -shinL + bootTop, 0)); // dobra do cano
    }
    const foot = mesh(sph(0.05, 10, 6), bootM, 0, -(legL * 0.5 - 0.03), 0.045);
    foot.scale.set(0.95 * Math.max(lf, 0.7), 0.6, 1.8);
    knee.add(foot);
    F.body.add(leg);
    F.legs.push(leg);
    F.knees.push(knee);
  }

  // ---- quadril, tronco
  if (!skel) {
    const pelvis = mesh(sph(0.1 * bw, 12, 8), cm === 'cloth' ? chestM! : legM, 0, legL + 0.02, 0);
    pelvis.scale.set(1.15, 0.75, 0.8);
    F.body.add(pelvis);
  } else {
    F.body.add(mesh(new THREE.TorusGeometry(0.07, 0.018, 5, 12), skin, 0, legL + 0.02, 0).rotateX(Math.PI / 2));
  }
  const sy = torsoH / 0.42;
  const ty = legL;
  if (!skel || chest) {
    const prof = [[0, 0], [0.108, 0], [0.114, 0.05], [0.125, 0.14], [0.143, 0.25], [0.152, 0.31], [0.14, 0.37], [0.1, 0.405], [0.05, 0.42], [0, 0.42]];
    const torso = mesh(lathe(prof.map(([r, y]) => [r * bw * (skel ? 0.85 : 1), y * sy]), 18), torsoM, 0, ty, 0);
    torso.scale.z = 0.68;
    F.body.add(torso);
  }
  if (skel) {
    F.body.add(mesh(cyl(0.016, 0.02, torsoH, 6), skin, 0, ty + torsoH / 2, -0.04));
    if (!chest) for (let i = 0; i < 5; i++) {
      const rr = (0.1 - Math.abs(i - 2.6) * 0.013) * bw;
      const rib = new THREE.TorusGeometry(rr, 0.011, 4, 16, Math.PI * 2 - 0.8);
      rib.rotateZ(Math.PI / 2 + 0.4);
      rib.rotateX(Math.PI / 2);
      const m = mesh(rib, skin, 0, ty + torsoH * 0.35 + i * 0.047, -0.01);
      m.scale.z = 0.75;
      F.body.add(m);
    }
  }
  const shoulderY = ty + torsoH * 0.9;
  const neckY = ty + torsoH;
  const frontZ = 0.152 * bw * 0.68;

  // ---- armaduras e roupas
  if (cm === 'cloth') {
    // túnica até o chão, com dobras
    const skirt = foldGeom(lathe([[0.112 * bw, legL + 0.05], [0.13 * bw, legL - 0.1], [0.17 * bw, legL * 0.5], [0.22 * bw, 0.08], [0.232 * bw, 0.015]].reverse(), 32), 9, 0.07, 0, legL);
    const hem = foldGeom(lathe([[0.226*bw, 0.068], [0.232*bw,0.048],[0.231*bw,0.039]].reverse(),32),9,0.07,0,legL);
    const trim = mesh(hem, brass);
    trim.scale.z = 0.85;
    F.body.add(trim);
    const sk = mesh(skirt, chestM!);
    sk.scale.z = 0.85;
    F.body.add(sk);
  }
  if (cm === 'chain') {
    const hauberk = mesh(cyl(0.118 * bw, 0.16 * bw, 0.22, 16, true), chestM!, 0, legL - 0.07, 0);
    hauberk.scale.z = 0.8;
    (hauberk.material as THREE.Material).side = THREE.DoubleSide;
    F.body.add(hauberk);
    const tab = lit({ color: TABARDS[H % TABARDS.length], mat: MAT.cloth, pattern: 'noise' });
    F.body.add(mesh(box(0.13 * bw, torsoH * 0.72 + 0.26, 0.012), tab, 0, legL - 0.18 + (torsoH * 0.72 + 0.26) / 2, frontZ + 0.004));
    F.body.add(mesh(box(0.13 * bw, torsoH * 0.72 + 0.26, 0.012), tab, 0, legL - 0.18 + (torsoH * 0.72 + 0.26) / 2, -frontZ - 0.004));
  }
  if (cm === 'plate') {
    const faulds = mesh(cyl(0.122 * bw, 0.158 * bw, 0.14, 16, true), chestM!, 0, legL - 0.03, 0);
    faulds.scale.z = 0.78;
    (faulds.material as THREE.Material).side = THREE.DoubleSide;
    F.body.add(faulds);
    const flutes = [0,1,2].map(i => {
      const r = (0.125 + 0.012*i)*bw;
      return lathe([[r+0.017,0],[r+0.016,0.008],[r,0.049]],24)
        .scale(1,1,0.79).translate(0,legL - i*0.047,0);
    });
    F.body.add(mesh(mergeGeometries(flutes),chestM!));
    const crest = [[-0.115,0.032],[-0.045,0.012],[0,0.041],[0.045,0.012],[0.115,0.032],[0.045,-0.013],[0,-0.063],[-0.045,-0.013]];
    const relief = extrude(crest,0.009,0.002);
    const pos = relief.attributes.position;
    for(let i=0;i<pos.count;i++) pos.setZ(i,pos.getZ(i)-2.6*pos.getX(i)**2);
    relief.computeVertexNormals();
    const eagle = mesh(relief,brass,0,ty+torsoH*0.72,frontZ+0.011);
    eagle.scale.set(bw,sy,bw);
    F.body.add(eagle);
    F.body.add(mesh(box(0.016, torsoH * 0.55, 0.02), chestM!, 0, ty + torsoH * 0.5, frontZ + 0.004)); // quilha do peitoral
    F.body.add(mesh(cyl(0.068 * bw, 0.092 * bw, 0.07, 14), chestM!, 0, neckY - 0.005, 0)); // gorjal
  }
  if (cm === 'leather') {
    const strap = new THREE.TorusGeometry(0.152 * bw, 0.011, 4, 20);
    const st = mesh(strap, darkLeather, 0, ty + torsoH * 0.55, 0);
    st.scale.set(1, 0.72, 1); // y local vira profundidade depois de deitar o aro
    st.rotation.set(Math.PI / 2, 0, 0.65, 'ZYX'); // deita e inclina na diagonal do peito
    F.body.add(st);
    for (const s of [1, -1]) F.body.add(mesh(box(0.05, 0.06, 0.04), darkLeather, s * 0.1 * bw, legL - 0.02, 0.06 * bw)); // bolsinhas
  }
  if (!skel || chest) {
    const belt = mesh(new THREE.TorusGeometry(0.118 * bw, 0.016, 5, 20), darkLeather, 0, legL + 0.03, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.y = 0.72; // depois da rotação, y local = z do mundo
    F.body.add(belt);
    F.body.add(mesh(box(0.04, 0.035, 0.012), brass, 0, legL + 0.03, 0.118 * bw * 0.72 + 0.012));
  }

  // ---- braços (ombro > cotovelo > mão). arms[0] = esquerdo (escudo), arms[1] = direito (arma)
  const armX = 0.15 * bw + 0.035;
  const upL = (goblin ? 0.2 : 0.235) * (dwarf ? 0.92 : 1), foreL = upL * 0.92;
  const elbows: THREE.Group[] = [], hands: THREE.Group[] = [];
  for (const side of [1, -1]) {
    const arm = new THREE.Group();
    arm.position.set(side * armX, shoulderY, 0);
    arm.add(mesh(sph(0.055 * Math.max(lf, 0.6) * Math.sqrt(bw), 10, 8), upperArmM));
    arm.add(mesh(cyl(0.046 * lf, 0.037 * lf, upL, 10), upperArmM, 0, -upL / 2, 0));
    if (cm === 'plate') {
      // ombreiras em camadas
      const p1 = mesh(dome(0.088 * bw, 0.5, 14, 6), chestM!, 0, 0.012, 0);
      p1.scale.set(1.15, 0.8, 1);
      p1.rotation.z = -side * 0.4;
      const piping = mesh(new THREE.TorusGeometry(0.088*bw,0.0055,6,22),brass);
      piping.rotation.x = Math.PI/2;
      p1.add(piping);
      arm.add(p1);
      const p2 = mesh(dome(0.078 * bw, 0.45, 14, 5), chestM!, side * 0.012, -0.035, 0);
      p2.scale.set(1.12, 0.75, 0.96);
      p2.rotation.z = -side * 0.6;
      arm.add(p2);
      if (c.boss || chest?.id === 'dark_plate') for (let i = 0; i < 2; i++) {
        const sp = mesh(new THREE.ConeGeometry(0.018, 0.09, 6), chestM!, side * 0.04, 0.07, -0.02 + i * 0.04);
        sp.rotation.z = -side * 0.5;
        arm.add(sp);
      }
    }
    if (cm === 'leather' && !skel) arm.add(mesh(dome(0.064, 0.5, 10, 5), chestM!, 0, 0.005, 0).rotateZ(-side * 0.3)); // ombro de couro
    const elbow = new THREE.Group();
    elbow.position.y = -upL;
    elbow.rotation.x = -0.35;
    arm.add(elbow);
    elbow.add(mesh(sph(0.037 * lf, 8, 6), upperArmM));
    if (cm === 'cloth') {
      // manga larga
      const sleeve = mesh(cyl(0.045 * bw, 0.075 * bw, foreL * 0.85, 12, true), chestM!, 0, -foreL * 0.42, 0);
      (sleeve.material as THREE.Material).side = THREE.DoubleSide;
      elbow.add(sleeve);
      elbow.add(mesh(cyl(0.034, 0.028, foreL, 8), skin, 0, -foreL / 2, 0));
    } else {
      elbow.add(mesh(cyl(0.039 * lf, 0.03 * lf, foreL, 10), foreArmM, 0, -foreL / 2, 0));
      if (cm === 'leather' || cm === 'plate') elbow.add(mesh(cyl(0.042 * lf, 0.036 * lf, foreL * 0.5, 10), cm === 'plate' ? chestM! : darkLeather, 0, -foreL * 0.68, 0)); // braçadeira
    }
    const hand = new THREE.Group();
    hand.position.y = -foreL;
    elbow.add(hand);
    const fist = mesh(sph(0.036 * Math.max(lf, 0.7), 8, 6), handM, 0, -0.03, 0);
    fist.scale.set(0.85, 1.15, 1);
    hand.add(fist);
    arm.rotation.z = side * 0.1;
    F.body.add(arm);
    F.arms.push(arm);
    elbows.push(elbow);
    F.elbows.push(elbow);
    hands.push(hand);
    F.hands.push(hand);
  }

  // ---- pescoço e cabeça
  F.body.add(mesh(cyl(skel ? 0.018 : 0.038 * bw, skel ? 0.02 : 0.046 * bw, 0.075, 8), skin, 0, neckY + 0.015, 0.005));
  const headG = new THREE.Group();
  headG.position.set(0, neckY + 0.045 + headR, 0.012);
  F.body.add(headG);
  F.head = headG;
  const cranium = mesh(sph(headR, 16, 12), skin);
  cranium.scale.set(0.92, 1.04, 1);
  headG.add(cranium);
  const jaw = mesh(sph(headR * 0.78, 12, 8), skin, 0, -headR * 0.42, headR * 0.18);
  jaw.scale.set(orc ? 1.18 : 0.9, 0.72, 0.9);
  headG.add(jaw);
  if (skel) {
    const holes = COMMON.void();
    const soul = glow('#7fe8ff', MAT.fire);
    for (const ex of [-0.034, 0.034]) {
      headG.add(mesh(sph(0.024, 8, 6), holes, ex, 0.008, headR * 0.82));
      headG.add(mesh(sph(0.009, 6, 4), soul, ex, 0.008, headR * 0.9));
    }
    headG.add(mesh(new THREE.ConeGeometry(0.012, 0.03, 3), holes, 0, -0.028, headR * 0.9).rotateX(Math.PI));
    headG.add(mesh(box(headR * 0.9, 0.012, 0.02), lookMaterial('bone', '#e8e0cc'), 0, -headR * 0.55, headR * 0.72));
  } else {
    const nose = mesh(new THREE.ConeGeometry(headR * (goblin ? 0.2 : 0.13), headR * (goblin ? 0.95 : 0.36), 6), skin, 0, -headR * 0.1, headR * (goblin ? 1.2 : 0.98));
    nose.rotation.x = Math.PI / 2;
    headG.add(nose);
    // Arcadas e boca esculpidas acompanham o giro da cabeça.
    for (const side of [-1,1]) {
      const brow = mesh(sph(headR,10,6),hairM,side*headR*0.39,headR*0.245,headR*0.91);
      brow.scale.set(0.30,orc ? 0.093 : 0.056,0.065);
      brow.rotation.z = side * 0.19;
      brow.rotation.y = side * 0.42;
      headG.add(brow);
    }
    const lip = mesh(sph(headR,10,6),lit({color:grim(L.skin,0.86,0.31),mat:MAT.skin}),0,-headR*0.415,headR*0.878);
    lip.scale.set(0.28,0.034,0.045);
    headG.add(lip);
    // olhos: monstros brilham no escuro
    const eyeMat = goblin ? glow('#ffcf3a', MAT.fire) : orc ? glow('#ff4a2a', MAT.fire) : lit({ color: '#0d0d0d', mat: MAT.default });
    for (const ex of [-0.034, 0.034]) {
      const e = mesh(sph(goblin ? 0.017 : 0.012, 6, 4), eyeMat, ex * (goblin ? 1.2 : 1), headR * 0.08, headR * 0.923);
      e.scale.set(1.06,0.68,0.78);
      e.castShadow = false;
      headG.add(e);
    }
    if (goblin || elf || orc) for (const side of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(goblin ? 0.035 : 0.022, goblin ? 0.2 : orc ? 0.07 : 0.11, 4), skin, side * headR * 0.95, headR * 0.1, -0.01);
      ear.rotation.z = side * -1.25;
      ear.rotation.y = side * 0.3;
      headG.add(ear);
    }
    if (orc) for (const side of [-1, 1]) {
      const tusk = mesh(new THREE.ConeGeometry(0.012, 0.055, 5), lookMaterial('bone', '#e6dfc8'), side * 0.04, -headR * 0.45, headR * 0.72);
      tusk.rotation.x = -0.25;
      headG.add(tusk);
    }
  }
  // cabelo
  const style = H % 4;
  const showHair = !skel && (!headI || helmShape === 'halo');
  if (showHair && (style !== 3 || dwarf)) {
    const cap = mesh(dome(headR * 1.08, 0.52), hairM, 0, 0.012, -0.012);
    cap.rotation.x = -0.18;
    headG.add(cap);
    const locks = Array.from({length:13},(_,i)=>{
      const a = (i-6)*0.44, back = (1-Math.cos(a))*0.5;
      return sph(headR,8,6).scale(0.29,0.34+0.36*back+0.075*Math.sin(i*7),0.28)
        .rotateZ(0.28).translate(0,headR*(0.71-0.68*back),headR*0.76).rotateY(a);
    });
    headG.add(mesh(mergeGeometries(locks),hairM));
    if (style === 1 && !orc && !goblin) {
      const long = mesh(new THREE.CylinderGeometry(headR * 1.02, headR * 1.2, headR * 2.4, 14, 1, true, Math.PI - 1.2, 2.4), hairM, 0, -headR * 0.7, -0.005);
      (long.material as THREE.Material).side = THREE.DoubleSide;
      headG.add(long);
    } else if (style === 2) {
      headG.add(mesh(sph(headR * 0.32, 8, 6), hairM, 0, headR * 0.6, -headR * 0.75));
      headG.add(mesh(tube([[0, headR * 0.5, -headR * 0.9], [0, 0, -headR * 1.25], [0, -headR * 1.2, -headR * 1.3]], headR * 0.16, 8, 5), hairM));
    }
  }
  if (dwarf && !skel) {
    const beard = mesh(new THREE.ConeGeometry(headR * 0.95, headR * 2.5, 12), hairM, 0, -headR * 1.25, headR * 0.55);
    beard.rotation.x = Math.PI - 0.25;
    headG.add(beard);
    headG.add(mesh(new THREE.TorusGeometry(headR * 0.35, headR * 0.1, 5, 10, Math.PI), hairM, 0, -headR * 0.35, headR * 0.92).rotateZ(Math.PI));
  }
  // elmos e capuzes
  if (headI) {
    const hm = partMat(headI, hairM);
    if (helmShape === 'helm') {
      headG.add(mesh(dome(headR * 1.17, 0.56, 16, 8), hm, 0, 0.0, 0));
      headG.add(mesh(new THREE.TorusGeometry(headR * 1.14, 0.012, 5, 18), hm, 0, -headR * 0.15, 0).rotateX(Math.PI / 2));
      headG.add(mesh(box(0.022, headR * 0.95, 0.03), hm, 0, -headR * 0.25, headR * 1.12)); // nasal
      for (const s of [-1, 1]) {
        const cheek = mesh(box(0.012, headR * 0.9, headR * 0.7), hm, s * headR * 1.02, -headR * 0.45, headR * 0.3);
        cheek.rotation.y = s * 0.35;
        headG.add(cheek);
      }
      headG.add(mesh(new THREE.TorusGeometry(headR*1.17,0.006,6,24),brass,0,-headR*0.06,0).rotateX(Math.PI/2));
      const ridge = new THREE.TorusGeometry(headR*1.17,0.009,6,20,Math.PI);
      headG.add(mesh(ridge,brass).rotateY(Math.PI/2));
      if (c.boss) for (const s of [-1, 1]) {
        const horn = mesh(tube([[s * headR, headR * 0.4, 0], [s * headR * 1.9, headR * 0.9, -0.02], [s * headR * 2.1, headR * 2.0, -0.06]], 0.016, 10, 5), lookMaterial('bone', '#d9cfb8'));
        headG.add(horn);
      }
    } else if (helmShape === 'coif') {
      const coif = mesh(lathe([[headR * 1.1, headR * 0.35], [headR * 1.13, -headR * 0.2], [headR * 1.06, -headR * 0.9], [headR * 1.3, -headR * 1.45], [headR * 1.75, -headR * 1.85]], 18, 0.8, Math.PI * 2 - 1.6), hm);
      (coif.material as THREE.Material).side = THREE.DoubleSide;
      headG.add(coif);
      headG.add(mesh(dome(headR * 1.14, 0.5), hm, 0, headR * 0.28, 0));
    } else if (helmShape === 'hood') {
      // capuz fundo, aberto na frente, com ponta caída para trás
      const hood = mesh(lathe([[0, headR * 1.5], [headR * 0.85, headR * 1.3], [headR * 1.3, headR * 0.55], [headR * 1.35, -headR * 0.45], [headR * 1.7, -headR * 1.35], [headR * 2.35, -headR * 1.95]], 18, 0.62, Math.PI * 2 - 1.24), hm);
      (hood.material as THREE.Material).side = THREE.DoubleSide;
      headG.add(hood);
      headG.add(mesh(tube([[0, headR * 1.3, -headR * 0.6], [0, headR * 0.9, -headR * 1.5], [0, headR * 0.1, -headR * 1.8]], headR * 0.18, 8, 6), hm));
      // sombra no rosto
      const shade = mesh(dome(headR * 1.02, 0.42, 12, 6), lit({ color: '#050505', mat: MAT.default }), 0, headR * 0.1, headR * 0.12);
      shade.rotation.x = 0.9;
      headG.add(shade);
    } else if (helmShape === 'halo') {
      const halo = mesh(new THREE.TorusGeometry(headR * 1.55, 0.018, 6, 26), hm, 0, headR + 0.12, -0.04);
      halo.rotation.x = Math.PI / 2 - 0.25;
      halo.castShadow = false;
      headG.add(halo);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const spike = mesh(new THREE.ConeGeometry(0.012, 0.07, 4), hm, Math.cos(a) * headR * 1.55, headR + 0.16, Math.sin(a) * headR * 1.55 - 0.04);
        spike.castShadow = false;
        headG.add(spike);
      }
      F.fires.push(halo);
      const l = new THREE.PointLight('#ff8a3a', 1.6, 3.5, 1.6);
      l.position.set(0, headR + 0.15, 0);
      headG.add(l);
      F.lights.push(l);
    }
  }

  // ---- capa (dark fantasy): heróis, chefes e parte dos NPCs
  const wantsCloak = !goblin && cm !== 'cloth' && (!skel || !!c.boss) && (c.kind === 'pc' || !!c.boss || H % 3 !== 0);
  if (wantsCloak) {
    const color = c.boss ? '#6a1014' : CLOAKS[(H >>> 3) % CLOAKS.length];
    const cm2 = lit({ color, mat: MAT.cloth, pattern: 'noise', side: THREE.DoubleSide });
    const top = shoulderY + 0.03;
    const cape = new THREE.Group();
    cape.position.set(0, top, -0.01);
    cape.add(mesh(cloakGeometry(top - 0.07, 0.15 * bw, 0.25 * bw, 2.7, H), cm2));
    F.body.add(cape);
    F.cape = cape;
    const mantle = mesh(new THREE.TorusGeometry(0.1 * bw, 0.04, 6, 18), cm2, 0, top - 0.005, -0.005);
    mantle.rotation.x = Math.PI / 2;
    mantle.scale.y = 0.8;
    F.body.add(mantle);
    F.body.add(mesh(sph(0.018, 6, 4), brass, 0.07 * bw, top - 0.01, 0.07)); // broche
  }

  addHeldEquipment(c, F, hands, elbows[0], foreL * 0.5, () => 0.05);
  if (neckI) {
    const chain = mesh(new THREE.TorusGeometry(0.07 * bw, 0.004, 4, 16), brass, 0, neckY - 0.03, 0.02);
    chain.rotation.x = Math.PI / 2 - 0.5;
    F.body.add(chain);
    F.body.add(mesh(extrude([[0, 0.025], [0.02, 0], [0, -0.03], [-0.02, 0]], 0.008, 0.003), lookMaterial('gold', neckI.look?.color ?? '#d8dee6'), 0, neckY - 0.085, frontZ + 0.01));
  }
  F.height = headG.position.y + headR * 1.15 + (helmShape === 'halo' ? 0.2 : 0);
  if (goblin) F.body.rotation.x = 0.16;
}

function buildWolf(c: Creature, F: Figure) {
  const fur = lit({ color: grim(c.look.skin, 0.7, 0.9), mat: MAT.fur, pattern: 'noise', roughness: 1 });
  const dark = lit({ color: grim(c.look.hair, 0.7, 0.9), mat: MAT.fur, pattern: 'noise', roughness: 1 });
  const B = F.body;
  const chestS = mesh(sph(0.19, 14, 10), fur, 0, 0.52, 0.17);
  chestS.scale.set(0.85, 1, 1.1);
  B.add(chestS);
  const belly = mesh(cyl(0.16, 0.12, 0.42, 12), fur, 0, 0.52, -0.04);
  belly.rotation.x = Math.PI / 2;
  B.add(belly);
  const haunch = mesh(sph(0.145, 12, 8), fur, 0, 0.5, -0.26);
  haunch.scale.set(0.95, 1, 1.05);
  B.add(haunch);
  const ruff = mesh(sph(0.2, 12, 8), dark, 0, 0.6, 0.26);
  ruff.scale.set(0.92, 0.88, 0.7);
  B.add(ruff);
  B.add(mesh(dome(0.13, 0.5, 10, 5), dark, 0, 0.62, 0.0).rotateX(-0.2)); // pelos eriçados no dorso
  const neck = mesh(cyl(0.085, 0.12, 0.22, 10), fur, 0, 0.64, 0.34);
  neck.rotation.x = 0.95;
  B.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0.46);
  B.add(head);
  F.head = head;
  const skull = mesh(sph(0.105, 12, 10), fur);
  skull.scale.set(0.9, 0.85, 1.1);
  head.add(skull);
  const snout = mesh(cyl(0.035, 0.065, 0.2, 8), fur, 0, -0.03, 0.14);
  snout.rotation.x = Math.PI / 2;
  head.add(snout);
  head.add(mesh(sph(0.024, 6, 5), lit({ color: '#0a0a0a', mat: MAT.default }), 0, -0.01, 0.245));
  head.add(mesh(box(0.065, 0.025, 0.15), dark, 0, -0.075, 0.12));
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.035, 0.11, 4), dark, s * 0.055, 0.1, -0.02);
    ear.rotation.z = -s * 0.25;
    head.add(ear);
    const fang = mesh(new THREE.ConeGeometry(0.008, 0.03, 4), lookMaterial('bone', '#e8e0cc'), s * 0.022, -0.065, 0.2);
    fang.rotation.x = Math.PI;
    head.add(fang);
    const eye = mesh(sph(0.014, 6, 4), glow('#ffb02a', MAT.fire), s * 0.045, 0.025, 0.085);
    eye.castShadow = false;
    head.add(eye);
  }
  for (const [lx, lz, hind] of [[-0.09, 0.24, 0], [0.09, 0.24, 0], [-0.09, -0.26, 1], [0.09, -0.26, 1]] as const) {
    const leg = new THREE.Group();
    leg.position.set(lx, hind ? 0.44 : 0.46, lz);
    const up = new THREE.Group();
    up.rotation.x = hind ? -0.35 : 0.05;
    leg.add(up);
    up.add(mesh(cyl(0.05, 0.035, 0.22, 8), fur, 0, -0.11, 0));
    const low = new THREE.Group();
    low.position.y = -0.22;
    low.rotation.x = hind ? 0.75 : -0.05;
    up.add(low);
    low.add(mesh(cyl(0.03, 0.024, 0.2, 8), fur, 0, -0.1, 0));
    const paw = mesh(sph(0.036, 8, 6), dark, 0, -0.2, 0.02);
    paw.scale.set(1, 0.6, 1.4);
    low.add(paw);
    B.add(leg);
    F.legs.push(leg);
  }
  B.add(mesh(tube([[0, 0.54, -0.36], [0, 0.52, -0.52], [0, 0.4, -0.64], [0, 0.26, -0.68]], 0.038, 14, 6), dark));
  F.height = 0.86;
}

function buildSpider(c: Creature, F: Figure) {
  const chitin = lit({ color: grim(c.look.skin, 0.7, 0.85), mat: MAT.fur, pattern: 'noise', roughness: 0.6 });
  const dark = lit({ color: grim(c.look.hair, 0.7, 0.85), mat: MAT.fur, pattern: 'noise', roughness: 0.7 });
  const B = F.body;
  const ceph = mesh(sph(0.17, 14, 10), chitin, 0, 0.36, 0.1);
  ceph.scale.set(1, 0.68, 1.15);
  B.add(ceph);
  B.add(mesh(cyl(0.05, 0.06, 0.12, 8), dark, 0, 0.4, -0.1).rotateX(Math.PI / 2));
  const abd = mesh(sph(0.3, 18, 14), dark, 0, 0.5, -0.38);
  abd.scale.set(0.95, 0.85, 1.25);
  abd.rotation.x = -0.35;
  B.add(abd);
  // ampulheta vermelha no dorso (veneno)
  const mark = glow('#b01c16', MAT.fire);
  for (const s of [1, -1]) {
    const cone = mesh(new THREE.ConeGeometry(0.045, 0.08, 5), mark, 0, 0.74, -0.34 + s * 0.04);
    cone.rotation.x = s * Math.PI / 2 + 0.35;
    cone.castShadow = false;
    B.add(cone);
  }
  const eyeMat = glow('#ff3a2a', MAT.fire);
  for (const [ex, ey, ez] of [[-0.04, 0.44, 0.27], [0.04, 0.44, 0.27], [-0.075, 0.42, 0.25], [0.075, 0.42, 0.25], [-0.03, 0.4, 0.29], [0.03, 0.4, 0.29], [-0.09, 0.39, 0.22], [0.09, 0.39, 0.22]]) {
    const e = mesh(sph(0.016, 6, 4), eyeMat, ex, ey, ez);
    e.castShadow = false;
    B.add(e);
  }
  const bone = lookMaterial('bone', '#cfc4ae');
  for (const s of [-1, 1]) {
    B.add(segment(new THREE.Vector3(s * 0.04, 0.32, 0.25), new THREE.Vector3(s * 0.035, 0.2, 0.33), 0.03, 0.012, dark));
    B.add(mesh(new THREE.ConeGeometry(0.012, 0.07, 5), bone, s * 0.035, 0.17, 0.34).rotateX(Math.PI - 0.3));
  }
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const k = i % 4;
    const leg = new THREE.Group();
    leg.position.set(side * 0.1, 0.36, 0.2 - k * 0.09);
    leg.rotation.y = side * (0.45 + k * 0.6);
    const knee = new THREE.Vector3(0, 0.25, 0.3);
    const foot = new THREE.Vector3(0, -0.36, 0.62);
    leg.add(segment(new THREE.Vector3(0, 0, 0), knee, 0.035, 0.026, chitin));
    leg.add(mesh(sph(0.03, 6, 5), dark, knee.x, knee.y, knee.z));
    const mid = knee.clone().lerp(foot, 0.55).add(new THREE.Vector3(0, 0.04, 0));
    leg.add(segment(knee, mid, 0.026, 0.02, chitin));
    leg.add(segment(mid, foot, 0.02, 0.008, dark));
    B.add(leg);
    F.legs.push(leg);
  }
  F.height = 0.8;
}

// ---------------------------------------------------------------- objetos do cenário

export interface Built {
  obj: THREE.Object3D;
  lights: THREE.PointLight[];
  flames: THREE.Object3D[];
}

const M = {
  bark: () => lit({ color: '#2b2018', mat: MAT.wood, pattern: 'bark' }),
  deadBark: () => lit({ color: '#3a342d', mat: MAT.wood, pattern: 'bark' }),
  leaf: (c = '#1c3420') => lit({ color: c, mat: MAT.foliage, pattern: 'noise', flatShading: true }),
  stone: (c = '#5e5e66') => lit({ color: c, mat: MAT.stone, pattern: 'blocks', roughness: 0.95 }),
  // alvenaria parada no cenário (ruínas, torre, escada, pilares): a pedra da parede com relevo
  // de verdade (projeção pelo mundo; o objeto não se move). Sem as texturas, os blocos procedurais.
  masonry: (c = '#5e5e66') => {
    const tex = sharedTextures();
    if (!tex) return M.stone(c);
    const k = new THREE.Color(c), base = new THREE.Color('#6c6a70');
    // um pouco mais claro que a parede: soltos no campo, sem a sombra das salas
    // com contorno: toda peça desse material recebe reliefBoxes/reliefRound/reliefPlain
    return wallMaterial(tex, LAYER.wall, [0.95 * k.r / base.r, 0.98 * k.g / base.g, 0.92 * k.b / base.b], true);
  },
  rock: (c = '#4f5156') => lit({ color: c, mat: MAT.stone, pattern: 'noise', flatShading: true }),
  moss: () => lit({ color: '#263f20', mat: MAT.moss, pattern: 'noise' }),
  wood: () => lit({ color: '#3e2a1a', mat: MAT.wood, pattern: 'planks' }),
  cloth: (c: string) => lit({ color: c, mat: MAT.cloth, pattern: 'noise', side: THREE.DoubleSide }),
};

/** Chama de tocha (1) ou fogueira (2), com a base na origem: meia largura `w` e altura `h`. */
const flame = (style: 1 | 2, w: number, h: number): THREE.Object3D => fireMesh([0, 0, 0, w, h, style, -1, 0])!;

/** Galhos retorcidos recursivos (árvores mortas e copas). */
function branches(g: THREE.Group, from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number, m: THREE.Material, rnd: () => number, tips: THREE.Vector3[]) {
  const to = from.clone().addScaledVector(dir, len);
  g.add(segment(from, to, r, r * 0.65, m, 6));
  if (depth <= 0) { tips.push(to); return; }
  const n = depth > 1 ? 2 : 2 + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) {
    const nd = dir.clone().add(new THREE.Vector3((rnd() - 0.5) * 1.3, (rnd() - 0.2) * 0.7, (rnd() - 0.5) * 1.3)).normalize();
    branches(g, to, nd, len * (0.62 + rnd() * 0.15), r * 0.62, depth - 1, m, rnd, tips);
  }
}

export function buildProp(p: Prop, ambient: string, burning = true): Built {
  const g = new THREE.Group();
  const lights: THREE.PointLight[] = [];
  const flames: THREE.Object3D[] = [];
  const s = p.scale ?? 1;
  const seed = Math.floor(p.x * 73 + p.y * 151);
  const rnd = rng(seed);
  const day = ambient === 'day';
  const plant = forestProp(p.kind, seed);
  if (plant) {
    plant.position.set(p.x + .5, 0, p.y + .5);
    plant.rotation.y = p.rot;
    plant.scale.setScalar(s);
    return { obj: plant, lights, flames };
  }
  switch (p.kind) {
    case 'cypress': {
      // cipreste: chama escura e esguia, feita de camadas irregulares
      g.add(mesh(cyl(0.05, 0.09, 0.7, 7), M.bark(), 0, 0.35, 0));
      const leaf = M.leaf(day ? '#3a6a36' : '#2f5834');
      const prof = [[0, 0], [0.32, 0.25], [0.42, 0.9], [0.38, 1.7], [0.27, 2.5], [0.12, 3.1], [0, 3.35]];
      const body = jitterGeom(foldGeom(lathe(prof, 12), 7, 0.18, 0, 3.4), 0.1, seed);
      g.add(mesh(body, leaf, 0, 0.45, 0));
      for (let i = 0; i < 5; i++) {
        const a = rnd() * Math.PI * 2, h = 0.9 + rnd() * 2.0;
        const tuft = mesh(jitterGeom(new THREE.IcosahedronGeometry(0.22, 0), 0.08, seed + i), leaf, Math.cos(a) * 0.3, h, Math.sin(a) * 0.3);
        tuft.scale.y = 1.6;
        g.add(tuft);
      }
      g.scale.setScalar(s * 1.1);
      break;
    }
    case 'tree': {
      if (seed % 4 === 0) return buildProp({ ...p, kind: 'deadtree' }, ambient);
      const bark = M.bark();
      const trunk = mesh(jitterGeom(cyl(0.08, 0.16, 1.4, 8), 0.04, seed), bark, 0, 0.7, 0);
      trunk.rotation.z = (rnd() - 0.5) * 0.15;
      g.add(trunk);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + rnd(); const root = segment(new THREE.Vector3(0, 0.25, 0), new THREE.Vector3(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35), 0.07, 0.03, bark); g.add(root); }
      const tips: THREE.Vector3[] = [];
      branches(g, new THREE.Vector3(0, 1.3, 0), new THREE.Vector3(0, 1, 0), 0.5, 0.07, 2, bark, rnd, tips);
      const leaf = M.leaf(day ? '#4a7438' : '#355c34');
      for (const t of tips) {
        const cl = mesh(jitterGeom(new THREE.IcosahedronGeometry(0.34 + rnd() * 0.14, 1), 0.16, seed + Math.floor(t.x * 100)), leaf, t.x, t.y, t.z);
        cl.scale.y = 0.8;
        g.add(cl);
      }
      g.add(mesh(jitterGeom(new THREE.IcosahedronGeometry(0.5, 1), 0.18, seed), leaf, 0, 2.05, 0));
      g.scale.setScalar(s);
      break;
    }
    case 'deadtree': {
      const bark = M.deadBark();
      const trunk = mesh(jitterGeom(cyl(0.07, 0.17, 1.2, 7), 0.05, seed), bark, 0, 0.6, 0);
      trunk.rotation.z = (rnd() - 0.5) * 0.25;
      g.add(trunk);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + rnd(); g.add(segment(new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(Math.cos(a) * 0.4, -0.02, Math.sin(a) * 0.4), 0.07, 0.025, bark)); }
      const tips: THREE.Vector3[] = [];
      for (let i = 0; i < 3; i++) {
        const d = new THREE.Vector3((rnd() - 0.5) * 1.4, 0.8, (rnd() - 0.5) * 1.4).normalize();
        branches(g, new THREE.Vector3(0, 1.0 + i * 0.12, 0), d, 0.55, 0.06, 2, bark, rnd, tips);
      }
      // corvo empoleirado de vez em quando
      if (seed % 3 === 0 && tips.length) {
        const t = tips[0];
        const crow = lit({ color: '#0e0e10', mat: MAT.default });
        const bodyC = mesh(sph(0.06, 8, 6), crow, t.x, t.y + 0.05, t.z);
        bodyC.scale.set(0.8, 0.8, 1.4);
        g.add(bodyC);
        g.add(mesh(sph(0.035, 6, 5), crow, t.x, t.y + 0.1, t.z + 0.06));
        const eye = mesh(sph(0.008, 4, 3), glow('#ff3020', MAT.fire), t.x + 0.02, t.y + 0.11, t.z + 0.085);
        g.add(eye);
      }
      g.scale.setScalar(s * 1.1);
      break;
    }
    case 'rock': {
      // pedra com musgo escaneada (quando já carregou); senão a procedural abaixo
      const pc = modelPiece('rock', seed);
      if (pc) {
        const r = pieceMesh(pc, 1.0, 0.8);
        r.rotation.y = rnd() * Math.PI * 2;
        g.add(r);
        g.scale.setScalar(s);
        break;
      }
      const geo = jitterGeom(new THREE.DodecahedronGeometry(0.42, 1), 0.2, seed);
      const r = mesh(geo, M.rock(), 0, 0.22, 0);
      r.scale.set(1.2, 0.72, 1);
      r.rotation.y = rnd() * 3;
      g.add(r);
      const mossCap = mesh(jitterGeom(dome(0.4, 0.3, 10, 4), 0.06, seed + 2), M.moss(), 0, 0.33, 0);
      mossCap.scale.set(1.15, 0.6, 0.95);
      g.add(mossCap);
      for (let i = 0; i < 3; i++) {
        const a = rnd() * Math.PI * 2;
        g.add(mesh(jitterGeom(new THREE.DodecahedronGeometry(0.08 + rnd() * 0.1, 0), 0.05, seed + 3 + i), M.rock('#45474c'), Math.cos(a) * 0.48, 0.06, Math.sin(a) * 0.48));
      }
      g.scale.setScalar(s);
      break;
    }
    case 'torch': {
      // sapata de pedra, haste cintada de ferro e a cesta com o feixe de estopa e breu
      const iron = COMMON.iron();
      g.add(mesh(lathe([[0.2, 0], [0.2, 0.05], [0.17, 0.08], [0.15, 0.14], [0.07, 0.17], [0, 0.17]], 10), M.rock('#55565a'), 0, 0, 0));
      g.add(mesh(cyl(0.036, 0.05, 1.12, 8), M.wood(), 0, 0.7, 0));
      for (const [y, r] of [[0.2, 0.062], [0.72, 0.05], [1.19, 0.05]]) g.add(mesh(cyl(r, r, 0.045, 10), iron, 0, y, 0));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a);
        g.add(mesh(tube([[c * 0.045, 1.19, n * 0.045], [c * 0.1, 1.25, n * 0.1], [c * 0.105, 1.34, n * 0.105], [c * 0.13, 1.42, n * 0.13]], 0.0085, 8, 4), iron));
      }
      for (const [y, r] of [[1.27, 0.103], [1.37, 0.112]]) { const q = mesh(new THREE.TorusGeometry(r, 0.008, 5, 18), iron, 0, y, 0); q.rotation.x = Math.PI / 2; g.add(q); }
      g.add(mesh(jitterGeom(new THREE.CylinderGeometry(0.085, 0.05, 0.15, 9, 2), 0.012, seed), M.cloth('#21160d'), 0, 1.29, 0));
      if (!burning) break;
      const f = flame(1, 0.145, 0.52);
      f.position.y = 1.33;
      g.add(f);
      flames.push(f);
      // alcance igual ao das regras: 6 m de luz plena + 6 m de penumbra (8 quadrados)
      const l = new THREE.PointLight('#ffa050', ambient === 'night' ? 5.5 : 4, 9, 1.25);
      l.position.y = 1.55;
      g.add(l);
      lights.push(l);
      break;
    }
    case 'brazier': {
      const metal = COMMON.iron();
      g.add(mesh(lathe([[0.12, 0], [0.2, 0.03], [0.3, 0.16], [0.33, 0.24], [0.3, 0.24], [0.27, 0.17], [0.0, 0.12]], 16), metal, 0, 0.45, 0));
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        g.add(mesh(tube([[Math.cos(a) * 0.14, 0.48, Math.sin(a) * 0.14], [Math.cos(a) * 0.24, 0.25, Math.sin(a) * 0.24], [Math.cos(a) * 0.26, 0.0, Math.sin(a) * 0.26]], 0.022, 8, 5), metal));
      }
      const coals = burning ? glow('#b8320a', MAT.fire) : M.rock('#1c1a1a');
      for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, rr = rnd() * 0.18; const coal = mesh(jitterGeom(new THREE.DodecahedronGeometry(0.06, 0), 0.03, seed + i), coals, Math.cos(a) * rr, 0.62, Math.sin(a) * rr); coal.castShadow = false; g.add(coal); }
      if (!burning) { g.scale.setScalar(s); break; }
      const f = flame(2, 0.27, 0.78); f.position.y = 0.62; g.add(f); flames.push(f);
      const l = new THREE.PointLight('#ff8a3a', 6.5, 9.5, 1.25);
      l.position.y = 1.1;
      g.add(l);
      lights.push(l);
      g.scale.setScalar(s);
      break;
    }
    case 'pillar': {
      const st = M.masonry('#6a6a72');
      const broken = seed % 3 === 1;
      // peças redondas: mapeamento cilíndrico (sem costura) e contorno pelo raio; só o capitel tem topo livre
      const plinth = mesh(lathe([[0.36, 0], [0.36, 0.12], [0.3, 0.16], [0.28, 0.26], [0, 0.26]], 16), st);
      reliefRound(plinth, 0.33, s);
      g.add(plinth);
      const h = broken ? 1.3 + rnd() * 0.6 : 2.3;
      const shaft = mesh(foldGeom(cyl(0.24, 0.27, h, 20), 10, 0.06, 0, h), st, 0, 0.26 + h / 2, 0); // caneluras
      reliefRound(shaft, 0.255, s);
      g.add(shaft);
      if (!broken) {
        const cap = mesh(lathe([[0, 0], [0.26, 0], [0.34, 0.1], [0.38, 0.18], [0.38, 0.26], [0, 0.26]], 16), st, 0, 0.26 + h, 0);
        reliefRound(cap, 0.36, s, 0.26, 0.38, true);
        g.add(cap);
      } else {
        const chunk = mesh(jitterGeom(new THREE.CylinderGeometry(0.22, 0.25, 0.18, 10), 0.12, seed), st, 0, 0.26 + h + 0.05, 0);
        reliefRound(chunk, 0.235, s);
        g.add(chunk);
      }
      if (broken) g.add(mesh(jitterGeom(new THREE.DodecahedronGeometry(0.18, 0), 0.06, seed + 9), M.rock('#5a5a60'), 0.45, 0.12, 0.2));
      if (seed % 2 === 0) g.add(mesh(cyl(0.262, 0.292, 0.55, 20), M.moss(), 0, 0.5, 0));
      g.scale.setScalar(s);
      break;
    }
    case 'tower': {
      const st = M.masonry('#5e5e66');
      const body = mesh(lathe([[1.5, 0], [1.42, 0.6], [1.28, 2.5], [1.24, 5.4], [0, 5.4]], 22), st);
      reliefRound(body, 1.33, 1, 5.4, 1.24, true);
      g.add(body);
      // ameias irregulares, algumas caídas
      const merlons: THREE.Mesh[] = [];
      for (let i = 0; i < 12; i++) {
        if (rnd() < 0.25) continue;
        const a = (i / 12) * Math.PI * 2;
        const hh = 0.35 + rnd() * 0.35;
        merlons.push(mesh(box(0.42, hh, 0.32), st, Math.cos(a) * 1.16, 5.4 + hh / 2, Math.sin(a) * 1.16).rotateY(-a) as THREE.Mesh);
      }
      reliefBoxes(merlons, 5.4);
      merlons.forEach((m) => g.add(m));
      g.add(mesh(cyl(1.42, 1.56, 1.2, 22), M.moss(), 0, 0.6, 0));
      const dark = COMMON.void();
      // porta em arco e seteiras
      g.add(mesh(box(0.7, 1.1, 0.2), dark, 0, 0.55, 1.4));
      g.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.2, 12, 1, false, -Math.PI / 2, Math.PI), dark, 0, 1.1, 1.4).rotateX(Math.PI / 2));
      for (let i = 0; i < 3; i++) { const a = 0.6 + i * 2.1; g.add(mesh(box(0.1, 0.55, 0.2), dark, Math.sin(a) * 1.25, 2.6 + i * 0.8, Math.cos(a) * 1.25).rotateY(a)); }
      break;
    }
    case 'ruin': {
      const st = M.masonry('#5a5a62');
      // muro com janela em arco e topo quebrado
      const blocks = [
        mesh(box(0.55, 1.9, 0.45), st, -0.65, 0.95, 0),
        mesh(box(0.55, 1.4 + rnd() * 0.5, 0.45), st, 0.65, 0.8, 0),
        mesh(box(0.75, 0.6, 0.45), st, 0, 0.3, 0),
      ];
      const arch = mesh(new THREE.TorusGeometry(0.42, 0.12, 6, 12, Math.PI), st, 0, 1.35, 0);
      reliefPlain(arch);
      g.add(arch);
      for (let i = 0; i < 4; i++) blocks.push(mesh(box(0.3 + rnd() * 0.2, 0.2, 0.42), st, -0.75 + i * 0.25, 1.95 + rnd() * 0.15, 0));
      reliefBoxes(blocks);
      blocks.forEach((b) => g.add(b));
      g.add(mesh(box(0.6, 0.3, 0.46), M.moss(), -0.5, 1.7, 0));
      for (let i = 0; i < 4; i++) g.add(mesh(jitterGeom(new THREE.DodecahedronGeometry(0.15 + rnd() * 0.12, 0), 0.06, seed + i), M.rock(), (rnd() - 0.5) * 1.8, 0.1, 0.4 + rnd() * 0.4));
      break;
    }
    case 'stairs': {
      const st = M.masonry('#4c4c52');
      const blocks: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) blocks.push(mesh(box(1.7, 0.12, 0.33), st, 0.5, -i * 0.24 - 0.06, -0.35 + i * 0.32));
      for (const sx of [-0.45, 1.45]) blocks.push(mesh(box(0.2, 0.5, 2.2), st, sx, 0.05, 0.5));
      reliefBoxes(blocks);
      blocks.forEach((b) => g.add(b));
      g.add(mesh(box(2.6, 0.1, 2.6), COMMON.void(), 0.5, -1.5, 0.4));
      // arco de entrada
      const arch = mesh(new THREE.TorusGeometry(1.0, 0.13, 6, 14, Math.PI), st, 0.5, 0.25, -0.45);
      reliefPlain(arch);
      g.add(arch);
      break;
    }
    case 'grave': {
      const st = M.stone('#55555c');
      const slab = mesh(extrude([[-0.22, 0], [0.22, 0], [0.22, 0.55], [0.12, 0.7], [-0.12, 0.7], [-0.22, 0.55]], 0.1, 0.015), st, 0, 0, 0);
      slab.rotation.x = -0.08 - rnd() * 0.12;
      slab.rotation.z = (rnd() - 0.5) * 0.15;
      g.add(slab);
      g.add(mesh(box(0.04, 0.22, 0.02), COMMON.void(), 0, 0.45, 0.06));
      g.add(mesh(box(0.14, 0.04, 0.02), COMMON.void(), 0, 0.49, 0.06));
      const mound = mesh(dome(0.35, 0.5, 10, 4), lit({ color: '#241c14', mat: MAT.dirt, pattern: 'noise' }), 0, 0, 0.45);
      mound.scale.set(0.8, 0.35, 1.3);
      g.add(mound);
      g.scale.setScalar(s);
      break;
    }
    case 'bones': {
      const bone = lookMaterial('bone', '#cfc6b0');
      const skull = mesh(sph(0.08, 10, 8), bone, 0.1, 0.07, 0);
      g.add(skull);
      for (const ex of [-0.025, 0.025]) g.add(mesh(sph(0.018, 5, 4), COMMON.void(), 0.1 + ex, 0.08, 0.07));
      for (let i = 0; i < 5; i++) {
        const a = rnd() * Math.PI * 2;
        const b = mesh(cyl(0.012, 0.012, 0.28 + rnd() * 0.1, 5), bone, Math.cos(a) * 0.2, 0.02, Math.sin(a) * 0.2);
        b.rotation.set(Math.PI / 2, 0, a);
        g.add(b);
      }
      const rib = mesh(new THREE.TorusGeometry(0.1, 0.01, 4, 10, Math.PI), bone, -0.15, 0.02, 0.1);
      rib.rotation.x = -Math.PI / 2 + 0.3;
      g.add(rib);
      break;
    }
    case 'banner': {
      const iron = COMMON.iron();
      g.add(mesh(cyl(0.025, 0.03, 2.2, 7), M.wood(), 0, 1.1, 0));
      g.add(mesh(cyl(0.015, 0.015, 0.6, 5), iron, 0.0, 2.05, 0.0).rotateZ(Math.PI / 2));
      const cloth = new THREE.PlaneGeometry(0.55, 1.0, 6, 10);
      const pos = cloth.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        const rag = y < -0.42 ? Math.abs(Math.sin(x * 25)) * 0.12 : 0;
        pos.setXYZ(i, x, y + rag, Math.sin(y * 5 + x * 3) * 0.03);
      }
      cloth.computeVertexNormals();
      g.add(mesh(cloth, M.cloth('#c8921c'), 0, 1.53, 0.075));
const red = M.cloth('#7a1518'), sun = () => sunMesh(0.23, 2, { ray: red, gold: M.cloth('#e0b23c'), line: M.cloth('#3a0a0b') }, (x, y) => Math.sin((y + 0.03) * 5 + x * 3) * 0.03);
      const front = sun();
      front.position.set(0, 1.56, 0.081);
      g.add(front);
      for (const y of [0.485, -0.36]) { // barras carmesins
        const bar = new THREE.PlaneGeometry(0.55, 0.035, 6, 1), q = bar.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin((q.getY(i) + y) * 5 + q.getX(i) * 3) * 0.03 + 0.004);
        g.add(mesh(bar, red, 0, 1.53 + y, 0.075));
      }
      break;
    }
  }
  if (p.kind === 'tree' || p.kind === 'cypress' || p.kind === 'deadtree') batchRigid(new Set([g]));
  g.position.set(p.x + 0.5, 0, p.y + 0.5);
  g.rotation.y = p.kind === 'stairs' || p.kind === 'ruin' ? Math.round(p.rot / (Math.PI / 2)) * (Math.PI / 2) : p.rot;
  return { obj: g, lights, flames };
}

/** Peças de um baú que a abertura anima (ver chestfx.ts). Sacos não têm tampa. */
export interface ContainerParts {
  obj: THREE.Group;
  /** Tampa com o pivô na dobradiça (rotation.x negativo abre para trás). */
  lid: THREE.Object3D | null;
  /** Corpo inteiro (com a tampa), escalado a partir do chão para amassar e esticar. */
  body: THREE.Object3D | null;
  /** Tesouro aceso por dentro: aparece com a tampa aberta se houver o que pegar. */
  gold: THREE.Object3D | null;
  /** Materiais do brilho do ouro (a cor base de cada um fica em userData.base). */
  goldMats: THREE.MeshBasicMaterial[];
  /** Cadeado do baú (filho de `obj`, solto do corpo: cai quando abre) e a alça dele, que gira no pino esquerdo. */
  lock: THREE.Object3D | null;
  shackle: THREE.Object3D | null;
  /** Saquinho: o grupo todo, a boca franzida e o cordão (ver `bag_frame` em chestfx.rs). */
  pouch: THREE.Object3D | null;
  mouth: THREE.Object3D | null;
  cord: THREE.Object3D | null;
}

/** Ângulo da tampa aberta em repouso (o Rust usa o mesmo em `chestfx.rs`). */
export const LID_OPEN = -1.9;

export function buildContainer(b: Container): ContainerParts {
  const g = new THREE.Group();
  let lid: THREE.Object3D | null = null, body: THREE.Group | null = null, gold: THREE.Group | null = null;
  const goldMats: THREE.MeshBasicMaterial[] = [];
  let lockG: THREE.Group | null = null, shackle: THREE.Group | null = null;
  let pouchG: THREE.Group | null = null, mouth: THREE.Mesh | null = null, cord: THREE.Mesh | null = null;
  if (b.kind === 'chest') {
    const wood = lit({ color: '#3d2716', mat: MAT.wood, pattern: 'planks' });
    const iron = COMMON.iron();
    body = new THREE.Group();
    body.add(mesh(box(0.7, 0.38, 0.45), wood, 0, 0.19, 0));
    for (const x of [-0.27, 0, 0.27]) body.add(mesh(box(0.045, 0.4, 0.47), iron, x, 0.2, 0));
    for (const [x, z] of [[-0.34, -0.21], [0.34, -0.21], [-0.34, 0.21], [0.34, 0.21]]) body.add(mesh(box(0.05, 0.4, 0.05), iron, x, 0.2, z));
    const lidG = new THREE.Group();
    lidG.position.set(0, 0.38, -0.225);
    const top = mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.7, 14, 1, false, 0, Math.PI), wood, 0, 0, 0.225);
    top.rotation.z = Math.PI / 2; // eixo do meio cilindro ao longo de x: a tampa curva de trás para a frente
    lidG.add(top);
    // fundo da tampa: sem ele, aberta, dá para ver o vazio do meio cilindro
    const under = mesh(box(0.66, 0.012, 0.43), lit({ color: '#24160c', mat: MAT.wood, pattern: 'planks' }), 0, 0.004, 0.225);
    lidG.add(under);
    for (const x of [-0.27, 0.27]) {
      const band = mesh(new THREE.TorusGeometry(0.228, 0.022, 4, 12, Math.PI), iron, x, 0, 0.225);
      band.rotation.y = Math.PI / 2;
      lidG.add(band);
    }
    const lock = lit({ color: '#8a7040', mat: MAT.gold, metalness: 0.9, roughness: 0.35 });
    lidG.add(mesh(box(0.1, 0.12, 0.04), b.locked ? iron : lock, 0, -0.01, 0.46));
    body.add(lidG);
    lid = lidG;
    // tesouro: monte de moedas aceso por dentro (o brilho é a "luz" do baú; sem PointLight nova)
    // monte mais escuro e moedas claras por cima: o tesouro tem textura em vez de virar um bloco branco
    const heapMat = glow('#8a5512', MAT.gold), coinMat = glow('#e0a83a', MAT.gold);
    for (const m of [heapMat, coinMat]) { m.userData.base = m.color.clone(); goldMats.push(m); }
    gold = new THREE.Group();
    // a caixa é maciça: o tesouro fica logo acima da borda (0,38), como um monte baixo
    const heap = mesh(mergeGeometries([
      box(0.62, 0.02, 0.38).translate(0, 0.383, 0),
      new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.29, 0.06, 0.17).translate(0, 0.385, 0),
    ]), heapMat);
    const coins: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39996, r = 0.06 + 0.13 * Math.sqrt((i + 0.5) / 16);
      const c = cyl(0.034, 0.034, 0.008, 10).rotateX(0.5 * Math.sin(i * 1.7)).rotateZ(0.4 * Math.cos(i * 2.3));
      coins.push(c.translate(Math.cos(a) * r * 1.5, 0.398 + 0.045 * (1 - r / 0.19), Math.sin(a) * r * 0.8));
    }
    gold.add(heap, mesh(mergeGeometries(coins), coinMat));
    gold.traverse((o) => { o.castShadow = false; });
    gold.visible = b.open && !!(b.items.length || b.gold);
    body.add(gold);
    g.add(body);
    if (b.open) lidG.rotation.x = LID_OPEN;
    // cadeado pendurado na argola do fecho: fica solto do corpo para poder cair quando o baú abre
    // (posição e giro vêm de `chest_frame` no Rust; a origem é o centro do corpo dele)
    lockG = new THREE.Group();
    const steel = lit({ color: '#2c2d33', mat: MAT.plate, metalness: 0.9, roughness: 0.42 });
    lockG.add(mesh(box(0.095, 0.085, 0.045), steel, 0, 0, 0));
    lockG.add(mesh(box(0.014, 0.028, 0.006), lit({ color: '#0c0c0e', mat: MAT.plate }), 0, -0.006, 0.0235));
    lockG.add(mesh(box(0.104, 0.01, 0.05), lock, 0, 0.0365, 0)); // friso de latão no topo
    shackle = new THREE.Group();
    shackle.position.set(-0.028, 0.0425, 0); // pino esquerdo: a alça abre girando em torno dele
    shackle.add(mesh(new THREE.TorusGeometry(0.028, 0.0085, 5, 12, Math.PI), steel, 0.028, 0, 0));
    shackle.add(mesh(cyl(0.0085, 0.0085, 0.014, 5), steel, 0, 0.002, 0));
    shackle.add(mesh(cyl(0.0085, 0.0085, 0.014, 5), steel, 0.056, 0.002, 0));
    lockG.add(shackle);
    lockG.position.set(0, 0.27, 0.275);
    g.add(lockG);
  } else {
    // saquinho de moedas largado no canto da casa (no centro, ficaria escondido sob quem está em cima)
    const cloth = lit({ color: '#9a7646', mat: MAT.cloth, pattern: 'noise' });
    const pouch = new THREE.Group();
    pouchG = pouch;
    const body = mesh(jitterGeom(new THREE.SphereGeometry(0.13, 12, 9), 0.025, 3), cloth, 0, 0.11, 0);
    body.scale.set(1, 0.85, 1);
    pouch.add(body);
    mouth = mesh(cyl(0.035, 0.065, 0.08, 8), cloth, 0, 0.23, 0); // boca franzida
    mouth.geometry.translate(0, 0.04, 0); // pivô na base: a boca abre para cima
    mouth.position.y = 0.19;
    pouch.add(mouth);
    cord = mesh(new THREE.TorusGeometry(0.042, 0.009, 4, 10), COMMON.darkLeather(), 0, 0.22, 0).rotateX(Math.PI / 2); // cordão
    pouch.add(cord);
    // moedas que escaparam brilham um pouco, para o saquinho chamar a atenção no chão escuro
    const coin = glow('#c99a3a', MAT.gold);
    for (const [x, z, r] of [[0.15, 0.05, 0.3], [0.1, 0.15, 1.1], [0.2, 0.13, 2]] as const) {
      const m = mesh(cyl(0.03, 0.03, 0.008, 10), coin, x, 0.005, z);
      m.rotation.y = r;
      pouch.add(m);
    }
    pouch.position.set(0.24, 0, 0.24);
    pouch.rotation.y = 0.6;
    g.add(pouch);
  }
  g.position.set(b.x + 0.5, 0, b.y + 0.5);
  g.rotation.y = b.rot;
  return { obj: g, lid, body, gold, goldMats, lock: lockG, shackle, pouch: pouchG, mouth, cord };
}
