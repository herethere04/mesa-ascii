import { core, numbers } from '../rust/core';
import * as THREE from 'three';
import type { Creature, GameState, SceneData } from '../game/types';
import { PostFX } from './post';
import { glow, groundMaterial, TILE_INDEX, wallMaterial, type GroundUniforms } from './materials';
import { LAYER, texturesLoaded, worldTextures, type TexSet } from './textures';
import { adaptRelief, reliefWalls, slowRelief, syncRelief, updateReliefLights } from './relief';
import { buildGrass } from './grass';
import { LightPool } from './lightpool';
import { showroomPieces } from './showroom';
import { loadModels } from './models';
import { buildDust, buildEmbers, FX_TIME } from './particles';
import { hitJuice, juiceStep, shake } from './juice';
import fieldUrl from './fx/field.png';
import { animateViews, type AnimatedView } from './actors';
import { CHANNEL, SpellFx } from './spellfx';
import { Swipes, weaponCode } from './swipe';
import { Stars } from './stun';
import { ITEMS } from '../game/items';
import { EarthFx } from './earthfx';
import type { GameEvent } from '../game/engine';
import { buildContainer, buildCreature, buildProp, freeGeometry, lookKey, type ContainerParts } from './builders';
import { ChestFx } from './chestfx';
import { carriedLight } from '../game/vision';
import { loading } from './loading';
import { hpParts } from './hpbar';
import { townOf } from '../game/mapas';
import { fixtureAt, isLit, lightsKey } from '../game/luzes';
import { TownView } from './town/town';
import { townU } from './town/material';
import { insideU } from './dentro';
import { flameU } from './chama';

// Renderizador: cena 3D -> alvo com 2 saídas (cor + info) -> acabamento (post.ts) na tela.

/** Câmera do jogador: diagonal fixa, olhando de cima, centrada no personagem. */
const FOLLOW_AZ = 0.6;
const FOLLOW_PITCH = 0.95;
/** Quanto o jogador pode inclinar a câmera (de bem baixo, ~32°, a quase de cima, ~80°). */
const FOLLOW_PITCH_MIN = 0.32, FOLLOW_PITCH_MAX = 1.5;
const FOLLOW_MIN = 6;
const FOLLOW_MAX = 24;

interface CreatureView extends AnimatedView {
  id: string;
  key: string;
  last: { x: number; y: number; sceneId: string };
  label: HTMLDivElement;
  hpBar: HTMLDivElement;
  carry: THREE.PointLight | null;
  tile: { x: number; y: number };
  shown: boolean;
  /** Formato da arma na mão (rastro do golpe) e se a lâmina é de brasa. */
  weapon?: string;
  fireBlade: boolean;
  /** Algo na outra mão (escudo ou segunda arma): a arma de duas mãos vira golpe de uma. */
  offHand: boolean;
  /** PV mostrados (estado na tela, descontando os golpes já animados): força e golpe fatal da reação. */
  hp: number;
  maxHp: number;
}

/** Acerto ou erro que espera a lâmina passar pelo alvo. */
interface PendingHit { id: string; from: string; amount: number; crit: boolean; miss: boolean }

export interface PointerInfo {
  cell: { x: number; y: number } | null;
  /** Construção fechada sob o mouse (só na cidade). */
  house: number | null;
  button: number;
  clientX: number;
  clientY: number;
  shift: boolean;
}

export interface LocalView {
  selectedId: string | null;
  currentTurnId: string | null;
  isDm: boolean;
  myIds: Set<string>;
  reach: Float32Array | null; // custos em pés (overlay de alcance)
  reachMax: number;
  path: { x: number; y: number }[] | null;
  targetCell: { x: number; y: number } | null;
  hover: { x: number; y: number } | null;
  showHp: boolean;
  /** Áreas de magia no chão (e a mira): casas e cor (ver zoneTint). */
  zones: { cells: number[]; tint: number }[];
}

// Panorama HDR pequeno, filtrado pelo Three (PMREM). O céu frio, o horizonte
// escuro e dois reflexos quentes dão leitura ao metal mesmo longe das tochas.
function reflectionSky() {
  const w = 256, h = w / 2;
  const data = new Uint16Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    const lat = Math.PI * ((j + 0.5) / h - 0.5);
    const y = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const az = 2 * Math.PI * ((i + 0.5) / w - 0.5);
      const x = Math.cos(az) * Math.cos(lat), z = Math.sin(az) * Math.cos(lat);
      const ridge = 0.08 + 0.055 * Math.sin(9 * az) + 0.04 * Math.cos(17 * az);
      const sky = THREE.MathUtils.smoothstep(y, ridge, ridge + 0.14);
      const cold = sky * (0.45 + 0.55 * y + 10 * Math.pow(Math.max(0, -0.73*x + 0.57*y + 0.375*z), 36));
      const gold = 0.07 * Math.max(0, -y) + Math.exp(-38 * (y - 0.12) ** 2)
        * (4 * Math.pow(Math.max(0, x), 16) + 1.8 * Math.pow(Math.max(0, -z), 24));
      const k = 4 * (j * w + i);
      data[k] = THREE.DataUtils.toHalfFloat(0.52 * cold + gold);
      data[k+1] = THREE.DataUtils.toHalfFloat(0.71 * cold + 0.51 * gold);
      data[k+2] = THREE.DataUtils.toHalfFloat(cold + 0.22 * gold);
      data[k+3] = 15360; // 1 em meia precisão
    }
  }
  const sky = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.minFilter = sky.magFilter = THREE.LinearFilter;
  sky.needsUpdate = true;
  return sky;
}

/** Programa do three (WebGLProgram) visto pelo preparo: estado da compilação e contagem de uso. */
interface WarmProgram { usedTimes: number; isReady(): boolean }
/** Programas novos compilando ao mesmo tempo no preparo. */
const WARM_BATCH = 8;
/** Objetos por desenho de aquecimento. */
const WARM_DRAW = 6;
/** Máximo de programas presos (variantes de luz/relevo acumulam; acima disso o three volta a apagar). */
const PIN_MAX = 220;

/** Cede a vez ao navegador (um quadro, ou um instante se a aba estiver oculta e o rAF parado). */
const breathe = () => new Promise<void>((ok) => {
  const t = setTimeout(ok, 60);
  requestAnimationFrame(() => { clearTimeout(t); setTimeout(ok, 0); });
});

/** O que faz dois materiais usarem o mesmo programa: centenas de peças da mesma cor de shader compilam uma vez só. */
function shaderSignature(m: THREE.Material): string {
  if (m instanceof THREE.ShaderMaterial) return m.uuid;
  const s = m as THREE.MeshStandardMaterial;
  return [m.type, m.customProgramCacheKey(), m.side, m.transparent, m.blending, m.alphaTest, m.vertexColors, s.flatShading, s.fog,
    s.map?.uuid, s.normalMap?.uuid, s.roughnessMap?.uuid, s.metalnessMap?.uuid, s.emissiveMap?.uuid, s.alphaMap?.uuid, s.aoMap?.uuid,
    Object.keys(m.defines ?? {})].join('|');
}

/** Libera as geometrias montadas para este objeto; as dos modelos prontos (.glb) são de todos e ficam. */
let shared: Renderer | null = null;
/**
 * A mesa reaproveita seu contexto WebGL entre partidas. Cria na primeira vez;
 * depois só muda de tela (solte com `detach` ao sair). Assim nada é compilado duas vezes.
 */
