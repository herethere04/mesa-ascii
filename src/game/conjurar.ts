import type { Ability, Creature, Effect, GameState } from './types';
import { clumsy } from './armas';
import type { SpellDef } from './dnd/tipos';
import type { MonsterDef } from './dnd/monstros';
import { BUILTIN_MONSTERS } from './dnd/bestiario';
import { crLabel, effect, feat, leftOf, lv } from './poderes';
import { SUMMONS, summonOptions } from './invocar';
import { ZONES } from './zonas';
import { dist } from './grid';
import { abilityScore } from './sintonia';
import { mod } from './templates';
import { isTouch, maxTargets, targetMode } from './magia';

// O que muda uma magia ao conjurar: a variante escolhida, o que se repete por turno, metamágica e
// características de classe. Tabelas e consultas; quem aplica é o motor (engine.ts).

const am = (c: Creature, a: Ability) => mod(abilityScore(c, a));

// ------------------------------------------------------------------ variantes

export interface Choice { id: string; label: string; sub?: string; /** Tipo de dano que a magia passa a causar. */ type?: string; cond?: string; fx?: Partial<Effect> }
const dmg = (...types: string[]): Choice[] => types.map((t) => ({ id: t, label: t[0].toUpperCase() + t.slice(1), type: t }));
const resist = (...types: string[]): Choice[] => types.map((t) => ({ id: t, label: `Contra ${t}`, cond: `Proteção contra ${t}`, fx: { resist: [t] } }));
const AB: [Ability, string][] = [['str', 'Força'], ['dex', 'Destreza'], ['con', 'Constituição'], ['int', 'Inteligência'], ['wis', 'Sabedoria'], ['cha', 'Carisma']];
const perAbility = (label: string, fx: (a: Ability) => Partial<Effect>): Choice[] => AB.map(([id, name]) => ({ id, label: name, cond: `${label}: ${name}`, fx: fx(id) }));
const WALL: Choice[] = [{ id: 'across', label: 'Atravessada na sua frente' }, { id: 'along', label: 'Seguindo a mira' }];

