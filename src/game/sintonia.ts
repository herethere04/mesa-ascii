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
// No jogo não há relógio: sintonizar deixa o item "aguardando descanso", e o descanso curto ou longo
// que o mestre dá conclui a sintonização (ou o desfazer) de quem estiver nesse estado.
//
// Só o tempo muda para as criaturas do mestre: monstros e NPCs se sintonizam na hora, até em combate, com o
// mesmo limite de 3, uma cópia de cada item e os pré-requisitos.

export const MAX_ATTUNED = 3;
/** Minutos de jogo de um descanso curto. */
export const ATTUNE_MINUTES = 60;
/** Milissegundos reais por minuto de jogo enquanto sintoniza. */
export const MS_PER_MINUTE = 1000;
export const ATTUNE_MS = ATTUNE_MINUTES * MS_PER_MINUTE;

/** Espaços só de itens mágicos (anéis, capa e cinto). */
export const MAGIC_SLOTS: Slot[] = ['ring1', 'ring2', 'cloak', 'belt'];

export const isAttuned = (c: Creature, uid: string) => !!c.attuned?.includes(uid);

/** Criaturas do mestre se sintonizam sem esperar o descanso. */
export const instantAttune = (c: Creature) => c.kind !== 'pc';

/** Sintoniza na hora com o que a criatura do mestre já veste (ou leva, se o item não se veste), até o limite. */
export function attuneWorn(c: Creature) {
  if (!instantAttune(c)) return;
  for (const it of [...Object.values(c.equipment), ...c.inventory.filter((x) => !ITEMS[x.itemId]?.slot)])
    if (it && !attuneBlock(c, it)) c.attuned = [...(c.attuned ?? []), it.uid];
}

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

/** A criatura está com este item mágico valendo (vestido, empunhado ou, se não se veste, na mochila). */
export const bears = (c: Creature, id: string) =>
  (ITEMS[id].slot ? Object.values(c.equipment) : c.inventory).some((it) => it?.itemId === id && magicActive(c, it));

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
/** Texto curto do estado de sintonização de um item que a criatura tem. */
export function attuneState(c: Creature, it: ItemInstance): 'none' | 'attuned' | 'attuning' | 'ending' | 'idle' {
  const d = ITEMS[it.itemId];
  if (!d?.attune) return 'none';
  if (c.attuning?.uid === it.uid) return c.attuning.end ? 'ending' : 'attuning';
  return isAttuned(c, it.uid) ? 'attuned' : 'idle';
}
