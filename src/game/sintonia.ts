import { core } from '../rust/core';
import type { Ability, Creature, ItemDef, ItemInstance, Slot } from './types';
import { ITEMS } from './items';

// Sintonização de itens mágicos (Guia do Mestre, cap. 7):
// - o item só mostra as propriedades mágicas depois que o portador se sintoniza com ele;
// - sintonizar é um descanso curto (1 hora) em contato com o item, focado só nele; se o descanso
//   for interrompido (combate), a tentativa falha e precisa recomeçar;
// - no máximo 3 itens sintonizados ao mesmo tempo, e só uma cópia de cada item;
// - alguns itens pedem classe (ou tendência) para sintonizar;
// - a sintonização acaba se o item sair de perto do portador, se ele morrer ou se outra criatura
//   se sintonizar; desfazer de propósito é outro descanso curto.
//
// No jogo a hora de descanso passa como uma barra: fora de combate, 1 segundo real = 1 minuto do jogo.
// O descanso curto do mestre conclui na hora quem estiver sintonizando.

export const MAX_ATTUNED = 3;
/** Minutos de jogo de um descanso curto. */
export const ATTUNE_MINUTES = 60;
/** Milissegundos reais por minuto de jogo enquanto sintoniza. */
export const MS_PER_MINUTE = 1000;
export const ATTUNE_MS = ATTUNE_MINUTES * MS_PER_MINUTE;

/** Espaços só de itens mágicos (anéis, capa e cinto). */
export const MAGIC_SLOTS: Slot[] = ['ring1', 'ring2', 'cloak', 'belt'];

export const needsAttune = (d?: ItemDef) => !!d?.attune;

export const isAttuned = (c: Creature, uid: string) => !!c.attuned?.includes(uid);

/** O item já mostra os poderes mágicos para esta criatura (não exige sintonização ou já está sintonizado). */
export function magicActive(c: Creature, it?: ItemInstance | null): boolean {
  if (!it) return false;
  const d = ITEMS[it.itemId];
  return !!d && (!d.attune || isAttuned(c, it.uid));
}

/** Itens vestidos ou empunhados cujas propriedades mágicas estão valendo. */
export function activeWorn(c: Creature): ItemDef[] {
  const out: ItemDef[] = [];
  for (const it of Object.values(c.equipment)) if (it && magicActive(c, it)) out.push(ITEMS[it.itemId]);
  return out;
}

/** Valor de atributo com itens que fixam o valor (Manoplas de Poder do Ogro: For 19). */
export function abilityScore(c: Creature, a: Ability): number {
  let v = c.abilities[a];
  for (const d of activeWorn(c)) { const s = d.setScore?.[a]; if (s && s > v) v = s; }
  return v;
}

/** Todos os itens que a criatura carrega (mochila e corpo). */
export function carried(c: Creature): ItemInstance[] {
  return [...c.inventory, ...Object.values(c.equipment).filter((x): x is ItemInstance => !!x)];
}

const CLASS_WORDS: RegExp[] = [
  /bardo/i, /bruxo/i, /cl[eé]rigo/i, /druida/i, /feiticeiro/i, /guerreiro/i, /ladino/i, /mago\b/i,
  /monge/i, /paladino/i, /patrulheiro/i, /b[aá]rbaro/i,
];

/** Por que a criatura não pode começar a sintonizar com este item (ou null se pode). */
export function attuneBlock(c: Creature, it: ItemInstance): string | null {
  const d = ITEMS[it.itemId];
  const count = c.attuned?.length ?? 0;
  const required = !!d?.attune, bound = isAttuned(c,it.uid), busy = !!c.attuning;
  const duplicate = !!count && required && !bound && carried(c).some(x =>
    x.uid !== it.uid && x.itemId === it.itemId && isAttuned(c,x.uid));
  // Os nomes localizados das classes continuam no catálogo da ficha.
  const wanted = typeof d?.attune === 'string' ? CLASS_WORDS.filter(re => re.test(d.attune as string)) : [];
  const allowed = !wanted.length || wanted.some(re => re.test(c.className ?? ''));
  const reason = core?.attune_reason
    ? core.attune_reason(required,bound,busy,count,MAX_ATTUNED,duplicate,allowed)
    : !required ? 1 : bound ? 2 : busy ? 3 : count >= MAX_ATTUNED ? 4 : duplicate ? 5 : !allowed ? 6 : 0;
  if (reason === 1) return `${d?.name ?? 'Este item'} não exige sintonização.`;
  if (reason === 2) return `${c.name} já está sintonizado com ${d.name}.`;
  if (reason === 3) return `${c.name} já está se sintonizando com outro item (um item por descanso).`;
  if (reason === 4) return `${c.name} já tem ${MAX_ATTUNED} itens sintonizados: desfaça uma sintonização antes.`;
  if (reason === 5) return `Não dá para se sintonizar com duas cópias de ${d.name}.`;
  if (reason === 6) return `${d.name} só se sintoniza ${d.attune}.`;
  return null;
}

/** Fração concluída (0..1) e minutos de jogo que faltam. */
export function attuneProgress(c: Creature, now = Date.now()): { frac: number; minutes: number } | null {
  const a = c.attuning;
  if (!a) return null;
  const frac = Math.max(0, Math.min(1, (now - a.start) / a.need));
  return { frac, minutes: Math.ceil(((1 - frac) * a.need) / MS_PER_MINUTE) };
}

/** Texto curto do estado de sintonização de um item que a criatura tem. */
export function attuneState(c: Creature, it: ItemInstance): 'none' | 'attuned' | 'attuning' | 'ending' | 'idle' {
  const d = ITEMS[it.itemId];
  if (!d?.attune) return 'none';
  if (c.attuning?.uid === it.uid) return c.attuning.end ? 'ending' : 'attuning';
  return isAttuned(c, it.uid) ? 'attuned' : 'idle';
}