const CHOICES: Record<string, Choice[]> = {
  chromatic_orb: dmg('ácido', 'elétrico', 'fogo', 'frio', 'trovejante', 'veneno'),
  elemental_weapon: dmg('fogo', 'ácido', 'elétrico', 'frio', 'trovejante'),
  glyph_of_warding: dmg('fogo', 'ácido', 'elétrico', 'frio', 'trovejante'),
  spirit_guardians: dmg('radiante', 'necrótico'),
  protection_from_energy: resist('fogo', 'ácido', 'elétrico', 'frio', 'trovejante'),
  fire_shield: [
    { id: 'quente', label: 'Chamas quentes', sub: 'resiste a frio; revida com fogo', cond: 'Escudo de Fogo (quente)', fx: { resist: ['frio'], thorns: { dice: '2d8', type: 'fogo' } } },
    { id: 'frio', label: 'Chamas frias', sub: 'resiste a fogo; revida com frio', cond: 'Escudo de Fogo (frio)', fx: { resist: ['fogo'], thorns: { dice: '2d8', type: 'frio' } } },
  ],
  blindness_deafness: [{ id: 'cego', label: 'Cegar', cond: 'cego' }, { id: 'surdo', label: 'Ensurdecer', cond: 'surdo' }],
  enlarge_reduce: [
    { id: 'grow', label: 'Aumentar', sub: '+1d4 com armas, vantagem em Força', cond: 'aumentado', fx: { weaponDie: '1d4', saveAdv: ['str'], checkAdv: ['str'] } },
    { id: 'shrink', label: 'Reduzir', sub: '−1d4 com armas, desvantagem em Força', cond: 'reduzido', fx: { weaponDie: '-1d4', checkDis: ['str'] } },
  ],
  enhance_ability: perAbility('Aprimorado', (a) => ({ checkAdv: [a] })),
  hex: perAbility('Bruxaria', (a) => ({ checkDis: [a] })),
  bestow_curse: [
    { id: 'attack', label: 'Desvantagem contra você', cond: 'amaldiçoado', fx: { cursed: 'attack' } },
    { id: 'act', label: 'Pode perder o turno', sub: 'Sabedoria a cada turno', cond: 'amaldiçoado', fx: { cursed: 'act' } },
    { id: 'harm', label: '+1d8 necrótico dos seus ataques', cond: 'amaldiçoado', fx: { cursed: 'harm' } },
    ...AB.map(([id, name]): Choice => ({ id, label: `Desvantagem em ${name}`, cond: 'amaldiçoado', fx: { checkDis: [id], saveDisOn: id } })),
  ],
  eyebite: [
    { id: 'sleep', label: 'Adormecer', cond: 'inconsciente', fx: { onHit: 'end' } },
    { id: 'panic', label: 'Apavorar', cond: 'amedrontado' },
    { id: 'sick', label: 'Adoecer', cond: 'envenenado', fx: { retry: { ab: 'wis', dc: 0 } } },
  ],
  command: [
    { id: 'stop', label: 'Pare', cond: 'incapacitado' }, { id: 'prone', label: 'Deite-se', cond: 'caído' }, { id: 'flee', label: 'Fuja', cond: 'expulso' },
    { id: 'drop', label: 'Largue', cond: 'desarmado', fx: { disNext: true } }, { id: 'come', label: 'Aproxime-se', cond: 'comandado' },
  ],
  alter_self: [
    { id: 'claws', label: 'Armas naturais', sub: 'golpe desarmado 1d6 mágico, +1', cond: 'garras' }, { id: 'water', label: 'Adaptação aquática', cond: 'guelras' }, { id: 'look', label: 'Mudar a aparência', cond: 'disfarçado' },
  ],
  contagion: [
    { id: 'blind', label: 'Cegueira Pegajosa', sub: 'cego; desvantagem em Sabedoria' }, { id: 'fever', label: 'Febre do Esgoto', sub: 'desvantagem em Força e golpes de Força' },
    { id: 'rot', label: 'Podridão da Carne', sub: 'vulnerável a todo dano' }, { id: 'seizure', label: 'Convulsão', sub: 'desvantagem em Destreza' },
  ],
  calm_emotions: [{ id: 'calm', label: 'Acalmar', sub: 'suspende medo e encanto', cond: 'calmo', fx: { immune: ['amedrontado', 'enfeitiçado'] } }, { id: 'neutral', label: 'Tornar indiferente', sub: 'até ser ferido', cond: 'indiferente', fx: { onHit: 'end' } }],
  telekinesis: [{ id: 'hold', label: 'Segurar no ar' }, { id: 'push', label: 'Empurrar 9 m' }, { id: 'pull', label: 'Puxar 9 m' }],
  bigbys_hand: [{ id: 'fist', label: 'Punho', sub: '4d8 de energia' }, { id: 'grab', label: 'Agarrar e esmagar', sub: 'agarra; esmaga 2d6 + mod.' }, { id: 'shove', label: 'Empurrar' }],
  greater_restoration: [{ id: 'exhaustion', label: 'Um nível de exaustão' }, { id: 'charm', label: 'Encanto ou petrificação' }, { id: 'curse', label: 'Maldição' }, { id: 'drain', label: 'Atributo ou PV máximos reduzidos' }],
  control_weather: [{ id: 'rain', label: 'Chamar a chuva' }, { id: 'clear', label: 'Abrir o tempo' }],
  imprisonment: [{ id: 'bury', label: 'Sepultar' }, { id: 'chain', label: 'Acorrentar' }, { id: 'sleep', label: 'Adormecer' }],
};
for (const id of Object.keys(ZONES)) if (ZONES[id].wall) CHOICES[id] = WALL;

