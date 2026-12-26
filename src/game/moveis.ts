import type { GameEvent } from './engine';
import type { Container, Creature, GameState, SceneData } from './types';
import { furnish, type TownItem } from '../rust/town';
import { townOf } from './mapas';
import { rnd } from './dice';
import { inst, ITEMS } from './items';
import { isOpaqueTile, tileAt } from './grid';
import { d20Faces } from './engine';
import { skillRoll } from './usarPoder';

// Móveis da cidade que se abrem como o baú. São milhares: o estado só guarda os que alguém já mexeu
// (o id diz a cena e a casa); os outros nascem na hora, com o recheio sorteado pelo Rust (moveis.rs).

/** CD da fechadura quando o mestre não escolhe outra (a mesma LOCK_DC do Rust). */
export const LOCK_DC = 15;

const names = new Map<number, string | null>();
/** Nome do móvel, ou null se este objeto não se abre. */
function nameOf(kind: number) {
  let n = names.get(kind);
  if (n === undefined) names.set(kind, n = furnish(kind, 1)?.name ?? null);
  return n;
}

const index = new WeakMap<object, Map<number, TownItem>>();
/** O móvel que ocupa esta casa da grade. */
export function furnitureAt(sc: SceneData, x: number, y: number): TownItem | null {
  const t = townOf(sc);
  if (!t) return null;
  let ix = index.get(t);
  if (!ix) {
    index.set(t, ix = new Map());
    for (const it of t.items) if (nameOf(it.kind)) for (let b = 0; b < it.h; b++) for (let a = 0; a < it.w; a++) ix.set((it.y + b) * t.w + it.x + a, it);
  }
  return ix.get(y * t.w + x) ?? null;
}

/** O baú ou o móvel desta casa, já guardado ou ainda intocado. */
export function boxAt(s: GameState, sceneId: string, x: number, y: number): Container | undefined {
  const own = Object.values(s.containers).find((b) => b.kind !== 'movel' && b.sceneId === sceneId && b.x === x && b.y === y);
  if (own) return own;
  const sc = s.scenes[sceneId], it = sc && furnitureAt(sc, x, y);
  return it ? s.containers[`movel:${sceneId}:${it.y * sc.w + it.x}`] ?? blank(sceneId, sc, it) : undefined;
}
const blank = (sceneId: string, sc: SceneData, it: TownItem): Container =>
  ({ id: `movel:${sceneId}:${it.y * sc.w + it.x}`, name: nameOf(it.kind)!, kind: 'movel', sceneId, x: it.x, y: it.y, w: it.w, h: it.h, rot: 0, items: [], gold: 0, open: false });

/** O recipiente de um pedido. Móvel intocado ganha o recheio aqui, mas só entra no estado com `keepBox`. */
export function boxOf(s: GameState, id: string): Container | undefined {
  if (s.containers[id]) return s.containers[id];
  const m = /^movel:(.+):(\d+)$/.exec(id), sc = m && s.scenes[m[1]];
  if (!sc) return;
  const i = +m[2], it = furnitureAt(sc, i % sc.w, Math.floor(i / sc.w));
  if (!it || it.y * sc.w + it.x !== i) return;
  const b = blank(m[1], sc, it), stock = furnish(it.kind, rnd(2 ** 31 - 1))!;
  b.items = stock.items.filter((k) => ITEMS[k]).map((k) => inst(k));
  b.gold = stock.gold;
  return b;
}
export const keepBox = (s: GameState, b?: Container) => { if (b) s.containers[b.id] ??= b; };

/** Casa do móvel mais perto de quem mexe nele (os grandes ocupam mais de uma). */
export function boxCell(b: { x: number; y: number; w?: number; h?: number }, c: { x: number; y: number }) {
  return { x: Math.min(Math.max(c.x, b.x), b.x + (b.w ?? 1) - 1), y: Math.min(Math.max(c.y, b.y), b.y + (b.h ?? 1) - 1) };
}
/** Alcança com a mão: ao lado, e não pela quina de uma parede. */
export function atHand(sc: SceneData | undefined, b: { x: number; y: number; w?: number; h?: number }, c: { x: number; y: number }) {
  const p = boxCell(b, c);
  if (Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y)) > 1) return false;
  return !sc || p.x === c.x || p.y === c.y || !(isOpaqueTile(tileAt(sc, p.x, c.y)) && isOpaqueTile(tileAt(sc, c.x, p.y)));
}

// ------------------------------------------------------------------ fechadura

export const hasTools = (c?: Creature) => !!c?.inventory.some((i) => i.itemId === 'thieves_tools');
export const hasKey = (c?: Creature) => !!c?.inventory.some((i) => i.itemId === 'key_rusty');
/** Mãos Rápidas: o ladrão de 3º nível usa as ferramentas com a ação bônus. */
export const quickHands = (c?: Creature) => !!c?.classes?.some((k) => k.id === 'rogue' && k.sub === 'thief' && k.level >= 3);

/** Teste de Destreza com as Ferramentas de Ladrão (proficiência só para quem sabe usá-las). */
export function pickLock(s: GameState, c: Creature, b: Container, events: GameEvent[]) {
  const trained = !!c.toolProfs?.some((t) => /ladrão/i.test(t)) || !!c.classes?.some((k) => k.id === 'rogue');
  const t = skillRoll(s, c, 'dex', { prof: trained ? c.prof : 0 }), dc = b.dc ?? LOCK_DC, ok = t.total >= dc;
  events.push({
    k: 'dice', to: 'all', who: c.name, id: c.id, label: `Abrir a fechadura: ${b.name}`, value: t.total, detail: `d20 ${t.text}`,
    tone: ok ? 'good' : 'bad', faces: d20Faces(t.r), mod: t.total - t.r.value,
  });
  return t.total;
}
