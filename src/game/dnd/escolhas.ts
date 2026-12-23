import type { Ability, Creature } from '../types';
import type { ClassChoice, SpellDef, Trait } from './tipos';
import type { ClassEntry } from './ficha';
import { ITEMS } from '../items';
import { GROUP, MARTIAL_WEAPONS } from '../armas';
import { INVOCATION_SPELLS } from '../conjurar';
import { DEFESAS, MANOBRAS, PRESAS, RAJADAS, TATICAS } from '../poderes';
import { SPELL, SPELLS } from './dados';

// Escolhas que vêm da subclasse e dos talentos (as da classe ficam nas tabelas de classe), e o que
// elas viram na criatura da mesa: magias a mais, magias pagas com chi, magias à vontade.

export type ExtraChoice = ClassChoice & { classId: string };

const DRAGOES: Record<string, string> = {
  Azul: 'elétrico', Bronze: 'elétrico', Branco: 'frio', Prata: 'frio', Cobre: 'ácido', Negro: 'ácido', Latão: 'fogo', Ouro: 'fogo', Vermelho: 'fogo', Verde: 'veneno',
};
/** Armaduras e armas que a subclasse ensina. */
export const SUB_PROFS: Record<string, { armor: string[]; martial?: boolean }> = {
  valor: { armor: ['armaduras médias', 'escudos'], martial: true }, life: { armor: ['armaduras pesadas'] }, nature: { armor: ['armaduras pesadas'] },
  tempest: { armor: ['armaduras pesadas'], martial: true }, war: { armor: ['armaduras pesadas'], martial: true },
};
const DRAGON = (name: string) => `Ancestral ${name}`;

/** Magias do Círculo da Terra por terreno, nos níveis 3, 5, 7 e 9 de druida. */
const TERRAS: Record<string, string[][]> = {
  Ártico: [['hold_person', 'spike_growth'], ['sleet_storm', 'slow'], ['freedom_of_movement', 'ice_storm'], ['commune_with_nature', 'cone_of_cold']],
  Costa: [['mirror_image', 'misty_step'], ['water_breathing', 'water_walk'], ['control_water', 'freedom_of_movement'], ['conjure_elemental', 'scrying']],
  Deserto: [['blur', 'silence'], ['create_food_and_water', 'protection_from_energy'], ['blight', 'hallucinatory_terrain'], ['insect_plague', 'wall_of_stone']],
  Floresta: [['barkskin', 'spider_climb'], ['call_lightning', 'plant_growth'], ['divination', 'freedom_of_movement'], ['commune_with_nature', 'tree_stride']],
  Montanha: [['spider_climb', 'spike_growth'], ['lightning_bolt', 'meld_into_stone'], ['stone_shape', 'stoneskin'], ['passwall', 'wall_of_stone']],
  Pântano: [['darkness', 'melfs_acid_arrow'], ['water_walk', 'stinking_cloud'], ['freedom_of_movement', 'locate_creature'], ['insect_plague', 'scrying']],
  Planície: [['invisibility', 'pass_without_trace'], ['daylight', 'haste'], ['divination', 'freedom_of_movement'], ['dream', 'insect_plague']],
  Subterrâneo: [['spider_climb', 'web'], ['gaseous_form', 'stinking_cloud'], ['greater_invisibility', 'stone_shape'], ['cloudkill', 'insect_plague']],
};