const forms = (list: MonsterDef[]): Choice[] => [...list].sort((a, b) => b.cr - a.cr || a.name.localeCompare(b.name, 'pt-BR')).map((m) => ({ id: m.id, label: m.name, sub: `ND ${crLabel(m.cr)}` }));
/** Magias que trocam o corpo do alvo pelo de outra criatura. */
export const FORMS: Record<string, (t: Creature) => MonsterDef[]> = {
  polymorph: (t) => BUILTIN_MONSTERS.filter((m) => /^besta/i.test(m.type) && m.cr <= power(t)),
  animal_shapes: () => BUILTIN_MONSTERS.filter((m) => /^besta/i.test(m.type) && m.cr <= 4 && m.size !== 'huge' && m.size !== 'gargantuan'),
  true_polymorph: (t) => BUILTIN_MONSTERS.filter((m) => m.cr <= power(t)),
  shapechange: (t) => BUILTIN_MONSTERS.filter((m) => m.cr <= t.level && !/constructo|morto-vivo/i.test(m.type)),
};
/** Nível, ou ND de quem tem bloco. */
const power = (t: Creature) => (t.stat && !t.form ? t.stat.cr : t.level);

/** Variantes da magia (vazio: não há o que escolher). A primeira é a padrão. */
export function spellOptions(sp: SpellDef, slot: number, t?: Creature): Choice[] {
  if (SUMMONS[sp.id]) return summonOptions(sp.id, slot);
  if (FORMS[sp.id]) return t ? forms(FORMS[sp.id](t)) : [];
  return CHOICES[sp.id] ?? [];
}

// ------------------------------------------------------------------ magias que se repetem por turno

export interface Sustain {
  cost: 'action' | 'bonus';
  /** O que o botão faz. */
  label: string;
  /** Leva a área para outro ponto (casas por vez). */
  move?: number;
  /** Só depois que o alvo cai (Bruxaria, Marca do Caçador). */
  passOn?: boolean;
  dice?: string;
}
export const SUSTAIN: Record<string, Sustain> = {
  call_lightning: { cost: 'action', label: 'Outro raio' }, sunbeam: { cost: 'action', label: 'Outro feixe' },
  witch_bolt: { cost: 'action', label: 'Manter o raio', dice: '1d12' }, flame_blade: { cost: 'action', label: 'Golpear com a lâmina' },
  vampiric_touch: { cost: 'action', label: 'Tocar de novo' }, eyebite: { cost: 'action', label: 'Outro olhar' }, telekinesis: { cost: 'action', label: 'Mover de novo' },
  moonbeam: { cost: 'action', label: 'Mover a luz', move: 12 }, shapechange: { cost: 'action', label: 'Trocar de forma' }, animal_shapes: { cost: 'action', label: 'Trocar as formas' },
  spiritual_weapon: { cost: 'bonus', label: 'Atacar com a arma' }, mordenkainens_sword: { cost: 'bonus', label: 'Atacar com a espada' }, bigbys_hand: { cost: 'bonus', label: 'Usar a mão' },
  heat_metal: { cost: 'bonus', label: 'Queimar de novo' }, flaming_sphere: { cost: 'bonus', label: 'Rolar a esfera', move: 6 }, grasping_vine: { cost: 'bonus', label: 'Puxar de novo' },
  aura_of_vitality: { cost: 'bonus', label: 'Curar 2d6' }, expeditious_retreat: { cost: 'bonus', label: 'Disparada' }, gust_of_wind: { cost: 'bonus', label: 'Mudar a direção', move: 99 },
  dancing_lights: { cost: 'bonus', label: 'Mover as luzes', move: 12 },
  hex: { cost: 'bonus', label: 'Passar a maldição', passOn: true }, hunters_mark: { cost: 'bonus', label: 'Marcar outra presa', passOn: true },
};
/** Magias de `c` que podem ser repetidas agora. */
export function sustained(s: GameState, c: Creature): Effect[] {
  return (c.effects ?? []).filter((e) => e.again && e.by === c.id && !(SUSTAIN[e.spell]?.passOn
    && Object.values(s.creatures).some((o) => !o.dead && o.effects?.some((x) => x.spell === e.spell && x.by === c.id && !x.again))));
}

