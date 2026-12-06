import { ABILITY_LABEL, SKILL_LABEL } from '../../game/templates';
import type { Ability, Skill } from '../../game/types';
import {
  crLabel, crProf, crXp, feetToM, fmt, mod, type MonsterDef, passiveOf, saveBonusOf, SIZE_LABEL, skillBonusOf, avgHp,
} from '../../game/dnd/monstros';

// Bloco de estatísticas no formato do bestiário.

const ABILS: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export function speedText(m: MonsterDef) {
  const s = m.speed;
  return [
    feetToM(s.walk),
    s.fly ? `voo ${feetToM(s.fly)}${s.hover ? ' (flutuar)' : ''}` : '',
    s.swim ? `natação ${feetToM(s.swim)}` : '',
    s.climb ? `escalada ${feetToM(s.climb)}` : '',
    s.burrow ? `escavação ${feetToM(s.burrow)}` : '',
  ].filter(Boolean).join(', ');
}

export function attackLine(a: MonsterDef['attacks'][number]) {
  const kind = a.kind === 'melee' ? 'Ataque corpo a corpo' : 'Ataque à distância';
  const reach = a.kind === 'melee' ? `alcance ${feetToM(a.reach)}` : `distância ${feetToM(a.reach)}${a.longRange ? `/${feetToM(a.longRange)}` : ''}`;
  return `${kind}: ${fmt(a.toHit)} para acertar, ${reach}. Acerto: ${a.damage} de dano ${a.damageType}${a.extra ? `; ${a.extra}` : ''}.`;
}

export function StatBlock({ m, hp }: { m: MonsterDef; hp?: { now: number; max: number } }) {
  const saves = (m.saves ?? []).map((a) => `${ABILITY_LABEL[a]} ${fmt(saveBonusOf(m, a))}`);
  const skills = [...new Set([...(m.skills ?? []), ...(m.expertise ?? [])])].map((k: Skill) => `${SKILL_LABEL[k]} ${fmt(skillBonusOf(m, k))}`);
  const line = (label: string, v?: string | string[]) => {
    const t = Array.isArray(v) ? v.join(', ') : v;
    return t ? <div><b>{label}</b> {t}</div> : null;
  };
  return (
    <div className="statblock">
      <div className="sb-name">{m.name}</div>
      <div className="sb-sub">{SIZE_LABEL[m.size]} · {m.type}, {m.alignment}</div>
      {m.desc && <div className="sb-desc">{m.desc}</div>}
      <div className="sb-rule" />
      <div><b>Classe de Armadura</b> {m.ac}{m.acNote ? ` (${m.acNote})` : ''}</div>
      <div><b>Pontos de Vida</b> {hp ? `${hp.now}/${hp.max}` : avgHp(m.hp)}{/d/.test(m.hp) ? ` (${m.hp})` : ''}</div>
      <div><b>Deslocamento</b> {speedText(m)}</div>
      <div className="sb-rule" />
      <div className="sb-abil">
        {ABILS.map((a) => (
          <div key={a}><b>{ABILITY_LABEL[a]}</b><span>{m.abilities[a]} ({fmt(mod(m.abilities[a]))})</span></div>
        ))}
      </div>
      <div className="sb-rule" />
      {line('Testes de Resistência', saves)}
      {line('Perícias', skills)}
      {line('Vulnerabilidades', m.vulnerable)}
      {line('Resistências', m.resist)}
      {line('Imunidades a dano', m.immune)}
      {line('Imunidades a condição', m.condImmune)}
      <div><b>Sentidos</b> {[m.senses, `Percepção passiva ${passiveOf(m)}`].filter(Boolean).join(', ')}</div>
      {line('Idiomas', m.languages || '—')}
      <div><b>Nível de Desafio</b> {crLabel(m.cr)} ({crXp(m.cr).toLocaleString('pt-BR')} XP) · proficiência +{crProf(m.cr)}</div>
      <div className="sb-rule" />
      {(m.traits ?? []).map((t, i) => <p key={'t' + i}><b><i>{t.name}.</i></b> {t.desc}</p>)}
      <div className="sb-h">Ações</div>
      {m.multiattack && <p><b><i>Ataque Múltiplo.</i></b> {m.multiattack}</p>}
      {m.attacks.map((a, i) => <p key={'a' + i}><b><i>{a.name}.</i></b> {attackLine(a)}</p>)}
      {(m.actions ?? []).map((t, i) => <p key={'x' + i}><b><i>{t.name}.</i></b> {t.desc}</p>)}
      {!!m.reactions?.length && <div className="sb-h">Reações</div>}
      {(m.reactions ?? []).map((t, i) => <p key={'r' + i}><b><i>{t.name}.</i></b> {t.desc}</p>)}
      {!!m.legendary?.length && <div className="sb-h">Ações lendárias</div>}
      {(m.legendary ?? []).map((t, i) => <p key={'l' + i}><b><i>{t.name}.</i></b> {t.desc}</p>)}
    </div>
  );
}
