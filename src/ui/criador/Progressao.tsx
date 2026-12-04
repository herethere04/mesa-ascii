import { useState } from 'react';
import type { ClassDefFull } from '../../game/dnd/tipos';
import { progression } from '../../game/dnd/ficha';

// Fluxograma de progressão da classe, do 1º ao 20º nível: características, aumentos de atributo,
// ramificação da subclasse, espaços de magia e colunas da tabela da classe.

const ORD = ['1º', '2º', '3º', '4º', '5º', '6º', '7º', '8º', '9º'];

export function Progressao({ cl, subclass, current = 1 }: { cl: ClassDefFull; subclass?: string; current?: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const sub = cl.subclasses.find((s) => s.id === subclass);
  const rows = progression(cl, subclass);
  return (
    <div className="prog">
      <div className="prog-legend small">
        <span><i className="dot feat" /> característica</span>
        <span><i className="dot asi" /> aumento de atributo / talento</span>
        <span><i className="dot sub" /> {cl.subclassLabel}</span>
        {rows.some((r) => r.slots.length) && <span><i className="pip" /> espaços de magia</span>}
      </div>
      {rows.map((r) => {
        const reached = r.level <= current;
        const branch = r.level === cl.subclassLevel && !sub;
        return (
          <div key={r.level} className={'prog-row' + (reached ? ' reached' : '') + (r.level === current ? ' now' : '')}>
            <div className="prog-rail">
              <div className="prog-node">{r.level}</div>
            </div>
            <div className="prog-body">
              <div className="prog-meta dim small">
                prof. +{r.prof}
                {r.columns.filter((c) => c.value !== '-' && c.value !== 0 && c.value !== '').map((c) => <span key={c.label}> · {c.label}: <b>{c.value}</b></span>)}
                {r.cantrips > 0 && <span> · truques: <b>{r.cantrips}</b></span>}
                {r.known !== undefined && r.known > 0 && <span> · magias conhecidas: <b>{r.known}</b></span>}
              </div>
              {r.slots.length > 0 && (
                <div className="prog-slots">
                  {r.slots.map((n, i) => n > 0 && (
                    <span key={i} className="slot" title={`${n} espaço(s) de ${ORD[i]} nível`}>
                      <span className="dim">{ORD[i]}</span> {'◆'.repeat(n)}
                    </span>
                  ))}
                </div>
              )}
              <div className="prog-feats">
                {r.features.length === 0 && <span className="dim small">—</span>}
                {r.features.map((f, i) => {
                  const key = `${r.level}:${i}`;
                  return (
                    <button key={key} className={'pf ' + f.kind + (open === key ? ' on' : '')} onClick={() => setOpen(open === key ? null : key)}>
                      {f.name}
                    </button>
                  );
                })}
              </div>
              {r.features.map((f, i) => open === `${r.level}:${i}` && <div key={i} className="pf-desc small">{f.desc}</div>)}
              {branch && (
                <div className="prog-branch">
                  <div className="dim small">Escolha de {cl.subclassLabel}:</div>
                  <div className="branches">
                    {cl.subclasses.map((s) => (
                      <div key={s.id} className="branch" title={s.desc}>
                        <b>{s.name}</b>
                        <span className="dim small">{s.features.map((f) => `${f.level}º ${f.name}`).join(' · ')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