// ------------------------------------------------------------------ metamágica

export const META: { id: string; name: string; cost: (L: number) => number; desc: string; ok: (sp: SpellDef) => boolean }[] = [
  { id: 'quick', name: 'Magia Acelerada', cost: () => 2, desc: 'ação bônus', ok: (sp) => /^1 ação$/i.test(sp.castingTime) },
  { id: 'height', name: 'Magia Aumentada', cost: () => 3, desc: 'o primeiro alvo testa com desvantagem', ok: (sp) => !!sp.save },
  { id: 'careful', name: 'Magia Cuidadosa', cost: () => 1, desc: 'aliados passam no teste', ok: (sp) => !!sp.save },
  { id: 'far', name: 'Magia Distante', cost: () => 1, desc: 'dobra o alcance (toque vira 9 m)', ok: (sp) => !/^pessoal/i.test(sp.range) },
  { id: 'twin', name: 'Magia Duplicada', cost: (L) => Math.max(1, L), desc: 'um segundo alvo', ok: (sp) => targetMode(sp) === 'creature' && !/^pessoal/i.test(sp.range) && maxTargets(sp, Math.max(1, sp.level)) === 1 },
  { id: 'long', name: 'Magia Estendida', cost: () => 1, desc: 'dobra a duração', ok: (sp) => /minuto|hora/i.test(sp.duration) },
  { id: 'empower', name: 'Magia Potencializada', cost: () => 1, desc: 'rola de novo os piores dados de dano', ok: (sp) => !!sp.damage },
  { id: 'subtle', name: 'Magia Sutil', cost: () => 1, desc: 'sem voz nem gestos: passa pelo silêncio e pela contramágica', ok: () => true },
];
/** Metamágicas que o feiticeiro escolheu e que servem nesta magia. */
export const metaFor = (c: Creature, sp: SpellDef) => (lv(c, 'sorcerer') >= 3 ? META.filter((m) => c.traits?.includes(m.name) && m.ok(sp)) : []);
/** Preço das metamágicas pedidas, ou o motivo da recusa. */
export function metaPrice(c: Creature, sp: SpellDef, L: number, ids: string[]): number | string {
  if (!ids.length) return 0;
  const list = metaFor(c, sp).filter((m) => ids.includes(m.id));
  if (list.length !== new Set(ids).size) return `${c.name} não pode usar essa metamágica em ${sp.name}.`;
  if (list.filter((m) => m.id !== 'empower').length > 1) return 'Só uma metamágica por magia (a Potencializada pode acompanhar outra).';
  const price = list.reduce((n, m) => n + m.cost(L), 0);
  return price > leftOf(c, 'sp') ? `Faltam pontos de feitiçaria: custa ${price}, restam ${leftOf(c, 'sp')}.` : price;
}
/** Potencializada: refaz os dados abaixo da média, os piores primeiro. */
export function empower(c: Creature, dice: { sides: number; value: number }[]): Set<number> {
  const n = Math.max(1, am(c, 'cha'));
  return new Set(dice.map((d, i) => ({ i, low: d.value / (d.sides + 1) })).filter((x) => x.low < 0.5).sort((a, b) => a.low - b.low).slice(0, n).map((x) => x.i));
}

// ------------------------------------------------------------------ características que mudam a magia

