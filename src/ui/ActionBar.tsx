import { channelUses, longShotFlanked } from '../rust/combat';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { send } from '../net/session';
import { attackInfo, attackOptions, currentCombatant, offhandReady } from '../game/engine';
import { abilityScore } from '../game/sintonia';
import { dualWielder, weaponProficient } from '../game/armas';
import { Ic, ItemIcon, SpellIcon } from './icones';
import { ITEMS, item } from '../game/items';
import { dist } from '../game/grid';
import { fmtMod } from '../game/dice';
import { mod } from '../game/templates';
import {
  attacksPerAction, CAST_LABEL, castingStats, castTime, classLevel, classLevels, healAddsMod, knownSpells, maxTargets, slotChoices, spellArea, spellDamage,
  spellFriendly, spellHeal, spellKind, spellRange, targetMode, targetsDead,
} from '../game/magia';
import type { SpellDef } from '../game/dnd/tipos';
import type { Ability, AttackKey, Creature, GameState } from '../game/types';
import { visibleToMe } from './controller';
import { events, ui, useStore } from '../store';
import { boardLevel, checkmateReady, checkmateWait, pieceLeap, PIECES, promoCost, promotionOf, sorceryLeft, sorceryMax, type BasicPiece, type Piece } from '../game/tabuleiro';
import type { Renderer } from '../render/Renderer';
import { DOMAIN_BLOCKED, REVIVAL_SPELLS } from '../game/dnd/ravenloft';
import { DND_CLASS } from '../game/dnd/dados';
import { canSee, lightGrid, LIGHT_SOURCES, lightOptions, rangedField, laneHint, sightRange } from '../game/vision';
import { BackBtn, CloseBtn, HUD_ART } from './botoes';

// Barra de ações do painel do personagem: cada botão abre as opções que dá para usar agora
// (ataques, truques, magias, ação bônus, ações, itens e o que vai em cada mão). Escolhida a opção,
// aparece a lista de alvos ao alcance.

type Menu = 'attack' | 'cantrips' | 'spells' | 'bonus' | 'actions';
// abas da moldura do HUD: cada uma agrupa menus (Ações tem abas internas: Atacar, Ação bônus, Outras ações, Mãos)
const ACOES: Menu[] = ['attack', 'bonus', 'actions'];
const MAGIAS: Menu[] = ['spells', 'cantrips'];

type Step =
  | { kind: 'attack'; weapon: AttackKey; label: string; range: number; longRange: number; hostile: true; empower?: 'heal' | 'boost'; smite?: number; power?: boolean; cleave?: boolean }
  | { kind: 'cast'; sp: SpellDef; level: number }
  | { kind: 'promote'; piece: Piece };

