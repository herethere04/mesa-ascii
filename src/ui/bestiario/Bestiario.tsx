import { useMemo, useState } from 'react';
import { blankMonster, crLabel, CR_TABLE, type MonsterDef, SIZE_LABEL } from '../../game/dnd/monstros';
import { deleteMonster, duplicateMonster, exportBestiary, importBestiary, listMonsters, saveMonster, type MonsterEntry } from '../../net/bestiary';
import { MonsterEditor } from './MonsterEditor';
import { StatBlock } from './StatBlock';
import { CloseBtn } from '../botoes';
import { app } from '../../store';
import { Glifo } from '../glifos';

/** O bestiário fica por cima do menu: o erro de gravação aparece num alerta. */
const failed = () => alert(app.get().error ?? 'Não deu para guardar no navegador.');

// Bestiário do mestre: criaturas prontas (SRD) e as dele. Ver, criar, duplicar, editar,
// restaurar a original, exportar/importar. Pode também escolher uma para pôr na mesa.

const SOURCE_LABEL: Record<MonsterDef['source'], string> = {
  srd: 'SRD 5.1', mm: 'Manual dos Monstros', ldj: 'Livro do Jogador', mesa: 'criada para a mesa', custom: 'sua criação',
};

const baseType = (t: string) => t.replace(/\s*\(.*\)$/, '');

export function Bestiario({ onClose, onPick, pickLabel = 'pôr na mesa' }: {
  onClose: () => void;
  /** Se definido, mostra o botão para escolher a criatura (ex.: colocar no mapa). */
  onPick?: (m: MonsterDef) => void;
  pickLabel?: string;
}) {
  const [list, setList] = useState<MonsterEntry[]>(() => listMonsters());
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [maxCr, setMaxCr] = useState(30);
  const [onlyMine, setOnlyMine] = useState(false);
  const [gothic, setGothic] = useState(false);
  const [sel, setSel] = useState<string | null>(list[0]?.def.id ?? null);
  const [editing, setEditing] = useState<MonsterDef | null>(null);
  const refresh = () => setList(listMonsters());

  const types = useMemo(() => [...new Set(list.map((e) => baseType(e.def.type)))].sort(), [list]);
  const shown = list
    .filter((e) => (!q || [e.def.name, e.def.type, ...(e.def.tags ?? [])].some((x) => x.toLowerCase().includes(q.toLowerCase())))
      && (!type || baseType(e.def.type) === type) && e.def.cr <= maxCr && (!onlyMine || !e.builtin || e.edited) && (!gothic || !!e.def.tags?.includes('gótico')))
    .sort((a, b) => a.def.cr - b.def.cr || a.def.name.localeCompare(b.def.name, 'pt-BR'));
  const cur = list.find((e) => e.def.id === sel);

  const save = (m: MonsterDef) => {
    // sem espaço: o editor fica aberto para não perder a criatura
    if (!saveMonster(m)) return failed();
    refresh();
    setSel(m.id);
    setEditing(null);
  };

  const onImport = async (f?: File) => {
    if (!f) return;
    try {
      const n = importBestiary(await f.text());
      if (!n) return failed();
      refresh();
      alert(`${n} criatura(s) importada(s).`);
    } catch {
      alert('Arquivo de bestiário inválido.');
    }
  };

  return (
    <div className="creator bestiary" onClick={(e) => e.stopPropagation()}>
      <div className="cr-head">
        <span className="gold serif">Bestiário</span>
        <span className="dim small">{list.length} criaturas · SRD 5.1, Manual dos Monstros e as suas</span>
        <span className="grow" />
        <button className="link" onClick={exportBestiary} title="Baixa as criaturas que você criou ou alterou">exportar</button>
        <label className="link file-link">importar<input type="file" accept=".json" onChange={(e) => onImport(e.target.files?.[0])} /></label>
        <CloseBtn onClick={onClose} />
      </div>
      <div className="cr-main">
        <nav className="bs-list">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="buscar (nome ou tipo)" />
          <div className="row">
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">todos os tipos</option>
              {types.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={maxCr} onChange={(e) => setMaxCr(+e.target.value)} title="Nível de Desafio máximo">
              {CR_TABLE.map((r) => <option key={r.cr} value={r.cr}>ND até {r.label}</option>)}
            </select>
          </div>
          <label className="small check"><input type="checkbox" checked={gothic} onChange={(e) => setGothic(e.target.checked)} /> só horror gótico</label>
          <label className="small check"><input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> só as minhas e as alteradas</label>
          <button className="on" onClick={() => setEditing(blankMonster())}>+ Nova criatura</button>
          <div className="bs-items">
            {shown.map((e) => (
              <button key={e.def.id} className={'bs-item' + (e.def.id === sel ? ' on' : '') + (e.def.hostile === false ? '' : ' hostile')}
                onClick={() => { if (editing && !confirm('Sair da edição sem salvar?')) return; setSel(e.def.id); setEditing(null); }}>
                <span>{e.def.boss && <><Glifo id="horror" /> </>}{e.def.name}</span>
                <span className="dim small">ND {crLabel(e.def.cr)} · {baseType(e.def.type)}{!e.builtin ? ' · sua' : e.edited ? ' · alterada' : ''}</span>
              </button>
            ))}
            {!shown.length && <div className="hint">Nada encontrado.</div>}
          </div>
          <div className="dim small bs-credit">Inclui material do SRD 5.1 da Wizards of the Coast LLC, licença CC-BY-4.0. Estatísticas do Manual dos Monstros; textos resumidos com palavras próprias.</div>
        </nav>
        <div className="cr-body">
          {editing ? (
            <MonsterEditor key={editing.id} initial={editing} onSave={save} onCancel={() => setEditing(null)} />
          ) : cur ? (
            <>
              <div className="row bs-actions">
                {onPick && <button className="primary" style={{ marginTop: 0 }} onClick={() => onPick(cur.def)}>{pickLabel}</button>}
                <button onClick={() => setEditing(cur.def)}>editar</button>
                <button onClick={() => { const c = duplicateMonster(cur.def); if (!c) return failed(); refresh(); setSel(c.id); setEditing(c); }}>duplicar</button>
                {cur.builtin && cur.edited && (
                  <button onClick={() => { if (confirm(`Desfazer suas alterações em ${cur.def.name}?`)) { if (!deleteMonster(cur.def.id)) return failed(); refresh(); } }}>restaurar original</button>
                )}
                {!cur.builtin && (
                  <button className="danger" onClick={() => { if (confirm(`Apagar ${cur.def.name}? Não dá para desfazer.`)) { if (!deleteMonster(cur.def.id)) return failed(); refresh(); setSel(null); } }}>apagar</button>
                )}
                <span className="grow" />
                <span className="dim small">{SIZE_LABEL[cur.def.size]} · {cur.builtin ? SOURCE_LABEL[cur.def.source] : 'sua criação'}</span>
              </div>
              <StatBlock m={cur.def} />
            </>
          ) : <div className="hint">Escolha uma criatura na lista ou crie uma nova.</div>}
        </div>
      </div>
    </div>
  );
}
