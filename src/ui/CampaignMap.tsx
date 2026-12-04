import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { GameState, SceneData } from '../game/types';

// Mapa da campanha no menu do mestre: um "mapa-múndi" em ASCII gerado a partir do id da
// campanha, com os lugares (cenas) como marcadores. Clicar escolhe; arrastar reposiciona.

const COLS = 70;
const ROWS = 19;

type Cell = [string, string]; // [caractere, cor]

/**
 * Junta caracteres vizinhos da mesma cor num único <span> (bem menos nós no DOM).
 * Com `fit`, ajusta o tamanho da fonte para o texto ocupar a largura toda (até `fit` px).
 */
export function AsciiBlock({ rows, className, fit }: { rows: Cell[][]; className?: string; fit?: number }) {
  const ref = useRef<HTMLPreElement>(null);
  const cols = rows[0]?.length ?? 0;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !fit || !cols) return;
    const adjust = () => {
      const cs = getComputedStyle(el);
      const inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      // mede a largura de um caractere a 100px e escala
      const probe = document.createElement('span');
      probe.textContent = 'M'.repeat(20);
      probe.style.cssText = 'position:absolute;visibility:hidden;font-size:100px;white-space:pre';
      el.appendChild(probe);
      const charW = probe.getBoundingClientRect().width / 20 / 100;
      probe.remove();
      if (charW > 0 && inner > 0) el.style.fontSize = `${Math.min(fit, inner / (cols * charW)) - 0.01}px`;
    };
    adjust();
    const ro = new ResizeObserver(adjust);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit, cols]);
  return (
    <pre className={className} ref={ref}>
      {rows.map((row, y) => {
        const runs: { c: string; t: string }[] = [];
        for (const [ch, col] of row) {
          const last = runs[runs.length - 1];
          if (last && last.c === col) last.t += ch;
          else runs.push({ c: col, t: ch });
        }
        return (
          <span key={y}>
            {runs.map((r, i) => <span key={i} style={{ color: r.c }}>{r.t}</span>)}
            {'\n'}
          </span>
        );
      })}
    </pre>
  );
}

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

function terrain(seed: number): Cell[][] {
  const rows: Cell[][] = [];
  for (let y = 0; y < ROWS; y++) {
    const row: Cell[] = [];
    for (let x = 0; x < COLS; x++) {
      // caracteres são ~2x mais altos que largos: o eixo y anda mais rápido
      let v = noise(x / 11, y / 5.5, seed) * 0.6 + noise(x / 5, y / 2.5, seed + 1) * 0.3 + noise(x / 2.5, y / 1.25, seed + 2) * 0.1;
      // bordas viram mar, para parecer uma ilha/continente
      const ex = Math.min(x, COLS - 1 - x) / 10, ey = Math.min(y, ROWS - 1 - y) / 4;
      v -= Math.max(0, 1 - Math.min(ex, ey, 1)) * 0.35;
      const r = lattice(x, y, seed + 9);
      if (v < 0.3) row.push([r < 0.2 ? '≈' : '~', '#2f4a5c']);
      else if (v < 0.36) row.push(['.', '#6b5e45']);
      else if (v < 0.52) row.push([r < 0.5 ? ',' : r < 0.8 ? '\'' : '"', '#4b5634']);
      else if (v < 0.66) row.push([r < 0.7 ? '♣' : '♠', '#3d5a33']);
      else if (v < 0.76) row.push(['^', '#6a5a48']);
      else row.push([r < 0.5 ? '▲' : '^', '#8c7d68']);
    }
    rows.push(row);
  }
  return rows;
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
  const land = useMemo(() => terrain(hashStr(game.campaign.id)), [game.campaign.id]);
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
      <AsciiBlock rows={land} className="cmap-land" fit={40} />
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

const TILE: Record<string, Cell> = {
  g: [',', '#55603a'], d: ['.', '#6e5c44'], s: ['·', '#625d55'], w: ['~', '#3f6378'],
  '#': ['#', '#8d8272'], b: ['=', '#7d6142'], ' ': [' ', '#000'],
};
const PROP: Record<string, Cell> = {
  tree: ['♣', '#4f7a40'], cypress: ['♠', '#3f6a38'], deadtree: ['Ψ', '#6e604c'], rock: ['o', '#8a8478'],
  torch: ['*', '#e0a040'], brazier: ['*', '#e08a30'], pillar: ['I', '#a09888'], tower: ['Π', '#a09888'],
  ruin: ['n', '#8a8070'], stairs: ['>', '#c9a35a'], grave: ['+', '#8a8478'], bones: ['%', '#b8ae98'], banner: ['¶', '#b04030'],
};

/** Planta baixa do lugar em ASCII, reduzida para caber na largura pedida. */
export function placePreview(game: GameState, sc: SceneData, maxCols = 54): Cell[][] {
  const step = Math.max(1, Math.ceil(sc.w / maxCols));
  const stepY = step * 2; // compensa a altura dos caracteres
  const cols = Math.ceil(sc.w / step), rows = Math.ceil(sc.h / stepY);
  const grid: Cell[][] = Array.from({ length: rows }, (_, y) =>
    Array.from({ length: cols }, (_, x) => TILE[sc.tiles[y * stepY * sc.w + x * step]] ?? TILE[' ']),
  );
  const put = (x: number, y: number, c: Cell) => {
    const gx = Math.floor(x / step), gy = Math.floor(y / stepY);
    if (grid[gy]?.[gx]) grid[gy][gx] = c;
  };
  for (const p of sc.props) put(p.x, p.y, PROP[p.kind] ?? ['+', '#8a8070']);
  for (const b of Object.values(game.containers)) if (b.sceneId === sc.id) put(b.x, b.y, ['$', '#c9a35a']);
  for (const c of Object.values(game.creatures)) {
    if (c.sceneId !== sc.id || c.dead) continue;
    put(c.x, c.y, c.kind === 'pc' ? ['@', '#93abc4'] : c.hostile ? [c.boss ? 'Ω' : 'x', '#d0503e'] : ['n', '#c9b58a']);
  }
  return grid;
}