const isFrom = (c: Creature, sp: SpellDef, cls: string) => sp.classes.includes(cls) && lv(c, cls) > 0;
/** Bônus fixo no dano (uma jogada por magia): Conjuração Poderosa, Evocação Potencializada, Afinidade Elemental. */
export function damageBonus(c: Creature, sp: SpellDef, type: string): { v: number; name: string } {
  if (sp.level === 0 && isFrom(c, sp, 'cleric') && Math.max(lv(c, 'cleric', 'light'), lv(c, 'cleric', 'knowledge')) >= 8) return { v: Math.max(0, am(c, 'wis')), name: 'Conjuração Poderosa' };
  if (/evoca/i.test(sp.school) && isFrom(c, sp, 'wizard') && lv(c, 'wizard', 'evocation') >= 10) return { v: Math.max(0, am(c, 'int')), name: 'Evocação Potencializada' };
  if (c.dragon && type.includes(c.dragon) && lv(c, 'sorcerer', 'draconic') >= 6) return { v: Math.max(0, am(c, 'cha')), name: 'Afinidade Elemental' };
  return { v: 0, name: '' };
}
/** Truque Potente: metade do dano do truque mesmo passando no teste. */
export const potentCantrip = (c: Creature, sp: SpellDef) => sp.level === 0 && isFrom(c, sp, 'wizard') && lv(c, 'wizard', 'evocation') >= 6;
/** Aliados que a magia poupa: Esculpir Magias (1 + nível) e Magia Cuidadosa (Carisma). Só os esculpidos não sofrem nada. */
export function spared(c: Creature, sp: SpellDef, victims: Creature[], careful: boolean): { sculpt: Set<string>; careful: Set<string> } {
  const friends = victims.filter((v) => v.id !== c.id && !!v.hostile === !!c.hostile).map((v) => v.id);
  const sculpt = /evoca/i.test(sp.school) && lv(c, 'wizard', 'evocation') >= 2 ? friends.slice(0, 1 + sp.level) : [];
  return { sculpt: new Set(sculpt), careful: new Set(careful ? friends.slice(0, Math.max(1, am(c, 'cha'))) : []) };
}
/** Cura: soma do Discípulo da Vida e se os dados saem no máximo. */
export function healBonus(c: Creature, t: Creature, L: number) {
  const life = lv(c, 'cleric', 'life');
  return { plus: life && L > 0 ? 2 + L : 0, max: life >= 17 || !!effect(t, 'beacon_of_hope'), self: life >= 6 && L > 0 && t.id !== c.id ? 2 + L : 0 };
}
/** O maior valor possível da expressão. */
export const maxOfDice = (expr: string) => expr.replace(/(\d+)d(\d+)/g, (_, n, f) => String(+n * +f)).split('+').reduce((n, x) => n + (+x || 0), 0);

/** Alcance com Magia Distante, Lança Mística e Atirador de Magias. */
export function reachOf(c: Creature, sp: SpellDef, range: number, far: boolean): number {
  if (sp.id === 'eldritch_blast' && c.invocations?.includes('Lança Mística')) range = Math.max(range, 60);
  if (sp.attack === 'ranged' && feat(c, 'spell_sniper')) range *= 2;
  return !far ? range : isTouch(sp) ? 6 : range * 2;
}

/** Por que não dá para conjurar agora (forma, fúria, silêncio, armadura sem treino), ou null. */
export function castBlocked(c: Creature, sp: SpellDef, silence: boolean, subtle: boolean): string | null {
  if (c.form && c.form.spell !== 'shapechange' && !(c.form.spell === 'wild_shape' && lv(c, 'druid') >= 18)) return `${c.name} não conjura na forma de ${c.form.name}.`;
  if (effect(c, 'rage')) return `${c.name} está em fúria: não dá para conjurar.`;
  if (clumsy(c)) return `${c.name} não conjura vestindo armadura sem proficiência.`;
  const mute = c.effects?.find((e) => e.mute || e.harmless);
  if (mute) return `${c.name} não consegue conjurar: ${mute.name}.`;
  if (silence && !subtle && /\bV\b/.test(sp.components)) return `${c.name} está no silêncio: ${sp.name} precisa de voz.`;
  return null;
}
/** Fora deste plano (banido, no Etéreo, dentro da pedra): ninguém alcança. */
export const away = (t: Creature) => t.conditions.some((x) => x === 'banido' || x === 'etéreo' || x === 'na pedra');

