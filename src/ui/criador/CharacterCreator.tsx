import { SpellIcon } from '../icones';
import { SpellDetail } from '../ActionBar';
import { useMemo, useState } from 'react';
import { ITEMS } from '../../game/items';
import { SKILL_LABEL } from '../../game/templates';
import type { Ability, Skill } from '../../game/types';
import {
  ABILITY_NAME, ALIGNMENTS, BACKGROUND, BACKGROUNDS, DND_CLASS, DND_CLASSES, FEAT, FEATS, LANGUAGES, RACES, SCHOOL_LABEL, SPELL,
} from '../../game/dnd/dados';
import {
  ABILITIES, arcanumLevels, type AsiPick, asiBonus, asiSlots, blankSheet, cantripsAllowed, casting, casterEntries, type CharacterSheet,
  type ClassEntry, classLabel, combinedSlots, entryClass, finalAbilities, fixedSkills, fmt, grantedClassSpells, grantedSpells,
  isMulticlass, levelChoices, MAX_LEVEL, maxHp, maxSpellLevel, MC_PROFS, meetsPrereq, migrateSheet, mod, pactSlots, POINT_BUDGET, POINT_COST,
  prereqText, profBonus, racialBonus, racialSpells, raceOf, skillSources, spellAttack, spellDc, spellOptions, spellsAllowed, STANDARD_ARRAY,
  pruneSheet, totalLevel, WILDCARD_LABEL, wildcardOptions, XP_TABLE,
} from '../../game/dnd/ficha';
import type { SpellDef } from '../../game/dnd/tipos';
import {
  BG_FEATURES, DARK_GIFT, DARK_GIFTS, FEAR_SEEDS, GOTHIC_TRINKETS, HORROR_BONDS, HORROR_FLAWS, HORROR_IDEALS, HORROR_TRAITS, HORROR_TRINKETS, LINEAGE_ABILITIES,
} from '../../game/dnd/ravenloft';
import { FichaView } from './FichaView';
import { CharacterVisualSelect } from '../CharacterVisualSelect';
import { Progressao } from './Progressao';
import { BackBtn } from '../botoes';
import { FotoHud } from './FotoHud';
import { Glifo } from '../glifos';

// Criador de personagem (D&D 5e, Livro do Jogador 2014), em etapas. Aceita nível inicial
// acima do 1º (mesas em andamento) e multiclasse. Subir de nível durante o jogo é decisão do mestre.

type StepId = 'race' | 'class' | 'abilities' | 'background' | 'skills' | 'equipment' | 'spells' | 'details' | 'sheet';
const STEP_LABEL: Record<StepId, string> = {
  race: 'Raça', class: 'Classe e nível', abilities: 'Atributos', background: 'Antecedente', skills: 'Perícias e escolhas',
  equipment: 'Equipamento', spells: 'Magias', details: 'Detalhes', sheet: 'Ficha',
};
const pickOne = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
const dieOf = (n: number) => `d${n}`;
const ORD = ['1º', '2º', '3º', '4º', '5º', '6º', '7º', '8º', '9º'];

type Patch = (p: Partial<CharacterSheet>) => void;

const needsSubclass = (e: ClassEntry) => {
  const cl = DND_CLASS[e.classId];
  return !!cl && cl.subclassLevel <= e.level;
};

/** Tira da ficha tudo que pertence a uma classe (escolhas, magias, incrementos). */
function withoutClass(s: CharacterSheet, cid: string): Partial<CharacterSheet> {
  const drop = <T,>(rec: Record<string, T>) => Object.fromEntries(Object.entries(rec).filter(([k]) => k !== cid && !k.startsWith(cid + ':')));
  return {
    choices: drop(s.choices), asis: drop(s.asis), cantrips: drop(s.cantrips), spells: drop(s.spells),
    ...(cid === 'warlock' ? { arcanum: [] } : {}),
  };
}

/** Problemas que impedem salvar, por etapa. */
export function problems(s: CharacterSheet): Partial<Record<StepId, string[]>> {
  const out: Partial<Record<StepId, string[]>> = {};
  const add = (k: StepId, m: string) => (out[k] ??= []).push(m);
  const { race, sub } = raceOf(s);
  if (!race) add('race', 'Escolha uma raça.');
  if (race?.subraces?.length && !sub) add('race', `Escolha: ${race.subraceLabel ?? 'sub-raça'}.`);
  for (const e of s.classes) {
    const cl = DND_CLASS[e.classId];
    if (!cl) { add('class', 'Escolha uma classe.'); continue; }
    if (needsSubclass(e) && !e.subclass) add('class', `${cl.name}: escolha ${cl.subclassLabel}.`);
  }
  if (isMulticlass(s) && !s.mcFree) {
    for (const e of s.classes) if (!meetsPrereq(s, e.classId)) add('class', `Multiclasse: ${DND_CLASS[e.classId]?.name} exige ${prereqText(e.classId)}.`);
  }
  const choice = sub?.asiChoice ?? race?.asiChoice;
  if (choice && s.asiPicks.length < choice.count) add('abilities', `Escolha ${choice.count} atributo(s) para o bônus racial.`);
  if (choice?.flex && ABILITIES.some((a) => s.asiPicks.filter((x) => x === a).length > 2)) add('abilities', 'Bônus da linhagem: no máximo +2 num atributo.');
  if (s.darkGift && !DARK_GIFT[s.darkGift]) add('race', 'Dom Sombrio desconhecido.');
  if (s.method === 'pointbuy') {
    const spent = ABILITIES.reduce((t, a) => t + (POINT_COST[s.base[a]] ?? 99), 0);
    if (spent > POINT_BUDGET) add('abilities', 'Pontos gastos acima de 27.');
  }
  for (const sl of asiSlots(s)) {
    const p = s.asis[sl.key];
    const where = `Incremento (${DND_CLASS[sl.classId]?.name} ${sl.level}º)`;
    if (!p || (p.feat === undefined && (p.plus?.length ?? 0) < 2)) add('abilities', `${where}: escolha os atributos ou um talento.`);
    else if (p.feat !== undefined && !FEAT[p.feat]) add('abilities', `${where}: escolha o talento.`);
    else if (p.feat && (FEAT[p.feat]?.asi?.from.length ?? 0) > 1 && !p.featAbility) add('abilities', `${where}: escolha o atributo do talento.`);
  }
  if (!BACKGROUND[s.background]) add('background', 'Escolha um antecedente.');
  const need = skillSources(s).reduce((t, x) => t + x.count, 0);
  if (s.skills.length < need) add('skills', `Escolha ${need - s.skills.length} perícia(s).`);
  for (const ch of levelChoices(s)) {
    const got = ch.kind === 'expertise' ? 0 : s.choices[ch.key]?.length ?? 0;
    if (ch.kind !== 'expertise' && got < ch.count) add('skills', `${ch.label}: escolha ${ch.count - got}.`);
  }
  const expNeed = levelChoices(s).filter((c) => c.kind === 'expertise').reduce((t, c) => t + c.count, 0);
  if (s.expertise.length < expNeed) add('skills', `Especialização: escolha ${expNeed - s.expertise.length}.`);
  if (sub?.feat && !s.feat) add('skills', 'Escolha um talento.');
  for (const { e } of casterEntries(s)) {
    const name = isMulticlass(s) ? `${DND_CLASS[e.classId]?.name}: ` : '';
    const cN = cantripsAllowed(e), sN = spellsAllowed(s, e);
    const c = s.cantrips[e.classId]?.length ?? 0, sp = s.spells[e.classId]?.length ?? 0;
    if (c < cN) add('spells', `${name}escolha ${cN - c} truque(s).`);
    if (c > cN) add('spells', `${name}tire ${c - cN} truque(s).`);
    if (sp < sN) add('spells', `${name}escolha ${sN - sp} magia(s).`);
    if (sp > sN) add('spells', `${name}tire ${sp - sN} magia(s).`);
  }
  const arc = arcanumLevels(s);
  for (const lv of arc) if (!s.arcanum.some((id) => SPELL[id]?.level === lv)) add('spells', `Arcana Mística: escolha uma magia de ${lv}º nível.`);
  if (sub?.cantripChoiceFrom && !s.raceCantrip) add('spells', 'Escolha o truque racial.');
  if (!s.name.trim()) add('details', 'Dê um nome ao personagem.');
  return out;
}

