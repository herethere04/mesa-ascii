import { HpFill, TempHp } from './HpFill';
import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { send } from '../net/session';
import { ABILITY_LABEL, SKILL_ABILITY, SKILL_LABEL, armorClass, mod, passivePerception, saveBonus, skillBonus } from '../game/templates';
import { attackOptions, speedOf } from '../game/engine';
import { abilityScore, attuneState } from '../game/sintonia';

const ATT_TXT: Record<string, string> = { attuned: ' · ✦ sintonizado', attuning: ' · sintonizando…', ending: ' · desfazendo a sintonia…', idle: ' · sem sintonia (poderes adormecidos)', none: '' };
import { fmtMod } from '../game/dice';
import { crLabel, statPatch } from '../game/dnd/monstros';
import { ABILITY_NAME, FEAT, SPELL } from '../game/dnd/dados';
import { DARK_GIFT } from '../game/dnd/ravenloft';
import { LIGHT_SOURCES, sensesOf, sensesText, sightRange } from '../game/vision';
import { ITEMS, SLOT_LABEL, item } from '../game/items';
import { SLOTS, type Ability, type AttackKey, type Creature, type GameState, type ItemDef, type Skill } from '../game/types';
import { useFigurePortrait } from './useFigurePortrait';
import { MonsterEditor } from './bestiario/MonsterEditor';
import { StatBlock } from './bestiario/StatBlock';
import { Ic, SpellIcon, UiIcon } from './icones';

// Ficha do personagem como uma folha A4 de pergaminho: cabeçalho com retrato, faixa de números,
// atributos e perícias, ataques e equipamento, magia, e no fim os traços, o horror e (para o mestre) a edição.

const ABILITIES = Object.keys(ABILITY_LABEL) as Ability[];
const NAME_TO_ITEM: Record<string, ItemDef> = Object.fromEntries(Object.values(ITEMS).map((d) => [d.name.toLowerCase(), d]));
/** Nomes do bestiário que diferem do nome do item no catálogo. */
const NAME_ALIAS: Record<string, string> = {
  'espada grande': 'greatsword', 'clava pesada': 'greatclub', 'escudo com cravos': 'shield', 'pancada de escudo': 'shield',
  'lâmina de brasas': 'ember_blade', 'pedra': 'sling',
};

