import { ITEMS } from '../../game/items';
import { attackInfo } from '../../game/engine';
import { armorClass, SKILL_ABILITY, SKILL_LABEL } from '../../game/templates';
import type { Skill } from '../../game/types';
import { ABILITY_NAME, BACKGROUND, DND_CLASS, FEAT, SPELL } from '../../game/dnd/dados';
import {
  ABILITIES, allSkills, arcanumLevels, type CharacterSheet, casterEntries, classLabel, combinedSlots, darkvision, entryClass,
  featsOf, finalAbilities, levelChoices, fmt, grantedClassSpells, hitDice, isMulticlass, mod, pactSlots, proficiencies, profBonus, racialSpells,
  raceOf, sheetToCreature, spellAttack, spellDc, backgroundFeature,
} from '../../game/dnd/ficha';
import { DARK_GIFT } from '../../game/dnd/ravenloft';

// Ficha de personagem completa, montada a partir da CharacterSheet.

const ORD = ['1º', '2º', '3º', '4º', '5º', '6º', '7º', '8º', '9º'];

export function FichaView({ s }: { s: CharacterSheet }) {
  const first = DND_CLASS[s.classes[0]?.classId];
  const { race, sub } = raceOf(s);
  const bg = BACKGROUND[s.background];
  const ab = finalAbilities(s);
  const pb = profBonus(s.level);
  const c = sheetToCreature(s, 'preview', 'preview', 0, 0);
  const skills = allSkills(s);
  const atk = attackInfo(c);
  const casters = casterEntries(s);
  const slots = combinedSlots(s), pact = pactSlots(s);
  const saves = first?.saves ?? [];
  const profs = proficiencies(s);
  const multi = isMulticlass(s);
  const feats = s.classes.flatMap((e) => {
    const { cl, sub: sc } = entryClass(e);
    const tag = (lv: number) => `${cl?.name ?? e.classId} ${lv}`;
    return [
      ...(cl?.features.filter((f) => f.level <= e.level && f.kind !== 'subclass' && f.kind !== 'asi').map((f) => ({ ...f, tag: tag(f.level) })) ?? []),
      ...(sc?.features.filter((f) => f.level <= e.level).map((f) => ({ ...f, tag: `${sc.name} ${f.level}` })) ?? []),
    ];
  });
  const skillBonus = (k: Skill) => mod(ab[SKILL_ABILITY[k]]) + (s.expertise.includes(k) ? pb * 2 : skills.includes(k) ? pb : 0);
  const items = [...Object.values(c.equipment).filter(Boolean), ...c.inventory];
  const subLabel = s.classes.map((e) => entryClass(e).sub?.name).filter(Boolean).join(', ');

  return (
    <div className="ficha">
      <div className="fh">
        <div>
          <div className="fname">{s.name || 'Sem nome'}</div>
          <div className="dim">
            {[race?.name, sub && sub.id !== 'padrao' ? sub.name : null].filter(Boolean).join(' · ')} · {classLabel(s)}
            {subLabel ? ` (${subLabel})` : ''} · {bg?.name} · {s.alignment}
          </div>
          <div className="dim small">Nível {s.level} · {s.xp.toLocaleString('pt-BR')} XP</div>
        </div>
      </div>

      <div className="fabil">
        {ABILITIES.map((a) => (
          <div key={a} className="ab">
            <span className="dim small">{ABILITY_NAME[a]}</span>
            <b>{fmt(mod(ab[a]))}</b>
            <span>{ab[a]}</span>
            {saves.includes(a) && <i title="Proficiente no teste de resistência">◆</i>}
          </div>
        ))}
      </div>

      <div className="fstats">
        <div><span className="dim small">CA</span><b>{armorClass(c)}</b></div>
        <div><span className="dim small">PV</span><b>{c.maxHp}</b></div>
        <div><span className="dim small">Iniciativa</span><b>{fmt(mod(ab.dex))}</b></div>
        <div><span className="dim small">Deslocamento</span><b>{c.speed / 5 * 1.5} m</b></div>
        <div><span className="dim small">Proficiência</span><b>+{pb}</b></div>
        <div><span className="dim small">Dados de Vida</span><b>{hitDice(s)}</b></div>
        <div><span className="dim small">Percepção passiva</span><b>{10 + skillBonus('perception')}</b></div>
        {darkvision(s) > 0 && <div><span className="dim small">Visão no escuro</span><b>{darkvision(s) / 5 * 1.5} m</b></div>}
      </div>

      <div className="fcols">
        <section>
          <h4>Testes de resistência</h4>
          {ABILITIES.map((a) => (
            <div key={a} className={'fline' + (saves.includes(a) ? ' prof' : '')}>
              <span>{saves.includes(a) ? '◆' : '◇'} {ABILITY_NAME[a]}</span><b>{fmt(mod(ab[a]) + (saves.includes(a) ? pb : 0))}</b>
            </div>
          ))}
          <h4 style={{ marginTop: 10 }}>Perícias</h4>
          {(Object.keys(SKILL_LABEL) as Skill[]).map((k) => (
            <div key={k} className={'fline' + (skills.includes(k) ? ' prof' : '')}>
              <span>{s.expertise.includes(k) ? '◈' : skills.includes(k) ? '◆' : '◇'} {SKILL_LABEL[k]} <span className="dim small">({ABILITY_NAME[SKILL_ABILITY[k]].slice(0, 3)})</span></span>
              <b>{fmt(skillBonus(k))}</b>
            </div>
          ))}
        </section>

        <section>
          <h4>Ataque</h4>
          <div className="fline"><span>{atk.name}</span><b>{fmt(atk.toHit)} · {atk.damage}{atk.dmgMod ? fmt(atk.dmgMod) : ''} {atk.damageType}</b></div>
          {casters.length > 0 && (
            <>
              <h4 style={{ marginTop: 10 }}>Conjuração</h4>
              {casters.map(({ e, sc }) => (
                <div key={e.classId}>
                  <div className="fline"><span>{multi ? `${DND_CLASS[e.classId]?.name} (${ABILITY_NAME[sc.ability]})` : ABILITY_NAME[sc.ability]}</span><b>CD {spellDc(s, e)} · {fmt(spellAttack(s, e))}</b></div>
                  <SpellList title="Truques" ids={s.cantrips[e.classId] ?? []} />
                  <SpellList title={sc.spellbook ? 'Grimório' : sc.kind === 'prepared' ? 'Preparadas' : 'Conhecidas'} ids={s.spells[e.classId] ?? []} />
                  <SpellList title="Sempre preparadas" ids={grantedClassSpells(e)} />
                </div>
              ))}
              {slots.length > 0 && <div className="fline"><span>Espaços</span><b>{slots.map((n, i) => (n ? `${ORD[i]}: ${n}` : '')).filter(Boolean).join(' · ')}</b></div>}
              {pact.length > 0 && <div className="fline"><span>Magia de Pacto</span><b>{pact.map((n, i) => (n ? `${n} de ${ORD[i]}` : '')).filter(Boolean).join('')}</b></div>}
              {arcanumLevels(s).length > 0 && <SpellList title="Arcana Mística" ids={s.arcanum} />}
            </>
          )}
          <SpellList title="Truque racial" ids={s.raceCantrip ? [s.raceCantrip] : []} />
          <SpellList title="Magias raciais" ids={racialSpells(s)} />

          <h4 style={{ marginTop: 10 }}>Equipamento</h4>
          <div className="small">
            {items.map((i) => i && <div key={i.uid}>{ITEMS[i.itemId]?.name}{i.qty > 1 ? ` ×${i.qty}` : ''}</div>)}
            <div className="gold">{c.gold} po</div>
          </div>

          <h4 style={{ marginTop: 10 }}>Proficiências e idiomas</h4>
          <div className="small">
            {[...profs.armor, ...profs.weapons, ...profs.tools, ...(bg?.tools ?? []), ...(race?.weaponProfs ?? []), ...(sub?.weaponProfs ?? [])].join(', ') || '—'}
          </div>
          <div className="small" style={{ marginTop: 4 }}>Idiomas: {s.languages.join(', ')}</div>
        </section>
      </div>

      <h4 style={{ marginTop: 12 }}>Características</h4>
      <div className="ftraits">
        {[...(race?.traits ?? []), ...(sub?.traits ?? [])].map((t, i) => <Trait key={'r' + i + t.name} name={t.name} desc={t.desc} tag="raça" />)}
        {feats.map((f, i) => <Trait key={'c' + i + f.name} name={f.name} desc={f.desc} tag={f.tag} />)}
        {levelChoices(s).filter((ch) => ch.kind !== 'expertise').flatMap((ch) => (s.choices[ch.key] ?? []).slice(0, ch.count).map((n) => (
          <Trait key={ch.key + n} name={n} desc={ch.options.find((o) => o.name === n)?.desc ?? ''} tag={ch.label} />
        )))}
        {featsOf(s).filter((f) => FEAT[f.id]).map((f, i) => <Trait key={'f' + i + f.id} name={FEAT[f.id].name} desc={FEAT[f.id].desc} tag={`talento · ${f.source}`} />)}
        {bg && (() => { const f = backgroundFeature(s); return f ? <Trait name={f.name} desc={f.desc} tag="antecedente" /> : null; })()}
        {s.darkGift && DARK_GIFT[s.darkGift]?.traits.map((t, i) => <Trait key={'g' + i} name={t.name} desc={t.desc} tag={`Dom Sombrio · ${DARK_GIFT[s.darkGift!].name}`} />)}
      </div>

      {(s.personality || s.ideals || s.bonds || s.flaws || s.fearSeeds?.length || Object.keys(s.flavor ?? {}).length > 0) && (
        <div className="small" style={{ marginTop: 8 }}>
          {Object.entries(s.flavor ?? {}).map(([k, v]) => <div key={k}><span className="dim">{k.replace(/\s*\(d\d+\)$/, '')}:</span> {v}</div>)}
          {s.fearSeeds?.length ? <div><span className="dim">Sementes de Medo:</span> {s.fearSeeds.join(', ')}</div> : null}
          {s.personality && <div><span className="dim">Personalidade:</span> {s.personality}</div>}
          {s.ideals && <div><span className="dim">Ideais:</span> {s.ideals}</div>}
          {s.bonds && <div><span className="dim">Vínculos:</span> {s.bonds}</div>}
          {s.flaws && <div><span className="dim">Defeitos:</span> {s.flaws}</div>}
        </div>
      )}
    </div>
  );
}

function Trait({ name, desc, tag }: { name: string; desc: string; tag: string }) {
  return (
    <details className="trait">
      <summary><b>{name}</b> <span className="dim small">{tag}</span></summary>
      <div className="small">{desc}</div>
    </details>
  );
}

function SpellList({ title, ids }: { title: string; ids: string[] }) {
  if (!ids.length) return null;
  return (
    <div className="small" style={{ marginTop: 4 }}>
      <span className="dim">{title}:</span>{' '}
      {ids.map((id, i) => <span key={id} title={SPELL[id]?.desc}>{SPELL[id]?.name ?? id}{i < ids.length - 1 ? ', ' : ''}</span>)}
    </div>
  );
}
