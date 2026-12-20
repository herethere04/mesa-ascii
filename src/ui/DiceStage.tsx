import { useEffect, useState } from 'react';
import { stage, useStore, type StageRoll } from '../store';
import { skipRoll } from './present';

// O palco dos dados: aparece no alto da tela, o dado gira trocando de número, para, e o
// resultado fica um pouco à mostra (acertou, errou, crítico, dano, iniciativa de cada um).

const SHAPES: Record<number, string> = {
  4: '50,6 94,88 6,88',
  6: '12,12 88,12 88,88 12,88',
  8: '50,3 95,50 50,97 5,50',
  10: '50,3 94,40 50,97 6,40',
  12: '50,4 93,35 77,92 23,92 7,35',
  20: '50,3 93,27 93,73 50,97 7,73 7,27',
};
const shapeOf = (sides: number) => SHAPES[sides] ?? SHAPES[sides === 100 ? 10 : 20];

/** Um dado: gira trocando de número até `landed`. */
function Die({ sides, value, landed, dropped, tone, delay = 0, size = 64 }: {
  sides: number; value: number; landed: boolean; dropped?: boolean; tone?: string; delay?: number; size?: number;
}) {
  const [shown, setShown] = useState(() => 1 + Math.floor(Math.random() * sides));
  useEffect(() => {
    if (landed) { setShown(value); return; }
    const iv = setInterval(() => setShown(1 + Math.floor(Math.random() * sides)), 70);
    return () => clearInterval(iv);
  }, [landed, sides, value]);
  return (
    <div className={`die d${sides} ${landed ? 'landed' : 'rolling'} ${dropped && landed ? 'dropped' : ''} ${tone ?? ''}`}
      style={{ width: size, height: size, fontSize: size, animationDelay: `${delay}ms` }}>
      <svg viewBox="0 0 100 100">
        <polygon points={shapeOf(sides)} />
        {sides === 20 && <polyline points="50,24 77,68 23,68 50,24" className="inner" />}
      </svg>
      <span className="dn">{shown}</span>
      <span className="ds">d{sides}</span>
    </div>
  );
}

/** Tira os trechos de rolagem entre colchetes (podem ser aninhados: "[2d8 = [6, 5] = 11]"). */
function stripDice(t: string) {
  let out = t, prev = '';
  while (out !== prev) { prev = out; out = out.replace(/\s*\[[^[\]]*\]/g, ''); }
  return out.trim();
}

const OUTCOME: Record<string, [string, string]> = {
  hit: ['ACERTOU', 'good'],
  miss: ['ERROU', 'bad'],
  crit: ['CRÍTICO!', 'crit'],
  fumble: ['FALHA CRÍTICA', 'bad'],
  pass: ['PASSOU', 'good'],
  fail: ['FALHOU', 'bad'],
  heal: ['CURA', 'good'],
};

/** Liga `landed` quando chega a hora marcada no palco. */
function useLanded(roll: StageRoll | null) {
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    if (!roll) return;
    setLanded(false);
    const t = setTimeout(() => setLanded(true), Math.max(0, roll.landAt - performance.now()));
    return () => clearTimeout(t);
  }, [roll?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  return landed;
}

/** Liga `after` um pouco depois que o dado para, quando há ajuste depois da rolagem (−5 do golpe poderoso). */
function useAfter(roll: StageRoll | null, landed: boolean) {
  const [after, setAfter] = useState(false);
  useEffect(() => {
    setAfter(false);
    if (!roll?.post?.length || !landed) return;
    const t = setTimeout(() => setAfter(true), 1600); // depois que a barra terminou de encher
    return () => clearTimeout(t);
  }, [roll?.key, landed]); // eslint-disable-line react-hooks/exhaustive-deps
  return after;
}