// ------------------------------------------------------------------ auras que acompanham o conjurador

/** Magias que valem para os aliados enquanto ficarem perto (casas). */
export const AURAS: Record<string, number> = { aura_of_purity: 6, aura_of_life: 6, circle_of_power: 6, holy_aura: 6, crusaders_mantle: 6, pass_without_trace: 6 };
/** Entrou na aura, ganha; saiu, perde. */
export function syncAuras(s: GameState, add: (t: Creature, e: Effect) => boolean, drop: (t: Creature, e: Effect) => void): boolean {
  let changed = false;
  for (const c of Object.values(s.creatures)) {
    const r = c.concentration ? AURAS[c.concentration] : undefined, own = r ? c.effects?.find((e) => e.spell === c.concentration && e.by === c.id) : undefined;
    if (!r || !own) continue;
    for (const t of Object.values(s.creatures)) {
      if (t.id === c.id || t.dead) continue;
      const near = t.sceneId === c.sceneId && !!t.hostile === !!c.hostile && dist(t.x, t.y, c.x, c.y) <= r, has = t.effects?.find((e) => e.spell === own.spell);
      if (near && !has) changed = add(t, { ...own }) || changed;
      else if (!near && has?.by === c.id) { drop(t, has); changed = true; }
    }
  }
  return changed;
}

// ------------------------------------------------------------------ o que cada efeito faz

const ALL = ['ácido', 'contundente', 'cortante', 'elétrico', 'energia', 'fogo', 'frio', 'necrótico', 'perfurante', 'radiante', 'trovejante', 'veneno'];
const FX: Record<string, Partial<Effect>> = {
  mirror_image: { left: 3 }, see_invisibility: {}, darkvision: { senses: { darkvision: 60 } }, true_seeing: { senses: { truesight: 120 } },
  warding_bond: { resist: [...ALL, 'psíquico'], saveUp: 1 }, freedom_of_movement: { immune: ['impedido', 'paralisado', 'lento', 'agarrado'] },
  protection_from_poison: { saveAdv: ['veneno'] }, beacon_of_hope: { saveAdv: ['wis'] }, guidance: { boost: 4, boostFor: 'check' }, resistance: { boost: 4, boostFor: 'save' },
  mind_blank: { proof: ['psíquico'], immune: ['enfeitiçado'] }, foresight: { strikes: 'all', saveAdv: ['all'], dodge: true, checkAdv: ['all'] },
  gaseous_form: { harmless: true, saveAdv: ['str', 'dex', 'con'] }, wind_walk: { harmless: true, resist: ['contundente', 'perfurante', 'cortante'], speed: 270 },
  feign_death: { resist: ALL }, friends: { checkAdv: ['cha'] }, enhance_ability: {},
  aura_of_purity: { resist: ['veneno'], saveAdv: ['cego', 'enfeitiçado', 'surdo', 'amedrontado', 'paralisado', 'envenenado', 'atordoado'] }, aura_of_life: { resist: ['necrótico'] }, circle_of_power: { saveAdv: ['magic'] },
  heroes_feast: { immune: ['amedrontado', 'envenenado'], proof: ['veneno'], saveAdv: ['wis'] }, etherealness: { harmless: true }, meld_into_stone: { harmless: true },
  regenerate: { regen: 1 }, heroism: { immune: ['amedrontado'] }, sequester: { harmless: true },
  // em quem falhou no teste
  otilukes_resilient_sphere: { stuck: true, harmless: true, proof: [...ALL, 'psíquico'] }, forcecage: { stuck: true }, levitate: { stuck: true }, reverse_gravity: { stuck: true },
  imprisonment: { stuck: true, proof: [...ALL, 'psíquico'] }, feeblemind: { mute: true }, polymorph: {},
};
/** Campos do efeito que a magia deixa: os fixos, os da variante e os que dependem do espaço. */
export function spellFx(sp: SpellDef, L: number, choice?: Choice): Partial<Effect> {
  const out: Partial<Effect> = { ...FX[sp.id], ...choice?.fx };
  // Labirinto: Inteligência CD 20 para achar a saída
  if (sp.id === 'maze') out.retry = { ab: 'int', dc: 20 };
  if (sp.id === 'armor_of_agathys') out.thorns = { dice: String(5 * L), type: 'frio' };
  if (sp.id === 'elemental_weapon' && choice?.type) out.type = choice.type;
  return out;
}

