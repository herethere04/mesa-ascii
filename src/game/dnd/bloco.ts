import type { Ability, Creature } from '../types';
import type { Feature, MonsterDef } from './monstros';
import { SPELLS } from './dados';

// Lê o texto do bloco de estatísticas e devolve o que o motor consegue fazer com ele: sopros, olhares e
// uivos ("Cone de 4,5 m: CD 12 Des, 6d6 de fogo (metade se passar)"), ações lendárias e a lista de magias.
// Vale também para as criaturas que o mestre escreve no bestiário com o mesmo jeito de texto.

export interface StatAct {
  id: string;
  name: string;
  desc: string;
  area: 'cone' | 'line' | 'ball' | 'burst' | 'one';
  /** Casas: tamanho da área e até onde alcança. */
  size: number;
  range: number;
  max: number;
  /** Só inimigos (o texto deixa escolher). */
  foes: boolean;
  dc: number;
  ab: Ability;
  /** Ataque à distância em vez de resistência (Teia). */
  toHit?: number;
  harm: [string, string][];
  half: boolean;
  passHarm: [string, string][];
  cond?: string;
  /** Quem falha por 5 ou mais. */
  worse?: string;
  passCond?: string;
  /** Falhou: cai a 0 PV. */
  drop: boolean;
  /** Finais de turno: do monstro, ou do próprio alvo com `own`. Sem número, dura até ser desfeito. */
  ends?: number;
  own: boolean;
  retry: boolean;
  escape?: number;
  /** Quem já está assim (Olhar Mortal: amedrontado). */
  only?: string;
  noUndead: boolean;
  humanoid: boolean;
  /** Quem passa fica imune. */
  once: boolean;
  drain: boolean;
  recharge?: number;
  perDay?: number;
  /** Pontos de ação lendária. */
  legend?: number;
  /** Ação lendária que é um ataque do bloco. */
  attack?: number;
}

const AB: Record<string, Ability> = { For: 'str', Des: 'dex', Con: 'con', Int: 'int', Sab: 'wis', Car: 'cha' };
const COND: [RegExp, string][] = [
  [/paralisad/, 'paralisado'], [/amedrontad/, 'amedrontado'], [/envenenad/, 'envenenado'], [/enfeitiçad/, 'enfeitiçado'], [/impedid/, 'impedido'],
  [/atordoad/, 'atordoado'], [/\bceg[ao]\b/, 'cego'], [/agarrad/, 'agarrado'], [/\bca(em|i|ído)\b(?! a 0)/, 'caído'],
];
const cond = (t: string) => COND.find(([re]) => re.test(t))?.[1];
const TYPES = 'ácido|contundente|cortante|elétrico|energia|fogo|frio|necrótico|perfurante|psíquico|radiante|trovejante|veneno';
const harm = (t: string) => [...t.replace(/\d+d\d+(\+\d+)?( de)? [a-zà-ú]+ a cada turno/g, '').matchAll(new RegExp(`(\\d+d\\d+(?:\\+\\d+)?)(?: de)? (${TYPES})`, 'g'))].map((x) => [x[1], x[2]] as [string, string]);
const squares = (m?: string) => Math.max(1, Math.round(parseFloat((m ?? '1,5').replace(',', '.')) / 1.5));
const count = (name: string, re: RegExp) => { const v = name.match(re)?.[1]; return v ? +v : undefined; };
/** Nome sem a etiqueta "(Recarga 5–6)", "(custa 2)". */
const bare = (n: string) => n.replace(/\s*\((Recarga|custa|\d+\/)[^)]*\)/i, '');