/** CA secreta que este ataque revelou: o escudo racha (crack) e depois se parte (broken), já sem o "?". */
function useBreak(roll: StageRoll | null, ready: boolean) {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    setPhase(0);
    if (!roll?.acBreak || !ready) return;
    const a = setTimeout(() => setPhase(1), 250), b = setTimeout(() => setPhase(2), 900);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [roll?.key, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return phase;
}

const SHIELD = 'M50 4 L94 18 L90 62 Q84 96 50 112 Q16 96 10 62 L6 18 Z';

export function DiceStage() {
  const roll = useStore(stage, (s) => s.roll);
  const landed = useLanded(roll);
  const after = useAfter(roll, landed);
  const brk = useBreak(roll, landed && (!roll?.post?.length || after));
  if (!roll) return null;

  if (roll.rows) {
    // iniciativa: todos rolam juntos e param um depois do outro
    return (
      <div className="dicestage init" onClick={skipRoll} title="clique para pular">
        <div className="dtitle">⚔ Iniciativa</div>
        <div className="irows">
          {roll.rows.map((r, i) => (
            <div key={i} className={`irow ${landed ? 'landed' : ''}`} style={{ transitionDelay: `${i * 90}ms` }}>
              <span className="iwho">{r.who}</span>
              <Die sides={20} value={r.roll} landed={landed} size={34} delay={i * 60} tone={r.roll === 20 ? 'crit' : r.roll === 1 ? 'bad' : ''} />
              <span className="imod">{r.mod >= 0 ? `+${r.mod}` : r.mod}</span>
              <span className="itot">{landed ? r.value : '··'}</span>
            </div>
          ))}
        </div>
        <div className="dhint">empate: maior Destreza começa</div>
      </div>
    );
  }

  const kept = roll.faces.filter((f) => !f.dropped);
  const [otext, otone] = roll.outcome ? OUTCOME[roll.outcome] ?? ['', ''] : ['', ''];
  const isDamage = /dano/i.test(roll.label);
  const crit = roll.outcome === 'crit' || /CR[ÍI]TICO/.test(roll.label);
  // "Ataque (Espada) contra Goblin" → ação e alvo separados
  const m = roll.label.match(/^(.*?)\s+(?:contra|em)\s+(.+)$/);
  const action = m ? m[1] : roll.label, target = m ? m[2] : '';
  // CA secreta: o evento nem traz o número (só o escudo com "?")
  const hasVs = roll.vs !== undefined || !!roll.acHidden;
  // ajuste depois do dado: primeiro o total sem ele; depois ele entra e o número e a barra mudam
  const post = roll.post?.length ? roll.post : null;
  const postSum = post ? post.reduce((n, p) => n + p.amount, 0) : 0;
  const waiting = !!post && !after;
  const value = waiting ? roll.value - postSum : roll.value;
  const margin = hasVs ? value - roll.vs! : 0;
  // CA secreta: "?" no escudo, sem barra nem margem, até o escudo quebrar
  const secret = !!roll.acHidden && brk < 2;
  const success = waiting && !secret ? margin >= 0
    : roll.outcome === 'hit' || roll.outcome === 'crit' || roll.outcome === 'pass' || (hasVs && !roll.outcome && margin >= 0);
  const dmgType = isDamage ? (roll.detail.match(/de dano\s+([a-zà-úç]+)/i)?.[1] ?? '') : '';
  const times = roll.times && roll.times > 1 ? roll.times : 0;
  const mathLine = kept.length > 0 && (roll.mod || kept.length > 1 || times || roll.top)
    ? <>
      {times ? <span className="dm-eq">(</span> : null}
      {roll.top ? <><span className="dm-max" title="crítico: o máximo de cada dado">dados cheios {roll.top}</span><span className="dm-eq">+</span></> : null}
      {kept.map((f, i) => <span key={i} className="dm-die">{f.value}</span>)}
      {roll.mod ? <span className="dm-mod">{roll.mod >= 0 ? '+' : '−'} {Math.abs(roll.mod)}</span> : null}
      {times ? <span className="dm-eq">) × {times}</span> : null}
      <span className="dm-eq">=</span>
    </>
    : null;
  // dano: o que cada alvo levou de fato, quando não é o total rolado
  const adj = isDamage && roll.applied?.length && (roll.applied.length > 1 || roll.applied[0].amount !== roll.value) ? roll.applied : null;
  const typeTxt = dmgType ? `de dano ${dmgType}` : 'de dano';
  // barra: onde o total caiu em relação à CA/CD
  const lo = hasVs ? Math.min(roll.vs!, roll.value, roll.value - postSum) - 6 : 0, hi = hasVs ? Math.max(roll.vs!, roll.value, roll.value - postSum) + 6 : 1;
  const pct = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const big = roll.faces.length > 4 ? 46 : roll.faces.length > 2 ? 60 : 78;
  return (
    <div className={`dicestage ${landed ? 'landed' : ''} ${otone} ${isDamage ? 'dmg' : ''} ${crit ? 'iscrit' : ''}`} onClick={skipRoll} title="clique para pular">
      <i className="ds-corner tl" /><i className="ds-corner tr" /><i className="ds-corner bl" /><i className="ds-corner br" />
      <div className="dtitle">
        <b>{roll.who}</b>
        <span className="dact">{action}</span>
        {target && <span className="dtarget">{isDamage ? 'em' : 'contra'} <b>{target}</b></span>}
      </div>
      <div className="dfield">
        {roll.top ? (
          // crítico "máximo + rolagem": os dados cheios (já no máximo) mais a rolagem normal dos mesmos dados
          <div className="drow dcrit">
            <div className="dgroup max">
              <div className="dgroup-dice">{kept.slice(0, 8).map((f, i) => <Die key={i} sides={f.sides} value={f.sides} landed size={Math.min(big, 56)} tone="max" />)}</div>
              <span className="dgroup-l">dados cheios · {roll.top}</span>
            </div>
            <span className="dplus">+</span>
            <div className="dgroup">
              <div className="dgroup-dice">{roll.faces.slice(0, 8).map((f, i) => (
                <Die key={i} sides={f.sides} value={f.value} landed={landed} dropped={f.dropped} delay={i * 90} size={Math.min(big, 56)} />
              ))}</div>
              <span className="dgroup-l">rolagem</span>
            </div>
          </div>
        ) : <div className="drow">
          {roll.faces.length
            ? roll.faces.slice(0, 12).map((f, i) => (
              <Die key={i} sides={f.sides} value={f.value} landed={landed} dropped={f.dropped} delay={i * 90} size={big}
                tone={f.sides === 20 && f.value === 20 ? 'crit' : f.sides === 20 && f.value === 1 ? 'bad' : ''} />
            ))
            : <Die sides={20} value={roll.value} landed={landed} size={big} />}
        </div>}
        {hasVs && (
          <div className={`dshield ${landed && !(secret && waiting) && !(roll.acBreak && brk < 2) ? (success ? 'beat' : 'held') : ''} ${secret ? 'secret' : ''} ${brk === 1 ? 'cracking' : ''} ${roll.acBreak && brk === 2 ? 'revealed' : ''}`}>
            <svg viewBox="0 0 100 116"><path d={SHIELD} /></svg>
            <span className="dsl">{roll.vsLabel ?? 'CD'}</span>
            <span className="dsv">{secret ? '?' : roll.vs}</span>
            {roll.acBreak && brk === 1 && (
              <svg className="ds-crack" viewBox="0 0 100 116"><path d="M50 6 L44 30 L56 46 L46 66 L55 84 L50 110" /><path d="M56 46 L76 40" /><path d="M46 66 L26 74" /></svg>
            )}
            {roll.acBreak && brk === 2 && ['l', 'r'].map((side) => (
              <div key={side} className={`ds-half ${side}`}>
                <svg viewBox="0 0 100 116"><path d={SHIELD} /></svg>
                <span className="dsl">{roll.vsLabel ?? 'CD'}</span>
                <span className="dsv">?</span>
              </div>
            ))}
            {roll.acBreak && brk === 2 && <div className="ds-shards">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ ['--a' as string]: `${i * 40 + 10}deg` }} />)}</div>}
          </div>
        )}
      </div>
      <div className={`dresult ${landed ? 'show' : ''}`}>
        {isDamage ? (
          <>
            <div className="dline r1">
              {mathLine}
              <span className={adj ? 'dmid' : 'dbig'}>{roll.value}</span>
              <span className={`dtype t-${dmgType.toLowerCase()}`}>{adj ? 'rolado' : typeTxt}</span>
            </div>
            {adj && (
              <div className="dapplied r2">
                {adj.map((a, i) => (
                  <div key={i} className="dap-row">
                    {adj.length > 1 && <span className="dap-who">{a.who}</span>}
                    {a.why && <span className="dap-why">{a.why}</span>}
                    <span className="dap-arrow">→</span>
                    <span className={adj.length > 1 ? 'dap-amt' : 'dbig'}>{a.amount}</span>
                    <span className={`dtype t-${dmgType.toLowerCase()}`}>{typeTxt}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="dline r1">
            {mathLine}
            {post && after && post.map((p, i) => (
              <span key={i} className="dm-post">{p.amount >= 0 ? '+' : '−'} {Math.abs(p.amount)} <small>{p.label}</small></span>
            ))}
            {post && after && <span className="dm-eq">=</span>}
            <span className={`dbig ${post && after ? 'dpost' : ''}`} key={after ? 'a' : 'b'}>{value}</span>
            {hasVs && <span className="dvs">vs {roll.vsLabel ?? 'CD'} <b>{secret ? '?' : roll.vs}</b></span>}
          </div>
        )}
        {hasVs && !secret && roll.outcome !== 'crit' && roll.outcome !== 'fumble' && (
          <div className="dmeter r2">
            <div className="dm-track">
              <div className={`dm-fill ${success ? 'good' : 'bad'} ${post && after ? 'after' : ''}`} style={{ width: landed ? pct(value) : '0%' }} />
              <div className="dm-mark" style={{ left: pct(roll.vs!) }}><span>{roll.vsLabel ?? 'CD'} {roll.vs}</span></div>
            </div>
            <div className={`dm-note ${success ? 'good' : 'bad'}`}>
              {success ? (margin === 0 ? 'no limite exato!' : `passou por ${margin}`) : `faltaram ${-margin}`}
            </div>
          </div>
        )}
        {otext && !waiting && !(roll.acBreak && brk < 2) && <div className={`doutcome r3 ${otone}`}>{otext}</div>}
        {isDamage && !adj && <div className="ddetail r2">{stripDice(roll.detail).replace(/^\d+ de dano [a-zà-úç]+\s*/i, '').replace(/\(metade em quem passou\)/, '')}</div>}
        {!otext && !isDamage && !hasVs && roll.detail && <div className="ddetail r2">{stripDice(roll.detail)}</div>}
      </div>
      {crit && landed && <div className="dsparks">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ ['--a' as string]: `${i * 25.7}deg`, ['--d' as string]: `${(i % 3) * 60}ms` }} />)}</div>}
    </div>
  );
}

/** Aviso grande no começo de cada turno. */
export function TurnBanner() {
  const b = useStore(stage, (s) => s.banner);
  if (!b) return null;
  return (
    <div key={b.key} className={`turnbanner ${b.mine ? 'mine' : ''}`}>
      <div className="tb-round">Rodada {b.round}</div>
      <div className="tb-text">{b.text}</div>
    </div>
  );
}