const m = (sq: number) => `${(sq * 1.5).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;
const AB: Record<string, string> = { str: 'For', dex: 'Des', con: 'Con', int: 'Int', wis: 'Sab', cha: 'Car' };

/** Resumo curto de uma magia: tempo · alcance · teste/ataque · dano/cura. */
export function spellLine(sp: SpellDef, c: Creature, level = sp.level): string {
  const st = c.spellcasting ? castingStats(c, sp) : null;
  const k = spellKind(sp);
  const parts: string[] = [CAST_LABEL[castTime(sp)]];
  parts.push(sp.area && !sp.range.includes(sp.area) ? `${sp.range} · ${sp.area}` : sp.range);
  if (k === 'attack' && st) parts.push(`ataque ${fmtMod(st.attack)}`);
  if (k === 'save' && st) parts.push(`${AB[sp.save!]} CD ${st.dc}`);
  const dmg = spellDamage(sp, c, Math.max(1, level));
  if (dmg && k !== 'utility') parts.push(`${dmg} ${sp.damageType ?? ''}`.trim());
  const heal = spellHeal(sp, Math.max(1, level));
  if (heal && k === 'heal') parts.push(`cura ${heal}${healAddsMod(sp) && st ? fmtMod(mod(abilityScore(c, st.ability as Ability))) : ''}`);
  if (sp.concentration) parts.push('concentração');
  return parts.join(' · ');
}

/** Criaturas que dá para escolher como alvo (vistas, vivas, na mesma cena), mais perto primeiro. */
function candidates(g: GameState, c: Creature, isDm: boolean, allies: boolean, dead = false): Creature[] {
  return Object.values(g.creatures)
    .filter((t) => t.sceneId === c.sceneId && (dead ? t.dead || t.hp <= 0 : !t.dead) && (isDm || t.id === c.id || visibleToMe(g, t)))
    .sort((a, b) => {
      const fa = (a.hostile === c.hostile) === allies ? 0 : 1, fb = (b.hostile === c.hostile) === allies ? 0 : 1;
      return fa - fb || dist(c.x, c.y, a.x, a.y) - dist(c.x, c.y, b.x, b.y);
    });
}

/** Opção de lista, com um botãozinho que abre a descrição dentro da própria caixa. */
/** Detalhe grande (ícone grande, título e descrição completa) aberto pelo "?" de uma opção. */
interface Detail { icon: ReactNode; title: ReactNode; sub?: ReactNode; body?: ReactNode; spell?: SpellDef; act?: { label: string; off?: string; run: () => void } }
const DetailCtx = createContext<((d: Detail) => void) | null>(null);

/** Ícone grande de uma opção sem imagem: o símbolo do começo do rótulo (⚔, », ↶...). */
const glyphOf = (label: ReactNode) => (typeof label === 'string' ? [...label.trim()][0] ?? '✦' : '✦');

function Opt({ label, sub, onClick, off, title, desc, onInfo, icon, spell }: { label: ReactNode; sub?: ReactNode; onClick: () => void; off?: string; title?: string; desc?: ReactNode; onInfo?: () => void; icon?: ReactNode; spell?: SpellDef }) {
  const [open, setOpen] = useState(false);
  const show = useContext(DetailCtx);
  const big = show && (desc || spell) ? () => show({
    icon: icon ?? <span className="sp-ic glyph huge">{glyphOf(label)}</span>,
    title: typeof label === 'string' ? label.replace(/^\S+\s/, '') : label, sub, body: desc, spell, act: { label: 'Usar', off, run: onClick },
  }) : null;
  return (
    <div className={`ab-row ${open ? 'open' : ''}`}>
      <button className={`ab-opt ${off ? 'off' : ''}`} disabled={!!off} title={off || title} onClick={onClick}>
        <span className="ab-l">{label}</span>
        {(sub || off) && <span className="ab-s">{off || sub}</span>}
      </button>
      {onInfo ? (
        <button className="ab-info" title="ver a magia em detalhe" onClick={(e) => { e.stopPropagation(); onInfo(); }}>?</button>
      ) : big ? (
        <button className="ab-info" title="ver em detalhe" onClick={(e) => { e.stopPropagation(); big(); }}>?</button>
      ) : desc && (
        <button className="ab-info" title={open ? 'esconder a descrição' : 'ver a descrição'} onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>{open ? '−' : '?'}</button>
      )}
      {open && desc && <div className="ab-desc">{desc}</div>}
    </div>
  );
}

const PROP_TXT: Record<string, string> = {
  finesse: 'Acuidade: usa Força ou Destreza, a maior, no ataque e no dano.',
  light: 'Leve: com outra arma leve na outra mão, ataca com ela usando a ação bônus.',
  heavy: 'Pesada: criaturas Pequenas atacam com desvantagem.',
  twoHanded: 'Duas mãos: ocupa as duas mãos (sem escudo).',
  ranged: 'Distância: ataque com Destreza; desvantagem no alcance longo ou com inimigo ao lado.',
  thrown: 'Arremesso: pode ser jogada como ataque à distância, com o mesmo atributo do corpo a corpo.',
  reach: 'Alcance: ataca a até 3 m.',
  versatile: 'Versátil: pode ser usada com uma ou duas mãos.',
};

/** Ícone grande de um ataque: a imagem da arma na mão; ataques do bloco de estatísticas ficam com ⚔. */
function weaponIcon(c: Creature, key: AttackKey): ReactNode {
  const it = key === 'main' ? c.equipment.mainHand : key === 'off' ? c.equipment.offHand : null;
  const d = it && !c.stat?.attacks.length ? ITEMS[it.itemId] : undefined;
  return d ? <div className="sd-bigic"><ItemIcon d={d} /></div> : <span className="sp-ic glyph huge">⚔</span>;
}

/** Descrição de um ataque (arma, arremesso ou ataque do bloco de estatísticas). */
function attackDesc(c: Creature, key: AttackKey, info: ReturnType<typeof attackInfo>): ReactNode {
  const sa = typeof key === 'number' ? c.stat?.attacks[key] : undefined;
  const reach = info.ranged ? `alcance ${m(info.range)} (só em quem você vê)` : info.range > 1 ? `alcance ${m(info.range)}` : 'corpo a corpo (1,5 m)';
  // a segunda arma só soma o atributo ao dano se for negativo ou com o estilo Combate com Duas Armas
  const dm = key === 'off' && info.dmgMod > 0 && !c.styles?.includes('Combate com Duas Armas') ? 0 : info.dmgMod;
  const dmg = `${info.damage}${dm ? fmtMod(dm) : ''} de dano ${info.damageType}`;
  if (sa) return <>{`${sa.kind === 'melee' ? 'Ataque corpo a corpo' : 'Ataque à distância'}: ${fmtMod(info.toHit)} para acertar, ${reach}, ${dmg}.`}{info.extra ? <><br /><b>Efeito:</b> {info.extra}</> : null}</>;
  const w = item(key === 'off' ? c.equipment.offHand : c.equipment.mainHand);
  if (!w) return `Soco, chute ou cabeçada: ${fmtMod(info.toHit)} para acertar, ${dmg}.`;
  return (
    <>
      {key === 'thrown'
        ? `Joga ${w.name.toLowerCase()} no alvo: ${fmtMod(info.toHit)} para acertar, ${reach}, ${dmg}. Se acertar, a arma fica com o alvo (recupere saqueando ou furtando); se errar, ela se perde. Se houver outra igual na mochila, a mão saca na hora.`
        : `${fmtMod(info.toHit)} para acertar, ${reach}, ${dmg}.${key === 'off' && !c.styles?.includes('Combate com Duas Armas') ? ' A segunda arma não soma o atributo ao dano.' : ''}`}
      {!weaponProficient(c, (key === 'off' ? c.equipment.offHand : c.equipment.mainHand)?.itemId) && <div style={{ color: "#e0857a" }}>Sem proficiência com esta arma: o ataque não soma o bônus de proficiência ({fmtMod(c.prof)}).</div>}
      {w.desc && <><br /><span className="dim">{w.desc}</span></>}
      {(w.props ?? []).map((p) => PROP_TXT[p] && <div key={p} className="dim">• {PROP_TXT[p]}</div>)}
    </>
  );
}

/** Descrição de um item: texto, propriedades e números. */
function itemDesc(d: (typeof ITEMS)[string]): ReactNode {
  return (
    <>
      {d.desc}
      {d.heal && <div className="dim">Cura {d.heal} PV.</div>}
      {d.armor && <div className="dim">{d.armor.kind === 'shield' ? `+${d.armor.base} na CA.` : `CA ${d.armor.base}${d.armor.dexMax === null ? ' + Des' : d.armor.dexMax ? ` + Des (máx. ${d.armor.dexMax})` : ''}.`}</div>}
      {(d.props ?? []).map((p) => PROP_TXT[p] && <div key={p} className="dim">• {PROP_TXT[p]}</div>)}
    </>
  );
}

/** Descrição completa de uma magia. */
function spellDesc(sp: SpellDef): ReactNode {
  const k = spellKind(sp);
  return (
    <>
      {sp.desc}
      {sp.higher && <><br /><b>{sp.level ? 'Em nível maior' : 'Em níveis altos'}:</b> {sp.higher}</>}
      <div className="dim">{sp.school} · {sp.castingTime} · {sp.range} · {sp.components} · {sp.duration}{sp.ritual ? ' · ritual' : ''}</div>
      {k === 'utility' && <div className="dim">O efeito vai para o registro; o mestre aplica.</div>}
    </>
  );
}

const SAVE_NAME: Record<string, string> = { str: 'Força', dex: 'Destreza', con: 'Constituição', int: 'Inteligência', wis: 'Sabedoria', cha: 'Carisma' };

/** Página de uma magia: imagem grande, dados completos, conjurar e voltar à lista. */
/** Página da magia: ícone grande, dados e descrição. Sem `c` (criação de personagem), usa o nível `level`. */
export function SpellDetail({ sp, c, level = 1, back, backLabel = 'voltar às magias', notes, actions }: {
  sp: SpellDef; c?: Creature; level?: number; back: () => void; backLabel?: string; notes?: ReactNode; actions?: ReactNode;
}) {
  const st = c?.spellcasting ? castingStats(c, sp) : null;
  const k = spellKind(sp);
  const school = sp.school[0].toUpperCase() + sp.school.slice(1);
  const kind = sp.level ? `${school} de ${sp.level}º nível` : `Truque de ${sp.school}`;
  const dmg = spellDamage(sp, c ?? ({ level } as Creature), Math.max(1, sp.level));
  const heal = spellHeal(sp, Math.max(1, sp.level));
  const facts: [string, ReactNode][] = [
    ['Conjuração', <>{sp.castingTime}{sp.ritual ? ' ou ritual (+10 min)' : ''}</>],
    ['Alcance', sp.range],
    ...(sp.area && !sp.range.includes(sp.area) ? [['Área', sp.area] as [string, ReactNode]] : []),
    ['Componentes', sp.components],
    ['Duração', <>{sp.duration}{sp.concentration ? ' · concentração' : ''}</>],
    ...(k === 'attack' && st ? [['Ataque', `${sp.attack === 'melee' ? 'corpo a corpo' : 'à distância'} ${fmtMod(st.attack)}`] as [string, ReactNode]] : []),
    ...(sp.save ? [['Resistência', `${SAVE_NAME[sp.save]}${st ? ` · CD ${st.dc}` : ''}`] as [string, ReactNode]] : []),
    ...(dmg ? [['Dano', `${dmg} ${sp.damageType ?? ''}`.trim()] as [string, ReactNode]] : []),
    ...(heal ? [['Cura', `${heal}${healAddsMod(sp) && st && c ? fmtMod(mod(abilityScore(c, st.ability as Ability))) : healAddsMod(sp) ? ' + mod. de conjuração' : ''}`] as [string, ReactNode]] : []),
  ];
  const slots = c && sp.level ? slotChoices(c, sp.level) : [];
  return (
    <div className="sd">
      <div className="sd-head">
        <SpellIcon id={sp.id} level={sp.level} className="huge" />
        <div className="sd-title">
          <h3>{sp.name}</h3>
          <div className="sd-kind">{kind}{sp.ritual ? ' (ritual)' : ''}</div>
          <div className="sd-classes">{sp.classes.map((id) => DND_CLASS[id]?.name ?? id).join(' · ')}</div>
        </div>
      </div>
      <dl className="sd-facts">
        {facts.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}
      </dl>
      <p className="sd-desc">{sp.desc}</p>
      {sp.higher && <p className="sd-desc"><b>{sp.level ? 'Em nível maior' : 'Em níveis altos'}:</b> {sp.higher}</p>}
      {k === 'utility' && <p className="sd-desc dim">O efeito vai para o registro; o mestre aplica.</p>}
      {slots.length > 0 && (
        <div className="sd-slots">Espaços: {slots.map((s) => <span key={`${s.pact}${s.level}`} className={s.left > 0 ? '' : 'dim'}>{s.level}º{s.pact ? ' (pacto)' : ''} {s.left}</span>)}</div>
      )}
      {notes && <div className="sd-notes">{notes}</div>}
      <div className="sd-bar">
        <BackBtn className="sd-back" onClick={back} title={backLabel} />
        <span className="sd-acts">{actions}</span>
      </div>
    </div>
  );
}

export function ActionBar({ g, c, isDm, ctrl, renderer, extra }: { g: GameState; c: Creature; isDm: boolean; ctrl: boolean; renderer: Renderer; extra?: ReactNode }) {
  const [menu, setMenu] = useState<Menu | null>(null);
  const streaming = useStore(ui, (s) => s.stream);
  const [step, setStep] = useState<Step | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  // descrição aberta na escolha do alvo (magia ou ataque)
  const [stepDesc, setStepDesc] = useState(false);
  useEffect(() => setStepDesc(false), [step]);
  const [special, setSpecial] = useState<BasicPiece | null>(null);
  // magia aberta em detalhe (imagem grande + ficha completa)
  const [view, setView] = useState<SpellDef | null>(null);
  useEffect(() => setView(null), [menu]);
  // detalhe grande de qualquer outra opção (ataque, ação, poção, magia de ação bônus...)
  const [detail, setDetail] = useState<Detail | null>(null);
  useEffect(() => setDetail(null), [menu, step]);
  const [mate, setMate] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const close = () => { setMenu(null); setStep(null); setPicked([]); setSpecial(null); setMate(false); setView(null); setDetail(null); };
  useEffect(close, [c.id]);
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (detail) setDetail(null); else if (step) { setStep(null); setPicked([]); } else if (view) setView(null); else close(); } };
    // clique fora da janela só fecha: no mapa, o clique não chega ao tabuleiro (não anda nem seleciona)
    const down = (e: PointerEvent) => {
      if (!box.current || box.current.contains(e.target as Node)) return;
      close();
      if (e.button === 0 && e.target instanceof HTMLCanvasElement) {
        e.stopPropagation();
        window.addEventListener('pointerup', (u) => u.stopPropagation(), { capture: true, once: true });
      }
    };
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', down, true);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', down, true); };
  }, [menu, step, view]);

  const cb = g.combat;
  const inFight = !!cb?.order.some((o) => o.creatureId === c.id);
  const myTurn = !!cb && currentCombatant(g)?.id === c.id;
  const waiting = inFight && !myTurn;
  const notTurn = isDm ? `não é a vez de ${c.name}` : 'não é o seu turno';
  const down = c.conditions.includes('inconsciente');
  const actionFree = !inFight || (myTurn && !cb!.actionUsed);
  const attackFree = actionFree || (myTurn && !!cb!.attacksLeft);
  const bonusFree = !inFight || (myTurn && !cb!.bonusUsed);
  const { cantrips, spells } = knownSpells(c);
  const sc = c.spellcasting;
  const rogue = classLevel(c, 'rogue') >= 2;
  const fighter = classLevel(c, 'fighter') >= 1;
  const breakerLv = classLevels(c).find((k) => k.id === 'paladin' && k.sub === 'oathbreaker')?.level ?? 0;
  const undeadLv = c.classes?.some((k) => k.id === 'warlock' && k.sub === 'undead') ? classLevel(c, 'warlock') : 0;
  const potionBonus = (g.rules.potion ?? 'bonus') === 'bonus';
  const potions = c.inventory.filter((it) => ITEMS[it.itemId]?.type === 'potion');
  const bonusSpells = [...cantrips, ...spells].filter((sp) => castTime(sp) === 'bonus');
  const myPromo = promotionOf(c);

  const why = (free: boolean) => (down ? `${c.name} está inconsciente` : waiting ? notTurn : !free ? 'já usada neste turno' : '');


  const cast = (sp: SpellDef, level: number) => {
    const mode = targetMode(sp);
    if (mode === 'self' || mode === 'none') { send({ t: 'cast', id: c.id, spell: sp.id, level: level || undefined }); close(); return; }
    // teletransporte: o próximo clique no mapa escolhe a casa (Esc cancela)
    if (mode === 'cell') { close(); ui.set({ leap: { id: c.id, kind: 'spell', spell: sp.id, level } }); events.emit({ k: 'toast', to: 'all', text: `${sp.name}: clique na casa de destino (Esc cancela).`, tone: 'info' }); return; }
    setStep({ kind: 'cast', sp, level });
    setPicked([]);
  };

  const HARD_BLOCK = ['plane_shift', 'astral_projection', 'gate', 'banishment'];
  const domain = g.rules.domainMagic !== false;
  const freeLeft = (sp: SpellDef) => (sp.level > 0 && c.freeSpells?.[sp.id] ? c.freeSpells[sp.id] - (c.used?.[`free:${sp.id}`] ?? 0) : 0);
  const spellOff = (sp: SpellDef): string => {
    const t = castTime(sp);
    if (down) return `${c.name} está inconsciente`;
    if (domain && HARD_BLOCK.includes(sp.id)) return 'não funciona no domínio';
    if (t === 'long') return inFight ? `leva ${sp.castingTime}` : '';
    if (t === 'reaction') return '';
    if (waiting) return notTurn;
    if (inFight) {
      if (t === 'action' && !actionFree) return 'ação já usada';
      if (t === 'bonus' && !bonusFree) return 'ação bônus já usada';
      if (t === 'bonus' && (cb!.leveledSpell || cb!.bonusSpell)) return 'já conjurou outra magia';
      if (t === 'action' && sp.level > 0 && cb!.bonusSpell) return 'depois de magia bônus, só truque';
    }
    if (sp.level > 0 && freeLeft(sp) <= 0 && !slotChoices(c, sp.level).some((s) => s.left > 0)) return 'sem espaços';
    return '';
  };

  // ---------------------------------------------------------------- passo 2: escolher alvo
  let body: ReactNode = null;
  const lvB = boardLevel(c);
  if (step?.kind === 'promote') {
    const def = PIECES[step.piece];
    const cost = promoCost(step.piece, !!special);
    const left = sorceryLeft(c);
    const list = candidates(g, c, isDm, true).filter((t) => t.id !== c.id && !!t.hostile === !!c.hostile);
    const canMate = checkmateReady(g, c);
    body = (
      <>
        <div className="ab-head">
          <BackBtn onClick={() => { setStep(null); setSpecial(null); setMate(false); }} />
          <b>{def.icon} Promover a {def.name}</b>
          <span className="dim">{cost} ponto{cost > 1 ? 's' : ''} · você tem {left}</span>
        </div>
        {lvB >= 6 && (
          <div className="ab-toggles">
            {step.piece === 'queen'
              ? (['rook', 'knight', 'bishop'] as BasicPiece[]).map((p) => (
                <label key={p} title={PIECES[p].special}><input type="checkbox" checked={special === p} onChange={() => setSpecial(special === p ? null : p)} /> especial: {PIECES[p].name} (+1)</label>
              ))
              : <label title={def.special}><input type="checkbox" checked={!!special} onChange={() => setSpecial(special ? null : step.piece as BasicPiece)} /> especial (+1 ponto): {def.special}</label>}
          </div>
        )}
        {lvB >= 14 && (
          <div className="ab-toggles">
            <label title="inimigos nas casas que a peça ameaça testam Inteligência"><input type="checkbox" disabled={!canMate} checked={mate && canMate} onChange={() => setMate(!mate)} /> ♚ Xeque-Mate {canMate ? '(grátis)' : `(volta em ${checkmateWait(g, c)} rodada(s))`}</label>
          </div>
        )}
        <div className="ab-list">
          {cost > left && <div className="small bad">Pontos de feitiçaria insuficientes.</div>}
          {list.length === 0 && <div className="dim">nenhum aliado à vista</div>}
          {list.map((t) => {
            const d = dist(c.x, c.y, t.x, t.y), far = d > 12;
            const cur = promotionOf(t);
            return (
              <button key={t.id} className={`ab-opt tgt ally ${far ? 'off' : ''}`} disabled={far || cost > left} onMouseEnter={() => renderer.focus(t.x, t.y)}
                onClick={() => { send({ t: 'promote', id: c.id, target: t.id, piece: step.piece, special: special ?? undefined, checkmate: (mate && canMate) || undefined }); close(); }}>
                <span className="ab-l">{t.name}</span>
                <span className="ab-s">{m(d)}{far ? ' · fora de alcance (18 m)' : ''}{cur ? ` · hoje ${cur.name} (troca)` : ''}</span>
              </button>
            );
          })}
        </div>
      </>
    );
  } else if (step) {
    const isCast = step.kind === 'cast';
    const sp = isCast ? step.sp : null;
    const k = sp ? spellKind(sp) : 'attack';
    const friendly = sp ? spellFriendly(sp) : false;
    // Sombra Viva: Golpe Sombrio estende o alcance corpo a corpo em 3 m (usos = proficiência)
    const shadow = step.kind === 'attack' && !attackInfo(c, step.weapon).ranged && c.darkGift === 'living_shadow' && (c.used?.shadow ?? 0) < c.prof ? 2 : 0;
    const range = sp ? spellRange(sp) : step.kind === 'attack' ? step.longRange + shadow : 1;
    const max = sp ? (targetMode(sp) === 'area' ? 1 : maxTargets(sp, Math.max(1, step.kind === 'cast' ? step.level : 1))) : 1;
    const area = sp ? spellArea(sp) : null;
    const ranged = step.kind === 'attack' ? attackInfo(c, step.weapon).ranged : k === 'attack' && sp?.attack === 'ranged';
    const check = ranged ? rangedField(g, c) : null;
    // paladino de 2º nível ou mais, golpe corpo a corpo com arma e algum espaço livre
    const smiteWeapon = step.kind === 'attack' && !ranged && !c.stat?.attacks.length
      && ITEMS[(step.weapon === 'off' ? c.equipment.offHand : c.equipment.mainHand)?.itemId ?? '']?.type === 'weapon';
    const powerOk = smiteWeapon && !!c.feats?.includes('great_weapon_master')
      && !!ITEMS[(step.weapon === 'off' ? c.equipment.offHand : c.equipment.mainHand)?.itemId ?? '']?.props?.includes('heavy');
    const smiteLevels = smiteWeapon && classLevel(c, 'paladin') >= 2
      ? [...new Set(slotChoices(c, 1).filter((o) => o.left > 0).map((o) => o.level))].sort((x, y) => x - y) : [];
    const allowSelf = !!sp && (friendly || max > 1);
    // ataque e magia: só aparece quem o atacante enxerga (linha de visão e luz), que está ao alcance
    // (corpo a corpo 1,5 m, alcance da magia, alcance longo da arma) e sem a linha de tiro bloqueada
    const light = lightGrid(g, c.sceneId);
    // à distância (arma ou magia além do toque): também precisa estar dentro da visão clara
    const sight = Math.floor(sightRange(c) / 5);
    const distant = ranged || (!!sp && range > 1 && !area?.fromSelf);
    const list = candidates(g, c, isDm, friendly, !!sp && targetsDead(sp)).filter((t) => {
      if (t.id === c.id) return allowSelf;
      if (!canSee(g, c, t, light)) return false;
      if (!area?.fromSelf && dist(c.x, c.y, t.x, t.y) > range) return false;
      if (distant && dist(c.x, c.y, t.x, t.y) > sight) return false;
      return check?.(t) !== 'blocked';
    });
    const go = (ids: string[]) => {
      if (step.kind === 'attack') send({ t: 'attack', id: c.id, target: ids[0], weapon: step.weapon, empower: step.empower, smite: step.smite, power: step.power || undefined, cleave: step.cleave || undefined });
      else send({ t: 'cast', id: c.id, spell: step.sp.id, targets: ids, level: step.level || undefined });
      close();
    };
    body = (
      <>
        <div className="ab-head">
          <BackBtn onClick={() => { setStep(null); setPicked([]); }} />
          <b>{step.kind === 'attack' ? (step.cleave ? 'Ataque bônus: ' : '') + step.label + (step.power ? ' (−5/+10)' : '') + (step.empower === 'heal' ? ' (+PV)' : step.empower === 'boost' ? ' (+bônus)' : '') + (step.smite ? ` + Destruição Divina ${step.smite}º` : '') : `${step.sp.name}${step.level > step.sp.level ? ` (${step.level}º)` : ''}`}</b>
          <span className="dim">{sp && targetMode(sp) === 'area' ? 'mire numa criatura (centro da área)' : max > 1 ? `escolha até ${max} alvos` : 'escolha o alvo'}</span>
          <button className="ab-info" style={{ marginLeft: 'auto' }} title="ver em detalhe" onClick={() => setDetail(sp
            ? { icon: null, title: sp.name, spell: sp }
            : { icon: weaponIcon(c, step.kind === 'attack' ? step.weapon : 'main'), title: step.kind === 'attack' ? step.label : '', body: step.kind === 'attack' ? attackDesc(c, step.weapon, attackInfo(c, step.weapon)) : null })}>?</button>
        </div>
        {smiteLevels.length > 0 && step.kind === 'attack' && (
          // Destruição Divina: o espaço escolhido só é gasto se o golpe acertar
          <div className="ab-smite" title="Destruição Divina: ao acertar, gasta o espaço e causa 2d8 radiante (+1d8 por nível acima do 1º, máx. 5d8; +1d8 contra mortos-vivos e corruptores). Errou: o espaço não é gasto.">
            <span>Destruição Divina</span>
            <button className={!step.smite ? 'on' : ''} onClick={() => setStep({ ...step, smite: undefined })}>não</button>
            {smiteLevels.map((l) => (
              <button key={l} className={step.smite === l ? 'on' : ''} onClick={() => setStep({ ...step, smite: l })}>{l}º · {Math.min(l + 1, 5)}d8</button>
            ))}
          </div>
        )}
        {powerOk && step.kind === 'attack' && (
          <div className="ab-smite" title="Mestre de Armas Grandes: −5 na jogada de ataque e +10 no dano deste golpe.">
            <span>Golpe poderoso</span>
            <button className={!step.power ? 'on' : ''} onClick={() => setStep({ ...step, power: false })}>não</button>
            <button className={step.power ? 'on' : ''} onClick={() => setStep({ ...step, power: true })}>−5 acerto · +10 dano</button>
          </div>
        )}
        {stepDesc && <div className="ab-desc ab-stepdesc">{sp ? spellDesc(sp) : step.kind === 'attack' ? attackDesc(c, step.weapon, attackInfo(c, step.weapon)) : null}</div>}
        <div className="ab-list">
          {list.length === 0 && <div className="dim">ninguém à vista e ao alcance</div>}
          {list.map((t) => {
            const d = dist(c.x, c.y, t.x, t.y);
            // área a partir de você (cone, linha): o alvo só dá a direção
            const lane = check?.(t) ?? 'clear';
            const long = step.kind === 'attack' && d > step.range && d <= step.longRange;
            // tiro de longe em alvo flanqueado: rola normal (regra da casa)
            const eased = long && longShotFlanked(g, c, t);
            const on = picked.includes(t.id);
            const hp = (isDm && !streaming) || t.kind === 'pc' || t.ownerKey ? `${t.hp}/${t.maxHp}${t.tempHp ? ` +${t.tempHp}` : ''} PV` : '';
            return (
              <button key={t.id} className={`ab-opt tgt ${t.hostile !== c.hostile ? 'foe' : 'ally'} ${on ? 'on' : ''}`}
                onMouseEnter={() => renderer.focus(t.x, t.y)}
                onClick={() => {
                  if (max <= 1) return go([t.id]);
                  setPicked((p) => (p.includes(t.id) ? p.filter((x) => x !== t.id) : p.length < max ? [...p, t.id] : p));
                }}>
                <span className="ab-l">{max > 1 ? (on ? '☑ ' : '☐ ') : ''}{t.id === c.id ? `${t.name} (você)` : t.name}</span>
                <span className="ab-s">{m(d)}{lane !== 'clear' ? laneHint(lane) : eased ? ' · longe, mas flanqueado: rola normal' : long ? ' · desvantagem (longe)' : shadow && step.kind === 'attack' && d > step.longRange ? ' · Golpe Sombrio' : ''}{hp ? ` · ${hp}` : ''}{t.conditions.length ? ` · ${t.conditions.join(', ')}` : ''}</span>
              </button>
            );
          })}
        </div>
        {max > 1 && <button className="primary wide" disabled={!picked.length} onClick={() => go(picked)}>conjurar em {picked.length || '…'}</button>}
      </>
    );
  } else if (menu === 'attack') {
    const opts = attackOptions(c);
    body = (
      <div className="ab-list">
        {opts.map(({ key, info }) => {
          const off = why(attackFree);
          const pick = (empower?: 'heal' | 'boost') => setStep({ kind: 'attack', weapon: key, label: info.name, range: info.range, longRange: info.longRange, hostile: true, empower });
          const biteLeft = key === 'bite' ? c.prof - (c.used?.bite ?? 0) : 0;
          return (
            <div key={String(key)} className="ab-spell">
              <Opt label={`⚔ ${info.name}`} off={off} icon={weaponIcon(c, key)}
                sub={`${fmtMod(info.toHit)} · ${info.damage}${info.dmgMod ? fmtMod(info.dmgMod) : ''} ${info.damageType} · ${info.ranged ? `até ${m(info.range)}` : info.range > 1 ? 'alcance 3 m' : 'corpo a corpo'}`}
                desc={key === 'bite'
                  ? <>Mordida Faminta (Dhampir): 1d4 + Con perfurante, com vantagem se você estiver com metade dos PV ou menos. Ao acertar, pode fortalecer a mordida ({biteLeft} de {c.prof} usos até o descanso longo): recupera PV igual ao dano, ou ganha esse valor de bônus no próximo teste ou ataque.<br />{attackDesc(c, key, info)}</>
                  : attackDesc(c, key, info)}
                onClick={() => pick()} />
              {!off && biteLeft > 0 && (
                <span className="ab-up">
                  <button title="ao acertar, recupera PV igual ao dano" onClick={() => pick('heal')}>+PV</button>
                  <button title="ao acertar, ganha bônus igual ao dano no próximo teste ou ataque" onClick={() => pick('boost')}>+bônus</button>
                </span>
              )}
            </div>
          );
        })}
        {c.stat && (
          <div className="dim small">{c.stat.multiattack
            ? <>Ataques Múltiplos ({attacksPerAction(c)} por ação): {c.stat.multiattack}</>
            : 'Um ataque por ação (o bloco não tem Ataques Múltiplos).'}</div>
        )}
        {myTurn && !!cb?.attacksLeft && <div className="small gold">Ainda {cb.attacksLeft === 1 ? 'resta 1 ataque' : `restam ${cb.attacksLeft} ataques`} nesta ação ({c.stat ? 'Ataques Múltiplos' : 'Ataque Extra'}).</div>}
        {offhandReady(c) && <div className="dim small">Com uma arma em cada mão, o ataque da mão esquerda fica em “Ação bônus”.</div>}
      </div>
    );
  } else if ((menu === 'cantrips' || menu === 'spells') && view) {
    const sp = view;
    const off = spellOff(sp);
    const ups = slotChoices(c, sp.level).filter((s) => s.left > 0);
    const higher = [...new Set(ups.map((s) => s.level))];
    const free = freeLeft(sp);
    body = (
      <SpellDetail sp={sp} c={c} back={() => setView(null)}
        notes={<>
          {free > 0 && <div><b>Grátis:</b> {free} uso(s) sem gastar espaço, até o descanso longo.</div>}
          {domain && DOMAIN_BLOCKED[sp.id] && <div className="warn">⚠ No domínio: {DOMAIN_BLOCKED[sp.id]}.</div>}
          {domain && HARD_BLOCK.includes(sp.id) && <div className="warn">⚠ Não funciona no domínio.</div>}
          {domain && REVIVAL_SPELLS.includes(sp.id) && <div className="warn">⚠ No domínio: quem estava morto havia 24 h ou mais volta com uma loucura.</div>}
        </>}
        actions={sp.level === 0 || free > 0 || higher.length <= 1
          ? <button className="sd-cast" disabled={!!off} title={off} onClick={() => cast(sp, sp.level ? (free > 0 ? sp.level : higher[0] ?? sp.level) : 0)}>{off || `Conjurar${sp.level && !free && higher[0] && higher[0] > sp.level ? ` (${higher[0]}º)` : ''}`}</button>
          : off ? <button className="sd-cast" disabled>{off}</button>
          : <>{higher.map((l) => <button key={l} className="sd-cast" onClick={() => cast(sp, l)}>Conjurar {l}º</button>)}</>} />
    );
  } else if (menu === 'cantrips' || menu === 'spells') {
    const list = menu === 'cantrips' ? cantrips : spells;
    const levels = [...new Set(list.map((s) => s.level))];
    body = (
      <div className="ab-list">
        {sc && <div className="dim small">CD {sc.dc} · ataque {fmtMod(sc.attack)}{c.concentration ? ` · concentrado em ${[...cantrips, ...spells].find((x) => x.id === c.concentration)?.name ?? c.concentration}` : ''}</div>}
        {menu === 'spells' && (() => {
          // Destruição Divina (paladino 2º+): também aqui, junto das magias; leva à mira do golpe com o espaço escolhido
          const w = item(c.equipment.mainHand);
          if (classLevel(c, 'paladin') < 2 || c.stat?.attacks.length || w?.type !== 'weapon' || w.props?.includes('ranged')) return null;
          const lvls = [...new Set(slotChoices(c, 1).filter((o) => o.left > 0).map((o) => o.level))].sort((x, y) => x - y);
          const info = attackInfo(c, 'main');
          const go = (l: number) => setStep({ kind: 'attack', weapon: 'main', label: info.name, range: info.range, longRange: info.longRange, hostile: true, smite: l });
          const off = why(attackFree) || (lvls.length ? undefined : 'sem espaços');
          return (
            <div className="ab-spell">
              <Opt label={`✦ Destruição Divina (${info.name})`} off={off}
                sub={`ao acertar: +${Math.min((lvls[0] ?? 1) + 1, 5)}d8 radiante${classLevels(c).some((k) => k.id === 'paladin' && k.sub === 'oathbreaker') ? ' (sombra)' : ''} · gasta o espaço só se acertar`}
                desc="Ataque corpo a corpo com a arma; se acertar, gasta o espaço e soma 2d8 radiante (+1d8 por nível acima do 1º, máx. 5d8; +1d8 contra mortos-vivos e corruptores). Errou: o espaço não é gasto."
                onClick={() => lvls.length && go(lvls[0])} />
              {!off && lvls.length > 1 && <span className="ab-up">{lvls.map((l) => <button key={l} title={`espaço de ${l}º nível: ${Math.min(l + 1, 5)}d8`} onClick={() => go(l)}>{l}º</button>)}</span>}
            </div>
          );
        })()}
        {list.length === 0 && <div className="dim">{menu === 'cantrips' ? 'Nenhum truque.' : 'Nenhuma magia preparada.'}</div>}
        {levels.map((lv) => (
          <div key={lv}>
            {lv > 0 && <div className="ab-lvl">{lv}º nível <SlotPips c={c} level={lv} /></div>}
            {list.filter((s) => s.level === lv).map((sp) => {
              const off = spellOff(sp);
              const ups = slotChoices(c, sp.level).filter((s) => s.left > 0);
              const higher = [...new Set(ups.map((s) => s.level))];
              return (
                <div key={sp.id} className="ab-spell">
                  <Opt label={<><SpellIcon id={sp.id} level={sp.level} />{sp.name}{freeLeft(sp) > 0 ? ' · grátis' : ''}</>} sub={spellLine(sp, c)} off={off} onInfo={() => setView(sp)}
                    desc={<>{spellDesc(sp)}{freeLeft(sp) > 0 && <><br /><b>Grátis</b>: {freeLeft(sp)} uso(s) sem gastar espaço, até o descanso longo.</>}{domain && DOMAIN_BLOCKED[sp.id] && <><br />⚠ No domínio: {DOMAIN_BLOCKED[sp.id]}.</>}{domain && REVIVAL_SPELLS.includes(sp.id) && <><br />⚠ No domínio: quem estava morto havia 24 h ou mais volta com uma loucura.</>}</>}
                    onClick={() => cast(sp, sp.level ? (freeLeft(sp) > 0 ? sp.level : higher[0] ?? sp.level) : 0)} />
                  {!off && (higher.length > 1 || (freeLeft(sp) <= 0 && (higher[0] ?? 0) > sp.level)) && (
                    <span className="ab-up">{higher.map((l) => <button key={l} title={`conjurar com espaço de ${l}º nível${sp.higher ? ': ' + sp.higher : ''}`} onClick={() => cast(sp, l)}>{l}º</button>)}</span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  } else if (menu === 'bonus') {
    const bw = why(bonusFree);
    const offItem = item(c.equipment.offHand);
    const cleaveInfo = cb?.cleave && myTurn ? attackInfo(c, 'main') : null;
    body = (
      <div className="ab-list">
        {cleaveInfo && (
          <Opt label={`⚔ Ataque bônus: ${cleaveInfo.name}`} off={bw}
            sub="Mestre de Armas Grandes (crítico ou derrubada neste turno)"
            desc="O talento libera um ataque com a arma corpo a corpo como ação bônus depois de um crítico ou de levar alguém a 0 PV."
            onClick={() => setStep({ kind: 'attack', weapon: 'main', label: cleaveInfo.name, range: cleaveInfo.range, longRange: cleaveInfo.longRange, hostile: true, cleave: true })} />
        )}
        {offhandReady(c) && (() => {
          const info = attackInfo(c, 'off');
          const needs = inFight && !cb?.lightAttack ? 'ataque antes com a mão direita' : '';
          return <Opt label={`⚔ ${offItem!.name} (mão esquerda)`} off={bw || needs} desc={<>Combater com Duas Armas: depois de atacar com uma arma {dualWielder(c) ? 'corpo a corpo' : 'leve'} na mão direita, ataca com a arma da esquerda usando a ação bônus.{dualWielder(c) ? ' O talento Ambidestro dispensa armas leves.' : ''}<br />{attackDesc(c, 'off', info)}</>} sub={`${fmtMod(info.toHit)} · ${info.damage}${c.styles?.includes('Combate com Duas Armas') && info.dmgMod ? fmtMod(info.dmgMod) : ''} ${info.damageType}`}
            onClick={() => setStep({ kind: 'attack', weapon: 'off', label: `${offItem!.name} (mão esquerda)`, range: info.range, longRange: info.longRange, hostile: true })} />;
        })()}
        {undeadLv > 0 && <Opt label="💀 Forma do Pavor" off={bw || (c.effects?.some((e) => e.dread) ? 'já está na forma' : (c.used?.dread ?? 0) >= c.prof ? 'sem usos (volta no descanso longo)' : '')}
          sub={`1d10+${undeadLv} PV temporários · ${c.prof - (c.used?.dread ?? 0)}/${c.prof} usos`}
          desc="Bruxo do Morto-vivo: por 1 minuto ganha PV temporários, fica imune a medo e, uma vez por turno, quem você acertar testa Sabedoria ou fica amedrontado até o fim do seu próximo turno."
          onClick={() => { send({ t: 'act', id: c.id, act: 'dread', bonus: true }); close(); }} />}
        {fighter && <Opt label="❤ Retomar o Fôlego" off={bw || ((c.used?.secondWind ?? 0) >= 1 ? 'já usado (volta no descanso)' : '')} sub={`recupera 1d10+${classLevel(c, 'fighter')} PV`} desc="Guerreiro: com a ação bônus, recupera 1d10 + nível de guerreiro em PV. Uma vez; volta num descanso curto ou longo."  onClick={() => { send({ t: 'act', id: c.id, act: 'secondWind' }); close(); }} />}
        {rogue && <>
          <Opt label="» Disparada (Ação Ardilosa)" off={inFight ? bw : 'só em combate'} desc="Ladino: a Ação Ardilosa deixa usar Disparada, Desengajar ou Esconder com a ação bônus. Disparada soma de novo o seu deslocamento neste turno."  sub={`+${m(c.speed / 5)} de deslocamento`} onClick={() => { send({ t: 'act', id: c.id, act: 'dash', bonus: true }); close(); }} />
          <Opt label="↶ Desengajar (Ação Ardilosa)" off={inFight ? bw : 'só em combate'} desc="Pelo resto do turno, sair de perto dos inimigos não provoca ataques de oportunidade."  sub="sair sem ataques de oportunidade" onClick={() => { send({ t: 'act', id: c.id, act: 'disengage', bonus: true }); close(); }} />
          <Opt label="◌ Esconder (Ação Ardilosa)" off={bw} desc="Rola Destreza (Furtividade). O mestre compara com a Percepção de quem procura você; sem estar fora de vista, não dá para se esconder."  sub="teste de Furtividade" onClick={() => { send({ t: 'act', id: c.id, act: 'hide', bonus: true }); close(); }} />
        </>}
        {potionBonus && potions.map((it) => (
          <Opt key={it.uid} label={<><Ic d={ITEMS[it.itemId]} /> Beber {ITEMS[it.itemId].name}{it.qty > 1 ? ` (x${it.qty})` : ''}</>} off={bw} sub={ITEMS[it.itemId].heal ? `cura ${ITEMS[it.itemId].heal}` : undefined} desc={itemDesc(ITEMS[it.itemId])} icon={<div className="sd-bigic"><ItemIcon d={ITEMS[it.itemId]} /></div>}
            onClick={() => { send({ t: 'useItem', id: c.id, itemUid: it.uid }); close(); }} />
        ))}
        {bonusSpells.map((sp) => (
          <Opt key={sp.id} label={<><SpellIcon id={sp.id} level={sp.level} />{sp.name}{sp.level ? ` (${sp.level}º)` : ''}</>} sub={spellLine(sp, c)} off={spellOff(sp)} desc={spellDesc(sp)} spell={sp}
            onClick={() => cast(sp, sp.level ? slotChoices(c, sp.level).find((s) => s.left > 0)?.level ?? sp.level : 0)} />
        ))}
        {!rogue && myPromo?.bonusDisengage && (
          <Opt label="↶ Desengajar (peça)" off={inFight ? bw : 'só em combate'} sub="sair sem ataques de oportunidade" desc={`Promovido a ${myPromo.name}: Desengajar com a ação bônus.`} onClick={() => { send({ t: 'act', id: c.id, act: 'disengage', bonus: true }); close(); }} />
        )}
        {lvB > 0 && <>
          <div className="ab-lvl">♟ Mestre do Tabuleiro <SorceryPips c={c} /></div>
          {(Object.keys(PIECES) as Piece[]).map((p) => {
            const d = PIECES[p];
            const queenUsed = p === 'queen' && (c.used?.queen ?? 0) >= 1;
            return <Opt key={p} label={`${d.icon} Promoção: ${d.name}`} sub={`${d.cost} ponto${d.cost > 1 ? 's' : ''} · ${d.short}`}
              off={bw || (queenUsed ? 'Rainha já usada (volta no descanso longo)' : sorceryLeft(c) < d.cost ? 'pontos insuficientes' : '')}
              desc={<>Ação bônus, aliado a até 18 m, dura 1 minuto. {d.short}.{lvB >= 6 && <><br /><b>Especial (+1 ponto):</b> {d.special}.</>}{lvB >= 18 ? <div className="dim">Rei Absoluto: várias peças em jogo ao mesmo tempo.</div> : <div className="dim">Só uma peça sua em jogo por vez: promover outro aliado encerra a anterior.</div>}</>}
              onClick={() => { setStep({ kind: 'promote', piece: p }); setSpecial(null); setMate(false); }} />;
          })}
          {Object.values(g.creatures).filter((t) => promotionOf(t)?.by === c.id).map((t) => (
            <Opt key={t.id} label={`✕ Encerrar promoção de ${t.name} (${promotionOf(t)!.name})`} sub="grátis · os pontos não voltam" onClick={() => { send({ t: 'unpromote', id: c.id, target: t.id }); close(); }} />
          ))}
        </>}
        {lvB === 0 && sorceryMax(c) > 0 && <div className="dim small">Pontos de feitiçaria <SorceryPips c={c} /></div>}
        {!offhandReady(c) && !fighter && !rogue && !(potionBonus && potions.length) && !bonusSpells.length && !lvB && !myPromo?.bonusDisengage && (
          <div className="dim">Nada para fazer com a ação bônus agora. (Ela vem de classe, magia ou de beber poção.)</div>
        )}
      </div>
    );
  } else if (menu === 'actions') {
    const aw = why(actionFree);
    const fightOnly = inFight ? aw : 'só em combate';
    body = (
      <div className="ab-list">
        <Opt label="» Disparada" off={fightOnly} desc="Gasta a ação para andar de novo o seu deslocamento neste turno."  sub={`+${m(c.speed / 5)} de deslocamento neste turno`} onClick={() => { send({ t: 'act', id: c.id, act: 'dash' }); close(); }} />
        <Opt label="↶ Desengajar" off={fightOnly} desc="Gasta a ação: pelo resto do turno, sair do alcance dos inimigos não provoca ataques de oportunidade."  sub="sair de perto sem ataques de oportunidade" onClick={() => { send({ t: 'act', id: c.id, act: 'disengage' }); close(); }} />
        <Opt label="◇ Esquivar" off={fightOnly} desc="Gasta a ação: até o começo do seu próximo turno, ataques contra você têm desvantagem se você vê o atacante."  sub="ataques contra você com desvantagem até seu próximo turno" onClick={() => { send({ t: 'act', id: c.id, act: 'dodge' }); close(); }} />
        <Opt label="◌ Esconder" off={aw} desc="Gasta a ação e rola Destreza (Furtividade). O mestre compara com a Percepção de quem procura você."  sub="teste de Furtividade" onClick={() => { send({ t: 'act', id: c.id, act: 'hide' }); close(); }} />
        {breakerLv >= 3 && <Opt label="☠ Aspecto Terrível" off={aw || ((c.used?.channel ?? 0) >= channelUses(breakerLv) ? 'Canalizar Divindade já usado (volta no descanso curto ou longo)' : '')}
          sub={`Canalizar Divindade · inimigos a 9 m · Sabedoria CD ${c.spellcasting?.dc ?? '?'}`}
          desc="Quebrador de Juramento: gasta a ação e o Canalizar Divindade para virar uma figura de pavor. Cada inimigo a até 9 m que vê você testa Sabedoria ou fica amedrontado por 1 minuto. Quem termina o turno a mais de 9 m de você repete o teste e, se passar, o medo acaba."
          onClick={() => { send({ t: 'act', id: c.id, act: 'aspect' }); close(); }} />}
        {breakerLv >= 3 && (() => {
          // mortos-vivos à vista a até 9 m (o mais perto primeiro)
          const light = lightGrid(g, c.sceneId);
          const undead = Object.values(g.creatures).filter((t) => t.sceneId === c.sceneId && !t.dead && t.id !== c.id && /morto-vivo/i.test(t.stat?.type ?? '')
            && dist(c.x, c.y, t.x, t.y) <= 6 && canSee(g, c, t, light) && !t.effects?.some((e) => e.control && e.by === c.id))
            .sort((a, b) => dist(c.x, c.y, a.x, a.y) - dist(c.x, c.y, b.x, b.y));
          const spent = (c.used?.channel ?? 0) >= channelUses(breakerLv) ? 'Canalizar Divindade já usado (volta no descanso curto ou longo)' : '';
          const desc = 'Quebrador de Juramento: gasta a ação e o Canalizar Divindade. Um morto-vivo a até 9 m que você vê testa Sabedoria; se falhar, obedece a você por 24 horas (ou até usar de novo em outro). No turno dele, o jogo passa para ele e você o comanda; depois volta para você. Mortos-vivos de ND igual ou maior que seu nível de paladino não obedecem.';
          if (!undead.length) return <Opt label="💀 Controlar Mortos-Vivos" off="nenhum morto-vivo à vista a 9 m" desc={desc} onClick={() => {}} />;
          return undead.map((t) => (
            <Opt key={t.id} label={`💀 Controlar Mortos-Vivos: ${t.name}`} off={aw || spent} sub={`Canalizar Divindade · Sabedoria CD ${c.spellcasting?.dc ?? '?'}`} desc={desc}
              onClick={() => { send({ t: 'act', id: c.id, act: 'control', target: t.id }); close(); }} />
          ));
        })()}
        {lvB >= 6 && <Opt label="♚ Salto do Rei" off={waiting ? notTurn : sorceryLeft(c) < 2 ? 'precisa de 2 pontos de feitiçaria' : ''} sub="2 pontos · sem ação · até 3 m" desc="Salta até 3 m em qualquer direção, por cima de obstáculos e criaturas, sem gastar deslocamento e sem provocar ataques de oportunidade. Depois de clicar, escolha a casa no mapa (Esc cancela)." onClick={() => { close(); ui.set({ leap: { id: c.id, kind: 'king' } }); }} />}
        {pieceLeap(c) && <Opt label={pieceLeap(c) === 'knight' ? '♞ Salto do Cavalo' : '♛ Salto da Rainha'} off={waiting ? notTurn : ''} sub={`sem ação · ${pieceLeap(c) === 'knight' ? 'em L' : 'até 3 m'} · uma vez`} desc="Benefício especial da peça: pula por cima de tudo, sem provocar ataques de oportunidade, e termina num espaço livre. Uma vez por promoção. Escolha a casa no mapa (Esc cancela)." onClick={() => { close(); ui.set({ leap: { id: c.id, kind: 'piece' } }); }} />}
        {c.light
          ? <Opt label={<><Ic d={ITEMS[LIGHT_SOURCES[c.light].item ?? '']} /> Apagar {LIGHT_SOURCES[c.light].name.toLowerCase()}</>} sub="a luz se apaga" onClick={() => { send({ t: 'light', id: c.id, source: null }); close(); }} />
          : lightOptions(c).map((l) => (
            <Opt key={l} label={<><Ic d={ITEMS[LIGHT_SOURCES[l].item ?? '']} /> Acender {LIGHT_SOURCES[l].name.toLowerCase()}</>}
              sub={`luz plena ${(LIGHT_SOURCES[l].bright * 0.3).toLocaleString('pt-BR')} m + penumbra ${(LIGHT_SOURCES[l].dim * 0.3).toLocaleString('pt-BR')} m`}
              onClick={() => { send({ t: 'light', id: c.id, source: l }); close(); }} />
          ))}
        {myPromo && <Opt label={`✕ Deixar de ser ${myPromo.name}`} sub="encerra a promoção (grátis)" onClick={() => { send({ t: 'unpromote', id: c.id, target: c.id }); close(); }} />}
        {!potionBonus && potions.map((it) => (
          <Opt key={it.uid} label={<><Ic d={ITEMS[it.itemId]} /> Beber {ITEMS[it.itemId].name}</>} off={aw} sub="Usar um Objeto" desc={itemDesc(ITEMS[it.itemId])} icon={<div className="sd-bigic"><ItemIcon d={ITEMS[it.itemId]} /></div>} onClick={() => { send({ t: 'useItem', id: c.id, itemUid: it.uid }); close(); }} />
        ))}
      </div>
    );
  }

  // abas internas dentro da janela de opções
  const S = (id: Menu, label: string, cls = '', title?: string) => (
    <button className={`${menu === id ? 'on' : ''} ${cls}`} title={title} onClick={() => { setStep(null); setPicked([]); setMenu(id); }}>{label}</button>
  );
  const hasSpells = !!sc && (cantrips.length > 0 || spells.length > 0);
  const dead = c.dead || !ctrl;
  const inAcoes = !!menu && ACOES.includes(menu);
  const inMagias = !!menu && MAGIAS.includes(menu);
  const toggle = (group: Menu[], first: Menu) => {
    setStep(null); setPicked([]);
    if (menu && group.includes(menu)) close(); else setMenu(first);
  };
  const strip = step ? null : inAcoes ? (
    <div className="ab-sub">
      {S('attack', 'Atacar', attackFree && !waiting ? 'ready' : '', 'ataques com arma')}
      {S('bonus', 'Ação bônus', bonusFree && !waiting && inFight ? 'ready' : '')}
      {S('actions', 'Outras ações', '', 'Disparada, Desengajar, Esquivar, Esconder, luz')}
    </div>
  ) : inMagias && cantrips.length > 0 && spells.length > 0 ? (
    <div className="ab-sub">
      {S('spells', 'Magias')}
      {S('cantrips', 'Truques')}
    </div>
  ) : null;
  // abas em placa (src/assets/hud/aba_*.webp) em cima da moldura; quem não conjura não tem a aba Magias
  const Tab = ({ k, on, off, title, onClick, cls = '' }: { k: string; on?: boolean; off?: boolean; title: string; onClick: () => void; cls?: string }) => (
    <button className={`hud-tab ${on ? 'on' : ''} ${off ? 'off' : ''} ${cls}`} title={title} aria-label={title} disabled={off} onClick={onClick}>
      <img src={HUD_ART('aba_' + k)} alt="" draggable={false} />
    </button>
  );
  if (detail) {
    const act = detail.act && (
      <button className="sd-cast" disabled={!!detail.act.off} title={detail.act.off} onClick={() => { const run = detail.act!.run; setDetail(null); run(); }}>{detail.act.off || detail.act.label}</button>
    );
    body = detail.spell
      ? <SpellDetail sp={detail.spell} c={c} back={() => setDetail(null)} backLabel="voltar" actions={act} />
      : (
        <div className="sd">
          <div className="sd-head">
            {detail.icon}
            <div className="sd-title"><h3>{detail.title}</h3>{detail.sub && <div className="sd-kind">{detail.sub}</div>}</div>
          </div>
          {detail.body && <div className="sd-desc">{detail.body}</div>}
          <div className="sd-bar">
            <BackBtn className="sd-back" onClick={() => setDetail(null)} title="voltar" />
            <span className="sd-acts">{act}</span>
          </div>
        </div>
      );
  }
  return (
    <div className="cp-bar" ref={box}>
      {(menu || step) && <DetailCtx.Provider value={setDetail}><div className="ab-pop">{strip}{body}</div></DetailCtx.Provider>}
      {extra}
      {/* abas na borda de cima: duas de cada lado do cristal do meio da moldura */}
      <div className="hud-tabs l">
        <Tab k="acoes" on={inAcoes} off={dead} cls={myTurn && (attackFree || bonusFree) ? 'ready' : ''} title="Ações: atacar, ação bônus, Disparada, Desengajar, Esquivar, Esconder, luz" onClick={() => toggle(ACOES, 'attack')} />
        {hasSpells && <Tab k="magias" on={inMagias} off={dead} title="Magias e truques" onClick={() => toggle(MAGIAS, spells.length ? 'spells' : 'cantrips')} />}
      </div>
      <div className="hud-tabs r">
        <Tab k="inventario" title="Inventário e ficha [I]" onClick={() => { close(); ui.set({ panel: 'sheet', sheetId: c.id }); }} />
      </div>
      {isDm && <CloseBtn className="hud-x" title="desselecionar (Esc)" onClick={() => { close(); ui.set({ selectedId: null, contextMenu: null }); }} />}
    </div>
  );
}

/** Pontos de feitiçaria: ● livres, ○ gastos. */
export function SorceryPips({ c }: { c: Creature }) {
  const n = sorceryMax(c), l = sorceryLeft(c);
  if (!n) return null;
  return <span className="pips" title={`${l} de ${n} pontos de feitiçaria`}>{'●'.repeat(l)}<span className="dim">{'○'.repeat(n - l)}</span></span>;
}

/** Espaços de magia de um nível: ◆ livres, ◇ gastos. */
export function SlotPips({ c, level }: { c: Creature; level: number }) {
  const sc = c.spellcasting;
  if (!sc) return null;
  const n = sc.slots[level - 1] ?? 0, u = sc.used[level - 1] ?? 0;
  const pn = sc.pactSlots?.[level - 1] ?? 0, pu = sc.pactUsed?.[level - 1] ?? 0;
  return (
    <span className="pips">
      {n > 0 && <>{'◆'.repeat(Math.max(0, n - u))}<span className="dim">{'◇'.repeat(Math.min(n, u))}</span></>}
      {pn > 0 && <span title="pacto"> ⬢{pn - pu}/{pn}</span>}
    </span>
  );
}