/** As cores do Jato e da Muralha Prismática (d8). */
export const PRISM: { name: string; type?: string; cond?: string }[] = [
  { name: 'vermelho', type: 'fogo' }, { name: 'laranja', type: 'ácido' }, { name: 'amarelo', type: 'elétrico' }, { name: 'verde', type: 'veneno' },
  { name: 'azul', type: 'frio' }, { name: 'anil', cond: 'impedido' }, { name: 'violeta', cond: 'cego' },
];
/** Palavra Divina: o que acontece conforme os PV. */
export const divineWord = (hp: number) => (hp <= 20 ? 'morre' : hp <= 30 ? 'atordoado' : hp <= 40 ? 'cego' : hp <= 50 ? 'surdo' : '');

/** O que cada doença do Contágio faz depois da terceira falha. */
export const DISEASE: Record<string, { cond: string; fx: Partial<Effect> }> = {
  blind: { cond: 'cego', fx: { checkDis: ['wis'], saveDisOn: 'wis' } }, fever: { cond: 'febril', fx: { checkDis: ['str'], saveDisOn: 'str' } },
  rot: { cond: 'apodrecendo', fx: { checkDis: ['cha'], weak: true } }, seizure: { cond: 'convulsivo', fx: { checkDis: ['dex'], saveDisOn: 'dex' } },
};
/** Condições que a magia de cura também tira. */
export const HEALS_COND: Record<string, string[]> = { heal: ['cego', 'surdo'], mass_heal: ['cego', 'surdo'], power_word_heal: ['enfeitiçado', 'amedrontado', 'paralisado', 'atordoado'] };
/** Aliados não resistem a estas: aceitam o efeito. */
export const VOLUNTARY = ['polymorph', 'true_polymorph', 'enlarge_reduce', 'levitate', 'otilukes_resilient_sphere', 'calm_emotions', 'plane_shift'];

/** Magias que as invocações do bruxo dão: à vontade ou (sem `free`) gastando espaço. */
export const INVOCATION_SPELLS: Record<string, { spell: string; free?: boolean }> = {
  'Armadura de Sombras': { spell: 'mage_armor', free: true }, 'Encharcar a Mente': { spell: 'slow' }, 'Escultor de Carne': { spell: 'polymorph' }, 'Idioma Bestial': { spell: 'speak_with_animals', free: true },
  'Lacaios do Caos': { spell: 'conjure_elemental' }, 'Larápio dos Cinco Destinos': { spell: 'bane' }, 'Máscara das Muitas Faces': { spell: 'disguise_self', free: true }, 'Mestre das Infindáveis Formas': { spell: 'alter_self', free: true },
  'Palavra Terrível': { spell: 'confusion' }, 'Passo Ascendente': { spell: 'levitate', free: true }, 'Salto Transcendental': { spell: 'jump', free: true }, 'Sinal de Mau Agouro': { spell: 'bestow_curse' },
  'Sussurros da Sepultura': { spell: 'speak_with_dead', free: true }, 'Sussurros Sedutores': { spell: 'compulsion' }, 'Vigor Abissal': { spell: 'false_life', free: true }, 'Visão Mística': { spell: 'detect_magic', free: true },
  'Visões de Reinos Distantes': { spell: 'arcane_eye', free: true }, 'Visões nas Brumas': { spell: 'silent_image', free: true }, 'Correntes de Cárceri': { spell: 'hold_monster', free: true },
};
