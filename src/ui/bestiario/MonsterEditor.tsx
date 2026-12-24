import { CharacterVisualSelect } from '../CharacterVisualSelect';
import { useState } from 'react';
import { ITEMS } from '../../game/items';
import { ABILITY_LABEL, SKILL_LABEL } from '../../game/templates';
import type { Ability, BodyKind, Skill, Slot } from '../../game/types';
import {
  avgHp, CONDITIONS, CR_TABLE, crRow, DAMAGE_TYPES, estimateCr, fmt, mod, MONSTER_TYPES, type Feature, type MonsterAttack,
  type MonsterDef, type Size, SIZE_DIE, SIZE_LABEL, SIZE_SCALE, suggestedToHit, crLabel,
} from '../../game/dnd/monstros';
import { StatBlock } from './StatBlock';
import { Glifo } from '../glifos';

// Editor de criatura do mestre: todos os campos do bloco de estatísticas, com as sugestões
// do Guia do Mestre (estatísticas por Nível de Desafio) e a estimativa do ND.

const ABILS: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const BODIES: [BodyKind, string][] = [
  ['human', 'Humanoide'], ['elf', 'Elfo'], ['dwarf', 'Anão'], ['goblin', 'Goblin (pequeno)'], ['orc', 'Orc (grande, bruto)'],
  ['skeleton', 'Esqueleto'], ['spider', 'Aranha'], ['wolf', 'Quadrúpede (lobo)'],
];
const EQUIP_SLOTS: [Slot, string][] = [['mainHand', 'Mão principal'], ['offHand', 'Mão secundária'], ['chest', 'Torso'], ['head', 'Cabeça']];

type Patch = (p: Partial<MonsterDef>) => void;

