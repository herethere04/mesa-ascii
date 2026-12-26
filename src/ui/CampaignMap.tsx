import { placeAt, townOf } from '../game/mapas';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameState, SceneData } from '../game/types';

// Mapa da campanha no menu do mestre: um mapa-múndi pintado (relevo, mar, matas e montanhas)
// gerado a partir do id da campanha, com os lugares (cenas) como marcadores.
// Clicar escolhe; arrastar reposiciona. Abaixo, a planta baixa de cada lugar.

const MAP_W = 640;
const MAP_H = 298;

function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function lattice(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number, seed: number) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = lattice(x0, y0, seed), b = lattice(x0 + 1, y0, seed);
  const c = lattice(x0, y0 + 1, seed), d = lattice(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Altura do terreno (0 = mar fundo, 1 = pico) num ponto do mapa (u, v de 0 a 1). */
function height(u: number, v: number, seed: number) {
  const x = u * 70, y = v * 38;
  let h = noise(x / 11, y / 11, seed) * 0.6 + noise(x / 5, y / 5, seed + 1) * 0.3 + noise(x / 2.5, y / 2.5, seed + 2) * 0.1;
  // bordas viram mar, para parecer uma ilha/continente
  const ex = Math.min(u, 1 - u) * 7, ey = Math.min(v, 1 - v) * 4.2;
  h -= Math.max(0, 1 - Math.min(ex, ey, 1)) * 0.35;
  return h;
}

type RGB = [number, number, number];
const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Pinta o mapa-múndi: mar com profundidade, costa, campos, matas, colinas e montanhas com sombra. */
function paintWorld(ctx: CanvasRenderingContext2D, seed: number) {
  const img = ctx.createImageData(MAP_W, MAP_H);
  const d = img.data;
  const hs = new Float32Array((MAP_W + 1) * (MAP_H + 1));
  for (let y = 0; y <= MAP_H; y++) for (let x = 0; x <= MAP_W; x++) hs[y * (MAP_W + 1) + x] = height(x / MAP_W, y / MAP_H, seed);
  const H = (x: number, y: number) => hs[Math.min(MAP_H, Math.max(0, y)) * (MAP_W + 1) + Math.min(MAP_W, Math.max(0, x))];
  const SEA = 0.3;
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const h = H(x, y);
      const r = lattice(x, y, seed + 9);
      let c: RGB;
      if (h < SEA) {
        c = mixc([8, 16, 22], [24, 44, 54], smooth(0.05, SEA, h));
        // ondinhas
        if (lattice(Math.floor(x / 3), Math.floor(y / 2), seed + 4) > 0.985) c = mixc(c, [70, 96, 104], 0.5);
        // espuma junto à costa
        c = mixc(c, [62, 78, 80], smooth(SEA - 0.018, SEA, h) * 0.6);
      } else {
        const t = h - SEA;
        if (t < 0.05) c = mixc([82, 72, 50], [62, 66, 40], smooth(0.0, 0.05, t));
        else if (t < 0.2) c = mixc([50, 60, 34], [40, 54, 30], smooth(0.05, 0.2, t));
        else if (t < 0.34) c = mixc([30, 46, 26], [24, 38, 22], smooth(0.2, 0.34, t));
        else if (t < 0.44) c = mixc([70, 62, 48], [92, 82, 66], smooth(0.34, 0.44, t));
        else c = mixc([110, 100, 86], [168, 160, 146], smooth(0.44, 0.56, t));
        // matas: copas escuras salpicadas
        if (t > 0.16 && t < 0.36) {
          const tree = lattice(Math.floor(x / 2), Math.floor(y / 2), seed + 5);
          if (tree > 0.55) c = mixc(c, [12, 22, 12], 0.55 * (tree - 0.55) / 0.45 + 0.2);
        }
        // sombra do relevo (luz vindo do noroeste)
        const sh = (H(x - 1, y - 1) - H(x + 1, y + 1)) * 26;
        const k = Math.min(1.5, Math.max(0.45, 1 + sh));
        c = [c[0] * k, c[1] * k, c[2] * k];
        // contorno escuro da costa
        if (t < 0.008) c = mixc(c, [20, 16, 10], 0.7);
      }
      // granulado de pergaminho
      const g = 0.92 + r * 0.14;
      const o = (y * MAP_W + x) * 4;
      d[o] = c[0] * g; d[o + 1] = c[1] * g; d[o + 2] = c[2] * g; d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // linhas de navegação discretas
  ctx.strokeStyle = 'rgba(201, 163, 90, 0.07)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo((i * MAP_W) / 8, 0); ctx.lineTo((i * MAP_W) / 8, MAP_H); ctx.stroke(); }
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0, (i * MAP_H) / 4); ctx.lineTo(MAP_W, (i * MAP_H) / 4); ctx.stroke(); }
}