export function CharacterCreator({ initial, onCancel, onSave }: {
  initial?: CharacterSheet;
  onCancel: () => void;
  onSave: (s: CharacterSheet) => void;
}) {
  const [s, setS] = useState<CharacterSheet>(() => (initial && migrateSheet(initial)) || blankSheet());
  const [step, setStep] = useState<StepId>('race');
  const patch: Patch = (p) => setS((old) => pruneSheet({ ...old, ...p }));

  const hasSpells = casterEntries(s).length > 0 || !!raceOf(s).sub?.cantripChoiceFrom;
  const steps: StepId[] = ['race', 'class', 'abilities', 'background', 'skills', 'equipment', ...(hasSpells ? ['spells' as const] : []), 'details', 'sheet'];
  const probs = useMemo(() => problems(s), [s]);
  const total = Object.values(probs).flat().length;
  const idx = steps.indexOf(step);

  return (
    <div className="creator">
      <div className="cr-head">
        <span className="gold serif">Criar personagem</span>
        <span className="dim small">Livro do Jogador · {classLabel(s)}</span>
        <span className="grow" />
        <button className="link" onClick={onCancel}>cancelar</button>
      </div>
      <div className="cr-main">
        <nav className="cr-steps">
          {steps.map((k, i) => (
            <button key={k} className={(k === step ? 'on ' : '') + (probs[k]?.length ? 'warn' : 'ok')} onClick={() => setStep(k)}>
              <span className="n">{i + 1}</span> {STEP_LABEL[k]}
              {k !== 'sheet' && <span className="st">{probs[k]?.length ? '!' : '✓'}</span>}
            </button>
          ))}
          <div className="cr-mini small">
            <MiniSummary s={s} />
          </div>
        </nav>
        <div className="cr-body">
          {probs[step]?.length ? <div className="cr-warn small">{probs[step]!.map((m) => <div key={m}>! {m}</div>)}</div> : null}
          {step === 'race' && <RaceStep s={s} patch={patch} />}
          {step === 'class' && <ClassStep s={s} patch={patch} />}
          {step === 'abilities' && <AbilityStep s={s} patch={patch} />}
          {step === 'background' && <BackgroundStep s={s} patch={patch} />}
          {step === 'skills' && <SkillStep s={s} patch={patch} />}
          {step === 'equipment' && <EquipStep s={s} patch={patch} />}
          {step === 'spells' && <SpellStep s={s} patch={patch} />}
          {step === 'details' && <DetailStep s={s} patch={patch} />}
          {step === 'sheet' && (
            <>
              <FichaView s={s} />
              {s.classes.map((e) => DND_CLASS[e.classId] && (
                <div key={e.classId}>
                  <h4 style={{ marginTop: 16 }}>Progressão do {DND_CLASS[e.classId].name} (1º ao 20º nível)</h4>
                  <Progressao cl={DND_CLASS[e.classId]} subclass={e.subclass} current={e.level} />
                </div>
              ))}
            </>
          )}
          <div className="cr-nav">
            <BackBtn disabled={idx <= 0} onClick={() => setStep(steps[idx - 1])} title="etapa anterior" />
            <span className="grow" />
            {step !== 'sheet'
              ? <button className="primary" onClick={() => setStep(steps[idx + 1])}>Avançar</button>
              : <button className="primary" disabled={total > 0} title={total ? 'Resolva as pendências marcadas com !' : ''} onClick={() => onSave({ ...s, name: s.name.trim() })}>
                  {total ? `${total} pendência(s)` : 'Salvar ficha'}
                </button>}
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniSummary({ s }: { s: CharacterSheet }) {
  const ab = finalAbilities(s);
  const { race, sub } = raceOf(s);
  return (
    <>
      <div className="gold">{s.name || 'Sem nome'}</div>
      <div>{race?.name}{sub && sub.id !== 'padrao' ? ` (${sub.name})` : ''}</div>
      <div>{classLabel(s)}</div>
      <div>Nível {s.level} · {BACKGROUND[s.background]?.name}</div>
      <div className="mini-ab">
        {ABILITIES.map((a) => <span key={a}>{ABILITY_NAME[a].slice(0, 3).toUpperCase()} <b>{ab[a]}</b> <span className="dim">{fmt(mod(ab[a]))}</span></span>)}
      </div>
      <div>PV <b>{maxHp(s)}</b></div>
    </>
  );
}

// ------------------------------------------------------------------ etapas

function Cards<T extends { id: string; name: string }>({ items, value, onPick, sub }: {
  items: T[]; value?: string; onPick: (id: string) => void; sub?: (t: T) => string;
}) {
  return (
    <div className="cr-cards">
      {items.map((t) => (
        <button key={t.id} className={value === t.id ? 'on' : ''} onClick={() => onPick(t.id)}>
          <b>{t.name}</b>
          {sub && <span className="dim small">{sub(t)}</span>}
        </button>
      ))}
    </div>
  );
}

const asiText = (asi: Partial<Record<Ability, number>>) =>
  Object.entries(asi).filter(([, v]) => v).map(([k, v]) => `${ABILITY_NAME[k].slice(0, 3)} ${fmt(v!)}`).join(', ');

function RaceStep({ s, patch }: { s: CharacterSheet; patch: Patch }) {
  const { race, sub } = raceOf(s);
  const pick = (id: string) => {
    const r = RACES.find((x) => x.id === id)!;
    const sr = r.subraces?.[0];
    patch({ race: id, subrace: sr?.id, asiPicks: [], skills: [], raceCantrip: undefined, feat: undefined, look: { ...s.look, skin: r.look.skins[0], hair: r.look.hairs[0] }, languages: [...r.languages] });
  };
  return (
    <div>
      <h4>Escolha a raça</h4>
      <Cards items={RACES} value={s.race} onPick={pick} sub={(r) => asiText(r.asi) || (r.asiChoice ? 'bônus à escolha' : '')} />
      {race && (
        <div className="cr-detail">
          <div className="serif gold big">{race.name}</div>
          <div className="small">{race.desc}</div>
          <div className="chips small">
            <span>Tamanho: {race.lineage && sub ? sub.name : race.size}</span>
            {race.creatureType && <span>Tipo: {race.creatureType}</span>}
            {race.resist?.length ? <span>Resistência: {race.resist.join(', ')}</span> : null}
            {race.source && <span className="dim">{race.source}</span>}
            <span>Deslocamento: {(sub?.speed ?? race.speed) / 5 * 1.5} m</span>
            {(sub?.darkvision ?? race.darkvision) > 0 && <span>Visão no escuro: {(sub?.darkvision ?? race.darkvision) / 5 * 1.5} m</span>}
            {asiText(race.asi) && !sub?.replacesBaseAsi && <span>{asiText(race.asi)}</span>}
            {race.asiChoice && <span>+{race.asiChoice.amount} em {race.asiChoice.count} atributos à escolha</span>}
            <span>Idiomas: {race.languages.join(', ')}{race.extraLanguages ? ` + ${race.extraLanguages}` : ''}</span>
          </div>
          <TraitList traits={race.traits} />
          {race.freeSpells?.length ? (
            <div className="row small" style={{ marginTop: 6 }}>
              <span>Atributo de conjuração da linhagem:</span>
              {LINEAGE_ABILITIES.map((a) => <button key={a} className={(s.lineageAbility ?? 'cha') === a ? 'on' : ''} onClick={() => patch({ lineageAbility: a })}>{ABILITY_NAME[a]}</button>)}
            </div>
          ) : null}
          {race.subraces && race.subraces.length > 0 && (
            <>
              <h4 style={{ marginTop: 10 }}>{race.subraceLabel ?? 'Sub-raça'}</h4>
              <Cards items={race.subraces} value={s.subrace} onPick={(id) => patch({ subrace: id, asiPicks: [], skills: [], raceCantrip: undefined, feat: undefined })}
                sub={(x) => asiText(x.asi) || (x.asiChoice ? `+1 em ${x.asiChoice.count} à escolha` : x.breath ? `${x.breath.damageType}, ${x.breath.area}` : '')} />
              {sub && (
                <div className="cr-detail">
                  {sub.desc && <div className="small">{sub.desc}</div>}
                  <TraitList traits={sub.traits} />
                </div>
              )}
            </>
          )}
        </div>
      )}
      <DarkGiftPicker s={s} patch={patch} />
    </div>
  );
}

/** Dom Sombrio (Ravenloft): opcional, qualquer raça. Na nossa mesa, no máximo 4 personagens e sem Toque da Morte. */
function DarkGiftPicker({ s, patch }: { s: CharacterSheet; patch: Patch }) {
  const gift = s.darkGift ? DARK_GIFT[s.darkGift] : undefined;
  const flavor = s.flavor ?? {};
  const setFlavor = (k: string, v: string | undefined) => {
    const f = { ...flavor };
    if (v === undefined) delete f[k]; else f[k] = v;
    patch({ flavor: f });
  };
  const pick = (id?: string) => {
    const f = { ...flavor };
    for (const g of DARK_GIFTS) { delete f[g.flavor.label]; if (g.extra) delete f[g.extra.label]; }
    patch({ darkGift: id, giftAbility: id ? s.giftAbility ?? 'cha' : undefined, flavor: f, skills: [] });
  };
  const usesAbility = !!(gift?.cantrips?.length || gift?.freeSpells?.length);
  return (
    <div style={{ marginTop: 14 }}>
      <h4>Dom Sombrio (opcional)</h4>
      <div className="hint">
        Uma marca das trevas, de qualquer raça. Regra da mesa: no máximo 4 personagens com Dom Sombrio, e o Toque da Morte é banido (o mestre pode liberar nas regras da sala).
        Escolher ou trocar o dom limpa as perícias já marcadas.
      </div>
      <div className="row">
        <button className={!gift ? 'on' : ''} onClick={() => pick(undefined)}>Nenhum</button>
        {DARK_GIFTS.map((g) => (
          <button key={g.id} className={s.darkGift === g.id ? 'on' : ''} title={g.en} onClick={() => pick(g.id)}>
            {g.name}{g.id === 'touch_of_death' ? ' (banido)' : ''}
          </button>
        ))}
      </div>
      {gift && (
        <div className="cr-detail">
          <div className="serif gold big">{gift.name} <span className="small dim">({gift.en})</span></div>
          <div className="small">{gift.desc}</div>
          {gift.id === 'touch_of_death' && <div className="small" style={{ color: 'var(--blood, #c33)' }}>Banido na nossa mesa: só funciona se o mestre desligar a regra.</div>}
          <TraitList traits={gift.traits} />
          {usesAbility && (
            <div className="row small" style={{ marginTop: 6 }}>
              <span>Atributo de conjuração do dom:</span>
              {LINEAGE_ABILITIES.map((a) => <button key={a} className={(s.giftAbility ?? 'cha') === a ? 'on' : ''} onClick={() => patch({ giftAbility: a })}>{ABILITY_NAME[a]}</button>)}
            </div>
          )}
          {[gift.flavor, gift.extra].filter(Boolean).map((t) => (
            <RollTable key={t!.label} label={t!.label} entries={t!.entries} value={flavor[t!.label]} onChange={(v) => setFlavor(t!.label, v)} />
          ))}
          {gift.nat1 && (
            <div className="small dim" style={{ marginTop: 4 }}>
              <b>{gift.nat1.label}</b> (rolado pelo jogo quando sai 1 natural): {gift.nat1.entries.map((e, i) => `${i + 1}. ${e.t}`).join(' · ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Tabela de sabor: rolar ou escolher uma linha. */
function RollTable({ label, entries, value, onChange }: { label: string; entries: string[]; value?: string; onChange: (v: string | undefined) => void }) {
  return (
    <div style={{ marginTop: 6 }}>
      <div className="row small">
        <b className="gold">{label}</b>
        <button onClick={() => onChange(pickOne(entries))}><Glifo id="dados" /> Rolar {dieOf(entries.length)}</button>
        {value && <button onClick={() => onChange(undefined)}>✕</button>}
      </div>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} style={{ maxWidth: '100%' }}>
        <option value="">— escolher —</option>
        {entries.map((t, i) => <option key={i} value={t}>{i + 1}. {t}</option>)}
      </select>
    </div>
  );
}

function TraitList({ traits }: { traits: { name: string; desc: string }[] }) {
  return (
    <div className="cr-traits">
      {traits.map((t, i) => <div key={i} className="small"><b className="gold">{t.name}.</b> {t.desc}</div>)}
    </div>
  );
}

function ClassStep({ s, patch }: { s: CharacterSheet; patch: Patch }) {
  const total = totalLevel(s);
  const setClasses = (classes: ClassEntry[], extra: Partial<CharacterSheet> = {}) =>
    patch({ classes, xp: XP_TABLE[Math.min(MAX_LEVEL, classes.reduce((t, c) => t + c.level, 0)) - 1], ...extra });
  const setEntry = (i: number, p: Partial<ClassEntry>) => setClasses(s.classes.map((e, j) => (j === i ? { ...e, ...p } : e)));

  const pickPrimary = (id: string) => {
    const old = s.classes[0];
    if (old?.classId === id) return;
    const c = DND_CLASS[id];
    // atributos sugeridos no arranjo padrão
    const base = { ...s.base };
    if (s.method === 'standard') c.suggested.forEach((a, i) => (base[a] = STANDARD_ARRAY[i]));
    const rest = s.classes.slice(1).filter((e) => e.classId !== id);
    const cleared = { ...s, ...withoutClass(s, old.classId) } as CharacterSheet;
    setClasses([{ classId: id, level: Math.min(old.level, MAX_LEVEL - totalLevel({ classes: rest })) || 1 }, ...rest], {
      ...withoutClass(cleared, id), skills: [], expertise: [], equipPicks: [], wildcards: {}, base,
    });
  };
  const addClass = (id: string) => id && total < MAX_LEVEL && setClasses([...s.classes, { classId: id, level: 1 }]);
  const removeClass = (i: number) => {
    const cid = s.classes[i].classId;
    setClasses(s.classes.filter((_, j) => j !== i), { ...withoutClass(s, cid), skills: [], expertise: [] });
  };
  const others = DND_CLASSES.filter((c) => !s.classes.some((e) => e.classId === c.id));

  return (
    <div>
      <h4>Nível do personagem: {total}</h4>
      <div className="hint">
        Escolha o nível com que o personagem entra na mesa (por exemplo, 3º para um grupo que já está no 3º nível).
        Depois disso, quem decide quando o grupo sobe de nível é o mestre, no fim da sessão.
        XP: {XP_TABLE[total - 1].toLocaleString('pt-BR')} · proficiência +{profBonus(total)}
      </div>

      <h4 style={{ marginTop: 10 }}>Classe inicial</h4>
      <div className="hint">Ela define os testes de resistência, as proficiências completas e o equipamento inicial.</div>
      <Cards items={DND_CLASSES} value={s.classes[0]?.classId} onPick={pickPrimary} sub={(c) => `d${c.hitDie} · ${c.primary.map((a) => ABILITY_NAME[a]).join('/')}`} />

      {s.classes.map((e, i) => (
        <ClassEntryCard key={e.classId} s={s} e={e} index={i} total={total}
          onLevel={(level) => setEntry(i, { level, subclass: DND_CLASS[e.classId]?.subclassLevel <= level ? e.subclass : undefined })}
          onSubclass={(subclass) => setEntry(i, { subclass })}
          onRemove={i > 0 ? () => removeClass(i) : undefined} />
      ))}

      <div className="cr-detail">
        <h4>Multiclasse</h4>
        <div className="hint">
          Cada nível pode ir para outra classe. Para entrar numa classe nova (e para sair da atual) é preciso 13 nos atributos dela.
          A classe nova dá só parte das proficiências; os espaços de magia somam pela tabela de multiclasse.
        </div>
        <div className="row">
          <select value="" disabled={total >= MAX_LEVEL} onChange={(ev) => addClass(ev.target.value)}>
            <option value="">{total >= MAX_LEVEL ? 'nível 20 alcançado' : '+ adicionar classe'}</option>
            {others.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({prereqText(c.id)}){!s.mcFree && !meetsPrereq(s, c.id) ? ' (sem o requisito)' : ''}
              </option>
            ))}
          </select>
          <label className="small check">
            <input type="checkbox" checked={!!s.mcFree} onChange={(ev) => patch({ mcFree: ev.target.checked })} /> ignorar pré-requisitos (regra da casa)
          </label>
        </div>
      </div>
    </div>
  );
}

function ClassEntryCard({ s, e, index, total, onLevel, onSubclass, onRemove }: {
  s: CharacterSheet; e: ClassEntry; index: number; total: number;
  onLevel: (n: number) => void; onSubclass: (id: string) => void; onRemove?: () => void;
}) {
  const [showProg, setShowProg] = useState(false);
  const { cl, sub } = entryClass(e);
  if (!cl) return null;
  const mc = MC_PROFS[e.classId];
  const ok = !isMulticlass(s) || s.mcFree || meetsPrereq(s, e.classId);
  return (
    <div className="cr-detail cr-class">
      <div className="cr-class-head">
        <span className="serif gold big">{cl.name}</span>
        <span className="dim small">{index === 0 ? 'classe inicial' : 'multiclasse'}</span>
        <span className="grow" />
        <span className="pb">
          <button disabled={e.level <= 1} onClick={() => onLevel(e.level - 1)}>−</button>
          <b>{e.level}º</b>
          <button disabled={total >= MAX_LEVEL} onClick={() => onLevel(e.level + 1)}>+</button>
        </span>
        {onRemove && <button className="link" onClick={onRemove}>remover</button>}
      </div>
      {index === 0 && <div className="small">{cl.desc}</div>}
      <div className="chips small">
        <span>Dado de vida: d{cl.hitDie}</span>
        {index === 0 ? (
          <>
            <span>Resistência: {cl.saves.map((a) => ABILITY_NAME[a]).join(', ')}</span>
            <span>Armaduras: {cl.armor.join(', ') || 'nenhuma'}</span>
            <span>Armas: {cl.weapons.join(', ')}</span>
            {cl.tools.length > 0 && <span>Ferramentas: {cl.tools.join(', ')}</span>}
            <span>Perícias: {cl.skillChoice.count} {cl.skillChoice.from === 'any' ? 'quaisquer' : `entre ${cl.skillChoice.from.map((k) => SKILL_LABEL[k]).join(', ')}`}</span>
          </>
        ) : (
          <span>Ganha: {[...(mc?.armor ?? []), ...(mc?.weapons ?? []), ...(mc?.tools ?? []), ...(mc?.skill ? [`${mc.skill} perícia${mc.skillAny ? ' qualquer' : ' da classe'}`] : [])].join(', ') || 'nenhuma proficiência'}</span>
        )}
        {isMulticlass(s) && <span className={ok ? '' : 'bad'}>Requisito: {prereqText(e.classId)}</span>}
        {casting(e) && <span>Conjura com {ABILITY_NAME[casting(e)!.ability]}</span>}
      </div>
      <h4 style={{ marginTop: 8 }}>Até o {e.level}º nível de {cl.name}</h4>
      <TraitList traits={cl.features.filter((f) => f.level <= e.level && f.kind !== 'asi').map((f) => ({ ...f, name: `${f.level}º · ${f.name}` }))} />
      {needsSubclass(e) ? (
        <>
          <h4 style={{ marginTop: 10 }}>{cl.subclassLabel}</h4>
          <Cards items={cl.subclasses} value={e.subclass} onPick={onSubclass} />
          {sub && (
            <div className="cr-detail">
              <div className="small">{sub.desc}</div>
              <TraitList traits={sub.features.filter((f) => f.level <= e.level).map((f) => ({ ...f, name: `${f.level}º · ${f.name}` }))} />
              {sub.bonusSpells && <div className="small dim">Magias extras: {sub.bonusSpells.map((b) => `${b.level}º: ${b.spells.map((id) => SPELL[id]?.name ?? id).join(', ')}`).join(' · ')}</div>}
            </div>
          )}
        </>
      ) : <div className="small dim" style={{ marginTop: 6 }}>{cl.subclassLabel} é escolhido(a) no {cl.subclassLevel}º nível de {cl.name}.</div>}
      <button style={{ marginTop: 10 }} onClick={() => setShowProg(!showProg)}>{showProg ? 'esconder' : 'ver'} progressão do 1º ao 20º nível</button>
      {showProg && <Progressao cl={cl} subclass={e.subclass} current={e.level} />}
    </div>
  );
}

function AbilityStep({ s, patch }: { s: CharacterSheet; patch: Patch }) {
  const [rolls, setRolls] = useState<{ total: number; dice: number[] }[]>([]);
  const bonus = racialBonus(s);
  const lvBonus = asiBonus(s);
  const fin = finalAbilities(s);
  const { race, sub } = raceOf(s);
  const choice = sub?.asiChoice ?? race?.asiChoice;
  const cl = DND_CLASS[s.classes[0]?.classId];
  const prim = new Set(s.classes.flatMap((e) => DND_CLASS[e.classId]?.primary ?? []));
  const spent = ABILITIES.reduce((t, a) => t + (POINT_COST[s.base[a]] ?? 0), 0);
  const hasAsi = asiSlots(s).length > 0;

  const setMethod = (m: CharacterSheet['method']) => {
    const base = { ...s.base };
    if (m === 'pointbuy') ABILITIES.forEach((a) => (base[a] = 8));
    if (m === 'standard' && cl) cl.suggested.forEach((a, i) => (base[a] = STANDARD_ARRAY[i]));
    patch({ method: m, base });
  };
  const roll = () => {
    const r = Array.from({ length: 6 }, () => {
      const d = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)).sort((a, b) => b - a);
      return { total: d[0] + d[1] + d[2], dice: d };
    });
    setRolls(r);
    const sorted = [...r].sort((a, b) => b.total - a.total);
    const base = { ...s.base };
    (cl?.suggested ?? ABILITIES).forEach((a, i) => (base[a] = sorted[i].total));
    patch({ base });
  };
  // valores disponíveis para atribuir (arranjo padrão ou rolagens)
  const pool = s.method === 'standard' ? STANDARD_ARRAY : rolls.map((r) => r.total);
  const assign = (a: Ability, v: number) => {
    // troca com quem tinha esse valor
    const base = { ...s.base };
    const other = ABILITIES.find((x) => x !== a && base[x] === v);
    if (other) base[other] = base[a];
    base[a] = v;
    patch({ base });
  };

  return (
    <div>
      <h4>Valores de habilidade</h4>
      <div className="row">
        <button className={s.method === 'standard' ? 'on' : ''} onClick={() => setMethod('standard')}>Arranjo padrão</button>
        <button className={s.method === 'pointbuy' ? 'on' : ''} onClick={() => setMethod('pointbuy')}>Compra de pontos</button>
        <button className={s.method === 'roll' ? 'on' : ''} onClick={() => setMethod('roll')}>Rolar 4d6</button>
      </div>
      <div className="hint">
        {s.method === 'standard' && 'Distribua 15, 14, 13, 12, 10 e 8. Já sugerimos a ordem ideal para a classe; troque à vontade.'}
        {s.method === 'pointbuy' && `27 pontos; cada valor vai de 8 a 15. Gastos: ${spent} / ${POINT_BUDGET}.`}
        {s.method === 'roll' && 'Role 4d6 seis vezes e descarte o menor dado de cada. Depois distribua os resultados.'}
      </div>
      {s.method === 'roll' && (
        <div className="row">
          <button onClick={roll}><Glifo id="dados" /> rolar {rolls.length ? 'de novo' : ''}</button>
          {rolls.map((r, i) => <span key={i} className="small">[{r.dice.map((d, j) => (j === 3 ? <s key={j} className="dim">{d}</s> : <span key={j}>{d} </span>))}] = <b>{r.total}</b></span>)}
        </div>
      )}
      <table className="cr-ab">
        <thead><tr><th>Atributo</th><th>Base</th><th>Raça</th>{hasAsi && <th>Níveis</th>}<th>Total</th><th>Mod.</th></tr></thead>
        <tbody>
          {ABILITIES.map((a) => (
            <tr key={a} className={prim.has(a) ? 'prim' : ''}>
              <td>{ABILITY_NAME[a]}{prim.has(a) && <span className="gold" title="Atributo principal de uma das classes"> ★</span>}</td>
              <td>
                {s.method === 'pointbuy' ? (
                  <span className="pb">
                    <button disabled={s.base[a] <= 8} onClick={() => patch({ base: { ...s.base, [a]: s.base[a] - 1 } })}>−</button>
                    <b>{s.base[a]}</b>
                    <button disabled={s.base[a] >= 15 || spent - POINT_COST[s.base[a]] + POINT_COST[s.base[a] + 1] > POINT_BUDGET}
                      onClick={() => patch({ base: { ...s.base, [a]: s.base[a] + 1 } })}>+</button>
                  </span>
                ) : (
                  <select value={s.base[a]} onChange={(e) => assign(a, +e.target.value)} disabled={s.method === 'roll' && !rolls.length}>
                    {[...new Set([...pool, s.base[a]])].sort((x, y) => y - x).map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                )}
              </td>
              <td className="gold">{bonus[a] ? fmt(bonus[a]) : ''}</td>
              {hasAsi && <td className="gold">{lvBonus[a] ? fmt(lvBonus[a]) : ''}</td>}
              <td><b>{fin[a]}</b></td>
              <td>{fmt(mod(fin[a]))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {choice && (
        <>
          <h4 style={{ marginTop: 10 }}>{choice.flex ? 'Bônus da linhagem: +2 e +1, ou +1 em três' : `Bônus racial à escolha: +${choice.amount} em ${choice.count}`}</h4>
          {choice.flex ? <FlexAsi s={s} patch={patch} /> : <div className="row">
            {ABILITIES.filter((a) => !choice.exclude?.includes(a)).map((a) => {
              const on = s.asiPicks.includes(a);
              return (
                <button key={a} className={on ? 'on' : ''} onClick={() => patch({ asiPicks: on ? s.asiPicks.filter((x) => x !== a) : [...s.asiPicks, a].slice(-choice.count) })}>
                  {ABILITY_NAME[a]}
                </button>
              );
            })}
          </div>}
        </>
      )}
      <AsiPicker s={s} patch={patch} />
    </div>
  );
}

/** Linhagens (Ravenloft): +2 num atributo e +1 noutro, ou +1 em três diferentes. Guarda como [a, a, b] ou [a, b, c]. */
function FlexAsi({ s, patch }: { s: CharacterSheet; patch: Patch }) {
  const dup = s.asiPicks.find((a, i) => s.asiPicks.indexOf(a) !== i);
  const [mode, setMode] = useState<'21' | '111'>(dup || !s.asiPicks.length ? '21' : '111');
  const two = dup ?? '', one = dup ? s.asiPicks.find((a) => a !== dup) ?? '' : '';
  const set21 = (p2: string, p1: string) => patch({ asiPicks: [p2, p2, p1].filter(Boolean) as Ability[] });
  return (
    <div>
      <div className="row">
        <button className={mode === '21' ? 'on' : ''} onClick={() => { setMode('21'); patch({ asiPicks: [] }); }}>+2 / +1</button>
        <button className={mode === '111' ? 'on' : ''} onClick={() => { setMode('111'); patch({ asiPicks: [] }); }}>+1 / +1 / +1</button>
      </div>
      {mode === '21' ? (
        <div className="row">
          <label className="small">+2 em</label>
          <select value={two} onChange={(e) => set21(e.target.value, one === e.target.value ? '' : one)}>
            <option value="">—</option>
            {ABILITIES.map((a) => <option key={a} value={a}>{ABILITY_NAME[a]}</option>)}
          </select>
          <label className="small">+1 em</label>
          <select value={one} disabled={!two} onChange={(e) => set21(two, e.target.value)}>
            <option value="">—</option>
            {ABILITIES.filter((a) => a !== two).map((a) => <option key={a} value={a}>{ABILITY_NAME[a]}</option>)}
          </select>
        </div>
      ) : (
        <div className="row">
          {ABILITIES.map((a) => {
            const on = s.asiPicks.includes(a);
            return <button key={a} className={on ? 'on' : ''} onClick={() => patch({ asiPicks: on ? s.asiPicks.filter((x) => x !== a) : [...s.asiPicks, a].slice(-3) })}>{ABILITY_NAME[a]}</button>;
          })}
        </div>
      )}
    </div>
  );
}

/** Um Incremento no Valor de Habilidade por linha: +1/+1 (ou +2 no mesmo) ou um talento. */
function AsiPicker({ s, patch }: { s: CharacterSheet; patch: Patch }) {
  const slots = asiSlots(s);
  if (!slots.length) return null;
  const set = (key: string, p: AsiPick) => patch({ asis: { ...s.asis, [key]: p } });
  const fin = finalAbilities(s);
  return (
    <>
      <h4 style={{ marginTop: 12 }}>Incrementos no Valor de Habilidade ({slots.length})</h4>
      <div className="hint">Em cada um: +1 em dois atributos (escolha o mesmo duas vezes para +2) ou troque por um talento. Nenhum atributo passa de 20.</div>
      {slots.map((sl) => {
        const p = s.asis[sl.key] ?? { plus: [] };
        const isFeat = p.feat !== undefined;
        const feat = p.feat ? FEAT[p.feat] : undefined;
        const plus = p.plus ?? [];
        const setPlus = (i: number, a: string) => {
          const n = [...plus];
          n[i] = a as Ability;
          set(sl.key, { plus: n.filter(Boolean) });
        };
        return (
          <div key={sl.key} className="cr-asi">
            <span className="gold">{DND_CLASS[sl.classId]?.name} {sl.level}º</span>
            <button className={!isFeat ? 'on' : ''} onClick={() => set(sl.key, { plus: [] })}>atributos</button>
            <button className={isFeat ? 'on' : ''} onClick={() => set(sl.key, { feat: '' })}>talento</button>
            {!isFeat ? (
              <>
                {[0, 1].map((i) => (
                  <select key={i} value={plus[i] ?? ''} onChange={(ev) => setPlus(i, ev.target.value)} disabled={i === 1 && !plus[0]}>
                    <option value="">+1 em…</option>
                    {ABILITIES.map((a) => <option key={a} value={a} disabled={fin[a] >= 20 && !plus.includes(a)}>{ABILITY_NAME[a]} ({fin[a]})</option>)}
                  </select>
                ))}
              </>
            ) : (
              <>
                <select value={p.feat ?? ''} onChange={(ev) => { const f = FEAT[ev.target.value]; set(sl.key, { feat: ev.target.value, featAbility: f?.asi?.from[0] }); }}>
                  <option value="">— escolha o talento —</option>
                  {FEATS.map((f) => <option key={f.id} value={f.id}>{f.name}{f.prereq ? ` (requer ${f.prereq})` : ''}</option>)}
                </select>
                {feat?.asi && feat.asi.from.length > 1 && feat.asi.from.map((a) => (
                  <button key={a} className={p.featAbility === a ? 'on' : ''} onClick={() => set(sl.key, { ...p, featAbility: a })}>+{feat.asi!.amount} {ABILITY_NAME[a].slice(0, 3)}</button>
                ))}
              </>
            )}
            {feat && <div className="small dim cr-asi-desc">{feat.desc}</div>}
          </div>
        );
      })}
    </>
  );
}

function BackgroundStep({ s, patch }: { s: CharacterSheet; patch: Patch }) {
  const bg = BACKGROUND[s.background];
  return (
    <div>
      <h4>Escolha o antecedente</h4>
      <Cards items={BACKGROUNDS} value={s.background}
        onPick={(id) => patch({ background: id, skills: BACKGROUND[id].skillChoice || BACKGROUND[s.background]?.skillChoice ? [] : s.skills.filter((k) => !BACKGROUND[id].skills.includes(k)) })}
        sub={(b) => [b.skills.map((k) => SKILL_LABEL[k]).join(', '), b.skillChoice ? `${b.skillChoice.count} à escolha` : '', b.source ?? ''].filter(Boolean).join(' · ')} />
      {bg && (
        <div className="cr-detail">
          <div className="serif gold big">{bg.name}</div>
          <div className="small">{bg.desc}</div>
          <div className="chips small">
            {bg.skills.length > 0 && <span>Perícias: {bg.skills.map((k) => SKILL_LABEL[k]).join(', ')}</span>}
            {bg.skillChoice && <span>Perícias: {bg.skillChoice.count} entre {bg.skillChoice.from.map((k) => SKILL_LABEL[k]).join(', ')}</span>}
            {bg.tools.length > 0 && <span>Ferramentas: {bg.tools.join(', ')}</span>}
            {bg.languages > 0 && <span>Idiomas: +{bg.languages}{bg.languageNote ? ` (${bg.languageNote})` : ''}</span>}
            <span>{bg.gold} po</span>
          </div>
          {(() => {
            const f = BG_FEATURES.find((x) => x.name === s.bgFeature) ?? bg.feature;
            return <div className="small"><b className="gold">{f.name}.</b> {f.desc}</div>;
          })()}
          <div className="row small" style={{ marginTop: 4 }}>
            <span>Característica:</span>
            <select value={s.bgFeature ?? ''} onChange={(e) => patch({ bgFeature: e.target.value || undefined })}>
              <option value="">{bg.feature.name} (do antecedente)</option>
              {BG_FEATURES.map((f) => <option key={f.name} value={f.name}>{f.name} (Ravenloft)</option>)}
            </select>
          </div>
          {bg.table && (
            <RollTable label={bg.table.label} entries={bg.table.entries} value={s.flavor?.[bg.table.label]}
              onChange={(v) => { const f = { ...(s.flavor ?? {}) }; if (v) f[bg.table!.label] = v; else delete f[bg.table!.label]; patch({ flavor: f }); }} />
          )}
          <div className="small dim" style={{ marginTop: 4 }}>Equipamento: {bg.equipment.map(([id, q]) => `${ITEMS[id]?.name ?? id}${q > 1 ? ` ×${q}` : ''}`).join(', ')}</div>
        </div>
      )}
    </div>
  );
}

function SkillStep({ s, patch }: { s: CharacterSheet; patch: Patch }) {
  const { race, sub } = raceOf(s);
  const fixed = fixedSkills(s);
  const sources = skillSources(s);
  const need = sources.reduce((t, x) => t + x.count, 0);
  const allowed = new Set<Skill>(sources.flatMap((x) => x.from));
  const toggle = (k: Skill) => {
    if (s.skills.includes(k)) patch({ skills: s.skills.filter((x) => x !== k), expertise: s.expertise.filter((x) => x !== k) });
    else if (s.skills.length < need) patch({ skills: [...s.skills, k] });
  };
  const choices = levelChoices(s);
  const expNeed = choices.filter((c) => c.kind === 'expertise').reduce((t, c) => t + c.count, 0);
  const prof = [...new Set([...fixed, ...s.skills])];
  const extraLang = (race?.extraLanguages ?? 0) + (sub?.extraLanguages ?? 0) + (BACKGROUND[s.background]?.languages ?? 0) + (s.darkGift ? DARK_GIFT[s.darkGift]?.extraLanguages ?? 0 : 0);
  const baseLang = race?.languages ?? ['Comum'];
  const chosenLang = s.languages.filter((l) => !baseLang.includes(l));
  const feat = FEATS.find((f) => f.id === s.feat);
  const multi = isMulticlass(s);

  return (
    <div>
      <h4>Perícias ({s.skills.length}/{need})</h4>
      <div className="hint">
        {sources.map((x) => `${x.label}: ${x.count}${x.from.length >= 18 ? ' quaisquer' : ''}`).join(' · ')}. As do antecedente e da raça já vêm marcadas.
      </div>
      <div className="cr-skills">
        {(Object.keys(SKILL_LABEL) as Skill[]).map((k) => {
          const isFixed = fixed.includes(k), on = s.skills.includes(k);
          return (
            <button key={k} className={(on || isFixed ? 'on' : '') + (isFixed ? ' fixed' : '')} disabled={isFixed || (!on && !allowed.has(k))}
              onClick={() => toggle(k)} title={isFixed ? 'Já vem do antecedente ou da raça' : ''}>
              {isFixed ? '◆' : on ? '◆' : '◇'} {SKILL_LABEL[k]}
            </button>
          );
        })}
      </div>

      {expNeed > 0 && (
        <>
          <h4 style={{ marginTop: 10 }}>Especialização ({s.expertise.length}/{expNeed})</h4>
          <div className="hint">Dobra o bônus de proficiência em perícias que você já domina.</div>
          <div className="cr-skills">
            {prof.map((k) => {
              const on = s.expertise.includes(k);
              return <button key={k} className={on ? 'on' : ''} onClick={() => patch({ expertise: on ? s.expertise.filter((x) => x !== k) : [...s.expertise, k].slice(-expNeed) })}>{on ? '◈' : '◇'} {SKILL_LABEL[k]}</button>;
            })}
          </div>
        </>
      )}

      {choices.filter((c) => c.kind !== 'expertise').map((ch) => {
        const got = s.choices[ch.key] ?? [];
        return (
          <div key={ch.key}>
            <h4 style={{ marginTop: 10 }}>{ch.label}{multi && DND_CLASS[ch.classId] ? ` · ${DND_CLASS[ch.classId].name}` : ''} ({got.length}/{ch.count})</h4>
            <div className="cr-opts">
              {ch.options.map((o) => {
                const on = got.includes(o.name);
                return (
                  <button key={o.name} className={on ? 'on' : ''} onClick={() => patch({ choices: { ...s.choices, [ch.key]: on ? got.filter((x) => x !== o.name) : [...got, o.name].slice(-ch.count) } })}>
                    <b>{o.name}</b><span className="small dim">{o.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {sub?.feat && (
        <>
          <h4 style={{ marginTop: 10 }}>Talento</h4>
          <select value={s.feat ?? ''} onChange={(e) => { const f = FEATS.find((x) => x.id === e.target.value); patch({ feat: e.target.value || undefined, featAbility: f?.asi?.from[0] }); }}>
            <option value="">— escolha —</option>
            {FEATS.map((f) => <option key={f.id} value={f.id}>{f.name}{f.prereq ? ` (requer ${f.prereq})` : ''}</option>)}
          </select>
          {feat && <div className="small" style={{ marginTop: 4 }}>{feat.desc}</div>}
          {feat?.asi && feat.asi.from.length > 1 && (
            <div className="row">
              {feat.asi.from.map((a) => <button key={a} className={s.featAbility === a ? 'on' : ''} onClick={() => patch({ featAbility: a })}>+{feat.asi!.amount} {ABILITY_NAME[a]}</button>)}
            </div>
          )}
        </>
      )}

      <h4 style={{ marginTop: 10 }}>Idiomas</h4>
      <div className="small">{baseLang.join(', ')}{extraLang > 0 ? ` + escolha ${extraLang}:` : ''}</div>
      {BACKGROUND[s.background]?.languageNote && <div className="hint">Antecedente: {BACKGROUND[s.background].languageNote}.</div>}
      {extraLang > 0 && (
        <div className="row">
          {LANGUAGES.filter((l) => !baseLang.includes(l)).map((l) => {
            const on = chosenLang.includes(l);
            return <button key={l} className={on ? 'on' : ''} onClick={() => patch({ languages: [...baseLang, ...(on ? chosenLang.filter((x) => x !== l) : [...chosenLang, l].slice(-extraLang))] })}>{l}</button>;
          })}
        </div>
      )}
    </div>
  );
}

function EquipStep({ s, patch }: { s: CharacterSheet; patch: Patch }) {
  const cl = DND_CLASS[s.classes[0]?.classId];
  if (!cl) return null;
  const name = (id: string, q: number) => `${WILDCARD_LABEL[id] ? `(${WILDCARD_LABEL[id]})` : ITEMS[id]?.name ?? id}${q > 1 ? ` ×${q}` : ''}`;
  return (
    <div>
      <h4>Equipamento inicial ({cl.name})</h4>
      {s.level > 1 && (
        <div className="hint">
          Acima do 1º nível, o equipamento extra (ouro, itens mágicos) fica a critério do mestre. Aqui entra o equipamento normal da classe inicial.
        </div>
      )}
      {cl.equipment.length > 0 && <div className="small">Você recebe: {cl.equipment.map(([id, q]) => name(id, q)).join(', ')}</div>}
      {cl.equipmentChoices.map((ch, ci) => {
        const pickIdx = s.equipPicks[ci] ?? 0;
        return (
          <div key={ci} className="cr-equip">
            {ch.options.map((o, oi) => (
              <div key={oi} className={'eq-opt' + (pickIdx === oi ? ' on' : '')} onClick={() => { const p = [...s.equipPicks]; p[ci] = oi; patch({ equipPicks: p }); }}>
                <span className="radio">{pickIdx === oi ? '◉' : '○'}</span>
                <span>
                  {o.label && <b>{o.label}: </b>}
                  {o.items.map(([id, q], ii) => (
                    <span key={ii}>
                      {ii > 0 && ' + '}
                      {WILDCARD_LABEL[id] && pickIdx === oi ? (
                        <select value={s.wildcards[`${ci}:${oi}:${ii}`] ?? wildcardOptions(id)[0]} onClick={(e) => e.stopPropagation()}
                          onChange={(e) => patch({ wildcards: { ...s.wildcards, [`${ci}:${oi}:${ii}`]: e.target.value } })}>
                          {wildcardOptions(id).map((w) => <option key={w} value={w}>{ITEMS[w].name}</option>)}
                        </select>
                      ) : name(id, q)}
                      {WILDCARD_LABEL[id] && q > 1 ? ` ×${q}` : ''}
                    </span>
                  ))}
                </span>
              </div>
            ))}
          </div>
        );
      })}
      <div className="small dim" style={{ marginTop: 8 }}>
        Do antecedente: {(BACKGROUND[s.background]?.equipment ?? []).map(([id, q]) => name(id, q)).join(', ')} · {BACKGROUND[s.background]?.gold ?? 0} po
      </div>
    </div>
  );
}

function SpellStep({ s, patch }: { s: CharacterSheet; patch: Patch }) {
  const { sub } = raceOf(s);
  const casters = casterEntries(s);
  const allCantrips = new Set(Object.values(s.cantrips).flat());
  const allSpells = new Set(Object.values(s.spells).flat());
  const granted = grantedSpells(s);
  const slots = combinedSlots(s), pact = pactSlots(s);
  // o truque racial não pode repetir um truque de classe (e vice-versa)
  const raceCantrips = sub?.cantripChoiceFrom ? Object.values(SPELL).filter((sp) => sp.level === 0 && sp.classes.includes(sub.cantripChoiceFrom!) && !allCantrips.has(sp.id)) : [];
  const toggle = (key: 'cantrips' | 'spells', cid: string, id: string, max: number) => {
    const list = s[key][cid] ?? [];
    const next = list.includes(id) ? list.filter((x) => x !== id) : list.length < max ? [...list, id] : list;
    patch({ [key]: { ...s[key], [cid]: next } } as Partial<CharacterSheet>);
  };
  const arc = arcanumLevels(s);
  return (
    <div>
      {(slots.length > 0 || pact.length > 0) && (
        <div className="small" style={{ marginBottom: 8 }}>
          {slots.length > 0 && <div><span className="dim">Espaços{casters.filter((x) => x.sc.progression !== 'pact').length > 1 ? ' (tabela de multiclasse)' : ''}:</span> {slots.map((n, i) => `${ORD[i]}: ${n}`).join(' · ')}</div>}
          {pact.length > 0 && <div><span className="dim">Magia de Pacto:</span> {pact.map((n, i) => (n ? `${n} de ${ORD[i]}` : '')).filter(Boolean).join('')}</div>}
        </div>
      )}
      {racialSpells(s).length > 0 && (
        <div className="small" style={{ marginBottom: 8 }}>
          <span className="dim">Raciais:</span> {racialSpells(s).map((id) => SPELL[id]?.name ?? id).join(', ')}
        </div>
      )}
      {sub?.cantripChoiceFrom && (
        <>
          <h4>Truque racial ({s.raceCantrip ? 1 : 0}/1)</h4>
          <SpellGrid level={totalLevel(s)} list={raceCantrips} chosen={s.raceCantrip ? [s.raceCantrip] : []} onToggle={(id) => patch({ raceCantrip: s.raceCantrip === id ? undefined : id })} />
        </>
      )}
      {casters.map(({ e, sc }) => {
        const cl = DND_CLASS[e.classId];
        const cN = cantripsAllowed(e), sN = spellsAllowed(s, e);
        const mine = s.cantrips[e.classId] ?? [], mySp = s.spells[e.classId] ?? [];
        const always = grantedClassSpells(e);
        const cantrips = spellOptions(e, 'cantrip').filter((sp) => sp.id !== s.raceCantrip && (mine.includes(sp.id) || !allCantrips.has(sp.id)));
        const leveled = spellOptions(e, 'leveled').filter((sp) => !granted.includes(sp.id) && (mySp.includes(sp.id) || !allSpells.has(sp.id)));
        return (
          <div key={e.classId} className="cr-castsec">
            <h4 style={{ marginTop: 10 }}>
              {cl?.name} {e.level}º · {ABILITY_NAME[sc.ability]} · CD {spellDc(s, e)} · ataque {fmt(spellAttack(s, e))}
            </h4>
            {always.length > 0 && <div className="small"><span className="dim">Sempre preparadas:</span> {always.map((id) => SPELL[id]?.name ?? id).join(', ')}</div>}
            {cN > 0 && (
              <>
                <h4 style={{ marginTop: 6 }}>Truques ({mine.length}/{cN})</h4>
                <SpellGrid level={totalLevel(s)} list={cantrips} chosen={mine} onToggle={(id) => toggle('cantrips', e.classId, id, cN)} />
              </>
            )}
            {sN > 0 && (
              <>
                <h4 style={{ marginTop: 6 }}>
                  {sc.spellbook ? 'Magias no grimório' : sc.kind === 'prepared' ? 'Magias preparadas' : 'Magias conhecidas'} ({mySp.length}/{sN})
                </h4>
                <div className="hint">
                  {sc.spellbook ? 'O mago copia estas magias no grimório; a cada dia prepara Int + nível de mago delas.'
                    : sc.kind === 'prepared' ? `Você prepara ${ABILITY_NAME[sc.ability]} + nível de ${cl?.name.toLowerCase()} magias por dia e pode trocá-las após um descanso longo.`
                    : 'Você conhece estas magias; pode trocar uma ao subir de nível.'}
                  {isMulticlass(s) && ` Só até o ${ORD[Math.max(0, maxSpellLevel(e) - 1)]} nível, pelo seu nível de ${cl?.name.toLowerCase()}.`}
                </div>
                <SpellGrid level={totalLevel(s)} list={leveled} chosen={mySp} onToggle={(id) => toggle('spells', e.classId, id, sN)} />
              </>
            )}
          </div>
        );
      })}
      {arc.length > 0 && (
        <>
          <h4 style={{ marginTop: 10 }}>Arcana Mística ({s.arcanum.filter((id) => SPELL[id]).length}/{arc.length})</h4>
          <div className="hint">Uma magia de bruxo de cada nível ({arc.map((l) => ORD[l - 1]).join(', ')}), conjurada uma vez por descanso longo sem gastar espaço.</div>
          <SpellGrid level={totalLevel(s)}
            list={Object.values(SPELL).filter((sp) => sp.classes.includes('warlock') && arc.includes(sp.level))}
            chosen={s.arcanum}
            onToggle={(id) => {
              const lv = SPELL[id].level;
              patch({ arcanum: s.arcanum.includes(id) ? s.arcanum.filter((x) => x !== id) : [...s.arcanum.filter((x) => SPELL[x]?.level !== lv), id] });
            }} />
        </>
      )}
    </div>
  );
}

function SpellGrid({ list, chosen, onToggle, level }: { list: SpellDef[]; chosen: string[]; onToggle: (id: string) => void; level: number }) {
  const [open, setOpen] = useState<string | null>(null);
  // página da magia (o mesmo "?" do jogo): ícone grande e tudo sobre ela
  const [view, setView] = useState<SpellDef | null>(null);
  const viewOn = view ? chosen.includes(view.id) : false;
  return (
    <div className="cr-spells">
      {view && (
        <div className="cr-sd-veil" onClick={() => setView(null)}>
          <div className="cr-sd" onClick={(e) => e.stopPropagation()}>
            <SpellDetail sp={view} level={level} back={() => setView(null)} backLabel="voltar à escolha"
              actions={<button className={viewOn ? '' : 'primary'} onClick={() => { onToggle(view.id); setView(null); }}>{viewOn ? 'Tirar da lista' : 'Escolher esta magia'}</button>} />
          </div>
        </div>
      )}
      {list.map((sp) => {
        const on = chosen.includes(sp.id);
        return (
          <div key={sp.id} className={'sp' + (on ? ' on' : '')}>
            <button className="sp-pick" onClick={() => onToggle(sp.id)}>{on ? '◆' : '◇'}</button>
            <button className="ab-info sp-info" title="ver a magia em detalhe" onClick={() => setView(sp)}>?</button>
            <div className="sp-main" onClick={() => setOpen(open === sp.id ? null : sp.id)}>
              <SpellIcon id={sp.id} level={sp.level} className="big" />
              <b>{sp.name}</b>
              <span className="dim small"> {sp.level ? `${sp.level}º` : 'truque'} · {SCHOOL_LABEL[sp.school] ?? sp.school}{sp.concentration ? ' · conc.' : ''}{sp.ritual ? ' · ritual' : ''}</span>
              {open === sp.id && (
                <div className="small sp-desc">
                  <div className="dim">{sp.castingTime} · {sp.range} · {sp.components} · {sp.duration}</div>
                  <div>{sp.desc}</div>
                  {sp.higher && <div className="dim">Em níveis superiores: {sp.higher}</div>}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DetailStep({ s, patch }: { s: CharacterSheet; patch: Patch }) {
  const { race } = raceOf(s);
  return (
    <div className="form">
      <label>Nome do personagem</label>
      <input autoFocus value={s.name} onChange={(e) => patch({ name: e.target.value.slice(0, 32) })} placeholder="Lia Mão-Leve" />
      <label>Tendência</label>
      <div className="cr-align">
        {ALIGNMENTS.map((a) => <button key={a} className={s.alignment === a ? 'on' : ''} onClick={() => patch({ alignment: a })}>{a}</button>)}
      </div>
      <label>Foto do HUD</label>
      <FotoHud value={s.look.photo} onChange={(photo) => patch({ look: { ...s.look, photo } })} />
      <label>Modelo 3D</label>
      <CharacterVisualSelect value={s.look.model} onChange={(model) => patch({ look: { ...s.look, model } })} />
      {s.look.model && <div className="hint">A roupa faz parte do visual. Armas e escudos seguem o equipamento da ficha.</div>}
      {race && !s.look.model && (
        <>
          <label>Pele / escamas</label>
          <div className="row">
            {race.look.skins.map((c) => <button key={c} className={'swatch' + (s.look.skin === c ? ' on' : '')} style={{ background: c }} onClick={() => patch({ look: { ...s.look, skin: c } })} />)}
          </div>
          <label>Cabelo</label>
          <div className="row">
            {race.look.hairs.map((c) => <button key={c} className={'swatch' + (s.look.hair === c ? ' on' : '')} style={{ background: c }} onClick={() => patch({ look: { ...s.look, hair: c } })} />)}
          </div>
        </>
      )}
      <div className="hint"><Glifo id="dados" /> rola nas tabelas de horror (d12) do guia de Ravenloft; o texto continua editável.</div>
      <label>Traços de personalidade <RollBtn onRoll={() => patch({ personality: cap(pickOne(HORROR_TRAITS)) })} /></label>
      <textarea rows={2} value={s.personality ?? ''} onChange={(e) => patch({ personality: e.target.value })} />
      <div className="row2">
        <div><label>Ideais <RollBtn onRoll={() => patch({ ideals: pickOne(HORROR_IDEALS) })} /></label><textarea rows={2} value={s.ideals ?? ''} onChange={(e) => patch({ ideals: e.target.value })} /></div>
        <div><label>Vínculos <RollBtn onRoll={() => patch({ bonds: cap(pickOne(HORROR_BONDS)) })} /></label><textarea rows={2} value={s.bonds ?? ''} onChange={(e) => patch({ bonds: e.target.value })} /></div>
      </div>
      <label>Defeitos <RollBtn onRoll={() => patch({ flaws: cap(pickOne(HORROR_FLAWS)) })} /></label>
      <textarea rows={2} value={s.flaws ?? ''} onChange={(e) => patch({ flaws: e.target.value })} />
      <label>Sementes de Medo (até 3) <RollBtn onRoll={() => { const free = FEAR_SEEDS.filter((x) => !(s.fearSeeds ?? []).includes(x)); if ((s.fearSeeds?.length ?? 0) < 3 && free.length) patch({ fearSeeds: [...(s.fearSeeds ?? []), pickOne(free)] }); }} /></label>
      <div className="hint">O que mais assusta o personagem. O mestre usa nos Testes de Medo.</div>
      <div className="row">
        {[...new Set([...FEAR_SEEDS, ...(s.fearSeeds ?? [])])].map((f) => {
          const on = s.fearSeeds?.includes(f);
          return <button key={f} className={on ? 'on' : ''} onClick={() => patch({ fearSeeds: on ? s.fearSeeds!.filter((x) => x !== f) : [...(s.fearSeeds ?? []), f].slice(-3) })}>{f}</button>;
        })}
      </div>
      <FearInput onAdd={(t) => patch({ fearSeeds: [...(s.fearSeeds ?? []).filter((x) => x !== t), t].slice(-3) })} />
      <label>Bugiganga</label>
      <div className="row small">
        <button onClick={() => patch({ flavor: { ...(s.flavor ?? {}), Bugiganga: pickOne(GOTHIC_TRINKETS) } })}><Glifo id="dados" /> Gótica (d{GOTHIC_TRINKETS.length})</button>
        <button onClick={() => patch({ flavor: { ...(s.flavor ?? {}), Bugiganga: pickOne(HORROR_TRINKETS) } })}><Glifo id="dados" /> De horror (d{HORROR_TRINKETS.length})</button>
      </div>
      <input value={s.flavor?.Bugiganga ?? ''} placeholder="role ou escreva" onChange={(e) => { const f = { ...(s.flavor ?? {}) }; if (e.target.value) f.Bugiganga = e.target.value; else delete f.Bugiganga; patch({ flavor: f }); }} />
    </div>
  );
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.');

function RollBtn({ onRoll }: { onRoll: () => void }) {
  return <button type="button" className="cr-roll" title="Rolar na tabela" onClick={onRoll}><Glifo id="dados" /></button>;
}

function FearInput({ onAdd }: { onAdd: (t: string) => void }) {
  const [t, setT] = useState('');
  const add = () => { if (t.trim()) { onAdd(t.trim().slice(0, 40)); setT(''); } };
  return (
    <div className="row">
      <input value={t} placeholder="outro medo…" onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
      <button onClick={add} disabled={!t.trim()}>Adicionar</button>
    </div>
  );
}
