import { useEffect, useRef, useState } from 'react';
import { stressPen } from '../game/engine';
import { item } from '../game/items';
import { SPELL } from '../game/dnd/dados';
import type { Ability, Creature, Effect, GameState } from '../game/types';
import { visibleToMe } from './controller';
import { UI_ICON } from './icones';
import { Glifo, type GlifoId } from './glifos';

// Condições e efeitos do HUD: cada etiqueta abre uma caixa que diz o que aquilo está fazendo com o personagem.
// Os textos seguem o que o motor aplica de verdade (rust/src/stance.rs e engine.ts), não a regra inteira do livro.

type Tone = 'cond' | 'eff' | 'conc' | 'att';
interface Fx { key: string; label: string; name: string; tone: Tone; icon: string; glifo: GlifoId; what: string[]; until?: string; source?: string }

const NAME: Record<Ability, string> = { str: 'Força', dex: 'Destreza', con: 'Constituição', int: 'Inteligência', wis: 'Sabedoria', cha: 'Carisma' };
const ability = (k: string) => (k === 'all' ? 'todos os atributos' : NAME[k as Ability] ?? k);
const list = (l: string[]) => l.map(ability).join(', ');
const metres = (feet: number) => `${(feet * 0.3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;

/** Imagem em `src/assets/interface/<icon>.webp` (ICONES_PENDENTES.md); sem ela, o desenho simples. */
const COND: Record<string, { icon: string; glifo: GlifoId; what: string[] }> = {
  amedrontado: { icon: 'cond_medo', glifo: 'horror', what: ['Desvantagem nos ataques.', 'Desvantagem nos testes de atributo e perícia.'] },
  envenenado: { icon: 'cond_envenenado', glifo: 'pocao', what: ['Desvantagem nos ataques.', 'Desvantagem nos testes de atributo e perícia.'] },
  caído: { icon: 'cond_caido', glifo: 'baixar', what: ['Desvantagem nos seus ataques.', 'Quem está colado em você ataca com vantagem; quem está longe, com desvantagem.', 'Levantar gasta metade do deslocamento.'] },
  agarrado: { icon: 'cond_agarrado', glifo: 'mao', what: ['Deslocamento 0: você não sai do lugar.'] },
  impedido: { icon: 'cond_impedido', glifo: 'cancelar', what: ['Deslocamento 0: você não sai do lugar.', 'Desvantagem nos seus ataques e nas resistências de Destreza.', 'Ataques contra você têm vantagem.'] },
  cego: { icon: 'cond_cego', glifo: 'olho', what: ['Você não enxerga.', 'Desvantagem nos seus ataques.', 'Ataques contra você têm vantagem.'] },
  surdo: { icon: 'cond_surdo', glifo: 'nota', what: ['Você não ouve nada.'] },
  enfeitiçado: { icon: 'cond_enfeiticado', glifo: 'coracao', what: ['Você não pode atacar quem o enfeitiçou.'] },
  atordoado: { icon: 'cond_atordoado', glifo: 'faisca', what: ['Sem ações, reações nem movimento.', 'Falha sozinho nas resistências de Força e Destreza.', 'Ataques contra você têm vantagem.'] },
  paralisado: { icon: 'cond_paralisado', glifo: 'cancelar', what: ['Sem ações, reações nem movimento.', 'Falha sozinho nas resistências de Força e Destreza.', 'Ataques contra você têm vantagem; de perto, todo acerto é crítico.'] },
  inconsciente: { icon: 'cond_inconsciente', glifo: 'cena', what: ['Caído, sem ações, reações nem movimento.', 'Falha sozinho nas resistências de Força e Destreza.', 'De perto, ataques contra você têm vantagem e todo acerto é crítico.'] },
  incapacitado: { icon: 'cond_incapacitado', glifo: 'cancelar', what: ['Sem ações nem reações.'] },
  invisível: { icon: 'cond_invisivel', glifo: 'sombra', what: ['Seus ataques têm vantagem contra quem não o vê.', 'Ataques contra você têm desvantagem.'] },
  petrificado: { icon: 'cond_petrificado', glifo: 'cancelar', what: ['Virou pedra: sem ações, reações nem movimento.', 'Falha sozinho nas resistências de Força e Destreza.', 'Ataques contra você têm vantagem.'] },
  esquivando: { icon: 'cond_esquivando', glifo: 'esquiva', what: ['Ataques contra você têm desvantagem.', 'Vantagem nas resistências de Destreza.'] },
  lento: { icon: 'cond_lento', glifo: 'ampulheta', what: ['Deslocamento pela metade.'] },
};

/** O que os números do efeito fazem, em frases curtas. */
function numbers(e: Effect): string[] {
  const out: (string | false | undefined)[] = [
    !!e.ac && `${e.ac > 0 ? '+' : '−'}${Math.abs(e.ac)} na CA.`,
    !!e.d4 && `${e.d4 > 0 ? '+' : '−'}1d4 nos ataques e resistências.`,
    !!e.hp && `${e.hp > 0 ? '+' : '−'}${Math.abs(e.hp)} PV máximos.`,
    !!e.toHit && `+${e.toHit} nos ataques com arma.`,
    !!e.nextBonus && `+${e.nextBonus} no próximo ataque.`,
    !!e.weaponDie && `${e.weaponDie.startsWith('-') ? '−' : '+'}${e.weaponDie.replace(/^[-+]/, '')} no dano das armas.`,
    !!e.firstHit && `+${e.firstHit} de dano no primeiro acerto de cada turno.`,
    !!e.boost && `+1d${e.boost} em ${e.boostFor === 'save' ? 'uma resistência' : e.boostFor === 'check' ? 'um teste' : 'uma jogada'}.`,
    !!e.saveUp && `+${e.saveUp} nas resistências.`,
    !!e.speed && `${e.speed > 0 ? '+' : '−'}${metres(Math.abs(e.speed))} de deslocamento.`,
    e.stuck && 'Deslocamento 0: você não sai do lugar.',
    e.adv && 'O próximo ataque contra você tem vantagem.',
    e.open && 'Ataques contra você têm vantagem.',
    e.dodge && e.cond !== 'esquivando' && 'Ataques contra você têm desvantagem.',
    (e.nextAdv || e.firstAdv) && 'Vantagem no seu próximo ataque.',
    e.strikes === 'all' && 'Vantagem em todos os seus ataques.',
    e.strikes === 'reckless' && 'Vantagem nos seus ataques corpo a corpo de Força.',
    e.disNext && 'Desvantagem no seu próximo ataque.',
    !!e.resist?.length && `Resistência a dano ${e.resist.join(', ')}.`,
    !!e.proof?.length && `Imune a dano ${e.proof.join(', ')}.`,
    e.weak && 'Vulnerável a todo dano.',
    !!e.immune?.length && `Não pode ficar ${e.immune.join(', ')}.`,
    !!e.saveAdv?.length && `Vantagem nas resistências: ${list(e.saveAdv)}.`,
    !!e.saveDis && 'Desvantagem nas resistências.',
    !!e.saveDisOn && `Desvantagem nas resistências de ${NAME[e.saveDisOn]}.`,
    !!e.checkAdv?.length && `Vantagem nos testes de ${list(e.checkAdv)}.`,
    !!e.checkDis?.length && `Desvantagem nos testes de ${list(e.checkDis)}.`,
    e.noHeal && 'Não recupera PV com cura.',
    !!e.regen && 'Recupera PV no começo do turno.',
    !!e.thorns && `Quem o acerta de perto sofre ${e.thorns.dice} de dano ${e.thorns.type}.`,
    e.harmless && 'Não ataca nem conjura.',
    e.mute && 'Não conjura magias.',
    !!e.noAttack && 'Não pode atacar quem o intimidou.',
    e.control && 'Obedece a quem o controla.',
    e.cursed === 'attack' && 'Desvantagem nos ataques contra quem o amaldiçoou.',
    e.cursed === 'act' && 'Pode perder o turno: Sabedoria no começo de cada um.',
    e.cursed === 'harm' && '+1d8 de dano necrótico quando quem o amaldiçoou acerta você.',
    !!e.retry?.dmg && `${e.retry.dmg} de dano ${e.retry.type ?? ''} por turno.`,
    !!e.glow && `Ilumina ${metres(e.glow.bright + e.glow.dim)} em volta.`,
  ];
  return out.filter((x): x is string => !!x);
}

const turns = (n: number, whose: string) => (whose === 'seu' ? (n <= 1 ? 'até o fim do seu próximo turno' : `por mais ${n} turnos seus`) : n <= 1 ? `até o fim do próximo turno ${whose}` : `por mais ${n} turnos ${whose}`);

/** Quando o efeito acaba e como se livrar dele. */
function ending(e: Effect, c: Creature, who: string | undefined): string | undefined {
  const his = e.by === c.id ? 'seu' : `de ${who ?? 'quem causou'}`;
  const parts = [
    e.ttlStart && (his === 'seu' ? 'até o começo do seu próximo turno' : `até o começo do próximo turno ${his}`),
    e.ttlOwnEnds !== undefined && turns(e.ttlOwnEnds, 'seu'),
    e.ttlEnds !== undefined && turns(e.ttlEnds, his),
    e.conc && (e.by === c.id ? 'enquanto você se concentrar' : `enquanto ${who ?? 'quem causou'} se concentrar`),
    !!e.retry?.ab && `${NAME[e.retry.ab]} CD ${e.retry.dc} no ${e.retry.start ? 'começo' : 'fim'} do seu turno para se livrar`,
    !!e.escape && `use a ação para tentar escapar (CD ${e.escape})`,
    e.onHit === 'end' && 'sofrer dano encerra',
  ].filter(Boolean) as string[];
  const s = parts.join('; ');
  return s ? s[0].toUpperCase() + s.slice(1) + '.' : undefined;
}

const EXHAUSTION = ['desvantagem nos testes de atributo', 'deslocamento pela metade', 'desvantagem em ataques e resistências', 'PV máximos pela metade', 'deslocamento 0', 'morte'];

function effectsOf(g: GameState, c: Creature, seesAll: boolean): Fx[] {
  const out: Fx[] = [];
  const cond = (k: string) => COND[k] ?? { icon: 'cond_efeito', glifo: 'faisca' as GlifoId, what: [] };
  if (c.dead) out.push({ key: 'dead', label: 'morto', name: 'Morto', tone: 'cond', icon: 'cond_morto', glifo: 'erguer', what: ['Só magia de ressurreição traz de volta.'] });
  else if (c.hp <= 0 && c.deathSaves) {
    const d = c.deathSaves;
    out.push({
      key: 'saves', label: d.stable ? 'estável' : `morte ✔${d.ok}/3 ✖${d.fail}/3`, name: d.stable ? 'Estável' : 'À beira da morte', tone: 'cond', icon: 'cond_morrendo', glifo: 'coracao',
      what: d.stable ? ['Caído com 0 PV, mas fora de perigo.'] : [`${d.ok} de 3 sucessos e ${d.fail} de 3 falhas.`, 'No começo do turno rola d20: 10 ou mais é sucesso, 1 conta duas falhas, 20 levanta com 1 PV.', 'Sofrer dano caído conta uma falha (crítico, duas).'],
    });
  }
  c.effects?.forEach((e, i) => {
    const by = g.creatures[e.by], own = e.by === c.id;
    const who = by && !own && (seesAll || visibleToMe(g, by)) ? by.name : undefined;
    const k = cond(e.cond ?? ''), scared = e.cond === 'amedrontado';
    const what = [...k.what, ...numbers(e)];
    // medo causado por alguém: além da desvantagem, não chega perto dele
    if (scared && by && !own) what.push(`Você não consegue se aproximar de ${who ?? 'quem o assustou'}.`);
    if (e.cond && !COND[e.cond] && !what.length) what.push(`Você está ${e.cond}.`);
    out.push({
      key: `e${e.spell}${e.by}${i}`, label: e.cond && e.cond !== e.name ? `${e.name} · ${e.cond}` : e.name, name: e.cond && COND[e.cond] ? e.cond : e.name, tone: e.cond ? 'cond' : 'eff',
      icon: scared && !own ? 'cond_aterrorizado' : e.cond ? k.icon : 'cond_efeito', glifo: k.glifo,
      what: what.length ? what : [SPELL[e.spell]?.desc ?? 'Efeito ativo.'], until: ending(e, c, who),
      source: own ? (scared ? 'Teste de Medo' : e.name) : [e.name, who].filter(Boolean).join(', de '),
    });
  });
  for (const k of c.conditions) if (!c.effects?.some((e) => e.cond === k)) out.push({ key: 'c' + k, label: k, name: k, tone: 'cond', icon: cond(k).icon, glifo: cond(k).glifo, what: cond(k).what.length ? cond(k).what : [`Você está ${k}.`] });
  if (c.attuning) {
    const d = item([...c.inventory, ...Object.values(c.equipment)].find((x) => x?.uid === c.attuning?.uid));
    out.push({ key: 'att', label: 'sintonia', name: 'Sintonização', tone: 'att', icon: 'cond_sintonia', glifo: 'ampulheta', what: [`${c.attuning.end ? 'Desfazendo o vínculo com' : 'Criando vínculo com'} ${d?.name ?? 'o item'}.`], until: 'Conclui no próximo descanso curto ou longo.' });
  }
  if (c.concentration) out.push({ key: 'conc', label: SPELL[c.concentration]?.name ?? c.concentration, name: 'Concentração', tone: 'conc', icon: 'cond_concentracao', glifo: 'olho', what: [`Mantendo ${SPELL[c.concentration]?.name ?? c.concentration}.`, 'Sofrer dano pede Constituição: CD 10 ou metade do dano, o que for maior.', 'Conjurar outra magia de concentração encerra esta.'] });
  if (c.stress) {
    const pen = stressPen(g, c);
    out.push({ key: 'stress', label: `estresse ${c.stress}`, name: `Estresse ${c.stress}`, tone: 'cond', icon: 'cond_estresse', glifo: 'horror', what: pen ? [`−${pen} nas jogadas de ataque.`, `−${pen} nas resistências, até contra o medo.`] : ['A regra de estresse está desligada nesta mesa: sem penalidade.'], until: pen ? 'Até o mestre reduzir os pontos.' : undefined });
  }
  if (c.exhaustion) out.push({ key: 'exh', label: `exaustão ${c.exhaustion}`, name: `Exaustão, nível ${c.exhaustion} de 6`, tone: 'cond', icon: 'cond_exaustao', glifo: 'ampulheta', what: EXHAUSTION.slice(0, c.exhaustion).filter((_, i) => !(i === 1 && c.exhaustion! >= 5)).map((t) => t[0].toUpperCase() + t.slice(1) + '.'), until: 'Cada descanso longo fora da névoa tira um nível.' });
  if (c.inMist) out.push({ key: 'mist', label: 'névoa', name: 'Névoa mortal', tone: 'cond', icon: 'cond_nevoa', glifo: 'nevoa', what: g.rules.deadlyMist === false ? ['A regra da névoa mortal está desligada nesta mesa.'] : ['No começo do turno, Constituição CD 20 ou ganha um nível de exaustão.'], until: 'Até sair da névoa.' });
  c.curses?.forEach((k, i) => out.push({ key: 'curse' + i, label: k.name, name: k.name, tone: 'cond', icon: 'cond_maldicao', glifo: 'erguer', what: [k.burden || 'Maldição ativa.'], until: k.resolution && seesAll ? `Como quebrar: ${k.resolution}` : undefined, source: 'Maldição' }));
  return out;
}

function FxIcon({ fx }: { fx: Fx }) {
  const url = UI_ICON(fx.icon);
  return url ? <img className="fx-ic" src={url} alt="" draggable={false} /> : <Glifo id={fx.glifo} className="fx-ic" />;
}

export function HudEffects({ g, c, seesAll }: { g: GameState; c: Creature; seesAll: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const all = effectsOf(g, c, seesAll), fx = all.find((f) => f.key === open);
  useEffect(() => setOpen(null), [c.id]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(null); } };
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(null); };
    window.addEventListener('keydown', key, true);
    window.addEventListener('pointerdown', down, true);
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('pointerdown', down, true); };
  }, [open]);
  return (
    <div className="hud-fx" ref={box}>
      <div className="hud-fx-t">Condições e efeitos</div>
      <div className="hud-fx-l">
        {all.map((f) => (
          <button key={f.key} className={`${f.tone} ${f.key === open ? 'on' : ''}`} aria-expanded={f.key === open} onClick={() => setOpen(f.key === open ? null : f.key)} title="ver o que está fazendo">
            <FxIcon fx={f} />{f.label}
          </button>
        ))}
        {!all.length && <span className="none">nenhuma</span>}
      </div>
      {fx && (
        <div className={`fx-pop ${fx.tone}`} role="dialog" aria-label={fx.name}>
          <div className="fx-h"><FxIcon fx={fx} /><b>{fx.name}</b></div>
          <ul>{fx.what.map((t) => <li key={t}>{t}</li>)}</ul>
          {fx.until && <p>{fx.until}</p>}
          {fx.source && fx.source.toLowerCase() !== fx.name.toLowerCase() && <p className="dim">Causa: {fx.source}</p>}
        </div>
      )}
    </div>
  );
}