/** Disciplinas dos Quatro Elementos: as que são magias (com o custo em chi) e as que têm habilidade própria em poderes.ts. */
const DISCIPLINAS: (Trait & { level: number; spell?: string; ki: number })[] = [
  { name: 'Chicote de Água', level: 3, ki: 2, desc: '2 chi: 3d10 contundente a até 9 m e puxa ou derruba (Destreza reduz à metade).' },
  { name: 'Punho do Ar Contínuo', level: 3, ki: 2, desc: '2 chi: 3d10 contundente a até 9 m, empurra 6 m e derruba (Força reduz à metade).' },
  { name: 'Presas da Serpente de Fogo', level: 3, ki: 1, desc: '1 chi: neste turno os golpes desarmados alcançam 3 m a mais e causam fogo.' },
  { name: 'Moldar o Rio Corrente', level: 3, ki: 1, desc: '1 chi: molda gelo ou água numa área de até 9 m (o mestre narra).' },
  { name: 'Golpe de Varredura Cauterizante', level: 3, ki: 2, spell: 'burning_hands', desc: '2 chi: mãos flamejantes.' },
  { name: 'Investida dos Espíritos da Ventania', level: 3, ki: 2, spell: 'gust_of_wind', desc: '2 chi: lufada de vento.' },
  { name: 'Punho dos Quatro Trovões', level: 3, ki: 2, spell: 'thunderwave', desc: '2 chi: onda trovejante.' },
  { name: 'Gongo do Pico', level: 6, ki: 3, spell: 'shatter', desc: '3 chi: despedaçar.' },
  { name: 'Serragem do Vento do Norte', level: 6, ki: 3, spell: 'hold_person', desc: '3 chi: imobilizar pessoa.' },
  { name: 'Cavalgar o Vento', level: 11, ki: 4, spell: 'fly', desc: '4 chi: voo, só em você.' },
  { name: 'Chamas da Fênix', level: 11, ki: 4, spell: 'fireball', desc: '4 chi: bola de fogo.' },
  { name: 'Postura da Neblina', level: 11, ki: 4, spell: 'gaseous_form', desc: '4 chi: forma gasosa, só em você.' },
  { name: 'Defesa Eterna da Montanha', level: 17, ki: 5, spell: 'stoneskin', desc: '5 chi: pele de pedra, só em você.' },
  { name: 'Rio de Chamas Famintas', level: 17, ki: 5, spell: 'wall_of_fire', desc: '5 chi: muralha de fogo.' },
  { name: 'Onda de Pedras Rolantes', level: 17, ki: 6, spell: 'wall_of_stone', desc: '6 chi: muralha de pedra.' },
  { name: 'Sopro do Inverno', level: 17, ki: 6, spell: 'cone_of_cold', desc: '6 chi: cone de frio.' },
];

const PRESA: Record<string, string> = {
  'Assassino de Colossos': '+1d8 uma vez por turno em alvo já ferido.', 'Matador de Gigantes': 'Reação: ataca a criatura Grande ou maior, a 1,5 m, que atacou você.', 'Destruidor de Hordas': 'Um ataque a mais por turno contra outro inimigo ao lado do alvo.',
  'Escapar da Horda': 'Ataques de oportunidade contra você têm desvantagem.', 'Defesa Contra Múltiplos Ataques': '+4 na CA contra quem já o acertou neste turno.', 'Vontade de Aço': 'Vantagem contra medo.',
  Saraivada: 'Ação: um tiro em cada inimigo a até 3 m de um ponto.', 'Ataque Giratório': 'Ação: um golpe em cada inimigo ao alcance.',
  Evasão: 'Destreza: nada se passar, metade se falhar.', 'Manter-se Contra a Maré': 'Reação: o ataque que errou você é repetido contra outro inimigo.', 'Esquiva Sobrenatural': 'Reação: metade do dano de um ataque.',
};
const traits = (names: string[], desc: Record<string, string>): Trait[] => names.map((name) => ({ name, desc: desc[name] ?? '' }));
const spellList = (ok: (sp: SpellDef) => boolean): Trait[] => SPELLS.filter(ok).map((sp) => ({ name: sp.name, desc: `${sp.level ? `${sp.level}º nível` : 'Truque'} · ${sp.school}` }));
const anySpell = (max: number) => spellList((sp) => sp.level <= max);