export function takeRenderer(container: HTMLElement): Renderer {
  if (shared && !shared.isDisposed && !shared.lost) shared.attach(container);
  else {
    if (shared && !shared.isDisposed) shared.dispose();
    shared = new Renderer(container);
  }
  return shared;
}

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  private rt: THREE.WebGLRenderTarget;
  private post: PostFX;
  private hemi = new THREE.HemisphereLight('#3a4e78', '#0d120a', 0.9);
  private moon = new THREE.DirectionalLight('#9fb4ff', 1.4);
  /** Luz de recorte (sem sombra), do lado oposto: dá volume às figuras. */
  private rim = new THREE.DirectionalLight('#ffb98a', 0.35);
  private rainOn = false;
  private embers: THREE.Points | null = null;
  private fxTime = FX_TIME;
  /** Destruição Divina: lâmina, halo e luz criados uma vez só e guardados na cena (uma luz nova no meio da
   *  partida faz o three.js recompilar todos os shaders, e o navegador trava). No golpe, vão para a arma. */
  private smiteRig = (() => {
    const geo = new THREE.CylinderGeometry(1, 0.45, 1, 12, 1, true);
    geo.translate(0, 0.5, 0);
    const core = new THREE.Mesh(geo, glow('#fffbe8', undefined, 0.95));
    const halo = new THREE.Mesh(geo, glow('#ffd770', undefined, 0.4));
    core.renderOrder = halo.renderOrder = 3;
    // sempre desenhados (transparentes quando guardados): todas as passadas compilam já no começo da mesa
    core.frustumCulled = halo.frustumCulled = false;
    const light = new THREE.PointLight('#fff1c4', 0, 7, 1.6);
    const group = new THREE.Group();
    group.add(core, halo, light);
    return { group, core, halo, light, mats: [core.material, halo.material] as THREE.MeshBasicMaterial[] };
  })();
  private smiteOn: { id: string; t0: number; dark: boolean; len: number } | null = null;
  private spellfx = new SpellFx(FX_TIME);
  private swipes = new Swipes(FX_TIME);
  /** Último golpe corpo a corpo: o crítico que chega depois dá o segundo corte. */
  private lastSwing: { id: string; target: string; at: number } | null = null;
  /** Quem golpeou ou lançou a magia por último em cada alvo: direção do recuo. */
  private sources = new Map<string, string>();
  private pendingHits: PendingHit[] = [];
  private stars = new Stars();
  private lightPool = new LightPool();
  /** Uma peça de cada modelo do jogo, na cena só durante o primeiro preparo. */
  private showroom: THREE.Group | null = null;
  private toured = false;
  private tmpM = new THREE.Matrix4();
  private chestfx = new ChestFx(FX_TIME);
  private earthfx = new EarthFx(FX_TIME);
  private dustCenter = { value: new THREE.Vector3() };
  private dustColor = { value: new THREE.Color(0.5, 0.52, 0.58) };
  private dustAmount = { value: 0.5 };
  private mistBase = 0;
  private nextBolt = 8;
  private bolt = 0;
  private world = new THREE.Group();
  private propGroup = new THREE.Group();
  private boxGroup = new THREE.Group();
  private creatureGroup = new THREE.Group();
  private ground: THREE.Mesh | null = null;
  /** Com uma janela que prende a atenção aberta (inventário), o teclado não move a câmera. */
  private inputLocked = false;
  /** Texturas e modelos prontos: antes disso a cena usa cores provisórias. */
  assetsReady: Promise<void> = Promise.resolve();
  /** Pré-compilações em andamento (ver `warm`): os quadros esperam. */
  private warming = 0;
  /** Preparo em andamento e se a cena mudou durante ele (recomeça a lista). */
  private warmJob: Promise<void> | null = null;
  private warmAgain = false;
  /** Alvo minúsculo com as mesmas saídas do alvo da cena: o desenho de aquecimento. */
  private warmRT: THREE.WebGLRenderTarget | null = null;
  /** Programas presos (não são apagados quando o último material sai): trocar de cena não recompila. */
  private pinned = new Set<WarmProgram>();
  /** Preso a uma mesa: solto, não desenha nem lê o teclado. */
  private attached = true;
  /** Quadros segurados pela tela (cena coberta pelo véu ou ainda invisível): a GPU fica livre para o preparo. */
  private held = false;
  /** Quadros desenhados (medições e testes). */
  frames = 0;
  /** Segura (true) ou libera os quadros: enquanto a cena está coberta, desenhar só atrasa o carregamento. */
  hold(on: boolean) { this.held = on; }
  /** O navegador derrubou o contexto de vídeo (memória cheia, driver reiniciado): esta tela não desenha mais. */
  lost = false;
  onLost: () => void = () => {};
  private frameError = '';
  private frameWaiters: (() => void)[] = [];
  /** Aba oculta continua coberta até voltar a desenhar. */
  afterFrame(cb: () => void) { this.frameWaiters.push(cb); }
  lockInput(on: boolean) { this.inputLocked = on; if (on) this.keys.clear(); }
  private groundU: GroundUniforms;
  private tex: TexSet;
  private walls: THREE.InstancedMesh | null = null;
  private grass: ReturnType<typeof buildGrass> = null;
  /** Mapa pronto (cidade): as construções e a tradução entre a grade e o mundo. */
  town: TownView | null = null;
  private townTiles = '';
  private fogBase = 0.02;
  private exposure = 1;
  private flames: THREE.Object3D[] = [];
  private flickerLights: { l: THREE.PointLight; base: number; seed: number }[] = [];
  private reliefLights: THREE.PointLight[] = [];
  private views = new Map<string, CreatureView>();
  private boxes = new Map<string, ContainerParts & { open: boolean; key: string; cell: { x: number; y: number } }>();
  private sceneKey = '';
  private propsKey = '';
  private tilesKey = '';
  private sceneData: SceneData | null = null;
  private labelLayer: HTMLDivElement;
  private floatLayer: HTMLDivElement;
  private lastFrame = 0;
  private elapsedScene = 0;
  private raycaster = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private disposed = false;
  private observer = new ResizeObserver(() => this.resize());
  private inputEvents = new AbortController();
  private scale = 1;
  private elapsed = 0;
  private samples = 0;
  private fastWindows = 0;
  private screenPos = new THREE.Vector3();
  private flashColor = new THREE.Color('#ff2020');
  private black = new THREE.Color(0);
  // câmera
  target = new THREE.Vector3(10, 0, 10);
  private tTarget = new THREE.Vector3(10, 0, 10);
  private az = 0.6;
  private tAz = 0.6;
  private pitch = 0.95;
  private tPitch = 0.95;
  private dist = 12;
  private tDist = 12;
  private keys = new Set<string>();
  private drag: { mode: 'rotate' | 'pan'; x: number; y: number; pending?: boolean; axis?: 'h' | 'v'; ax?: number; ay?: number } | null = null;
  private dragged = false;
  /** O controlador diz se o botão esquerdo pode arrastar o mapa (não com a ferramenta de terreno). */
  leftPans: () => boolean = () => true;
  // câmera do jogador: segue o próprio personagem; gira na horizontal, inclina pouco (um eixo por vez) e dá zoom
  private followId: string | null = null;
  // névoa de guerra: o que a tela enxerga em cada quadrado
  private visTex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  private seenIds: Set<string> | null = null;
  /** De quem são os olhos da tela e o raio da visão clara em quadrados (0 = sem círculo). */
  private eye: { id: string | null; radius: number } = { id: null, radius: 0 };
  /** Chave da última névoa aplicada (o controlador evita reenviar a mesma). */
  visionKey = '';
  /** Chamado quando alguma figura entra num quadrado novo ao andar: a visão acompanha o passo. */
  onTilesMoved: () => void = () => {};
  private invVP = new THREE.Matrix4();
  onPointer: (p: PointerInfo, kind: 'down' | 'up' | 'move' | 'context') => void = () => {};
  view: LocalView = { selectedId: null, currentTurnId: null, isDm: false, myIds: new Set(), reach: null, reachMax: 0, path: null, targetCell: null, hover: null, showHp: false, zones: [] };

  constructor(private container: HTMLElement) {
    this.gl = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false; // ver `frame`
    this.scene.environment = reflectionSky();
    this.canvas = this.gl.domElement;
    this.canvas.addEventListener('webglcontextlost', () => { this.lost = true; if (!this.disposed) this.onLost(); }, { signal: this.inputEvents.signal });
    container.appendChild(this.canvas);

    this.labelLayer = document.createElement('div');
    this.labelLayer.className = 'labels';
    this.floatLayer = document.createElement('div');
    this.floatLayer.className = 'floaters';
    container.append(this.labelLayer, this.floatLayer);

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.3, 220);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4) });
    this.rt.textures[1].minFilter = THREE.NearestFilter;
    this.rt.textures[1].magFilter = THREE.NearestFilter;
    this.post = new PostFX(this.gl, this.rt);
    this.tex = worldTextures(this.gl);
    this.post.u.tVis.value = this.visTex;

    // Um mapa periódico compartilhado por água, névoa e luz filtrada por nuvens.
    let fieldDone!: () => void;
    const weather = new Promise<void>(resolve => { fieldDone = resolve; });
    const field = new THREE.TextureLoader().load(fieldUrl, fieldDone, undefined, fieldDone);
    field.wrapS = field.wrapT = THREE.RepeatWrapping;
    this.post.u.tWeather.value = field;
    this.groundU = {
      tWeather: {value:field},
      tTiles: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) },
      tOverlay: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) },
      uMapSize: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uDungeon: { value: 0 },
      uWet: { value: 0 },
      uTown: { value: new THREE.Vector2() },
    };

    this.scene.background = new THREE.Color('#000');
    this.scene.fog = new THREE.FogExp2('#000000', 0.018);
    this.moon.position.set(-12, 30, 8);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(2048, 2048);
    this.moon.shadow.bias = -0.00016;
    this.moon.shadow.normalBias = 0.018;
    this.rim.position.set(14, 10, -12);
    this.scene.add(this.spellfx.group, this.swipes.group, this.chestfx.group, this.earthfx.group, this.stars.group, this.lightPool.group);
    this.parkSmite();
    this.scene.add(buildDust(this.fxTime, this.dustCenter, this.dustColor, this.dustAmount));
    // Montamos a cena uma única vez, com os modelos definitivos.
    const models = new Promise<void>(resolve => loadModels(resolve));
    this.assetsReady = Promise.all([texturesLoaded(), models, weather]).then(() => undefined);
    this.scene.add(this.hemi, this.moon, this.moon.target, this.rim, this.rim.target, this.world, this.propGroup, this.boxGroup, this.creatureGroup);

    this.fxTime.value = 0;
    this.bindInput();
    this.resize();
    this.observer.observe(container);
    this.gl.setAnimationLoop((now) => this.tick(now));
  }

  // ------------------------------------------------------------------ troca de tela

  get isDisposed() { return this.disposed; }

  /**
   * Leva o canvas (e os rótulos) para outra tela. É o mesmo contexto WebGL: shaders, texturas
   * enviadas e alturas do relevo permanecem disponíveis entre partidas.
   */
  attach(container: HTMLElement) {
    if (this.disposed) return;
    this.resetSession();
    if (this.container !== container || this.canvas.parentElement !== container) {
      this.observer.disconnect();
      this.container = container;
      container.append(this.canvas, this.labelLayer, this.floatLayer);
      this.observer.observe(container);
    }
    this.attached = true;
    this.lastFrame = 0;
    this.resize();
    this.gl.setAnimationLoop((now) => this.tick(now));
  }

  /** Solta a tela atual: para de desenhar e esquece a partida; continua vivo para a próxima tela. */
  detach() {
    if (this.disposed) return;
    this.attached = false;
    this.gl.setAnimationLoop(null);
    this.resetSession();
  }

  /** Volta ao estado sem partida: ganchos do controlador, câmera, névoa de guerra e marcas no chão. */
  private resetSession() {
    this.held = false;
    this.frameWaiters.length = 0;
    this.onPointer = () => {};
    this.onLost = () => {};
    this.leftPans = () => true;
    this.onTilesMoved = () => {};
    this.followId = null;
    this.view = { selectedId: null, currentTurnId: null, isDm: false, myIds: new Set(), reach: null, reachMax: 0, path: null, targetCell: null, hover: null, showHp: false, zones: [] };
    this.lockInput(false);
    this.drag = null;
    this.seenIds = null;
    this.visionKey = '';
    this.post.u.uVisMode.value = 0;
    for (const [, b] of this.boxes) b.obj.visible = true;
    this.floatLayer.replaceChildren();
    this.floatCount.clear();
    this.setOverlay();
  }

  // ------------------------------------------------------------------ entrada

  private bindInput() {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      if (e.button === 2) this.drag = { mode: 'rotate', x: e.clientX, y: e.clientY, ax: 0, ay: 0 };
      else if (e.button === 1) this.drag = { mode: 'pan', x: e.clientX, y: e.clientY };
      // mestre (câmera livre): arrastar com o esquerdo anda no mapa; só começa depois de alguns pixels,
      // para não atrapalhar cliques (e nunca com a ferramenta de pintar terreno)
      else if (e.button === 0 && !this.followId && this.leftPans()) this.drag = { mode: 'pan', x: e.clientX, y: e.clientY, pending: true };
      this.dragged = false;
      (this as unknown as { downAt: [number, number, number] }).downAt = [e.clientX, e.clientY, e.button];
      if (e.button === 0) this.onPointer(this.info(e), 'down');
    });
    c.addEventListener('pointermove', (e) => {
      if (this.drag?.pending) {
        const d = (this as unknown as { downAt?: [number, number, number] }).downAt;
        if (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) >= 6) {
          this.drag.pending = false; this.dragged = true; c.style.cursor = 'grabbing';
        }
      }
      if (this.drag && !this.drag.pending) {
        const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
        this.drag.x = e.clientX; this.drag.y = e.clientY;
        if (this.drag.mode === 'rotate') {
          if (!this.followId) {
            // mestre: câmera livre, gira e inclina ao mesmo tempo
            this.tAz -= dx * 0.006;
            this.tPitch = THREE.MathUtils.clamp(this.tPitch + dy * 0.004, 0.45, 1.35);
          } else {
            // jogador: um eixo por vez (de lado gira, para cima/baixo inclina), nunca os dois juntos.
            // O eixo segue o movimento recente do mouse: dá para trocar sem soltar o botão.
            const dr = this.drag;
            dr.ax = dr.ax! * 0.8 + Math.abs(dx);
            dr.ay = dr.ay! * 0.8 + Math.abs(dy);
            if (!dr.axis) { if (dr.ax + dr.ay >= 6) dr.axis = dr.ax >= dr.ay ? 'h' : 'v'; }
            else if (dr.axis === 'h' && dr.ay > 8 && dr.ay > dr.ax * 1.6) dr.axis = 'v';
            else if (dr.axis === 'v' && dr.ax > 8 && dr.ax > dr.ay * 1.6) dr.axis = 'h';
            if (dr.axis === 'h') this.tAz -= dx * 0.006;
            else if (dr.axis === 'v') this.tPitch = THREE.MathUtils.clamp(this.tPitch + dy * 0.004, FOLLOW_PITCH_MIN, FOLLOW_PITCH_MAX);
          }
        }
        else if (!this.followId) this.panBy(-dx, dy); // "agarrar" o mapa: ele acompanha o mouse
      }
      this.onPointer(this.info(e), 'move');
    });
    c.addEventListener('pointerup', (e) => {
      const d = (this as unknown as { downAt?: [number, number, number] }).downAt;
      const moved = d ? Math.hypot(e.clientX - d[0], e.clientY - d[1]) : 99;
      if (e.button === 2 && moved < 5) this.onPointer(this.info(e), 'context');
      // arrastou o mapa: não conta como clique (não anda nem seleciona)
      if (e.button === 0 && !this.dragged) this.onPointer(this.info(e), 'up');
      this.drag = null;
      this.dragged = false;
      c.style.cursor = '';
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.tDist = this.followId
        ? THREE.MathUtils.clamp(this.tDist * (1 + Math.sign(e.deltaY) * 0.12), FOLLOW_MIN, FOLLOW_MAX)
        : THREE.MathUtils.clamp(this.tDist * (1 + Math.sign(e.deltaY) * 0.12), 5, this.town ? 420 : 60);
    }, { passive: false });
    const {signal} = this.inputEvents;
    window.addEventListener('keydown', (e) => {
      if (this.inputLocked || !this.attached || (e.target as HTMLElement)?.closest?.('input, textarea, select')) return;
      this.keys.add(e.key.toLowerCase());
    }, {signal});
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()), {signal});
    window.addEventListener('blur', () => this.keys.clear(), {signal});
  }

  /** Move o alvo da câmera: dx para a direita da tela, dy para "cima" da tela (para frente). */
  private panBy(dx: number, dy: number) {
    const s = this.dist * 0.0018;
    const fwd = new THREE.Vector3(Math.sin(this.az), 0, Math.cos(this.az));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x); // fwd × up
    this.tTarget.addScaledVector(right, dx * s).addScaledVector(fwd, dy * s);
    this.clampTarget();
  }

  private clampTarget() {
    if (!this.sceneData) return;
    this.tTarget.x = THREE.MathUtils.clamp(this.tTarget.x, 0, this.sceneData.w);
    this.tTarget.z = THREE.MathUtils.clamp(this.tTarget.z, 0, this.town?.town.groundH ?? this.sceneData.h);
  }

  private info(e: PointerEvent | MouseEvent): PointerInfo {
    const cell = this.cellAt(e.clientX, e.clientY);
    return { cell, house: this.pickedHouse, button: e.button, clientX: e.clientX, clientY: e.clientY, shift: e.shiftKey };
  }

  /** Construção fechada sob o mouse na última consulta de `cellAt`. */
  private pickedHouse: number | null = null;
  cellAt(clientX: number, clientY: number): { x: number; y: number } | null {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    this.pickedHouse = null;
    if (this.town) {
      const p = this.town.pick(this.raycaster.ray);
      this.pickedHouse = p?.house ?? null;
      return p?.cell ?? null;
    }
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.plane, hit)) return null;
    // tocha e braseiro ficam de pé: o clique no corpo deles vale a casa deles, não o chão atrás
    const { origin: o, direction: d } = this.raycaster.ray;
    for (let up = 1.5; up > 0.1 && this.sceneData; up -= 0.05) {
      const s = (up - o.y) / d.y, px = o.x + d.x * s, pz = o.z + d.z * s, i = Math.floor(px), j = Math.floor(pz);
      if (Math.hypot(px - i - 0.5, pz - j - 0.5) < 0.24 && fixtureAt(this.sceneData, i, j)) return { x: i, y: j };
    }
    const x = Math.floor(hit.x), y = Math.floor(hit.z);
    if (!this.sceneData || x < 0 || y < 0 || x >= this.sceneData.w || y >= this.sceneData.h) return null;
    return { x, y };
  }

  /** Onde uma casa da grade fica no mundo (na cidade, os andares voltam para cima da construção deles). */
  spot(x: number, y: number, out = new THREE.Vector3()) { return this.town ? this.town.world(x, y, out) : out.set(x + 0.5, 0, y + 0.5); }

  focus(x: number, y: number, instant = false) {
    this.spot(x, y, this.tTarget);
    if (instant) this.target.copy(this.tTarget);
  }

  /** Jogador: câmera presa ao personagem (ângulo fixo). null = câmera livre (mestre). */
  setFollow(id: string | null) {
    if (id === this.followId) return;
    const was = this.followId;
    this.followId = id;
    if (id && !was) {
      this.tAz = FOLLOW_AZ;
      this.tPitch = FOLLOW_PITCH;
      this.tDist = THREE.MathUtils.clamp(this.tDist, FOLLOW_MIN, FOLLOW_MAX);
    }
  }

  /**
   * Névoa de guerra. grid = o que a tela vê (0 nada, 1 cinza/visão no escuro, 2 penumbra, 3 normal)
   * ou null para ver tudo (mestre), com a luz da cena (0 escuro, 1 penumbra, 2 plena) só marcada.
   */
  /** Círculo da visão clara em volta do personagem (acompanha a figura andando). */
  setEye(id: string | null, radius: number) {
    this.eye = { id, radius: id ? radius : 0 };
  }

  setVision(grid: Uint8Array | null, light: Uint8Array, seen: Set<string> | null) {
    const sc = this.sceneData;
    if (!sc) return;
    this.seenIds = seen;
    if (this.town) { this.townVision(sc, grid, light); return; }
    const n = sc.w * sc.h;
    let img = this.visTex.image as { data: Uint8Array; width: number; height: number };
    if (img.width !== sc.w || img.height !== sc.h) {
      this.visTex.dispose();
      this.visTex = new THREE.DataTexture(new Uint8Array(n * 4), sc.w, sc.h, THREE.RGBAFormat);
      this.post.u.tVis.value = this.visTex;
      img = this.visTex.image as typeof img;
    }
    // Alfa do terreno descarta o piso e a grama antes dos cálculos de material.
    const terrain = this.groundU.tTiles.value;
    const data = terrain.image.data as Uint8Array;
    for (let i = 0; i < n; i++) data[i * 4 + 3] = grid && !grid[i] ? 255 : 0;
    terrain.needsUpdate = true;
    const d = img.data;
    if (grid) {
      for (let i = 0; i < n; i++) d[i * 4] = grid[i] ? (grid[i] + 1) * 60 : 0;
      this.post.u.uVisMode.value = 1;
    } else {
      for (let i = 0; i < n; i++) d[i * 4] = light[i] * 60;
      this.post.u.uVisMode.value = 2;
    }
    this.post.u.uMapSize.value.set(sc.w, sc.h);
    this.visTex.needsUpdate = true;
    // Mantém as fontes de luz ativas mesmo quando a origem fica atrás de uma parede.
    this.propGroup.children.forEach((obj, i) => {
      const p = sc.props[i];
      const visible = !grid || !!grid[p.y * sc.w + p.x];
      obj.traverse(o => { if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) o.visible = visible; });
    });
    for (const [, b] of this.boxes) {
      const x = Math.floor(b.obj.position.x), y = Math.floor(b.obj.position.z);
      b.obj.visible = !grid || !!grid[y * sc.w + x];
    }
  }

  /** Névoa da cidade: em medidas do mundo, com o andar à mostra de cada construção no lugar dela. */
  private townSeen: { grid: Uint8Array | null; light: Uint8Array } | null = null;
  private townVision(sc: SceneData, grid: Uint8Array | null, light: Uint8Array) {
    const T = this.town!, t = T.town, W = t.w, H = t.groundH;
    this.townSeen = { grid, light };
    let img = this.visTex.image as { data: Uint8Array; width: number; height: number };
    if (img.width !== W || img.height !== H || this.visTex.format !== THREE.RedFormat) {
      this.visTex.dispose();
      this.visTex = new THREE.DataTexture(new Uint8Array(W * H), W, H, THREE.RedFormat);
      this.post.u.tVis.value = this.visTex;
      img = this.visTex.image as typeof img;
    }
    const d = img.data, mark = (i: number) => (grid ? (grid[i] ? (grid[i] + 1) * 60 : 60) : light[i] * 60);
    for (let i = 0; i < W * H; i++) d[i] = mark(i);
    // parede que a regra não "vê" pega a luz do piso visto ao lado. Cômodo que ninguém viu fica todo preto, com os
    // móveis e as paredes dele; só a que se vê da rua continua na penumbra
    const wall = (i: number) => 'MjDO'.includes(sc.tiles[i]);
    const edge = (i: number) => {
      if (!wall(i)) return 0;
      let best = [-1, 1, -W, W].some((q) => !t.owner[i + q] && grid![i + q]) ? 60 : 0;
      for (const q of [-1, 1, -W, W, -W - 1, 1 - W, W - 1, W + 1]) if (grid![i + q] && !wall(i + q) && t.owner[i + q] === t.owner[i]) best = Math.max(best, mark(i + q));
      return best;
    };
    for (const h of t.houses) {
      const k = T.levelOf(h.id), l = h.levels[k ?? h.ground];
      // fechada: o telhado inteiro aparece quando se vê alguma parede dela
      let best = 0;
      if (k === null) for (let y = -1; y <= h.h; y++) for (let x = -1; x <= h.w; x++) if (x < 1 || y < 1 || x >= h.w - 1 || y >= h.h - 1) { const i = (h.y + y) * W + h.x + x; if (i >= 0 && i < W * H) best = Math.max(best, mark(i)); }
      for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) {
        const g = (l.y + y) * W + l.x + x, own = t.owner[g] === h.id * 8 + (k ?? h.ground) + 1;
        if (k === null) { if (own) d[(h.y + y) * W + h.x + x] = best; }
        else if (own) d[(h.y + y) * W + h.x + x] = grid && !grid[g] ? edge(g) : mark(g);
      }
    }
    this.post.u.uVisMode.value = grid ? 1 : 2;
    this.post.u.uMapSize.value.set(W, H);
    this.visTex.needsUpdate = true;
    const visible = (x: number, y: number) => T.shows(x, y) && (!grid || !!grid[y * sc.w + x]);
    this.propGroup.children.forEach((obj, i) => { const p = sc.props[i], on = visible(p.x, p.y); obj.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) o.visible = on; }); });
    for (const [, b] of this.boxes) b.obj.visible = visible(b.cell.x, b.cell.y);
  }

  /** Construções abertas (casa e andar à mostra). */
  /** Cidade em que `setOpen` valeu por último (uma recém-montada começa toda fechada). */
  openTown: TownView | null = null;
  setOpen(want: Map<number, number>) {
    this.openTown = this.town;
    if (!this.town?.setOpen(want)) return;
    const cellars = this.groundU.tTiles.value, d = cellars.image.data as Uint8Array, t = this.town.town;
    let dug = false;
    for (const h of t.houses) {
      // o chão some só em cima do porão à mostra
      const k = this.town.levelOf(h.id), on = k !== null && h.levels[k].elev < 0;
      if (on === this.dug.has(h.id)) continue;
      if (on) this.dug.add(h.id); else this.dug.delete(h.id);
      const l = h.levels[on ? k : 0];
      for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) if (t.owner[(l.y + y) * t.w + l.x + x] === h.id * 8 + (on ? k : 0) + 1) d[((h.y + y) * t.w + h.x + x) * 4 + 3] = on ? 255 : 0;
      dug = true;
    }
    if (dug) cellars.needsUpdate = true;
    if (this.townSeen && this.sceneData) this.townVision(this.sceneData, this.townSeen.grid, this.townSeen.light);
  }
  private dug = new Set<number>();

  // Mede janelas longas. Só reduz a resolução interna do cenário 3D, nunca
  // a resolução do canvas final nem o HUD. A recuperação exige folga sustentada.
  private adapt(dt: number) {
    if (document.hidden) return;
    slowRelief(dt); // quadros lentos demais para a média abaixo também baixam o relevo (Rust)
    if (dt<=0 || dt>0.24) return;
    this.elapsed += dt;
    this.samples++;
    if (this.elapsed < 2.4) return;
    const fps = this.samples / this.elapsed;
    this.elapsed = this.samples = 0;
    this.fastWindows = fps>56 ? this.fastWindows+1 : 0;
    // relevo das texturas (Rust): perde qualidade só com a resolução no mínimo; volta antes dela
    adaptRelief(fps, this.scale, this.fastWindows);
    const before = this.scale;
    if (fps<42) this.scale = Math.max(0.7, this.scale-0.1);
    else if (this.fastWindows>=4) {
      this.scale = Math.min(1,this.scale+0.1);
      this.fastWindows=0;
    }
    this.scale = Math.round(this.scale*10)/10;
    if (this.scale!==before) this.resize();
    if (this.town) this.town.quality = 1 - (1 - this.scale) * 1.7;
  }

  private resize() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    if (this.disposed) return;
    const dpr = Math.min(this.gl.getPixelRatio(),Math.sqrt(3600000/(w*h))) * this.scale;
    if (this.canvas.width !== Math.floor(w * this.gl.getPixelRatio()) || this.canvas.height !== Math.floor(h * this.gl.getPixelRatio()) || !this.canvas.style.width) this.gl.setSize(w,h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const rw=Math.max(1,Math.round(w*dpr)), rh=Math.max(1,Math.round(h*dpr));
    this.rt.setSize(rw,rh);
    this.post.setSize(rw,rh);
    this.spellfx.pixelScale = this.earthfx.pixelScale = rh / 860;
    this.chestfx.pixelHeight = rh;
  }

  // ------------------------------------------------------------------ sincronização com o estado

  sync(g: GameState) {
    const sc = g.scenes[g.activeSceneId];
    if (!sc) return;
    const sceneChanged = this.sceneKey !== sc.id;
    this.sceneData = sc;
    if (sceneChanged) {
      this.spellfx.clear();
      this.swipes.clear();
      this.chestfx.clear();
      this.earthfx.clear();
      core?.strike_clear?.();
      this.pendingHits = [];
      this.sources.clear();
      this.sceneKey = sc.id;
      this.tilesKey = '';
      this.propsKey = '';
      this.views.forEach((v) => this.removeView(v));
      this.views.clear();
      this.boxes.forEach((b) => { this.boxGroup.remove(b.obj); freeGeometry(b.obj); });
      this.boxes.clear();
    }
    this.applyAmbient(sc);
    // pintar arrastando manda uma casa por vez: refaz o chão no máximo a cada 0,25 s (o resto sai em `frame`)
    if (sceneChanged || performance.now() - this.worldAt > 250) this.syncWorld(sc);
    const lk = lightsKey(sc);
    if (this.town && this.lightsKey !== lk) { this.lightsKey = lk; this.town.setLights(this.litNow(sc), !!sc.luzes?.off); }
    const pk = sc.props.map((p) => p.id).join(',') + sc.ambient + lk;
    if (this.propsKey !== pk) {
      this.propsKey = pk;
      this.buildProps(sc);
    }
    this.syncContainers(g, sc);
    this.syncCreatures(g, sc);
    this.lightPool.collect(this.scene);
    this.rainOn = sc.weather === 'rain';
    this.post.u.uMist.value = this.mistBase * (this.town ? 0.28 : 1) + (this.rainOn ? 0.25 : 0);
    this.post.u.uRain.value = this.rainOn ? 1 : 0;
    this.groundU.uWet.value = this.rainOn ? 1 : 0;
    this.post.u.uGrid.value = g.combat ? 0.45 : sc.mapa ? 0.09 : 0.13;
    if (this.town) this.post.u.uExposure.value = this.exposure * (sc.ambient === 'day' ? 1 : 1.12);
  }

  private applyAmbient(sc: SceneData) {
    // noite sem lua: breu, só as luzes e o que cada um enxerga (era o ambiente de masmorra)
    const a = sc.ambient, dark = a === 'night' && !sc.moonlight;
    // paleta dark fantasy: dia nublado, crepúsculo cor de sangue, noite fria de lua pálida
    // névoa rasteira, cor dela e poeira no ar, por ambiente
    const atm = (mist: number, mc: [number, number, number], dust: number, dc: [number, number, number]) => {
      this.mistBase = mist;
      (this.post.u.uMistColor.value as THREE.Vector3).set(...mc);
      this.dustAmount.value = dust;
      this.dustColor.value.setRGB(...dc);
    };
    if (a === 'day') atm(0.25, [0.34, 0.36, 0.38], 0.25, [0.9, 0.86, 0.75]);
    else if (a === 'dusk') atm(0.45, [0.22, 0.12, 0.11], 0.45, [1.2, 0.6, 0.4]);
    else if (dark) atm(0.3, [0.03, 0.032, 0.04], 0.6, [0.45, 0.45, 0.5]);
    else atm(0.5, [0.07, 0.085, 0.11], 0.5, [0.5, 0.56, 0.7]);
    const set = (sky: string, gr: string, hi: number, sun: string, si: number, exp: number, fog: number, dungeon: number, fogColor: string, rim: string, ri: number) => {
      this.hemi.color.set(sky); this.hemi.groundColor.set(gr); this.hemi.intensity = hi;
      this.moon.color.set(sun); this.moon.intensity = si;
      this.rim.color.set(rim); this.rim.intensity = ri;
      this.post.u.uExposure.value = this.exposure = exp;
      this.post.u.uDusk.value = a === 'dusk' ? 1 : 0;
      const f = this.scene.fog as THREE.FogExp2;
      f.density = this.fogBase = fog;
      f.color.set(fogColor);
      this.groundU.uDungeon.value = dungeon;
    };
    const rain = sc.weather === 'rain', town = !!sc.mapa;
    if (a === 'day') set('#bacce7', '#735343', 0.88, '#ffe2b4', 3.35, 1.02, 0.013, 0, '#535865', '#afcfff', 0.45);
    else if (a === 'dusk') set('#aaa6da', '#603639', 0.6, '#ff9860', 3.65, 1.09, 0.017, 0, '#52262f', '#929ffa', 0.58);
    else if (dark) set('#637394', '#381f14', 0.28, '#000000', 0, 1.34, 0.03, 1, '#0a0d16', '#8cacf3', 0.19);
    else set('#6987b9', '#363146', 0.58, '#b0d2ff', 1.82, 1.18, 0.021, 0, '#15243e', '#8878bf', 0.38);
    // Baróvia: sol baixo e dourado entre nuvens, sombra funda e fria, pouca luz de ambiente
    if (town && a === 'day') set('#aabdd8', '#5a4c42', 0.72, '#ffe6c8', 4.9, 1.2, 0.013, 0, '#4a4f5a', '#a9c4ee', 0.3);
    // entardecer: sol rasante cor de âmbar, sombra comprida e violeta, névoa rala que não tinge tudo de vermelho
    if (town && a === 'dusk') {
      set('#8d99cf', '#4c3a34', 0.52, '#ff9a4e', 5.2, 1.06, 0.012, 0, '#584a5c', '#8fa2f0', 0.42);
      atm(0.28, [0.27, 0.2, 0.22], 0.4, [1.2, 0.75, 0.45]);
      this.post.u.uDusk.value = 0.35;
    }
    if (town && a === 'night' && !dark) set('#5f7db0', '#2b2a3a', 0.5, '#a9cbff', 1.7, 1.18, 0.018, 0, '#142036', '#7f86c4', 0.32);

    const dusk = a === 'dusk', day = a === 'day', indoor = dark;
    this.scene.environmentIntensity = indoor ? 0.062 : day ? (town ? 0.2 : 0.29) : dusk ? 0.19 : 0.115;
    this.moon.shadow.radius = rain ? 3.1 : day ? 1.7 : 2.2;
    if (rain) {
      this.moon.intensity *= 0.52;
      this.moon.color.lerp(this.hemi.color, 0.36);
      this.hemi.intensity *= 1.15;
    }
    // A direção muda com a hora mesmo quando o terreno continua igual.
    const x = sc.w / 2, z = sc.h / 2;
    const span = Math.hypot(sc.w, sc.h) / 2 + 4;
    const cam = this.moon.shadow.camera;
    cam.left = cam.bottom = -span;
    cam.right = cam.top = span;
    cam.near = 0.5;
    cam.far = span * 2 + 24;
    cam.updateProjectionMatrix();
    this.moon.target.position.set(x, 0, z);
    this.moon.position.set(-0.83, dusk ? (town ? 0.4 : 0.44) : day ? (town ? 0.78 : 1.28) : 0.87, 0.62)
      .setLength(span + 12).add(this.moon.target.position);
    this.rim.target.position.copy(this.moon.target.position);
    this.rim.position.set(x + 16, 9, z - 14);
    // A luz secundária separa as silhuetas da floresta sem clarear a névoa de guerra.
    this.rim.intensity *= indoor ? 1.16 : dusk ? 1.24 : 1.12;
    // dentro das casas fica só uma penumbra, um pouco mais clara de dia pelas janelas
    insideU.uInsideLight.value.set((day ? 0.72 : dusk ? 0.55 : 0.34) / this.hemi.intensity, 0.18 / this.rim.intensity, (day ? 0.13 : 0.07) / this.scene.environmentIntensity);
    this.post.u.uBloom.value = indoor ? 0.56 : day ? 0.32 : 0.48;
    this.post.u.uShafts.value = indoor ? 0 : rain ? 0.036 : dusk ? 0.13 : day ? 0.085 : 0.053;
    this.post.u.uSun.value.copy(this.moon.color);
    this.post.u.uLightDir.value.subVectors(this.moon.position,this.moon.target.position).normalize();
    this.shadowKey = '';
  }

  private worldAt = 0;
  private syncWorld(sc: SceneData) {
    if (sc.mapa) return this.syncTown(sc);
    if (this.tilesKey === sc.tiles + sc.w) return false;
    this.leaveTown();
    this.tilesKey = sc.tiles + sc.w;
    this.buildWorld(sc);
    this.worldAt = performance.now();
    return true;
  }

  private leaveTown() {
    if (!this.town) return;
    this.scene.remove(this.town.group);
    this.town.dispose();
    this.town = null;
    this.townTiles = '';
    this.townSeen = null;
    this.dug.clear();
    this.groundU.uTown.value.set(0, 0);
    townU.uHero.value.w = 0;
    this.camera.near = 0.3; this.camera.far = 220; this.camera.updateProjectionMatrix();
  }

  /** Mapa pronto: monta uma vez; depois só acompanha as portas e o chão pintado. */
  private syncTown(sc: SceneData) {
    if (this.town && this.townTiles === sc.tiles) return false;
    const t = townOf(sc);
    if (!t || !core?.terrain_town) return false;
    const n = sc.w * sc.h, first = !this.town;
    this.tilesKey = sc.id;
    this.townTiles = sc.tiles;
    this.worldAt = performance.now();
    const data = numbers(5 * n);
    for (let i = 0; i < n; i++) data[i] = sc.tiles.charCodeAt(i);
    core.terrain_town(sc.w, t.groundH, n);
    const kinds = data.subarray(n, 5 * n);
    if (!first) {
      const d = this.groundU.tTiles.value.image.data as Uint8Array;
      for (let i = 0; i < sc.w * t.groundH; i++) for (let k = 0; k < 3; k++) d[i * 4 + k] = kinds[i * 4 + k];
      this.groundU.tTiles.value.needsUpdate = true;
      this.town!.setTiles(sc.tiles);
      return true;
    }
    this.clearGround();
    this.grass?.dispose(); this.grass = null; this.grassKey = '';
    const tex = (d: Uint8Array) => { const x = new THREE.DataTexture(d, sc.w, sc.h, THREE.RGBAFormat); x.needsUpdate = true; return x; };
    this.groundU.tTiles.value = tex(new Uint8Array(kinds));
    this.groundU.tOverlay.value = tex(new Uint8Array(n * 4));
    this.groundU.uMapSize.value.set(sc.w, sc.h);
    this.groundU.uTown.value.set(t.w, t.groundH);
    // um pouco além da borda: a mata some no escuro em vez de acabar num corte
    const M = 46, geo = new THREE.PlaneGeometry(t.w + 2 * M, t.groundH + 2 * M);
    geo.rotateX(-Math.PI / 2);
    geo.translate(t.w / 2, 0, t.groundH / 2);
    this.ground = new THREE.Mesh(geo, groundMaterial(this.groundU, this.tex, townU));
    this.ground.receiveShadow = true;
    this.world.add(this.ground);
    this.town = new TownView(this.gl, this.groundU, t, sc.tiles, this.litNow(sc));
    townU.uLamps.value = sc.luzes?.off ? 0 : 1;
    this.lightsKey = lightsKey(sc);
    this.scene.add(this.town.group);
    this.focus(sc.spawn.x, sc.spawn.y, true);
    this.town.prepare(this.target);
    return true;
  }

  private grassKey = '';
  private clearGround() {
    this.world.clear();
    if (this.ground) {
      this.ground.geometry.dispose();
      (this.ground.material as THREE.Material).dispose();
    }
    if (this.walls) {
      this.walls.geometry.dispose();
      (this.walls.material as THREE.Material).dispose();
      this.walls.dispose();
      this.walls = null;
    }
    this.groundU.tTiles.value.dispose();
    this.groundU.tOverlay.value.dispose();
  }

  private buildWorld(sc: SceneData) {
    this.clearGround();
    const tiles = new Uint8Array(sc.w * sc.h * 4);
    const wallCells: [number, number][] = [];
    if (core) {
      const n = sc.w * sc.h;
      const data = numbers(6 * n);
      for (let i = 0; i < n; i++) data[i] = sc.tiles.charCodeAt(i);
      const count = core.terrain(n);
      tiles.set(data.subarray(n, 5 * n));
      for (const cell of data.subarray(5 * n, 5 * n + count)) wallCells.push([cell % sc.w, Math.floor(cell / sc.w)]);
    } else {
      for (let i = 0; i < sc.w * sc.h; i++) {
        tiles[i * 4] = TILE_INDEX[sc.tiles[i]] ?? 0;
        if (sc.tiles[i] === '#') wallCells.push([i % sc.w, Math.floor(i / sc.w)]);
      }
    }
    const tt = new THREE.DataTexture(tiles, sc.w, sc.h, THREE.RGBAFormat);
    tt.needsUpdate = true;
    this.groundU.tTiles.value = tt;
    const ov = new THREE.DataTexture(new Uint8Array(sc.w * sc.h * 4), sc.w, sc.h, THREE.RGBAFormat);
    ov.needsUpdate = true;
    this.groundU.tOverlay.value = ov;
    this.groundU.uMapSize.value.set(sc.w, sc.h);
    const geo = new THREE.PlaneGeometry(sc.w, sc.h, 1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.translate(sc.w / 2, 0, sc.h / 2);
    this.ground = new THREE.Mesh(geo, groundMaterial(this.groundU, this.tex));
    this.ground.receiveShadow = true;
    this.world.add(this.ground);
    // paredes
    if (wallCells.length) {
      const H = 1.9;
      const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(1, H, 1), wallMaterial(this.tex, LAYER.wall, undefined, true), wallCells.length);
      reliefWalls(wall, wallCells, H); // faces livres (contorno do relevo)
      const m = new THREE.Matrix4();
      wallCells.forEach(([x, y], i) => { m.makeTranslation(x + 0.5, H / 2, y + 0.5); wall.setMatrixAt(i, m); });
      wall.castShadow = wall.receiveShadow = true;
      this.walls = wall;
      this.world.add(wall);
    }
    // grama 3D
    const grassKey = `${sc.id}|${sc.w}|${sc.tiles.replace(/[^g#w]/g, '.')}`;
    if (this.grassKey !== grassKey) {
      this.grassKey = grassKey;
      this.grass?.dispose();
      this.grass = buildGrass(sc, this.groundU);
    }
    if (this.grass) this.world.add(this.grass.group);
    if (this.views.size === 0) this.focus(sc.spawn.x, sc.spawn.y, true);
  }

  private lightsKey = '';
  /** Quais luzes estão acesas agora (o estado da cena pode mudar depois). */
  private litNow(sc: SceneData) { const now = { ...sc }; return (cell: number) => isLit(now, cell); }

  private buildProps(sc: SceneData) {
    freeGeometry(this.propGroup);
    this.propGroup.clear();
    this.flames = [];
    this.flickerLights = this.flickerLights.filter((f) => !f.l.userData.prop);
    for (const p of sc.props) {
      const b = buildProp(p, sc.ambient, isLit(sc, p.y * sc.w + p.x));
      this.propGroup.add(b.obj);
      if (this.town) { const w = this.spot(p.x, p.y); b.obj.position.add(new THREE.Vector3(w.x - p.x - 0.5, w.y, w.z - p.y - 0.5)); }
      this.flames.push(...b.flames);
      b.lights.forEach((l, i) => { l.userData.prop = true; this.flickerLights.push({ l, base: l.intensity, seed: p.x * 7 + p.y * 13 + i }); });
    }
    // brasas saindo de cada fogo do cenário
    if (this.embers) { this.scene.remove(this.embers); this.embers.geometry.dispose(); (this.embers.material as THREE.Material).dispose(); }
    this.propGroup.updateMatrixWorld(true);
    const fires = this.flames.map((f) => f.getWorldPosition(new THREE.Vector3()));
    // uma fonte por fogo (chamas muito próximas contam como uma só)
    const src: THREE.Vector3[] = [];
    for (const f of fires) if (!src.some((q) => q.distanceTo(f) < 0.3)) src.push(f);
    this.embers = buildEmbers(src, this.fxTime);
    if (this.embers) this.scene.add(this.embers);
  }

  private syncContainers(g: GameState, sc: SceneData) {
    const seen = new Set<string>();
    for (const b of Object.values(g.containers)) {
      // os móveis já estão desenhados no mapa
      if (b.sceneId !== sc.id || b.kind === 'movel') continue;
      seen.add(b.id);
      const key = `${b.kind}|${b.x}|${b.y}`;
      let v = this.boxes.get(b.id);
      if (v && v.key !== key) { this.chestfx.stop(v); this.boxGroup.remove(v.obj); freeGeometry(v.obj); v = undefined; }
      // abertura do baú (chestfx.ts): toca quando `open` passa de falso para verdadeiro
      let was: boolean | null = v ? v.open : null;
      if (!v) {
        const built = buildContainer(b);
        v = { ...built, open: b.open, key, cell: { x: b.x, y: b.y } };
        if (this.town) built.obj.position.copy(this.spot(b.x, b.y)).add(new THREE.Vector3(built.obj.position.x - b.x - 0.5, built.obj.position.y, built.obj.position.z - b.y - 0.5));
        this.boxGroup.add(built.obj);
        this.boxes.set(b.id, v);
        was = null;
      }
      this.chestfx.sync(v, b, was);
      v.open = b.open;
    }
    for (const [id, v] of this.boxes) if (!seen.has(id)) { this.chestfx.stop(v); this.boxGroup.remove(v.obj); freeGeometry(v.obj); this.boxes.delete(id); }
  }

  private removeView(v: CreatureView) {
    this.creatureGroup.remove(v.fig.root);
    this.flickerLights = this.flickerLights.filter(f => !v.fig.lights.includes(f.l));
    const imported = new Set<THREE.Material>();
    v.fig.root.traverse(o => {
      if (o instanceof THREE.SkinnedMesh) imported.add(o.material as THREE.Material);
    });
    freeGeometry(v.fig.root);
    for (const mat of v.fig.materials) if (!(mat instanceof THREE.ShaderMaterial) && !imported.has(mat)) mat.dispose();
    v.fig.dispose?.();
    v.label.remove();
  }

  private syncCreatures(g: GameState, sc: SceneData) {
    const seen = new Set<string>();
    for (const c of Object.values(g.creatures)) {
      if (c.sceneId !== sc.id) continue;
      seen.add(c.id);
      let v = this.views.get(c.id);
      // a luz carregada não reconstrói a figura (só personagens de NPC acendendo luz ganham uma luz nova)
      const key = lookKey(c) + (c.kind !== 'pc' && carriedLight(c) ? '|luz' : '');
      if (!v) {
        v = this.makeView(c, key);
        this.views.set(c.id, v);
      } else if (v.key !== key) {
        const pos = v.pos.clone(), queue = v.queue, facing = v.facing;
        this.removeView(v);
        v = this.makeView(c, key);
        v.pos.copy(pos); v.queue = queue; v.facing = facing;
        this.views.set(c.id, v);
      }
      if (v.last.x !== c.x || v.last.y !== c.y) {
        v.queue = [this.spot(c.x, c.y)];
        v.last = { x: c.x, y: c.y, sceneId: c.sceneId };
      }
      if (!v.queue.length && !v.strike) v.facing = c.facing;
      v.inCombat = !!g.combat?.order.some(o => o.creatureId === c.id);
      v.hp = c.hp;
      v.maxHp = c.maxHp;
      this.setCarry(v, c, sc);
      // rótulo
      const name = v.label.firstChild as HTMLSpanElement;
      if (name.textContent !== c.name) name.textContent = c.name;
      v.label.classList.toggle('hostile', c.hostile && !c.dead);
      v.label.classList.toggle('boss', !!c.boss);
      v.label.classList.toggle('dead', !!c.dead);
      v.label.classList.toggle('pc', c.kind === 'pc');
      // jogadores só veem a vida de personagens de jogadores; a dos monstros fica com o mestre
      const showBar = !c.dead && (this.view.showHp || v.inCombat) && (this.view.isDm || c.kind === 'pc' || !!c.ownerKey);
      v.hpBar.style.display = showBar ? 'flex' : 'none';
      // vida e, no fim, a parte dourada dos PV temporários
      const [hpW, tempW] = hpParts(c.hp, c.maxHp, c.tempHp);
      (v.hpBar.children[0] as HTMLDivElement).style.width = `${hpW}%`;
      (v.hpBar.children[1] as HTMLDivElement).style.width = `${tempW}%`;
    }
    for (const [id, v] of this.views) if (!seen.has(id)) { this.removeView(v); this.views.delete(id); }
  }

  /** Acende/apaga a luz carregada conforme a fonte (raio = luz plena + penumbra, em quadrados). */
  private setCarry(v: CreatureView, c: Creature, sc: SceneData) {
    if (!v.carry) return;
    // de dia a tocha só faz diferença dentro das casas
    const src = !c.dead && (sc.ambient !== 'day' || !!this.town?.placeAt(c.x, c.y)) ? carriedLight(c) : null;
    if (!src) { v.carry.intensity = 0; v.carry.userData.on = false; return; }
    const reach = (src.bright + src.dim) / 5;
    v.carry.color.set(c.light === 'light_spell' ? '#dfe8ff' : '#ffbf85');
    // alcance da luz 3D = luz plena + penumbra das regras (o acabamento ainda clareia conforme o nível de luz)
    v.carry.intensity = (sc.ambient === 'night' && !sc.moonlight ? 4.5 : 3.2) * Math.min(1.2, reach / 8);
    v.carry.distance = reach + 1;
    v.carry.decay = 1.25;
    v.carry.userData.on = true;
  }

  private makeView(c: Creature, key: string): CreatureView {
    const fig = buildCreature(c);
    const main = c.equipment.mainHand ? ITEMS[c.equipment.mainHand.itemId] : undefined;
    const blade = main?.type === 'weapon' ? { shape: main.look?.shape ?? 'sword', fire: main.look?.material === 'fire' } : undefined;
    const at = this.spot(c.x, c.y);
    fig.root.position.copy(at);
    this.creatureGroup.add(fig.root);
    let carry: THREE.PointLight | null = null;
    if (c.kind === 'pc' || carriedLight(c)) {
      // luz carregada (tocha, lanterna, magia): sempre existe nos personagens, apagada = intensidade 0
      carry = new THREE.PointLight('#ffbf85', 0, 6, 1.25);
      carry.position.set(0.25, 2.1, 0.2);
      fig.root.add(carry);
    }
    for (const l of fig.lights) this.flickerLights.push({ l, base: l.intensity, seed: Math.random() * 100 });
    const label = document.createElement('div');
    label.className = 'clabel';
    const nm = document.createElement('span');
    nm.textContent = c.name;
    const hp = document.createElement('div');
    hp.className = 'hpbar';
    const temp = document.createElement('div');
    temp.className = 'hp-temp';
    hp.append(document.createElement('div'), temp);
    label.append(nm, hp);
    this.labelLayer.appendChild(label);
    return {
      id: c.id, key, fig, distance: 0, teleporting: false, updateFlash: false, pos: at, queue: [], last: { x: c.x, y: c.y, sceneId: c.sceneId },
      label, hpBar: hp, carry, motion: { phase:0,weight:0,travel:0.8,lean:fig.body.rotation.x,seed:Math.random() }, facing: c.facing, lunge: 0, flash: 0, shake: 0,
      tile: { x: c.x, y: c.y }, shown: true, weapon: blade?.shape, fireBlade: !!blade?.fire, hp: c.hp, maxHp: c.maxHp,
      offHand: !!c.equipment.offHand,
    };
  }

  /**
   * Esconde/mostra só as malhas: as luzes continuam na cena. Mudar o número de luzes ativas faz o
   * Three.js recompilar todos os shaders (era isso que travava ao andar e ao acender tocha).
   */
  private showFigure(v: CreatureView, on: boolean) {
    v.shown = on;
    v.fig.root.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) o.visible = on; });
  }

  /** Quadrado em que a figura aparece agora (anda quadrado a quadrado na animação). */
  displayTile(id: string): { x: number; y: number } | null {
    return this.views.get(id)?.tile ?? null;
  }

  // ------------------------------------------------------------------ eventos visuais

  /** Segundos até a figura terminar de andar o caminho dela. */
  walkTime(id: string) {
    const v = this.views.get(id);
    let d = 0;
    if (v) { let p = v.pos; for (const q of v.queue) { d += Math.hypot(q.x - p.x, q.z - p.z); p = q; } }
    return Math.min(8, d / 4.2);
  }

  animateMove(id: string, path: { x: number; y: number }[]) {
    const v = this.views.get(id);
    if (!v || path.length < 1) return;
    // travessia longa (a cidade é enorme): a figura já aparece perto e anda só o trecho final
    if (path.length > 60) { path = path.slice(-24); v.pos.copy(this.spot(path[0].x, path[0].y)); }
    v.queue = path.slice(1).map((p) => this.spot(p.x, p.y));
    if (!v.queue.length) v.queue = [this.spot(path[0].x, path[0].y)];
    const last = path[path.length - 1];
    v.last = { ...v.last, x: last.x, y: last.y };
  }

  /** Aparece direto em (x, y), numa névoa, sem atravessar o mapa andando. */
  warp(id: string, x: number, y: number) {
    const v = this.views.get(id);
    if (!v) return;
    const to = this.spot(x, y), cell = { x: to.x - 0.5, y: to.z - 0.5 };
    v.queue = [];
    v.last = { ...v.last, x, y };
    v.pos.copy(to);
    v.tele = { hideAt: this.fxTime.value, at: this.fxTime.value + 0.3, to };
    // a câmera do jogador vai junto, sem varrer a cidade inteira
    if (this.followId === id) { this.tTarget.copy(to); this.target.copy(to); }
    this.spellfx.play({ k: 'spell', id, spell: 'misty_step', level: 2, targets: [], src: cell, dst: cell }, { get: () => ({ p: this.fxAt(v), h: v.fig.height, facing: v.facing }) });
  }

  /**
   * Acerto em `id`. Se a lâmina de quem bateu ainda não chegou (o golpe com o braço está no meio),
   * espera ela passar pelo alvo: o impacto (faíscas, pausa, tremor, recuo) cai junto com o corte.
   */
  hit(id: string, amount: number, crit: boolean) {
    const v = this.views.get(id);
    if (!v || this.defer({ id, from: '', amount, crit, miss: false })) return;
    this.applyHit(v, amount, crit);
  }

  miss(id: string) {
    const v = this.views.get(id);
    if (!v || this.defer({ id, from: '', amount: 0, crit: false, miss: true })) return;
    this.applyMiss(v);
  }

  private defer(h: PendingHit): boolean {
    const from = this.sources.get(h.id), s = from ? this.views.get(from)?.strike : undefined;
    if (!s || s.target !== h.id || s.age >= s.impact[0]) return false;
    this.pendingHits.push({ ...h, from: from! });
    return true;
  }

  private sourceOf(id: string) {
    const from = this.sources.get(id);
    return from ? this.views.get(from) : undefined;
  }

  private applyHit(v: CreatureView, amount: number, crit: boolean) {
    let element = '', lifted = false;
    if (v.shown && amount>0) {
      // magia: impacto do elemento, marca no chão e (terra) arremesso (earthfx.ts); senão, faíscas do golpe
      ({ element, lifted } = this.earthfx.strike(v.id, v.fig.height, amount, crit));
      if (!element) this.spellfx.strike(this.fxAt(v),v.fig.height,crit);
      // crítico sem o golpe de dois cortes: segundo corte do outro lado, já no meio do movimento
      const s = this.lastSwing, a = crit && s?.target === v.id ? this.views.get(s.id) : undefined;
      if (a?.shown && !a.strike && this.fxTime.value - s!.at < 1.2) this.swipes.swing(a.pos,a.facing,a.fig.height,a.weapon,a.fireBlade,true);
      hitJuice(amount, crit);
      this.react(v, amount, crit, false, this.sourceOf(v.id), lifted);
    }
    v.flash = 1;
    if (!core?.react_start) v.shake = 1;
    this.floater(v, `${amount}`, `${crit ? 'crit' : 'dmg'}${element ? ` el-${element}` : ''}`, crit ? 'CRÍTICO!' : undefined);
  }

  /** Cura: número verde subindo. */
  heal(id: string, amount: number) {
    const v = this.views.get(id);
    if (v && amount > 0) this.floater(v, `+${amount}`, 'heal');
  }

  private applyMiss(v: CreatureView) {
    this.floater(v, 'errou', 'miss');
    if (v.shown) this.react(v, 0, false, true, this.sourceOf(v.id));
  }

  /** Reação no Rust (strike.rs): recuo de quem bateu, cambaleio no crítico, esquiva no erro. */
  private react(v: CreatureView, amount: number, crit: boolean, miss: boolean, from?: CreatureView, trunk = false) {
    if (!core?.react_start || v.fig.dead) return;
    const px = from && from !== v ? v.pos.x - from.pos.x : NaN;
    const pz = from && from !== v ? v.pos.z - from.pos.z : NaN;
    numbers(2);
    const handle = core.react_start(amount, v.hp, v.maxHp, crit, miss, trunk, px, pz, Math.random());
    if (!miss) v.hp = Math.max(0, v.hp - amount);
    if (!handle) return;
    v.react = { handle, age: 0 };
    v.posed = true;
  }

  /**
   * Golpe de `id` em `targetId`. Quem tem mão e arma de corpo a corpo golpeia com o braço (Rust);
   * o resto faz o avanço genérico. `next` é o evento que vem depois (acerto crítico = dois cortes).
   * Devolve quanto falta (s) para a lâmina passar pelo alvo, ou 0 sem golpe com o braço.
   */
  lunge(id: string, targetId: string, next?: GameEvent | null): number {
    const a = this.views.get(id), t = this.views.get(targetId);
    if (!a || !t) return 0;
    a.facing = Math.atan2(t.pos.x - a.pos.x, t.pos.z - a.pos.z);
    this.sources.set(targetId, id);
    if (a.shown && a.fig.arms.length && a.pos.distanceToSquared(t.pos)<3.1 && !a.cast) {
      const crit = next?.k === 'hit' && next.id === targetId && next.crit;
      const impact = this.startStrike(a, targetId, crit);
      if (impact > 0) { this.lastSwing = { id, target: targetId, at: this.fxTime.value }; return impact; }
      // rastro em faixa calculado no Rust (swipe.ts); sem o núcleo, as partículas antigas
      if (this.swipes.swing(a.pos,a.facing,a.fig.height,a.weapon,a.fireBlade)) this.lastSwing = { id, target: targetId, at: this.fxTime.value };
      else this.spellfx.slash(this.fxAt(a),a.facing,a.fig.height);
    }
    a.lunge = 1;
    return 0;
  }

  /** Destruição Divina: a lâmina se cobre de luz ofuscante (ou de sombra preta) durante o golpe. */
  smite(id: string, dark: boolean) {
    const v = this.views.get(id), tip = v?.fig.tip, blade = tip?.parent;
    if (!v?.shown || !tip || !blade) return;
    const len = Math.max(0.2, tip.position.y);
    const R = this.smiteRig;
    R.mats[0].color.set(dark ? '#020104' : '#fffbe8');
    R.mats[1].color.set(dark ? '#0a040e' : '#ffd770');
    // no Quebrador de Juramento a luz "apaga" o redor (intensidade negativa, cor neutra)
    R.light.color.set(dark ? '#ffffff' : '#fff1c4');
    R.light.distance = dark ? 3.5 : 7;
    R.light.position.set(0, len * 0.6, 0);
    R.core.scale.set(len * 0.045, len * 1.06, len * 0.045);
    R.halo.scale.set(len * (dark ? 0.17 : 0.11), len * 1.06, len * (dark ? 0.17 : 0.11));
    blade.add(R.group);
    this.smiteOn = { id, t0: this.fxTime.value, dark, len };
    this.updateSmite();
  }

  /** Guarda o brilho embaixo do chão, apagado (continua na cena: os shaders não mudam). */
  private parkSmite() {
    const R = this.smiteRig;
    this.scene.add(R.group);
    R.core.visible = R.halo.visible = true; // a figura pode ter sido escondida com o brilho na lâmina
    R.group.position.set(0, -60, 0);
    R.light.intensity = 0;
    R.mats[0].opacity = R.mats[1].opacity = 0;
    this.smiteOn = null;
  }

  /** Brilho da Destruição Divina: acende rápido, pulsa durante o golpe e se apaga em 1,8 s. */
  private updateSmite() {
    const f = this.smiteOn, R = this.smiteRig;
    if (!f) return;
    const t = this.fxTime.value - f.t0;
    if (t > 1.8 || !this.inScene(R.group) || R.group.parent === this.scene) { this.parkSmite(); return; }
    const k = Math.min(1, t / 0.15) * (t > 1.3 ? Math.max(0, 1 - (t - 1.3) / 0.5) : 1);
    const pulse = 1 + 0.18 * Math.sin(t * 22);
    R.group.position.set(0, 0, 0);
    R.mats[0].opacity = (f.dark ? 0.92 : 0.95) * k;
    R.mats[1].opacity = (f.dark ? 0.6 : 0.4) * k * pulse;
    R.light.intensity = (f.dark ? -1.6 : 9) * k * pulse;
  }

  /** Começa o golpe com o braço (strike.rs): mede o boneco e a arma e guarda o número do golpe. */
  private startStrike(a: CreatureView, target: string, crit: boolean): number {
    const f = a.fig, kind = weaponCode(a.weapon);
    if (!core?.strike_start || kind < 0 || f.dead || f.hands.length < 2 || !f.tip || !f.grip) return 0;
    f.root.updateMatrixWorld(true);
    const inv = this.tmpM.copy(f.hands[1].matrixWorld).invert();
    const tip = f.tip.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const grip = f.grip.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const b = numbers(24);
    b[0] = f.root.scale.x;
    f.body.position.toArray(b, 1);
    f.arms[1].position.toArray(b, 4);
    f.arms[0].position.toArray(b, 7);
    f.elbows[1].position.toArray(b, 10);
    f.hands[1].position.toArray(b, 13);
    tip.toArray(b, 16);
    grip.toArray(b, 19);
    b[22] = a.motion.lean;
    b[23] = Number(!a.offHand);
    const handle = core.strike_start(kind, 0, crit, a.fireBlade);
    if (!handle) return 0;
    const o = numbers(3);
    a.strike = { handle, age: 0, prev: 0, duration: o[0], impact: [o[1], o[2]], target };
    a.posed = true;
    a.lunge = 0;
    return o[1];
  }

  /** Animação de conjuração: canalização no conjurador e o efeito da magia (ver spellfx.ts). */
  /** Os efeitos nascem num chão em y = 0: num andar de cima, o grupo deles sobe junto. */
  private fxAt(v: CreatureView) {
    this.spellfx.group.position.y = this.earthfx.group.position.y = v.pos.y;
    return v.pos.y ? v.pos.clone().setY(0) : v.pos;
  }

  spellFx(e: Extract<GameEvent, { k: 'spell' }>): number {
    const env = { get: (id: string) => { const v = this.views.get(id); return v ? { p: this.fxAt(v), h: v.fig.height, facing: v.facing } : null; } };
    // os efeitos trabalham no mundo; na cidade, a casa da grade pode ser de um andar
    const world = (c?: { x: number; y: number }) => { if (!c) return c; const w = this.spot(c.x, c.y); return { x: w.x - 0.5, y: w.z - 0.5 }; };
    const seen = this.town ? { ...e, at: world(e.at), src: world(e.src), dst: world(e.dst) } : e;
    const own = this.earthfx.play(seen, env);
    const { face, impact } = this.spellfx.play(seen, env, own);
    // sem forma própria: o elemento do dano decide o impacto, a marca no chão e o crítico (spellhit.rs)
    if (!own) this.earthfx.hitCast(seen, env, impact);
    const c = this.views.get(e.id);
    if (!c) return impact;
    if (face && (Math.abs(face.x - c.pos.x) > 0.01 || Math.abs(face.z - c.pos.z) > 0.01)) c.facing = Math.atan2(face.x - c.pos.x, face.z - c.pos.z);
    // o dano da magia empurra para longe de quem conjurou
    for (const t of e.targets) if (t !== e.id) this.sources.set(t, e.id);
    // gesto: ergue o braço enquanto canaliza e avança ao soltar a magia
    c.cast = CHANNEL + 0.3;
    c.lungeIn = 0.3;
    if (e.src && e.dst) {
      // a figura vai direto ao destino (sem andar); o estado do jogo pode chegar antes ou depois
      const to = this.spot(e.dst.x, e.dst.y);
      c.queue = [];
      c.last = { ...c.last, x: e.dst.x, y: e.dst.y };
      c.tele = { hideAt: this.fxTime.value + CHANNEL, at: this.fxTime.value + CHANNEL + 0.3, to };
    }
    return impact;
  }

  floatText(id: string, text: string, cls: string) {
    const v = this.views.get(id);
    if (v) this.floater(v, text, cls);
  }

  private floater(v: CreatureView, text: string, cls: string, tag?: string) {
    const el = document.createElement('div');
    el.className = `floater ${cls}`;
    const num = document.createElement('b');
    num.textContent = text;
    el.appendChild(num);
    if (tag) { const t = document.createElement('i'); t.textContent = tag; el.appendChild(t); }
    // números seguidos no mesmo alvo não se sobrepõem: cada um sai um pouco de lado
    const n = (this.floatCount.get(v) ?? 0) + 1;
    this.floatCount.set(v, n);
    const p = this.project(v.pos.clone().setY(v.pos.y + v.fig.height + 0.3));
    el.style.left = `${p.x + ((n % 3) - 1) * 22}px`;
    el.style.top = `${p.y}px`;
    this.floatLayer.appendChild(el);
    const life = cls.includes('crit') ? 2100 : 1600;
    setTimeout(() => { el.remove(); const k = (this.floatCount.get(v) ?? 1) - 1; if (k > 0) this.floatCount.set(v, k); else this.floatCount.delete(v); }, life);
  }
  private floatCount = new Map<CreatureView, number>();

  setOverlay() {
    const sc = this.sceneData;
    const tex = this.groundU.tOverlay.value;
    if (!sc || !tex.image || (tex.image as { width: number }).width !== sc.w) return;
    const d = tex.image.data as Uint8Array;
    d.fill(0);
    const v = this.view;
    if (core) {
      const n = sc.w * sc.h;
      const index = (pt?: {x: number; y: number} | null) => pt ? pt.y * sc.w + pt.x : -1;
      const data = numbers(5 * n + Math.max(0, (v.path?.length ?? 0) - 1));
      if (v.reach?.length === n) data.set(v.reach, 4 * n);
      else data.fill(0, 4 * n, 5 * n);
      if (v.path) for (let i = 1; i < v.path.length; i++) data[5*n + i-1] = index(v.path[i]);
      core.overlay(n, v.reachMax, index(v.hover), index(v.targetCell));
      d.set(data.subarray(0, 4 * n));
    } else {
    if (v.reach) for (let i = 0; i < sc.w * sc.h; i++) if (isFinite(v.reach[i]) && v.reach[i] > 0 && v.reach[i] <= v.reachMax) d[i * 4] = 255;
    if (v.hover) d[(v.hover.y * sc.w + v.hover.x) * 4 + 1] = 255;
    if (v.path) for (const p of v.path.slice(1)) d[(p.y * sc.w + p.x) * 4 + 2] = 255;
    if (v.targetCell) d[(v.targetCell.y * sc.w + v.targetCell.x) * 4 + 3] = 255;
    }
    // áreas de magia: 16 × cor, abaixo do meio (acima dele é o alvo)
    for (const z of v.zones) for (const i of z.cells) if (d[i * 4 + 3] < 128) d[i * 4 + 3] = 16 * z.tint;
    tex.needsUpdate = true;
  }

  private project(p: THREE.Vector3) {
    const v = p.clone().project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * r.width, y: (-v.y * 0.5 + 0.5) * r.height, behind: v.z > 1 };
  }

  // ------------------------------------------------------------------ quadro

  /** Rastros que seguem a lâmina, impactos que esperavam o corte, segundo corte do crítico e estrelas. */
  private strikeFrame(t: number) {
    for (const v of this.views.values()) {
      const s = v.strike;
      if (!s) continue;
      if (v.shown) this.swipes.trace(s.handle, s.age, v.fig.root);
      if (s.impact[1] > 0 && s.prev < s.impact[1] && s.age >= s.impact[1]) {
        const tv = this.views.get(s.target);
        if (tv?.shown) { this.spellfx.strike(this.fxAt(tv), tv.fig.height, true); shake(0.35); tv.flash = 1; }
      }
    }
    this.swipes.update();
    if (this.smiteOn) this.updateSmite();
    if (this.pendingHits.length) {
      const due = this.pendingHits;
      this.pendingHits = [];
      for (const h of due) {
        const s = this.views.get(h.from)?.strike;
        if (s && s.target === h.id && s.age < s.impact[0]) { this.pendingHits.push(h); continue; }
        const v = this.views.get(h.id);
        if (!v) continue;
        if (h.miss) this.applyMiss(v);
        else this.applyHit(v, h.amount, h.crit);
      }
    }
    this.stars.begin();
    for (const v of this.views.values()) if (v.stun && v.shown) this.stars.place(v.fig.root.position, v.fig.height, v.stun, t);
    this.stars.end();
  }

  /**
   * Prepara os shaders da cena antes de mostrá-la, em pedaços: compila objeto por objeto, no máximo
   * WARM_BATCH programas por vez (em paralelo onde o navegador permite, KHR_parallel_shader_compile),
   * cedendo a vez à página entre um lote e outro, para a GPU (e o navegador inteiro) não travar num
   * bloco só. Depois desenha uma vez, num alvo minúsculo com as mesmas saídas da cena (MRT), cada
   * objeto que trouxe um programa novo: alguns navegadores só terminam o shader no primeiro desenho.
   * Os programas ficam presos (`pinned`): trocar de cena ou de tela não recompila.
   * Enquanto isso os quadros param. Chamadas durante um preparo recomeçam a lista (a cena mudou)
   * e resolvem juntas no fim. O progresso vai para `loading` (telas de carregamento).
   */
  warm(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.warmJob) { this.warmAgain = true; return this.warmJob; }
    this.warming++;
    loading.set({ warming: true, shaders: [0, 0], programs: 0 });
    this.warmJob = (async () => {
      try {
        syncRelief();
        await this.town?.ready;
        if (!this.toured) await this.openShowroom();
        do { this.warmAgain = false; await this.warmPass(); } while (this.warmAgain && !this.disposed && !this.lost);
        this.toured = true;
      } catch (e) {
        console.warn('preparo dos shaders falhou (compila no primeiro quadro)', e);
      } finally {
        this.closeShowroom();
        this.warming--;
        this.warmJob = null;
        loading.set({ warming: false });
      }
    })();
    return this.warmJob;
  }

  /** Monta a vitrine aos poucos, sem segurar a página (só no primeiro preparo). */
  private async openShowroom() {
    const g = this.showroom = new THREE.Group();
    const pieces = showroomPieces(this.groundU, this.tex, this.fxTime);
    loading.set({ stock: [0, pieces.length] });
    let t0 = performance.now();
    for (const [i, make] of pieces.entries()) {
      if (this.disposed) return;
      const o = make();
      if (o) g.add(o);
      if (performance.now() - t0 > 12) { loading.set({ stock: [i + 1, pieces.length] }); await breathe(); t0 = performance.now(); }
    }
    loading.set({ stock: [pieces.length, pieces.length] });
    this.scene.add(g);
    this.lightPool.collect(this.scene);
  }

  private closeShowroom() {
    if (!this.showroom) return;
    this.scene.remove(this.showroom);
    freeGeometry(this.showroom);
    this.showroom = null;
    this.lightPool.collect(this.scene);
  }

  private inScene(o: THREE.Object3D) {
    let a: THREE.Object3D | null = o;
    while (a && a !== this.scene) a = a.parent;
    return a === this.scene;
  }

  private async warmPass() {
    const gl = this.gl;
    const stale = () => this.warmAgain || this.disposed || this.lost;
    // um objeto por combinação de material e tipo de objeto (o programa depende dos dois)
    const list: THREE.Object3D[] = [];
    const keys = new Set<string>();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      const drawable = m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite;
      if (!drawable || !m.material) return;
      const g = m.geometry as THREE.BufferGeometry | undefined;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const key = mats.map(shaderSignature).join(',') + o.type + ((o as THREE.InstancedMesh).instanceColor ? '|c' : '')
        + (o.receiveShadow ? '|s' : '') + (g?.attributes.tangent ? '|t' : '') + (g?.attributes.color ? '|v' : '') + (g?.morphAttributes.position?.length ?? '') + (g?.userData.shared ? g.uuid : '');
      if (keys.has(key)) return;
      keys.add(key);
      list.push(o);
    });
    const programs = gl.info.programs as unknown as WarmProgram[] | null;
    if (!programs) return;
    const known = new Set<WarmProgram>(programs);
    const fresh = new Map<THREE.Object3D, true>();
    let pending: WarmProgram[] = [];
    let compiled = 0;
    const total = list.length + 1;
    let done = 0;
    const report = () => loading.set((s) => ({ shaders: [done, total * 2], programs: s.programs + compiled }));
    const collect = (o: THREE.Object3D | null) => {
      for (const p of programs) if (!known.has(p)) { known.add(p); pending.push(p); compiled++; if (o) fresh.set(o, true); }
    };
    // espera o lote compilar (sem bloquear: o navegador consulta o estado em paralelo)
    const flush = async () => {
      while (pending.some((p) => !p.isReady())) { await breathe(); if (stale()) return; }
      pending = [];
    };
    const prev = gl.getRenderTarget();
    let t0 = performance.now();
    for (const o of list) {
      if (stale()) return;
      done++;
      if (!this.inScene(o)) continue;
      // compila para o alvo de verdade (MRT): o programa depende dele
      gl.setRenderTarget(this.rt);
      this.chestfx.warm(true);
      gl.compile(o, this.camera, this.scene);
      this.chestfx.warm(false);
      gl.setRenderTarget(prev);
      collect(o);
      if (pending.length >= WARM_BATCH) { report(); compiled = 0; await flush(); await breathe(); t0 = performance.now(); }
      else if (performance.now() - t0 > 5) { report(); compiled = 0; await breathe(); t0 = performance.now(); }
    }
    // passadas do acabamento (post.ts)
    const before = known.size;
    this.post.compile();
    collect(null);
    const postFresh = known.size > before;
    done++;
    report(); compiled = 0;
    await flush();
    if (stale()) return;

    // desenho de aquecimento: só os objetos que trouxeram programas novos, poucos por vez
    // e, na vitrine, os modelos prontos: o primeiro desenho envia malhas e texturas à placa de vídeo
    const objs = list.filter((o) => fresh.has(o) || (this.showroom && (o as THREE.Mesh).geometry?.userData.shared && this.inScene(o)));
    if (objs.length || postFresh) loading.set({ shaders: [objs.length + 1, 2 * (objs.length + 1)] });
    if (objs.length) await this.drawWarm(objs, stale);
    if (stale()) return;
    if (postFresh) this.post.render(this.elapsedScene, this.moon.shadow, this.camera.projectionMatrix.elements[5]);
    gl.setRenderTarget(prev);
    loading.set({ shaders: [1, 1] });
    this.pin();
  }

  private programCount = 0;
  /** Prende os programas vivos (até PIN_MAX): o último material saindo não apaga o programa. */
  private pin() {
    const programs = this.gl.info.programs as unknown as WarmProgram[] | null;
    if (!programs) return;
    for (const p of programs) {
      if (this.pinned.size >= PIN_MAX) break;
      if (!this.pinned.has(p)) { this.pinned.add(p); p.usedTimes++; }
    }
  }

  /** Desenha cada objeto da lista uma vez num alvo 4×4 (camada 31 só para isso), com as luzes da cena. */
  private async drawWarm(objs: THREE.Object3D[], stale: () => boolean) {
    const gl = this.gl;
    const L = 31;
    const rt = (this.warmRT ??= new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4) }));
    const lights: [THREE.Object3D, number][] = [];
    this.scene.traverse((o) => { if ((o as THREE.Light).isLight) lights.push([o, o.layers.mask]); });
    const camMask = this.camera.layers.mask;
    const prev = gl.getRenderTarget();
    let done = 0;
    try {
      for (let i = 0; i < objs.length; i += WARM_DRAW) {
        if (stale()) return;
        const undo: (() => void)[] = [];
        for (const o of objs.slice(i, i + WARM_DRAW)) {
          if (!this.inScene(o)) continue;
          // o objeto e o que vem junto nele (a compilação dele também passou pelos filhos)
          o.traverse((c) => {
            if ((c as THREE.Light).isLight) return; // a quantidade de luzes não muda nunca
            const mask = c.layers.mask, culled = c.frustumCulled, vis = c.visible;
            c.layers.enable(L);
            c.frustumCulled = false;
            c.visible = true;
            undo.push(() => { c.layers.mask = mask; c.frustumCulled = culled; c.visible = vis; });
          });
          for (let a: THREE.Object3D | null = o.parent; a && a !== this.scene; a = a.parent) {
            if (a.visible) continue;
            const hidden = a;
            hidden.visible = true;
            undo.push(() => { hidden.visible = false; });
          }
        }
        for (const [l] of lights) l.layers.enable(L);
        this.camera.layers.set(L);
        gl.setRenderTarget(rt);
        gl.shadowMap.needsUpdate = true; // compila também os shaders de sombra
        gl.render(this.scene, this.camera);
        this.camera.layers.mask = camMask;
        for (const [l, m] of lights) l.layers.mask = m;
        for (let k = undo.length - 1; k >= 0; k--) undo[k]();
        done = Math.min(objs.length, i + WARM_DRAW);
        loading.set({ shaders: [objs.length + 1 + done, 2 * (objs.length + 1)] });
        await breathe();
      }
    } finally {
      this.camera.layers.mask = camMask;
      for (const [l, m] of lights) l.layers.mask = m;
      gl.setRenderTarget(prev);
    }
  }

  /** Um quadro que falha não pode prender a tela de carregamento nem calar os próximos. */
  private tick(now: number) {
    if (this.lost) return;
    try {
      this.frame(now);
    } catch (e) {
      const text = String(e);
      if (text !== this.frameError) { this.frameError = text; console.error('quadro interrompido', e); }
      this.releaseWaiters();
    }
  }

  private releaseWaiters() {
    if (!this.frameWaiters.length) return;
    const w = this.frameWaiters;
    this.frameWaiters = [];
    setTimeout(() => w.forEach((f) => f()), 0);
  }

  private frame(now: number) {
    if (this.sceneData && now - this.worldAt > 250 && this.syncWorld(this.sceneData)) {
      // chão novo: devolve a névoa e as marcas
      this.visionKey = '';
      this.onTilesMoved();
      this.setOverlay();
    }
    const delta = this.lastFrame ? Math.max(0, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    if (this.disposed || this.warming || this.held || document.hidden) return;
    this.frames++;
    this.adapt(delta);
    // impacto (Rust): a pausa no golpe desacelera o tempo da cena por um instante; a câmera segue no tempo real
    const real = Math.min(0.08, delta);
    const juice = juiceStep(real, this.camera);
    const dt = real * juice.scale;
    this.elapsedScene += dt;
    const t = this.elapsedScene;
    this.groundU.uTime.value = t;
    this.fxTime.value = flameU.uTime.value = t;
    // relâmpagos de vez em quando na chuva (ao ar livre)
    if (this.rainOn) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) { this.bolt = 1; this.nextBolt = 14 + Math.random() * 30; }
    }
    this.bolt = Math.max(0, this.bolt - dt * 2.2);
    // dois clarões curtos
    this.post.u.uFlash.value = (this.bolt > 0 ? Math.max(0, Math.sin(this.bolt * 14)) * this.bolt * 0.6 : 0) + juice.flash * 0.35;

    // teclado: WASD move, Q/E gira
    let kx = 0, ky = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) ky += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) ky -= 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) kx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) kx += 1;
    const fv = this.followId ? this.views.get(this.followId) : null;
    if (fv) {
      this.tTarget.copy(fv.pos);
    } else if (kx || ky) this.panBy(kx * 700 * real, ky * 700 * real);
    if (this.keys.has('q')) this.tAz += real * 1.6;
    if (this.keys.has('e')) this.tAz -= real * 1.6;

    const k = 1 - Math.exp(-real * 9);
    this.target.lerp(this.tTarget, k);
    this.az += (this.tAz - this.az) * k;
    this.pitch += (this.tPitch - this.pitch) * k;
    this.dist += (this.tDist - this.dist) * k;
    if (core) {
      numbers(3);
      core.camera(this.az, this.pitch, this.dist, this.target.x, this.target.z);
      const pos = numbers(3);
      this.camera.position.set(pos[0], pos[1] + this.target.y, pos[2]);
    } else {
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      this.camera.position.set(this.target.x - Math.sin(this.az) * cp * this.dist, sp * this.dist + this.target.y, this.target.z - Math.cos(this.az) * cp * this.dist);
    }
    this.camera.lookAt(this.target);
    if (this.town) this.townFrame(dt);
    this.camera.position.add(juice.offset);
    this.camera.updateMatrixWorld();
    this.invVP.multiplyMatrices(this.camera.matrixWorld, this.camera.projectionMatrixInverse);
    this.post.u.uInvVP.value.copy(this.invVP);
    (this.post.u.uCamPos.value as THREE.Vector3).copy(this.camera.position);
    const eyeView = this.eye.id ? this.views.get(this.eye.id) : undefined;
    (this.post.u.uEye.value as THREE.Vector3).set(eyeView?.pos.x ?? 0, eyeView?.pos.z ?? 0, eyeView ? this.eye.radius : 0);
    this.dustCenter.value.copy(this.target);

    // chamas e luzes tremulando
    if (core) {
      const k = this.flames.length * 3;
      const data = numbers(k + 2 * this.flickerLights.length);
      this.flames.forEach((f, i) => { data[i*3] = f.id; });
      this.flickerLights.forEach((f, i) => { data[k+i*2] = f.base; data[k+i*2+1] = f.seed; });
      core.flicker(t, this.flames.length);
      this.flames.forEach((f, i) => {
        f.scale.set(data[i*3], data[i*3+1], data[i*3]);
        f.rotation.y = data[i*3+2];
      });
      this.flickerLights.forEach((f, i) => { f.l.intensity = data[k+i*2]; });
    } else {
      for (const f of this.flames) {
        const s = 1 + Math.sin(t * 13 + f.id) * 0.12 + Math.sin(t * 23 + f.id * 3) * 0.08;
        f.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
        f.rotation.y = t * 2 + f.id;
      }
      for (const fl of this.flickerLights) fl.l.intensity = fl.base * (0.82 + 0.12 * Math.sin(t * 11 + fl.seed) + 0.08 * Math.sin(t * 27 + fl.seed * 2.1));
    }

    this.spellfx.update();
    this.chestfx.update();
    this.earthfx.update();
    // criaturas
    const r = this.canvas.getBoundingClientRect();
    let tilesMoved = false;
    animateViews(this.views, dt, t);
    for (const v of this.views.values()) {
      const { x, y } = this.town ? this.town.cell(v.pos) : { x: Math.floor(v.pos.x), y: Math.floor(v.pos.z) };
      if (x !== v.tile.x || y !== v.tile.y) { v.tile = { x, y }; tilesMoved = true; }
    }
    if (tilesMoved) this.onTilesMoved();
    // arremesso da magia de terra: só a figura sobe, o estado do jogo não muda
    for (const [id, y] of this.earthfx.lifts) { const v = this.views.get(id); if (v) v.fig.root.position.y += y; }
    this.strikeFrame(t);
    for (const v of this.views.values()) {
      const { fig, distance, teleporting } = v;
      if (v.updateFlash) {
        for (const m of fig.materials) {
          const mm = m as THREE.MeshStandardMaterial;
          if (mm.emissive) mm.emissive.copy(mm.userData.baseEmissive ?? this.black).lerp(this.flashColor, v.flash);
        }
      }
      for (const f of fig.fires) f.rotation.z = Math.sin(t * 8) * 0.05;
      // fora da visão de quem joga: some (figura e nome)
      const seen = !teleporting && (!this.seenIds || this.seenIds.has(v.id)) && (!this.town || this.town.shows(v.tile.x, v.tile.y));
      if (seen !== v.shown) this.showFigure(v, seen);
      const { x: tx, y: ty } = v.tile;
      // O efeito acompanha a posição exibida, sem revelar criaturas ocultas.
      if (distance>0 && seen && !fig.dead && !v.tele && this.sceneData) {
        const water=this.sceneData.tiles[ty*this.sceneData.w+tx]==='w';
        v.motion.travel+=distance;
        if (water && v.motion.travel>=0.8) {
          this.spellfx.splash(this.fxAt(v),THREE.MathUtils.clamp(fig.height*0.73,0.57,1.4));
          v.motion.travel=0;
        } else if (!water) v.motion.travel=0.8;
      }
      // rótulo
      const pos = this.screenPos.copy(v.pos).setY(v.pos.y+fig.height+0.18).project(this.camera);
      const p = {x:(pos.x*0.5+0.5)*r.width,y:(0.5-pos.y*0.5)*r.height,behind:pos.z>1};
      const visible = seen && !p.behind && p.x > -50 && p.x < r.width + 50 && p.y > -30 && p.y < r.height + 30;
      v.label.style.display = visible ? 'block' : 'none';
      if (visible) v.label.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
      v.label.classList.toggle('selected', this.view.selectedId === v.id);
      v.label.classList.toggle('turn', this.view.currentTurnId === v.id);
    }



    // luzes que lançam a sombra própria do relevo (escolhidas no Rust)
    this.reliefLights.length = 0;
    for (const f of this.flickerLights) this.reliefLights.push(f.l);
    if (this.town) this.reliefLights.push(...this.town.lights);
    for (const v of this.views.values()) if (v.carry && v.shown) this.reliefLights.push(v.carry);
    updateReliefLights(this.reliefLights, this.moon, this.target);
    this.lightPool.update(this.target);
    // a sombra custa metade dos desenhos do quadro: basta refazê-la um quadro sim, outro não,
    // e nunca na masmorra, onde não há sol nem lua
    if (this.moon.intensity > 0 && this.frames % 2) this.gl.shadowMap.needsUpdate = true;
    this.town?.flicker(t);
    this.gl.setRenderTarget(this.rt);
    this.gl.render(this.scene, this.camera);
    this.post.setFires(this.flickerLights,this.target);
    this.post.render(t, this.moon.shadow, this.camera.projectionMatrix.elements[5]);
    // programas que só apareceram em quadros (objetos novos durante o jogo): presos também
    const progs = this.gl.info.programs;
    if (progs && progs.length !== this.programCount) { this.programCount = progs.length; this.pin(); }
    this.releaseWaiters();
  }

  /** Cidade: alcance da câmera, névoa e sombra acompanham o que está na tela (o mapa inteiro tem 1,1 km). */
  private townFrame(dt: number) {
    const T = this.town!, c = this.camera, d = this.dist;
    c.near = Math.max(0.3, d * 0.06);
    c.far = d * 3 + 220;
    c.updateProjectionMatrix();
    (this.scene.fog as THREE.FogExp2).density = this.fogBase * Math.min(1, 16 / (16 + Math.max(0, d - 12)) + 0.02);
    // sombra: um quadrado em volta do foco, em passos inteiros para não tremer
    const span = THREE.MathUtils.clamp(d * 1.15, 20, 420), step = span / 16, x = Math.round(this.target.x / step) * step, z = Math.round(this.target.z / step) * step;
    const key = `${x},${z},${Math.round(Math.log2(span) * 6)}`;
    if (key !== this.shadowKey) {
      this.shadowKey = key;
      const cam = this.moon.shadow.camera, s = 2 ** (Math.round(Math.log2(span) * 6) / 6) * 1.06;
      cam.left = cam.bottom = -s; cam.right = cam.top = s; cam.near = 0.5; cam.far = s * 2 + 90;
      cam.updateProjectionMatrix();
      this.moon.shadow.normalBias = 0.018 + s * 0.0012;
      this.moon.target.position.set(x, 0, z);
      this.moon.position.copy(this.moon.target.position).addScaledVector(this.post.u.uLightDir.value as THREE.Vector3, s + 45);
      this.rim.target.position.copy(this.moon.target.position);
      this.rim.position.set(x + 16, 9, z - 14);
    }
    const hero = this.views.get(this.followId ?? this.view.selectedId ?? '');
    townU.uHero.value.set(hero?.pos.x ?? 0, (hero?.pos.y ?? 0) + 0.7, hero?.pos.z ?? 0, hero && d < 45 ? 2.6 : 0);
    const f = hero?.pos ?? this.target;
    townU.uFocus.value.set(f.x, f.y + 0.7, f.z, d < 42 ? 2.8 : 0);
    const a = this.sceneData!.ambient;
    // mestre de câmera livre: a altura do olhar acompanha o andar à mostra
    if (!this.followId) this.tTarget.y = T.floorAt(this.tTarget.x, this.tTarget.z);
    T.update(dt, this.target, d, this.az, c, a === 'day' ? 0 : a === 'dusk' ? 0.6 : 1, a === 'night' && !this.sceneData!.moonlight ? 1.2 : 1);
  }
  private shadowKey = '';

  dispose() {
    this.town?.dispose();
    for (const view of this.views.values()) view.fig.dispose?.();
    this.disposed = true;
    this.gl.setAnimationLoop(null);
    this.observer.disconnect();
    this.inputEvents.abort();
    this.grass?.dispose();
    this.spellfx.dispose();
    this.swipes.dispose();
    this.stars.dispose();
    this.chestfx.dispose();
    this.earthfx.dispose();
    this.groundU.tTiles.value.dispose();
    this.groundU.tOverlay.value.dispose();
    this.visTex.dispose();
    this.groundU.tWeather.value.dispose();
    this.scene.environment?.dispose();
    this.moon.shadow.dispose();
    this.post.dispose();
    this.rt.dispose();
    this.warmRT?.dispose();
    this.gl.dispose();
    this.canvas.remove();
    this.labelLayer.remove();
    this.floatLayer.remove();
  }
}
