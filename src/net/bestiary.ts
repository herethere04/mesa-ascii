import { BUILTIN_MONSTER, BUILTIN_MONSTERS } from '../game/dnd/bestiario';
import type { MonsterDef } from '../game/dnd/monstros';
import { app } from '../store';

// Bestiário do mestre, guardado no navegador dele. Guarda só o que ele criou ou alterou:
// uma criatura com o mesmo id de uma embutida substitui a original (e pode ser restaurada).

const KEY = 'mesa-bestiary';

export interface MonsterEntry {
  def: MonsterDef;
  /** Embutida e alterada pelo mestre. */
  edited: boolean;
  builtin: boolean;
}

function read(): MonsterDef[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((m) => m && m.id && m.name && typeof m.type === 'string' && m.abilities) : [];
  } catch {
    return [];
  }
}

/** Grava o bestiário; sem espaço no navegador, avisa e devolve false. */
function write(list: MonsterDef[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    app.set({ error: 'Sem espaço no navegador para guardar o bestiário. Exporte e apague criaturas antigas.' });
    return false;
  }
}

/** Todas as criaturas: embutidas (com as alterações do mestre) + as criadas por ele. */
export function listMonsters(): MonsterEntry[] {
  const mine = read();
  const byId = new Map(mine.map((m) => [m.id, m]));
  const out: MonsterEntry[] = BUILTIN_MONSTERS.map((b) => ({ def: byId.get(b.id) ?? b, edited: byId.has(b.id), builtin: true }));
  for (const m of mine) if (!BUILTIN_MONSTER[m.id]) out.push({ def: m, edited: false, builtin: false });
  return out;
}

export function findMonster(id: string): MonsterDef | undefined {
  return read().find((m) => m.id === id) ?? BUILTIN_MONSTER[id];
}

/** Devolve false se não coube no navegador (o erro fica em `app.error`). */
export function saveMonster(m: MonsterDef): boolean {
  const list = read().filter((x) => x.id !== m.id);
  return write([{ ...m, updatedAt: Date.now() }, ...list]);
}

/** Apaga uma criatura do mestre ou desfaz as alterações numa embutida. */
export function deleteMonster(id: string): boolean {
  return write(read().filter((x) => x.id !== id));
}

export function duplicateMonster(m: MonsterDef): MonsterDef | null {
  const copy: MonsterDef = { ...JSON.parse(JSON.stringify(m)), id: 'mon-' + crypto.randomUUID().slice(0, 10), name: `${m.name} (cópia)`, source: 'custom' };
  return saveMonster(copy) ? copy : null;
}

/** Baixa um .json com as criaturas criadas ou alteradas pelo mestre. */
export function exportBestiary() {
  const blob = new Blob([JSON.stringify({ kind: 'mesa-bestiary', version: 1, monsters: read() }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'bestiario-mesa-ascii.json';
  a.click();
  // revogar na hora cancela o download em alguns navegadores (Firefox, Safari)
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Junta as criaturas de um .json exportado (substitui as de mesmo id). Devolve quantas entraram (0 se não coube). */
export function importBestiary(text: string): number {
  const data = JSON.parse(text);
  const list: MonsterDef[] = (Array.isArray(data) ? data : data?.monsters ?? []).filter((m: MonsterDef) => m && m.id && m.name && typeof m.type === 'string' && m.abilities && Array.isArray(m.attacks));
  if (!list.length) throw new Error('vazio');
  const ids = new Set(list.map((m) => m.id));
  return write([...list, ...read().filter((m) => !ids.has(m.id))]) ? list.length : 0;
}