/** Escolhas de subclasse e talento que valem nestes níveis. */
export function extraChoices(classes: ClassEntry[], feats: string[], picks: Record<string, string[]>, maxSpell: (e: ClassEntry) => number): ExtraChoice[] {
  const out: ExtraChoice[] = [];
  for (const e of classes) {
    const add = (level: number, label: string, count: number, options: Trait[]) => { if (e.level >= level && count) out.push({ classId: e.classId, level, label, count, kind: 'trait', options }); };
    const steps = (...at: number[]) => at.filter((l) => e.level >= l).length;
    switch (e.subclass) {
      case 'battle_master': add(3, 'Manobras', 1 + 2 * steps(3, 7, 10, 15), MANOBRAS); break;
      case 'hunter':
        add(3, 'Presa do Caçador', 1, traits(PRESAS, PRESA)); add(7, 'Táticas Defensivas', 1, traits(TATICAS, PRESA));
        add(11, 'Ataque Múltiplo do Caçador', 1, traits(RAJADAS, PRESA)); add(15, 'Defesa de Caçador Superior', 1, traits(DEFESAS, PRESA)); break;
      case 'totem_warrior':
        add(3, 'Totem Espiritual', 1, [{ name: 'Totem do Urso', desc: 'Em fúria, resiste a todo dano, menos psíquico.' }, { name: 'Totem da Águia', desc: 'Em fúria, Disparada como ação bônus e desvantagem em ataques de oportunidade contra você.' }, { name: 'Totem do Lobo', desc: 'Em fúria, aliados têm vantagem contra inimigos ao seu lado.' }]);
        add(14, 'Sintonia Totêmica', 1, [{ name: 'Sintonia do Urso', desc: 'Em fúria, inimigos a 1,5 m têm desvantagem para atacar outros.' }, { name: 'Sintonia da Águia', desc: 'Em fúria, voa com o seu deslocamento.' }, { name: 'Sintonia do Lobo', desc: 'Em fúria, derruba com a ação bônus quem você acertou corpo a corpo.' }]); break;
      case 'draconic': add(1, 'Ancestral Dracônico', 1, Object.entries(DRAGOES).map(([k, type]) => ({ name: DRAGON(k), desc: `Dano ${type}.` }))); break;
      case 'four_elements': add(3, 'Disciplinas Elementais', steps(3, 6, 11, 17), DISCIPLINAS.filter((d) => d.level <= e.level)); break;
      case 'lore': add(6, 'Segredos Mágicos Adicionais', 2, anySpell(maxSpell(e))); break;
    }
    if (e.classId === 'bard') add(10, 'Segredos Mágicos', 2 * steps(10, 14, 18), anySpell(maxSpell(e)));
    if (e.classId === 'warlock' && picks['warlock:Dádiva do Pacto']?.includes('Pacto do Tomo')) add(3, 'Livro das Sombras: truques', 3, anySpell(0));
    if (e.classId === 'wizard') {
      const own = (level: number) => spellList((sp) => sp.level === level && sp.classes.includes('wizard'));
      add(18, 'Dominar Magia: 1º nível', 1, own(1)); add(18, 'Dominar Magia: 2º nível', 1, own(2)); add(20, 'Assinatura Mágica', 2, own(3));
    }
  }
  const feat = (id: string, label: string, count: number, options: Trait[]) => { if (feats.includes(id)) out.push({ classId: 'feat', level: 1, label, count, kind: 'trait', options }); };
  // shortcut: o Iniciado em Magia mistura listas de classes; separar por classe se o mestre pedir
  feat('magic_initiate', 'Iniciado em Magia: truques', 2, anySpell(0));
  feat('magic_initiate', 'Iniciado em Magia: 1º nível', 1, spellList((sp) => sp.level === 1));
  feat('spell_sniper', 'Atirador de Magia: truque', 1, spellList((sp) => sp.level === 0 && !!sp.attack));
  feat('martial_adept', 'Adepto Marcial: manobras', 2, MANOBRAS);
  feat('elemental_adept', 'Adepto Elemental', 1, ELEMENTOS.map((t) => ({ name: `Adepto: ${t}`, desc: `Suas magias ignoram resistência a ${t} e 1 no dado conta como 2.` })));
  feat('weapon_master', 'Mestre de Armas', 4, MARTIAL_WEAPONS.filter((id) => ITEMS[id]).map((id) => ({ name: ITEMS[id].name, desc: 'Proficiência com a arma.' })));
  return out;
}
const ELEMENTOS = ['ácido', 'elétrico', 'fogo', 'frio', 'trovejante'];