function readAct(f: Feature, id: string, stat: MonsterDef): StatAct | null {
  const { desc } = f, legend = id[0] === 'l' ? count(f.name, /custa (\d)/) ?? 1 : undefined;
  const base = { id, name: bare(f.name), desc, legend, recharge: count(f.name, /Recarga (\d)/), perDay: count(f.name, /\((\d)\/dia/) };
  const none = { size: 0, foes: false, dc: 0, ab: 'dex' as Ability, harm: [], half: false, passHarm: [], drop: false, own: false, retry: false, noUndead: false, humanoid: false, once: false, drain: false };
  const blow = legend ? desc.match(/^Faz um ataque(?: de ([^.]+?))?(?: ou .*)?\./) : null;
  if (blow) {
    const word = blow[1]?.toLowerCase(), i = word ? stat.attacks.findIndex((a) => a.name.toLowerCase().includes(word) || word.includes(a.name.toLowerCase())) : 0;
    return i < 0 || !stat.attacks[i] ? null : { ...base, ...none, area: 'one', attack: i, range: squares(String(stat.attacks[i].reach * 0.3).replace('.', ',')), max: 1 };
  }
  const save = desc.match(/CD (\d+) (For|Des|Con|Int|Sab|Car)/), shot = desc.match(/^Ataque à distância \+(\d+), alcance (\d+)/);
  if (!save && !shot) return null;
  const tail = shot ? desc : desc.slice(save!.index), cut = tail.search(/falhando por 5|quem passa/i), fail = cut < 0 ? tail : tail.slice(0, cut);
  const pass = tail.match(/quem passa ([^.;]+)/i)?.[1] ?? '', shape = desc.match(/^(Cone|Linha|Esfera) de ([\d,]+) m/), ball = shape?.[1] === 'Esfera' || /raio de/.test(desc);
  const reach = desc.match(/\ba(?: até)? ([\d,]+) m/)?.[1], many = /^(Criaturas|Quem|Inimigos|Humanoides|Ninguém|Fora da luz)/.test(desc), drop = /\bcai a 0 PV/.test(fail);
  const minute = /1 min/.test(fail.split('; depois')[0]), long = /24 h|1 dia/.test(fail), held = /impedid|agarrad/.test(fail);
  const act: StatAct = {
    ...base, area: shape && !ball ? (shape[1] === 'Cone' ? 'cone' : 'line') : ball ? 'ball' : many ? 'burst' : 'one',
    size: ball ? squares(shape?.[2] ?? desc.match(/raio de ([\d,]+)/)?.[1]) : shape ? squares(shape[2]) : many ? squares(reach) : 0,
    range: shot ? squares(shot[2]) : shape && !ball ? squares(shape[2]) : ball && !shape ? 12 : squares(reach), max: /^Até três/.test(desc) ? 3 : 1,
    foes: /^Inimigos|à escolha|ele escolher/.test(desc), dc: +(save?.[1] ?? 10), ab: AB[save?.[2] ?? 'Des'], toHit: shot ? +shot[1] : undefined,
    harm: harm(fail), half: /metade se passar/.test(tail), passHarm: harm(pass), cond: drop ? undefined : cond(fail), worse: cond(tail.match(/falhando por 5[^.;]*/i)?.[0] ?? ''), passCond: cond(pass.replace('fica imune', '')),
    drop, ends: held || long || /\bcaem\b/.test(fail) ? undefined : minute ? 10 : /próprio próximo turno/.test(fail) ? 1 : 2, own: /próprio próximo turno/.test(fail),
    retry: minute || /repete/.test(tail), escape: held ? +(desc.match(/CD (\d+) For(?! ou)/g)?.at(-1)?.match(/\d+/)?.[0] ?? save?.[1] ?? 12) : undefined,
    only: /^Criatura amedrontada/.test(desc) ? 'amedrontado' : /^Beija um enfeitiçado/.test(desc) ? 'enfeitiçado' : undefined,
    noUndead: /não é morto-vivo|não mortas-vivas|exceto constructos/.test(desc), humanoid: /^(Um )?humanoide/i.test(desc), once: /quem passa fica imune/i.test(desc), drain: /recupera PV|reduz os PV máximos/.test(desc),
  };
  return act.harm.length || act.cond || act.drop ? act : null;
}

const cache = new WeakMap<MonsterDef, StatAct[]>();
/** Ações do bloco que o jogo sabe resolver (as outras continuam só no texto). */
export function statActs(stat: MonsterDef | undefined): StatAct[] {
  if (!stat?.actions && !stat?.legendary) return [];
  let out = cache.get(stat);
  if (!out) {
    out = [...(stat.actions ?? []).map((f, i) => readAct(f, `a${i}`, stat)), ...(stat.legendary ?? []).map((f, i) => readAct(f, `l${i}`, stat))].filter((a): a is StatAct => !!a);
    cache.set(stat, out);
  }
  return out;
}
/** Ações lendárias por rodada. */
export const legendary = (c: Creature) => +(c.stat?.legendary?.[0]?.name.match(/\((\d)\/rodada/)?.[1] ?? 0);

// ------------------------------------------------------------------ magias do bloco

const flat = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\([^)]*\)/g, '').trim();
const BY_NAME = new Map(SPELLS.map((sp) => [flat(sp.name), sp]));
/** Nomes que o bestiário escreve de outro jeito. */
const ALIAS: Record<string, string> = {
  escudo: 'Escudo Arcano', 'imagem espelhada': 'Reflexos', 'flecha acida': 'Flecha Ácida de Melf', 'raio guiado': 'Raio Guiador', contagio: 'Praga', 'ferimento pleno': 'Doença Plena',
  'espiritos guardioes': 'Guardiões Espirituais', 'arte druidica': 'Druidismo', 'produzir chama': 'Criar Chamas', 'passos largos': 'Passos Longos',
};
/** Espaços de conjurador completo do 18º nível, para blocos que não dizem quantos são (Lich). */
const FULL = [4, 3, 3, 3, 3, 1, 1, 1, 1];