/** Item que representa o ataque (para o ícone): a arma na mão, ou uma parecida pelo nome no bloco do monstro. */
export function attackItem(c: Creature, key: AttackKey, name: string): ItemDef | undefined {
  if (key === 'main' || key === 'thrown') return item(c.equipment.mainHand);
  if (key === 'bite') return ITEMS.bite;
  // "Machado Grande (humano ou híbrido)", "Maça-estrela", "Lança arremessada (humano)" → nome do item
  const n = name.toLowerCase().replace(/\(.*?\)/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const base = n.replace(/ arremessad[ao]$/, '');
  const id = NAME_ALIAS[base];
  return NAME_TO_ITEM[base] ?? (id ? ITEMS[id] : undefined)
    ?? (/garra/.test(n) ? ITEMS.claws : /mordida|presa/.test(n) ? ITEMS.bite : undefined);
}

/** Marcador de proficiência desenhado: vazio, proficiente ou especialista. */
const Mark = ({ lvl }: { lvl: 0 | 1 | 2 }) => <i className={`fa-mark m${lvl}`} />;

const Sec = ({ title, icon, children, className }: { title: string; icon?: string; children: ReactNode; className?: string }) => (
  <section className={`fa-sec ${className ?? ''}`}>
    <h3>{icon && <UiIcon id={icon} />}{title}</h3>
    {children}
  </section>
);

/** Campo que só envia ao sair dele ou no Enter (a mesa não recebe uma mudança por letra). */
function Edit({ value, onSave, ...rest }: { value: string | number; onSave: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value'>) {
  const [text, setText] = useState<string | null>(null);
  return <input {...rest} value={text ?? value} onChange={(e) => setText(e.target.value)}
    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    onBlur={() => { if (text !== null && text !== String(value)) onSave(text); setText(null); }} />;
}

export function Ficha({ g, c, isDm, ctrl, canSee, noHp }: { g: GameState; c: Creature; isDm: boolean; ctrl: boolean; canSee: boolean; noHp: boolean }) {
  const [editStat, setEditStat] = useState(false);
  const photo = useFigurePortrait(c);
  const atks = attackOptions(c);
  const players = Object.values(g.players);
  const roll = (expr: string, label: string, test: { check?: Skill | Ability; save?: Ability } = {}) => ctrl && send({ t: 'roll', expr, creature: c.id, ...test, label: `${label} (${c.name})`.slice(0, 80) });
  const sc = c.spellcasting;
  const gems = (n: number, used: number) => Array.from({ length: n }, (_, k) => <i key={k} className={`fa-gem ${k < n - used ? 'on' : ''}`} />);
  const gear = SLOTS.map((sl) => ({ sl, it: c.equipment[sl] })).filter((x) => !!item(x.it));
  const feats = (c.feats ?? []).map((id) => FEAT[id]?.name ?? id);
  const gift = c.darkGift ? DARK_GIFT[c.darkGift] : undefined;
  const horror = (c.stress ?? 0) > 0 || (c.exhaustion ?? 0) > 0 || !!c.curses?.length || !!c.fearSeeds?.length || !!c.inMist || !!gift;
  // monstro visto por quem não vê tudo (jogador ou tela de transmissão): CA secreta escondida (a vida segue `noHp`)
  const secret = !canSee && c.kind !== 'pc' && !c.ownerKey;
  const role = c.kind === 'pc' ? 'personagem de jogador' : c.hostile ? 'hostil' : 'neutro';

  return (
    <div className="fa-desk">
      <article className="fa-page">
        {/* cabeçalho */}
        <header className="fa-head">
          <div className="fa-portrait">{photo ? <img src={photo} alt="" draggable={false} /> : null}</div>
          <div className="fa-id">
            {isDm ? (
              <Edit key={c.id} className="fa-name edit" value={c.name} onSave={(v) => v.trim() && send({ t: 'dm.updateCreature', id: c.id, patch: { name: v.trim() } })} />
            ) : <h1 className="fa-name">{c.name}</h1>}
            <div className="fa-sub">{[c.raceName, c.className].filter(Boolean).join(' · ')}</div>
            <div className="fa-role">{role}{c.boss ? ' · chefe' : ''}{c.dead ? ' · morto' : ''}</div>
          </div>
          <div className="fa-level">
            <span>{c.stat ? 'Nível de desafio' : 'Nível'}</span>
            <b>{c.stat ? crLabel(c.stat.cr) : c.level}</b>
            {!c.stat && <em>proficiência {fmtMod(c.prof)}</em>}
          </div>
        </header>

        {/* números principais */}
        <div className="fa-band">
          <div className="fa-big hp">
            <UiIcon id="hp" />
            <div><b>{noHp ? '?' : <>{c.hp}<small>/{c.maxHp}</small><TempHp c={c} /></>}</b><span>Pontos de vida</span>
              <div className="fa-hpbar">{!noHp && <HpFill c={c} />}</div></div>
          </div>
          <div className="fa-big"><UiIcon id="ac" /><div><b>{secret && !c.acKnown ? '?' : armorClass(c)}</b><span>Classe de armadura</span></div></div>
          <div className="fa-big"><UiIcon id="speed" /><div><b>{(speedOf(c) * 0.3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m</b><span>Deslocamento</span></div></div>
          <div className="fa-big" onClick={() => roll(`1d20${fmtMod(mod(abilityScore(c, 'dex')))}`, 'Iniciativa')} title={ctrl ? 'clique para rolar' : undefined}>
            <UiIcon id="initiative" /><div><b>{fmtMod(mod(abilityScore(c, 'dex')))}</b><span>Iniciativa</span></div>
          </div>
          <div className="fa-big"><UiIcon id="perception" /><div><b>{passivePerception(c)}</b><span>Percepção passiva</span></div></div>
        </div>
        {c.conditions.length > 0 && <div className="fa-conds">{c.conditions.map((k) => <span key={k}>{k}</span>)}</div>}

        <div className="fa-cols">
          {/* atributos e resistências */}
          <Sec title="Atributos" className="fa-abil">
            {ABILITIES.map((a) => (
              <div key={a} className="fa-ab">
                <div className="fa-ab-main" onClick={() => roll(`1d20${fmtMod(mod(abilityScore(c, a)))}`, `Teste de ${ABILITY_NAME[a]}`, { check: a })} title={ctrl ? 'clique para rolar o teste' : undefined}>
                  <UiIcon id={`attr_${a}`} />
                  <span className="fa-ab-n">{ABILITY_NAME[a]}</span>
                  <b>{fmtMod(mod(abilityScore(c, a)))}</b>
                  <em title={abilityScore(c, a) !== c.abilities[a] ? `${c.abilities[a]} sem o item mágico` : undefined} className={abilityScore(c, a) !== c.abilities[a] ? 'magic' : undefined}>{abilityScore(c, a)}</em>
                </div>
                {canSee && (
                  <div className={`fa-save ${c.saves?.includes(a) ? 'prof' : ''}`} onClick={() => roll(`1d20${fmtMod(saveBonus(c, a))}`, `Resistência de ${ABILITY_NAME[a]}`, { save: a })}
                    title={ctrl ? 'clique para rolar a resistência' : undefined}>
                    <Mark lvl={c.saves?.includes(a) ? 1 : 0} /> resistência <b>{fmtMod(saveBonus(c, a))}</b>
                  </div>
                )}
              </div>
            ))}
          </Sec>

          {/* perícias */}
          {canSee ? (
            <Sec title="Perícias" className="fa-skills">
              {(Object.keys(SKILL_LABEL) as Skill[]).map((s) => {
                const lvl = c.expertise?.includes(s) ? 2 : c.skills.includes(s) ? 1 : 0;
                return (
                  <div key={s} className={`fa-skill ${lvl ? 'prof' : ''}`} onClick={() => roll(`1d20${fmtMod(skillBonus(c, s))}`, SKILL_LABEL[s], { check: s })} title={ctrl ? 'clique para rolar' : undefined}>
                    <Mark lvl={lvl} />
                    <span>{SKILL_LABEL[s]} <small>{ABILITY_LABEL[SKILL_ABILITY[s]]}</small></span>
                    <b>{fmtMod(skillBonus(c, s))}</b>
                  </div>
                );
              })}
              <div className="fa-legend"><Mark lvl={1} /> proficiente <Mark lvl={2} /> especialista</div>
            </Sec>
          ) : <Sec title="Perícias" className="fa-skills"><p className="fa-dim">Você não conhece os talentos desta criatura.</p></Sec>}
        </div>

        <div className="fa-cols">
          <Sec title="Ataques" icon="attack" className="fa-atks">
            {atks.map(({ key, info }, i) => (
              <div key={i} className="fa-atk">
                <span className="fa-atk-ic">{(() => { const d = attackItem(c, key, info.name); return d ? <Ic d={d} /> : <UiIcon id="unarmed" />; })()}</span>
                <div>
                  <b>{info.name}</b>
                  <span>{fmtMod(info.toHit)} para acertar · {info.damage}{info.dmgMod ? fmtMod(info.dmgMod) : ''} {info.damageType}</span>
                  {info.extra && <small>{info.extra}</small>}
                </div>
              </div>
            ))}
          </Sec>
          <Sec title="Equipamento" icon="gear" className="fa-gear">
            {canSee ? (gear.length ? gear.map(({ sl, it }) => {
              const d = item(it)!;
              return (
                <div key={sl} className="fa-gi">
                  <span className="fa-gi-ic"><Ic d={d} /></span>
                  <div><b>{d.name}</b><span>{sl === 'mainHand' ? 'Mão direita' : sl === 'offHand' ? 'Mão esquerda' : SLOT_LABEL[sl]}{d.attune ? ATT_TXT[attuneState(c, it!)] : ''}</span></div>
                </div>
              );
            }) : <p className="fa-dim">Nada equipado.</p>) : <p className="fa-dim">Você não sabe o que essa criatura carrega.</p>}
          </Sec>
        </div>

        {canSee && sc && (
          <Sec title="Magia" icon="spells" className="fa-magic">
            <div className="fa-mstats">
              {(sc.sources && sc.sources.length > 1 ? sc.sources : [{ className: 'Conjuração', ability: sc.ability, dc: sc.dc, attack: sc.attack }]).map((x) => (
                <div key={x.className}><span>{x.className} · {ABILITY_NAME[x.ability]}</span> CD <b>{x.dc}</b> · ataque <b>{fmtMod(x.attack)}</b></div>
              ))}
            </div>
            {sc.slots.some(Boolean) && (
              <div className="fa-slots">
                {sc.slots.map((n, i) => (n ? <span key={i}><small>{i + 1}º</small>{gems(n, sc.used[i] ?? 0)}</span> : null))}
              </div>
            )}
            {sc.pactSlots?.some(Boolean) && (
              <div className="fa-slots pact">
                <small>pacto</small>
                {sc.pactSlots.map((n, i) => (n ? <span key={i}><small>{i + 1}º</small>{gems(n, sc.pactUsed?.[i] ?? 0)}</span> : null))}
              </div>
            )}
            {sc.cantrips.length > 0 && <div className="fa-splist"><span className="fa-lbl">Truques</span>{sc.cantrips.map((id) => <span key={id} className="fa-sp" title={SPELL[id]?.desc}><SpellIcon id={id} level={0} />{SPELL[id]?.name ?? id}</span>)}</div>}
            {sc.spells.length > 0 && <div className="fa-splist"><span className="fa-lbl">Magias</span>{sc.spells.map((id) => <span key={id} className="fa-sp" title={SPELL[id]?.desc}><SpellIcon id={id} level={SPELL[id]?.level ?? 1} />{SPELL[id]?.name ?? id}</span>)}</div>}
          </Sec>
        )}

        <Sec title="Sentidos e traços" className="fa-traits">
          <p><span className="fa-lbl">Sentidos</span> {sensesText(sensesOf(c))}{c.light ? ` · ${LIGHT_SOURCES[c.light].name} acesa` : ''}
            {isDm && (
              <label className="fa-dv" title="Alcance da visão no escuro em metros (0 = não tem)">
                visão no escuro
                <Edit type="number" min={0} step={3} value={Math.round((sensesOf(c).darkvision ?? 0) * 0.3)}
                  onSave={(v) => send({ t: 'dm.updateCreature', id: c.id, patch: { senses: { ...sensesOf(c), darkvision: Math.round((+v || 0) / 0.3 / 5) * 5 || undefined } } })} /> m
              </label>
            )}
          </p>
          <p><span className="fa-lbl">Visão clara</span> até {(sightRange(c) * 0.3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m em volta; além disso, só penumbra
            {isDm && (
              <label className="fa-dv" title="Alcance da visão clara em metros (0 = padrão: o maior sentido da ficha, no mínimo 18 m)">
                alcance
                <Edit type="number" min={0} step={3} value={Math.round((sensesOf(c).sight ?? 0) * 0.3)}
                  onSave={(v) => send({ t: 'dm.updateCreature', id: c.id, patch: { senses: { ...sensesOf(c), sight: Math.round((+v || 0) / 0.3 / 5) * 5 || undefined } } })} /> m
              </label>
            )}
          </p>
          {canSee && !!c.weaponProfs?.length && <p><span className="fa-lbl">Armas</span> {c.weaponProfs.join(', ')}</p>}
          {canSee && feats.length > 0 && <p><span className="fa-lbl">Talentos</span> {feats.join(', ')}</p>}
          {!!c.resist?.length && <p><span className="fa-lbl">Resistências</span> {c.resist.join(', ')}</p>}
        </Sec>

        {canSee && horror && (
          <Sec title="Sombras" className="fa-horror">
            {gift && <p><span className="fa-lbl">Dom Sombrio</span> {gift.name}</p>}
            <div className="fa-meters">
              {(c.stress ?? 0) > 0 && <span>Estresse <b>{c.stress}</b></span>}
              {(c.exhaustion ?? 0) > 0 && <span>Exaustão <b>{c.exhaustion}/6</b></span>}
              {c.inMist && <span className="mist">dentro da névoa</span>}
            </div>
            {!!c.fearSeeds?.length && <p><span className="fa-lbl">Medos</span> {c.fearSeeds.join(', ')}</p>}
            {(c.curses ?? []).map((k, i) => (
              <p key={i} className="fa-curse"><b>{k.name}</b>: {k.burden}{k.resolution ? <small> (fim: {k.resolution})</small> : null}</p>
            ))}
          </Sec>
        )}

        {isDm && c.stat && (
          <Sec title={`Bloco de estatísticas · ND ${crLabel(c.stat.cr)}`} className="fa-stat">
            <details>
              <summary>mostrar o bloco</summary>
              <StatBlock m={c.stat} hp={{ now: c.hp, max: c.maxHp }} />
            </details>
            <button onClick={() => setEditStat(true)}>editar esta criatura</button>
            <span className="fa-dim"> só esta peça; para todas as próximas, edite no bestiário</span>
          </Sec>
        )}
        {editStat && c.stat && createPortal(
          <div className="overlay">
            <div className="creator bestiary"><div className="cr-body solo">
              <MonsterEditor initial={c.stat} onCancel={() => setEditStat(false)}
                onSave={(m) => { send({ t: 'dm.updateCreature', id: c.id, patch: statPatch(c, m) }); setEditStat(false); }} />
            </div></div>
          </div>,
          document.body,
        )}

        {isDm && (
          <Sec title="Mestre" className="fa-dm">
            <div className="fa-dmrow">
              <button onClick={() => send({ t: 'dm.heal', id: c.id, amount: -1 })}>−1 PV</button>
              <button onClick={() => send({ t: 'dm.heal', id: c.id, amount: 1 })}>+1 PV</button>
              <button onClick={() => send({ t: 'dm.heal', id: c.id, amount: c.maxHp })}>curar tudo</button>
              <button className={c.hostile ? 'danger' : ''} onClick={() => send({ t: 'dm.updateCreature', id: c.id, patch: { hostile: !c.hostile } })}>{c.hostile ? 'hostil' : 'neutro'}</button>
              <select value={c.ownerKey ?? ''} onChange={(e) => send({ t: 'dm.assign', id: c.id, ownerKey: e.target.value || null })}>
                <option value="">controlado pelo mestre</option>
                {players.map((p) => <option key={p.key} value={p.key}>jogador: {p.name}</option>)}
              </select>
            </div>
          </Sec>
        )}
        <footer className="fa-foot">Mesa Sombria · ficha de {c.name}</footer>
      </article>
    </div>
  );
}