/** O que as escolhas dão à criatura: magias, custos em chi, magias à vontade e a ancestralidade. */
export function choiceGrants(classes: ClassEntry[], picked: (label: string) => string[], abilityOf: (list: string) => Ability) {
  const spells: string[] = [], cantrips: string[] = [], atWill: string[] = [], daily: string[] = [], own: { spell: string; ability: Ability }[] = [], ki: Record<string, number> = {};
  const free: string[] = [];
  const byName = (names: string[]) => names.flatMap((n) => SPELLS.find((sp) => sp.name === n)?.id ?? []);
  const learn = (ids: string[], ability?: Ability) => { for (const id of ids) { (SPELL[id].level ? spells : cantrips).push(id); if (ability) own.push({ spell: id, ability }); } };
  for (const e of classes) {
    if (e.subclass === 'land') for (const t of picked('Terreno do Círculo da Terra')) (TERRAS[t] ?? []).slice(0, Math.max(0, Math.floor((e.level - 1) / 2))).forEach((ids) => learn(ids, 'wis'));
    if (e.subclass === 'shadow' && e.level >= 3) { for (const id of ['darkness', 'darkvision', 'pass_without_trace', 'silence']) { ki[id] = 2; learn([id], 'wis'); } learn(['minor_illusion'], 'wis'); }
    if (e.subclass === 'four_elements') for (const d of DISCIPLINAS) if (d.spell && picked('Disciplinas Elementais').includes(d.name)) { ki[d.spell] = d.ki; learn([d.spell], 'wis'); }
    if (e.classId === 'bard') learn(byName([...picked('Segredos Mágicos Adicionais'), ...picked('Segredos Mágicos')]), 'cha');
    if (e.classId === 'warlock') {
      learn(byName(picked('Livro das Sombras: truques')), 'cha');
      if (picked('Dádiva do Pacto').includes('Pacto da Corrente')) learn(['find_familiar'], 'cha');
      for (const n of picked('Invocações Místicas')) { const v = INVOCATION_SPELLS[n]; if (v) { learn([v.spell], 'cha'); (v.free ? atWill : daily).push(v.spell); } }
    }
    if (e.classId === 'wizard') {
      const mastered = byName([...picked('Dominar Magia: 1º nível'), ...picked('Dominar Magia: 2º nível')]), signed = byName(picked('Assinatura Mágica'));
      learn([...mastered, ...signed]); atWill.push(...mastered); free.push(...signed);
    }
  }
  const lists = (id: string) => abilityOf(SPELL[id].classes.find((k) => ['bard', 'warlock', 'cleric', 'druid', 'sorcerer', 'wizard'].includes(k)) ?? 'wizard');
  for (const id of byName([...picked('Iniciado em Magia: truques'), ...picked('Iniciado em Magia: 1º nível'), ...picked('Atirador de Magia: truque')])) { learn([id], lists(id)); if (SPELL[id].level) free.push(id); }
  const dragon = picked('Ancestral Dracônico').map((n) => DRAGOES[n.replace('Ancestral ', '')])[0];
  return {
    spells, cantrips, own, free, dragon,
    weapons: picked('Mestre de Armas').flatMap((n) => MARTIAL_WEAPONS.filter((id) => ITEMS[id]?.name === n).map((id) => GROUP[id])),
    creature: { atWill: atWill.length ? atWill : undefined, daily: daily.length ? daily : undefined, kiSpells: Object.keys(ki).length ? ki : undefined, dragon } satisfies Partial<Creature>,
  };
}