/** Magias que o bloco lista e o jogo não encontrou (para o teste conferir). */
export const unknownSpells = (m: MonsterDef) => readSpells(m)?.missing ?? [];

function readSpells(m: MonsterDef) {
  const f = [...(m.traits ?? []), ...(m.actions ?? [])].find((x) => /^Conjuração/.test(x.name));
  if (!f) return null;
  const text = `${f.name} ${f.desc}`, dc = +(text.match(/CD (\d+)/)?.[1] ?? 0);
  if (!dc) return null;
  const best = (['int', 'wis', 'cha'] as Ability[]).reduce((a, b) => (m.abilities[b] > m.abilities[a] ? b : a));
  const missing: string[] = [], free: Record<string, number> = {};
  const read = (list?: string) => (list ?? '').split(/,(?![^(]*\))/).map(flat).filter(Boolean).flatMap((n) => { const sp = BY_NAME.get(flat(ALIAS[n] ?? n)); if (!sp) missing.push(n); return sp ? [sp] : []; });
  const cantrips = read(f.desc.match(/Truques?: ([^.;]+)/)?.[1]), slots: number[] = [], spells = [];
  for (const x of f.desc.matchAll(/(\d)º(?: círculo)?(?: \((\d+)(?: espaços)?\))?: ([^.;]+)/g)) { slots[+x[1] - 1] = x[2] ? +x[2] : FULL[+x[1] - 1]; spells.push(...read(x[3])); }
  const will = read(f.desc.match(/À vontade: ([^.;]+)/)?.[1]);
  for (const x of f.desc.matchAll(/(\d)\/dia(?: cada)?: ([^.;]+)/g)) for (const sp of read(x[2])) { spells.push(sp); free[sp.id] = +x[1]; }
  const ids = (l: typeof SPELLS) => [...new Set(l.map((sp) => sp.id))];
  return {
    missing, level: +(text.match(/(\d+)º nível/)?.[1] ?? 0), free, atWill: ids(will.filter((sp) => sp.level > 0)),
    casting: {
      ability: AB[text.match(/\b(Int|Sab|Car)\b/)?.[1] ?? ''] ?? best, dc, attack: +(text.match(/CD \d+\)?, \+(\d+)/)?.[1] ?? dc - 8),
      slots: Array.from(slots, (n) => n ?? 0), used: Array.from(slots, () => 0), cantrips: ids([...cantrips, ...will.filter((sp) => sp.level === 0)]), spells: ids([...spells, ...will.filter((sp) => sp.level > 0)]),
    },
  };
}

/** O que o bloco dá à peça para ela conjurar pela barra de ações. */
export function statCasting(m: MonsterDef): Partial<Creature> {
  const r = readSpells(m);
  if (!r) return {};
  return { spellcasting: r.casting, atWill: r.atWill.length ? r.atWill : undefined, freeSpells: Object.keys(r.free).length ? r.free : undefined, level: Math.max(Math.round(m.cr), r.level) };
}
