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

export function DiceStage() {
  const roll = useStore(stage, (s) => s.roll);
  const landed = useLanded(roll);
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
  const sum = kept.reduce((t, f) => t + f.value, 0);
  const [otext, otone] = roll.outcome ? OUTCOME[roll.outcome] ?? ['', ''] : ['', ''];
  const isDamage = /dano/i.test(roll.label);
  return (
    <div className={`dicestage ${landed ? 'landed' : ''} ${otone}`} onClick={skipRoll} title="clique para pular">
      <div className="dtitle"><b>{roll.who}</b> · {roll.label}</div>
      <div className="drow">
        {roll.faces.length
          ? roll.faces.slice(0, 12).map((f, i) => (
            <Die key={i} sides={f.sides} value={f.value} landed={landed} dropped={f.dropped} delay={i * 70}
              size={roll.faces.length > 4 ? 44 : 64}
              tone={f.sides === 20 && f.value === 20 ? 'crit' : f.sides === 20 && f.value === 1 ? 'bad' : ''} />
          ))
          : <Die sides={20} value={roll.value} landed={landed} />}
      </div>
      <div className={`dresult ${landed ? 'show' : ''}`}>
        {isDamage
          ? <span className="dbig">{roll.value} <small>de dano</small></span>
          : (
            <span>
              {roll.faces.length > 0 && (roll.mod || kept.length > 1) ? <span className="dim">{kept.map((f) => f.value).join(' + ')}{roll.mod ? ` ${roll.mod >= 0 ? '+' : '−'} ${Math.abs(roll.mod)}` : ''} = </span> : null}
              <span className="dbig">{roll.value}</span>
              {roll.vs !== undefined && <span className="dim"> vs {roll.vsLabel ?? 'CD'} {roll.vs}</span>}
            </span>
          )}
        {otext && <div className={`doutcome ${otone}`}>{otext}</div>}
        {!otext && !isDamage && kept.length > 0 && sum !== roll.value && !roll.mod && <div className="dim small">{roll.detail}</div>}
      </div>
      {isDamage && landed && <div className="ddetail dim">{stripDice(roll.detail)}</div>}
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
