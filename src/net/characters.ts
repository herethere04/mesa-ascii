import { migrateSheet, type CharacterSheet } from '../game/dnd/ficha';
import { PREMADE_SHEETS, upgradePremade } from '../game/dnd/prontos';
import { app } from '../store';

// Personagens do jogador, guardados no navegador dele (biblioteca local).
// Cada entrada guarda a ficha completa de D&D 5e (Livro do Jogador 2014).

export interface CharEntry {
  id: string;
  name: string;
  classId: string;
  createdAt: number;
  lastPlayedAt?: number;
  lastRoom?: string;
  /** Ficha completa. Entradas antigas (menu anterior) podem não ter. */
  sheet?: CharacterSheet;
}

const KEY = 'mesa-chars';

export function listChars(): CharEntry[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? 'null') as CharEntry[] | null;
    // fichas antigas (v1, uma classe só) são convertidas na leitura
    // (uma ficha com defeito fica como está, sem derrubar as outras)
    if (list) return list.map((c) => { if (!c.sheet) return c; try { const sh = migrateSheet(c.sheet); return { ...c, sheet: sh && upgradePremade(sh) }; } catch { return c; } });
  } catch { return []; /* ilegível: não grava nada por cima */ }
  // migração do menu antigo: o último personagem usado vira o primeiro da biblioteca
  const old = localStorage.getItem('mesa-char');
  const seed: CharEntry[] = old ? [{ id: 'ch-' + crypto.randomUUID().slice(0, 12), name: old, classId: 'rogue', createdAt: Date.now() }] : [];
  try { localStorage.setItem(KEY, JSON.stringify(seed)); } catch { /* sem espaço: a lista fica só na memória */ }
  return seed;
}

/** Grava a biblioteca; sem espaço (fotos nas fichas enchem rápido), avisa e devolve false. */
function write(list: CharEntry[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    app.set({ error: 'Sem espaço no navegador para guardar a ficha. Apague personagens antigos ou fotos grandes e tente de novo.' });
    return false;
  }
}

/** Cria ou atualiza a entrada de uma ficha. Devolve false se não coube no navegador. */
export function saveSheet(sheet: CharacterSheet): boolean {
  const list = listChars();
  const old = list.find((c) => c.id === sheet.id);
  const entry: CharEntry = { ...old, id: sheet.id, name: sheet.name, classId: sheet.classId, createdAt: old?.createdAt ?? sheet.createdAt, sheet };
  return write(old ? list.map((c) => (c.id === sheet.id ? entry : c)) : [entry, ...list]);
}

export function updateChar(id: string, patch: Partial<CharEntry>): boolean {
  return write(listChars().map((c) => (c.id === id ? { ...c, ...patch } : c)));
}

export function deleteChar(id: string): boolean {
  return write(listChars().filter((c) => c.id !== id));
}

/** Preferências e marcas pequenas: sem espaço, só não ficam lembradas. */
export function remember(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* armazenamento cheio */ }
}

const PREMADE_KEY = 'mesa-prontos-v1';
/** Ids dos prontos já oferecidos (os novos entram sozinhos; um apagado não volta). */
const OFFERED_KEY = 'mesa-prontos-ids';
const FIRST_PREMADES = ['pronto-guerreiro', 'pronto-clerigo', 'pronto-ladino'];
const RETIRED_PREMADES = new Set([...FIRST_PREMADES, 'pronto-mago']);
const RETIRED_KEY = 'mesa-prontos-antigos';

function offered(): Set<string> {
  try {
    const raw = localStorage.getItem(OFFERED_KEY);
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch { /* lista corrompida: recomeça */ }
  // quem abriu antes da lista existir já recebeu os três primeiros
  return new Set(localStorage.getItem(PREMADE_KEY) ? FIRST_PREMADES : []);
}

/** Personagens prontos que faltam na biblioteca (apagados ou nunca adicionados). */
export function missingPremades(): CharacterSheet[] {
  const have = new Set(listChars().map((c) => c.id));
  return PREMADE_SHEETS.filter((s) => !have.has(s.id));
}

/** Põe os personagens prontos na biblioteca. Sem `force`, só os nunca oferecidos (apagar não os traz de volta). */
export function addPremades(force = false) {
  const seen = offered();
  const list = listChars();
  const have = new Set(list.map((char) => char.id));
  const add = PREMADE_SHEETS
    .filter((sheet) => !have.has(sheet.id) && (force || !seen.has(sheet.id)))
    .map((sheet): CharEntry => ({ id: sheet.id, name: sheet.name, classId: sheet.classId, createdAt: Date.now(), sheet }));

  const retired = list.filter((char) => RETIRED_PREMADES.has(char.id));
  // Guarda as fichas de teste antigas para permitir recuperação de edições locais.
  if (retired.length && !localStorage.getItem(RETIRED_KEY)) {
    remember(RETIRED_KEY, JSON.stringify(retired));
  }
  if (add.length || retired.length) {
    write([...list.filter((char) => !RETIRED_PREMADES.has(char.id)), ...add]);
  }
  remember(PREMADE_KEY, '1');
  remember(OFFERED_KEY, JSON.stringify(PREMADE_SHEETS.map((s) => s.id)));
}
