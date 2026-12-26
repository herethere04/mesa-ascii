import type { GameState } from '../game/types';
import { core, request, validSave } from '../rust/core';
import { packMaps, unpackMaps } from '../game/mapas';

export interface SaveMeta { id: string; name: string; updatedAt: number; scenes?: number }
const INDEX = 'mesa-saves';

export function listSaves(): SaveMeta[] {
  try {
    const rows = JSON.parse(localStorage.getItem(INDEX) ?? '[]');
    return Array.isArray(rows) ? rows.filter(m => typeof m?.id === 'string'
      && typeof m.name === 'string' && Number.isFinite(m.updatedAt)) : [];
  } catch { return []; }
}

function indexAfter(id: string, entry?: SaveMeta): string {
  const rows = listSaves();
  if (core?.persistence) {
    const next = request<SaveMeta[]>(JSON.stringify({ op: 'index', id, entry, rows }), e => e.persistence());
    return JSON.stringify(next);
  }
  const rest = rows.filter(m => m.id !== id);
  if (entry) rest.unshift(entry);
  return JSON.stringify(rest);
}

// O localStorage não oferece transações. Se faltar espaço na segunda
// escrita, restaura o valor anterior sem sobrescrever outras campanhas.
function store(id: string, raw: string | null, index: string) {
  const key = 'mesa-save-' + id;
  const previous = localStorage.getItem(key);
  if (raw === null) localStorage.removeItem(key);
  else localStorage.setItem(key, raw);
  try {
    localStorage.setItem(INDEX, index);
  } catch (error) {
    if (previous === null) localStorage.removeItem(key);
    else localStorage.setItem(key, previous);
    throw error;
  }
}

export function saveGame(s: GameState) {
  const updatedAt = Date.now();
  const campaign = { ...s.campaign, updatedAt };
  const raw = JSON.stringify({ ...packMaps(s), campaign });
  if (!validSave(raw)) throw new Error('Campanha inconsistente. O salvamento anterior foi preservado.');
  const { id, name } = campaign;
  store(id, raw, indexAfter(id, { id, name, updatedAt, scenes: Object.keys(s.scenes).length }));
  s.campaign.updatedAt = updatedAt;
}

export function loadSave(id: string): GameState | null {
  try {
    const raw = localStorage.getItem('mesa-save-' + id);
    if (!raw) return null;
    const state = JSON.parse(raw) as GameState;
    return state?.campaign?.id === id && validSave(raw) ? unpackMaps(state) : null;
  } catch { return null; }
}

export function deleteSave(id: string) {
  store(id, null, indexAfter(id));
}