export function MonsterEditor({ initial, onSave, onCancel }: { initial: MonsterDef; onSave: (m: MonsterDef) => void; onCancel: () => void }) {
  const [m, setM] = useState<MonsterDef>(() => JSON.parse(JSON.stringify(initial)));
  const [preview, setPreview] = useState(false);
  const patch: Patch = (p) => setM((o) => ({ ...o, ...p }));
  const est = estimateCr(m);
  const row = crRow(m.cr);
  const hpAvg = avgHp(m.hp);
  const nDice = +(m.hp.match(/^(\d+)d/)?.[1] ?? 1);

  /** Aplica as estatísticas sugeridas do Guia do Mestre para o ND escolhido. */
  const applyCr = () => {
    const die = SIZE_DIE[m.size];
    const con = mod(m.abilities.con);
    const target = Math.round((row.hp[0] + row.hp[1]) / 2);
    const n = Math.max(1, Math.round(target / (die / 2 + 0.5 + con)));
    patch({
      ac: row.ac,
      hp: `${n}d${die}${n * con ? fmt(n * con) : ''}`,
      attacks: m.attacks.map((a) => ({ ...a, toHit: row.attack })),
    });
  };
  const setDice = (n: number) => {
    const die = SIZE_DIE[m.size], con = mod(m.abilities.con);
    n = Math.max(1, Math.min(60, n));
    patch({ hp: `${n}d${die}${n * con ? fmt(n * con) : ''}` });
  };

  return (
    <div className="mon-editor">
      <div className="row">
        <span className="serif gold big grow">{m.name || 'Sem nome'}</span>
        <button onClick={() => setPreview(!preview)}>{preview ? 'editar' : 'ver bloco'}</button>
        <button className="link" onClick={onCancel}>cancelar</button>
        <button className="primary" style={{ marginTop: 0 }} disabled={!m.name.trim() || !m.attacks.every((a) => a.name.trim())} onClick={() => onSave({ ...m, name: m.name.trim() })}>salvar</button>
      </div>
      {preview ? <StatBlock m={m} /> : (
        <>
          <Section title="Identidade">
            <div className="me-grid">
              <Field label="Nome"><input value={m.name} onChange={(e) => patch({ name: e.target.value.slice(0, 48) })} /></Field>
              <Field label="Tamanho">
                <select value={m.size} onChange={(e) => { const size = e.target.value as Size; patch({ size, look: { ...m.look, scale: SIZE_SCALE[size] } }); }}>
                  {(Object.keys(SIZE_LABEL) as Size[]).map((s) => <option key={s} value={s}>{SIZE_LABEL[s]}</option>)}
                </select>
              </Field>
              <Field label="Tipo">
                <input list="mon-types" value={m.type} onChange={(e) => patch({ type: e.target.value })} />
                <datalist id="mon-types">{MONSTER_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
              </Field>
              <Field label="Tendência"><input value={m.alignment} onChange={(e) => patch({ alignment: e.target.value })} /></Field>
            </div>
            <Field label="Descrição (para você lembrar)"><textarea rows={2} value={m.desc ?? ''} onChange={(e) => patch({ desc: e.target.value })} /></Field>
            <Field label="Etiquetas (separe por vírgula; ex.: gótico)">
              <CsvInput value={m.tags ?? []} onChange={(tags) => patch({ tags: tags.map((t) => t.toLowerCase()) })} />
            </Field>
            <div className="row">
              <label className="small check"><input type="checkbox" checked={m.hostile ?? true} onChange={(e) => patch({ hostile: e.target.checked })} /> começa hostil</label>
              <label className="small check"><input type="checkbox" checked={!!m.boss} onChange={(e) => patch({ boss: e.target.checked })} /> chefe</label>
            </div>
          </Section>

          <Section title="Nível de Desafio">
            <div className="row">
              <select value={m.cr} onChange={(e) => patch({ cr: +e.target.value })}>
                {CR_TABLE.map((r) => <option key={r.cr} value={r.cr}>ND {r.label} · {r.xp.toLocaleString('pt-BR')} XP</option>)}
              </select>
              <button onClick={applyCr} title="CA, PV e bônus de ataque da tabela do Guia do Mestre">aplicar sugestões do ND</button>
            </div>
            <div className="hint">
              Guia do Mestre para ND {row.label}: proficiência +{row.prof} · CA {row.ac} · PV {row.hp[0]}–{row.hp[1]} · ataque +{row.attack} ·
              dano/rodada {row.dmg[0]}–{row.dmg[1]} · CD {row.dc}.
            </div>
            <div className={'hint' + (est.cr !== m.cr ? ' gold' : '')}>
              Pelo que está na ficha, o ND calculado fica em <b>{crLabel(est.cr)}</b> (defensivo {crLabel(est.defensive)}, ofensivo {crLabel(est.offensive)};
              {' '}PV efetivos {est.hp}, dano/rodada ~{est.dpr}). A conta usa só PV, CA e ataques: magias, sopro e outras ações sobem o ND real.
              {est.cr !== m.cr && <button className="link" onClick={() => patch({ cr: est.cr })}> usar ND {crLabel(est.cr)}</button>}
            </div>
          </Section>

          <Section title="Defesa e movimento">
            <div className="me-grid">
              <Field label="CA"><input type="number" min={1} max={30} value={m.ac} onChange={(e) => patch({ ac: +e.target.value || 10 })} /></Field>
              <Field label="Origem da CA"><input value={m.acNote ?? ''} placeholder="armadura natural" onChange={(e) => patch({ acNote: e.target.value || undefined })} /></Field>
              <Field label={`PV (média ${hpAvg})`}><input value={m.hp} onChange={(e) => patch({ hp: e.target.value.replace(/\s/g, '') })} /></Field>
              {/* div: num label, clicar no texto apertaria o primeiro botão */}
              <div className="me-field"><span>{`Dados de vida (d${SIZE_DIE[m.size]})`}</span>
                <span className="pb"><button onClick={() => setDice(nDice - 1)}>−</button><b>{nDice}</b><button onClick={() => setDice(nDice + 1)}>+</button></span>
              </div>
            </div>
            <div className="me-grid">
              {(['walk', 'fly', 'swim', 'climb', 'burrow'] as const).map((k) => (
                <Field key={k} label={{ walk: 'Deslocamento (pés)', fly: 'Voo', swim: 'Natação', climb: 'Escalada', burrow: 'Escavação' }[k]}>
                  <input type="number" min={0} step={5} value={m.speed[k] ?? 0} onChange={(e) => patch({ speed: { ...m.speed, [k]: +e.target.value || (k === 'walk' ? 0 : undefined) } })} />
                </Field>
              ))}
            </div>
            <Chips label="Resistências" all={DAMAGE_TYPES} value={m.resist} onChange={(v) => patch({ resist: v })} />
            <Chips label="Imunidades a dano" all={DAMAGE_TYPES} value={m.immune} onChange={(v) => patch({ immune: v })} />
            <Chips label="Vulnerabilidades" all={DAMAGE_TYPES} value={m.vulnerable} onChange={(v) => patch({ vulnerable: v })} />
            <Chips label="Imunidades a condição" all={CONDITIONS} value={m.condImmune} onChange={(v) => patch({ condImmune: v })} />
            <div className="hint">O jogo aplica sozinho resistência (metade), imunidade (zero) e vulnerabilidade (dobro) quando o tipo de dano é exatamente um desses.</div>
          </Section>

          <Section title="Atributos">
            <div className="me-abil">
              {ABILS.map((a) => (
                <div key={a}>
                  <b>{ABILITY_LABEL[a]}</b>
                  <input type="number" min={1} max={30} value={m.abilities[a]} onChange={(e) => patch({ abilities: { ...m.abilities, [a]: Math.max(1, Math.min(30, +e.target.value || 1)) } })} />
                  <span className="dim">{fmt(mod(m.abilities[a]))}</span>
                  <label className="small check" title="Proficiente no teste de resistência">
                    <input type="checkbox" checked={!!m.saves?.includes(a)} onChange={(e) => patch({ saves: toggle(m.saves, a, e.target.checked) })} /> resist.
                  </label>
                </div>
              ))}
            </div>
            <div className="small dim" style={{ marginTop: 6 }}>Perícias (clique: proficiente ◆ → especialista ◈ → nenhuma)</div>
            <div className="cr-skills">
              {(Object.keys(SKILL_LABEL) as Skill[]).map((k) => {
                const exp = m.expertise?.includes(k), prof = m.skills?.includes(k);
                return (
                  <button key={k} className={exp || prof ? 'on' : ''} onClick={() => {
                    if (exp) patch({ expertise: toggle(m.expertise, k, false), skills: toggle(m.skills, k, false) });
                    else if (prof) patch({ skills: toggle(m.skills, k, false), expertise: toggle(m.expertise, k, true) });
                    else patch({ skills: toggle(m.skills, k, true) });
                  }}>{exp ? '◈' : prof ? '◆' : '◇'} {SKILL_LABEL[k]}</button>
                );
              })}
            </div>
            <div className="me-grid">
              <Field label="Sentidos"><input value={m.senses ?? ''} placeholder="visão no escuro 18 m" onChange={(e) => patch({ senses: e.target.value || undefined })} /></Field>
              <Field label="Idiomas"><input value={m.languages ?? ''} onChange={(e) => patch({ languages: e.target.value || undefined })} /></Field>
            </div>
          </Section>

          <Section title="Ataques">
            <Field label="Ataque Múltiplo (texto; deixe vazio se não tiver)">
              <input value={m.multiattack ?? ''} placeholder="Faz dois ataques: um com a mordida e um com as garras." onChange={(e) => patch({ multiattack: e.target.value || undefined })} />
            </Field>
            {m.attacks.map((a, i) => (
              <AttackRow key={i} a={a} m={m}
                onChange={(p) => patch({ attacks: m.attacks.map((x, j) => (j === i ? { ...x, ...p } : x)) })}
                onRemove={() => patch({ attacks: m.attacks.filter((_, j) => j !== i) })} />
            ))}
            <button onClick={() => patch({ attacks: [...m.attacks, { name: 'Novo ataque', kind: 'melee', toHit: suggestedToHit(m), reach: 5, damage: `1d6${fmt(Math.max(mod(m.abilities.str), mod(m.abilities.dex)))}`, damageType: 'cortante' }] })}>+ ataque</button>
          </Section>

          <FeatureList title="Características" list={m.traits} onChange={(v) => patch({ traits: v })} hint="Ex.: Faro Aguçado, Táticas de Matilha, Resistência à Magia." />
          <FeatureList title="Outras ações" list={m.actions} onChange={(v) => patch({ actions: v })} hint="Sopro, magias, olhar, rede... (o mestre resolve na mesa)." />
          <FeatureList title="Reações" list={m.reactions} onChange={(v) => patch({ reactions: v })} />
          <FeatureList title="Ações lendárias" list={m.legendary} onChange={(v) => patch({ legendary: v })} />

          <Section title="Aparência e equipamento">
            <div className="me-grid">
              <Field label="Corpo">
                <select value={m.look.body} onChange={(e) => patch({ look: { ...m.look, body: e.target.value as BodyKind } })}>
                  {BODIES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                </select>
              </Field>
              <Field label="Visual pronto (opcional)"><CharacterVisualSelect barovia value={m.look.model} onChange={(model) => patch({ look: { ...m.look, model } })} /></Field>
              {!m.look.model && <>
                <Field label="Pele / couro"><input type="color" value={m.look.skin} onChange={(e) => patch({ look: { ...m.look, skin: e.target.value } })} /></Field>
                <Field label="Cabelo / detalhes"><input type="color" value={m.look.hair} onChange={(e) => patch({ look: { ...m.look, hair: e.target.value } })} /></Field>
              </>}
              <Field label={m.look.model?.startsWith('barovia-') ? 'Escala (a da miniatura)' : `Escala ${m.look.scale.toFixed(2)}`}><input type="range" disabled={m.look.model?.startsWith('barovia-')} min={0.4} max={3.5} step={0.05} value={m.look.scale} onChange={(e) => patch({ look: { ...m.look, scale: +e.target.value } })} /></Field>
            </div>
            <div className="me-grid">
              {EQUIP_SLOTS.map(([slot, label]) => (
                <Field key={slot} label={label}>
                  <select value={m.equip?.[slot] ?? ''} onChange={(e) => patch({ equip: { ...m.equip, [slot]: e.target.value || undefined } })}>
                    <option value="">—</option>
                    {Object.values(ITEMS).filter((it) => it.slot === slot).map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
                  </select>
                </Field>
              ))}
            </div>
            <div className="hint">O equipamento aparece no modelo e pode ser saqueado; os números de ataque e CA vêm desta ficha.</div>
            <div className="me-grid">
              <Field label="Ouro mín."><input type="number" min={0} value={m.gold?.[0] ?? 0} onChange={(e) => patch({ gold: [+e.target.value || 0, Math.max(+e.target.value || 0, m.gold?.[1] ?? 0)] })} /></Field>
              <Field label="Ouro máx."><input type="number" min={0} value={m.gold?.[1] ?? 0} onChange={(e) => patch({ gold: [m.gold?.[0] ?? 0, +e.target.value || 0] })} /></Field>
              <Field label="Nomes sorteados (separe por vírgula)">
                <CsvInput value={m.names ?? []} onChange={(names) => patch({ names })} />
              </Field>
            </div>
          </Section>
        </>
      )}
    </div>
  );
}

function toggle<T>(list: T[] | undefined, v: T, on: boolean): T[] | undefined {
  const out = (list ?? []).filter((x) => x !== v);
  if (on) out.push(v);
  return out.length ? out : undefined;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="me-sec"><h4>{title}</h4>{children}</div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="me-field"><span>{label}</span>{children}</label>;
}

function Chips({ label, all, value, onChange }: { label: string; all: string[]; value?: string[]; onChange: (v?: string[]) => void }) {
  const extra = (value ?? []).filter((v) => !all.includes(v));
  return (
    <div className="me-chips">
      <span className="small dim">{label}:</span>
      {all.map((d) => {
        const on = !!value?.includes(d);
        return <button key={d} className={on ? 'on' : ''} onClick={() => onChange(toggle(value, d, !on))}>{d}</button>;
      })}
      {extra.map((d) => <button key={d} className="on" title="remover" onClick={() => onChange(toggle(value, d, false))}>{d} ×</button>)}
    </div>
  );
}

function AttackRow({ a, m, onChange, onRemove }: { a: MonsterAttack; m: MonsterDef; onChange: (p: Partial<MonsterAttack>) => void; onRemove: () => void }) {
  return (
    <div className="me-attack">
      <input className="grow" value={a.name} placeholder="Nome" onChange={(e) => onChange({ name: e.target.value })} />
      <select value={a.kind} onChange={(e) => onChange({ kind: e.target.value as MonsterAttack['kind'], reach: e.target.value === 'ranged' ? 80 : 5, longRange: undefined })}>
        <option value="melee">corpo a corpo</option>
        <option value="ranged">à distância</option>
      </select>
      <label title="Bônus de ataque">acerto
        <input type="number" value={a.toHit} onChange={(e) => onChange({ toHit: +e.target.value || 0 })} />
        <button className="link" title="Proficiência + For/Des" onClick={() => onChange({ toHit: suggestedToHit(m, a.kind === 'ranged') })}>sug.</button>
      </label>
      <label title="Em pés">{a.kind === 'melee' ? 'alcance' : 'distância'}
        <input type="number" step={5} min={5} value={a.reach} onChange={(e) => onChange({ reach: +e.target.value || 5 })} />
      </label>
      <label>dano <input value={a.damage} placeholder="1d8+3" onChange={(e) => onChange({ damage: e.target.value.replace(/\s/g, '') })} /></label>
      <select value={a.damageType} onChange={(e) => onChange({ damageType: e.target.value })}>
        {[...new Set([...DAMAGE_TYPES, a.damageType])].map((d) => <option key={d} value={d}>{d}</option>)}
      </select>
      <input className="grow" value={a.extra ?? ''} placeholder="efeito extra (ex.: +1d6 de veneno, CD 12 For ou caído)" onChange={(e) => onChange({ extra: e.target.value || undefined })} />
      <button className="x" title="remover ataque" onClick={onRemove}><Glifo id="lixo" /></button>
    </div>
  );
}

function FeatureList({ title, list, onChange, hint }: { title: string; list?: Feature[]; onChange: (v?: Feature[]) => void; hint?: string }) {
  const items = list ?? [];
  const set = (i: number, p: Partial<Feature>) => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <Section title={title}>
      {hint && !items.length && <div className="hint">{hint}</div>}
      {items.map((f, i) => (
        <div key={i} className="me-feat">
          <input value={f.name} placeholder="Nome" onChange={(e) => set(i, { name: e.target.value })} />
          <textarea rows={2} value={f.desc} placeholder="O que faz" onChange={(e) => set(i, { desc: e.target.value })} />
          <button className="x" title="remover" onClick={() => { const n = items.filter((_, j) => j !== i); onChange(n.length ? n : undefined); }}><Glifo id="lixo" /></button>
        </div>
      ))}
      <button onClick={() => onChange([...items, { name: '', desc: '' }])}>+ adicionar</button>
    </Section>
  );
}

/** Lista separada por vírgulas; guarda o texto digitado para a vírgula não sumir enquanto se escreve. */
function CsvInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join(', '));
  return <input value={text} onChange={(e) => { setText(e.target.value); onChange(e.target.value.split(',').map((x) => x.trim()).filter(Boolean)); }} />;
}
