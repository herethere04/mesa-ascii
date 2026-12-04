// Personagens do jogador, guardados no navegador dele (biblioteca local).
// Por enquanto a ficha é simples (nome + classe); o criador completo de ficha virá depois.

export interface CharEntry {
  id: string;
  name: string;
  classId: string;
  createdAt: number;
  lastPlayedAt?: number;
  lastRoom?: string;
}

const KEY = 'mesa-chars';

export function listChars(): CharEntry[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? 'null') as CharEntry[] | null;
    if (list) return list;
  } catch { /* save corrompido: começa vazio */ }
  // migração do menu antigo: o último personagem usado vira o primeiro da biblioteca
  const old = localStorage.getItem('mesa-char');
  const seed: CharEntry[] = old ? [{ id: newCharId(), name: old, classId: 'rogue', createdAt: Date.now() }] : [];
  localStorage.setItem(KEY, JSON.stringify(seed));
  return seed;
}

function write(list: CharEntry[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

function newCharId() {
  return 'ch-' + crypto.randomUUID().slice(0, 12);
}

export function createChar(name: string, classId: string): CharEntry {
  const c: CharEntry = { id: newCharId(), name: name.trim().slice(0, 32), classId, createdAt: Date.now() };
  write([c, ...listChars()]);
  return c;
}

export function updateChar(id: string, patch: Partial<CharEntry>) {
  write(listChars().map((c) => (c.id === id ? { ...c, ...patch } : c)));
}

export function deleteChar(id: string) {
  write(listChars().filter((c) => c.id !== id));
}