function WorldCanvas({ seed }: { seed: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) paintWorld(ctx, seed);
  }, [seed]);
  return <canvas ref={ref} className="cmap-canvas" width={MAP_W} height={MAP_H} />;
}

/** Um ponto livre no mapa, longe dos lugares que já existem. */
export function freeMapSpot(game: GameState) {
  const scenes = Object.values(game.scenes);
  const taken = scenes.map((sc, i) => placePos(sc, i, scenes.length));
  let best = { x: 0.5, y: 0.5 }, bestD = -1;
  for (let i = 0; i < 40; i++) {
    const c = { x: 0.12 + 0.76 * lattice(i, scenes.length, 7), y: 0.15 + 0.7 * lattice(i, scenes.length, 8) };
    const d = Math.min(...taken.map((t) => Math.hypot(t.x - c.x, (t.y - c.y) * 0.6)), 9);
    if (d > bestD) { bestD = d; best = c; }
  }
  return best;
}

export function placePos(sc: SceneData, i: number, n: number) {
  if (sc.mapPos) return sc.mapPos;
  return { x: n === 1 ? 0.5 : 0.15 + (0.7 * i) / (n - 1), y: 0.5 + 0.22 * Math.sin(i * 2.3 + 0.5) };
}

export function CampaignMap({ game, selected, onSelect, onMove }: {
  game: GameState;
  selected: string | null;
  onSelect: (sceneId: string) => void;
  onMove: (sceneId: string, pos: { x: number; y: number }) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const seed = useMemo(() => hashStr(game.campaign.id), [game.campaign.id]);
  const scenes = Object.values(game.scenes);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; moved: boolean; sx: number; sy: number } | null>(null);

  const pos = (sc: SceneData, i: number) => (drag && drag.id === sc.id ? drag : placePos(sc, i, scenes.length));

  const toLocal = (cx: number, cy: number) => {
    const r = box.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.min(0.96, Math.max(0.04, v));
    return { x: clamp((cx - r.left) / r.width), y: clamp((cy - r.top) / r.height) };
  };

  return (
    <div className="cmap" ref={box}>
      <WorldCanvas seed={seed} />
      <svg className="cmap-roads" viewBox="0 0 100 100" preserveAspectRatio="none">
        {scenes.slice(1).map((sc, i) => {
          const a = pos(scenes[i], i), b = pos(sc, i + 1);
          return <line key={sc.id} x1={a.x * 100} y1={a.y * 100} x2={b.x * 100} y2={b.y * 100} vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
      {scenes.map((sc, i) => {
        const p = pos(sc, i);
        const party = game.activeSceneId === sc.id;
        return (
          <button
            key={sc.id}
            className={'cmap-pin' + (selected === sc.id ? ' on' : '')}
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
            title={party ? `${sc.name}: o grupo está aqui` : sc.name}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag({ id: sc.id, ...placePos(sc, i, scenes.length), moved: false, sx: e.clientX, sy: e.clientY });
            }}
            onPointerMove={(e) => {
              if (!drag || drag.id !== sc.id) return;
              const moved = drag.moved || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 4;
              if (moved) setDrag({ ...drag, ...toLocal(e.clientX, e.clientY), moved });
            }}
            onPointerUp={() => {
              if (!drag) return;
              if (drag.moved) onMove(sc.id, { x: drag.x, y: drag.y });
              else onSelect(sc.id);
              setDrag(null);
            }}
            onPointerCancel={() => setDrag(null)}
          >
            <span className="ic">{sc.ambient === 'dungeon' ? '▣' : '◆'}</span>
            <span className="nm">{sc.name}{party && <span className="party"> ⚑</span>}</span>
          </button>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ prévia de um lugar

const TILE_COLOR: Record<string, RGB> = {
  g: [40, 54, 30], d: [74, 58, 40], s: [66, 64, 62], w: [24, 50, 66], '#': [120, 112, 100], b: [92, 66, 40], ' ': [5, 4, 4],
};
type Mark = { color: string; r: number; shape?: 'sq' | 'cross' | 'glow' };
const PROP_MARK: Record<string, Mark> = {
  tree: { color: '#5d7c45', r: 0.45 }, cypress: { color: '#46663a', r: 0.38 }, deadtree: { color: '#5a4e3c', r: 0.3 },
  rock: { color: '#77716a', r: 0.32 }, torch: { color: '#f0a040', r: 0.22, shape: 'glow' }, brazier: { color: '#f08a30', r: 0.3, shape: 'glow' },
  pillar: { color: '#a09888', r: 0.3, shape: 'sq' }, tower: { color: '#a09888', r: 0.45, shape: 'sq' }, ruin: { color: '#7d7466', r: 0.35, shape: 'sq' },
  stairs: { color: '#c9a35a', r: 0.36, shape: 'sq' }, grave: { color: '#8a8478', r: 0.3, shape: 'cross' }, bones: { color: '#b8ae98', r: 0.22 },
  banner: { color: '#b04030', r: 0.25, shape: 'sq' },
};
export const PREVIEW_COLORS = { pc: '#7fa6d0', foe: '#d0503e', boss: '#ff6a4a', npc: '#c9b58a', chest: '#c9a35a' };

/** Cidade pronta: um ponto por quadrado, com os telhados no lugar das construções. */
function paintTown(cv: HTMLCanvasElement, game: GameState, sc: SceneData) {
  const t = townOf(sc);
  cv.width = sc.w; cv.height = t?.groundH ?? sc.h;
  const ctx = cv.getContext('2d');
  if (!t || !ctx) return;
  const img = ctx.createImageData(t.w, t.groundH), ROOF: RGB[] = [[96, 98, 106], [142, 72, 50], [128, 110, 74]], LAND: Record<string, RGB> = { ...TILE_COLOR, t: [30, 50, 32], M: [70, 50, 36], O: [92, 72, 50], l: [230, 180, 90], y: [92, 80, 62], '#': TILE_COLOR['#'] };
  for (let i = 0; i < t.w * t.groundH; i++) {
    const own = t.owner[i], base = own ? ROOF[t.houses[(own - 1) >> 3].roof] ?? ROOF[0] : LAND[sc.tiles[i]] ?? LAND.d, j = 0.85 + lattice(i % t.w, Math.floor(i / t.w), 3) * 0.3;
    img.data[i * 4] = base[0] * j; img.data[i * 4 + 1] = base[1] * j; img.data[i * 4 + 2] = base[2] * j; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  for (const c of Object.values(game.creatures)) {
    if (c.sceneId !== sc.id || c.dead) continue;
    const p = placeAt(sc, c.x, c.y), x = p ? p.house.x + c.x - p.info.x : c.x, y = p ? p.house.y + c.y - p.info.y : c.y;
    ctx.beginPath(); ctx.arc(x + 0.5, y + 0.5, 4, 0, Math.PI * 2);
    ctx.fillStyle = c.kind === 'pc' ? PREVIEW_COLORS.pc : c.hostile ? (c.boss ? PREVIEW_COLORS.boss : PREVIEW_COLORS.foe) : PREVIEW_COLORS.npc;
    ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.stroke();
  }
}

function paintPlace(cv: HTMLCanvasElement, game: GameState, sc: SceneData) {
  if (sc.mapa) { paintTown(cv, game, sc); return; }
  const cs = Math.max(4, Math.min(14, Math.floor(560 / Math.max(sc.w, sc.h))));
  cv.width = sc.w * cs; cv.height = sc.h * cs;
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#050404';
  ctx.fillRect(0, 0, cv.width, cv.height);
  for (let y = 0; y < sc.h; y++) {
    for (let x = 0; x < sc.w; x++) {
      const t = sc.tiles[y * sc.w + x];
      const base = TILE_COLOR[t] ?? TILE_COLOR[' '];
      if (t === ' ') continue;
      const j = 0.85 + lattice(x, y, 3) * 0.3;
      ctx.fillStyle = `rgb(${base[0] * j},${base[1] * j},${base[2] * j})`;
      ctx.fillRect(x * cs, y * cs, cs, cs);
      if (t === '#') { // parede: topo claro e sombra embaixo
        ctx.fillStyle = 'rgba(255,240,210,0.12)'; ctx.fillRect(x * cs, y * cs, cs, Math.max(1, cs * 0.25));
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x * cs, (y + 1) * cs - Math.max(1, cs * 0.2), cs, Math.max(1, cs * 0.2));
      }
    }
  }
  // grade discreta
  if (cs >= 6) {
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < sc.w; x++) { ctx.moveTo(x * cs + 0.5, 0); ctx.lineTo(x * cs + 0.5, cv.height); }
    for (let y = 1; y < sc.h; y++) { ctx.moveTo(0, y * cs + 0.5); ctx.lineTo(cv.width, y * cs + 0.5); }
    ctx.stroke();
  }
  const dot = (x: number, y: number, m: Mark) => {
    const cx = (x + 0.5) * cs, cy = (y + 0.5) * cs, r = Math.max(1.5, m.r * cs);
    if (m.shape === 'glow') {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 2.2);
      g.addColorStop(0, 'rgba(255,170,80,0.45)'); g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - cs * 2.2, cy - cs * 2.2, cs * 4.4, cs * 4.4);
    }
    ctx.fillStyle = m.color;
    if (m.shape === 'sq') ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    else if (m.shape === 'cross') { ctx.fillRect(cx - r * 0.25, cy - r, r * 0.5, r * 2); ctx.fillRect(cx - r * 0.7, cy - r * 0.5, r * 1.4, r * 0.45); }
    else { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); }
  };
  for (const p of sc.props) dot(p.x, p.y, PROP_MARK[p.kind] ?? { color: '#8a8070', r: 0.25 });
  for (const b of Object.values(game.containers)) if (b.sceneId === sc.id) dot(b.x, b.y, { color: PREVIEW_COLORS.chest, r: 0.3, shape: 'sq' });
  for (const c of Object.values(game.creatures)) {
    if (c.sceneId !== sc.id || c.dead) continue;
    const color = c.kind === 'pc' ? PREVIEW_COLORS.pc : c.hostile ? (c.boss ? PREVIEW_COLORS.boss : PREVIEW_COLORS.foe) : PREVIEW_COLORS.npc;
    const cx = (c.x + 0.5) * cs, cy = (c.y + 0.5) * cs, r = Math.max(2, cs * (c.boss ? 0.48 : 0.36));
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.lineWidth = Math.max(1, cs * 0.1); ctx.strokeStyle = c.boss ? '#ffd0a0' : 'rgba(0,0,0,0.8)'; ctx.stroke();
  }
}

/** Planta baixa do lugar: pisos, paredes, objetos, baús e criaturas. */
export function PlacePreview({ game, sc }: { game: GameState; sc: SceneData }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (ref.current) paintPlace(ref.current, game, sc); });
  return <canvas ref={ref} className="place-canvas" />;
}
