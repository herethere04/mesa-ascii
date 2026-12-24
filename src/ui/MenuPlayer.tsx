import { useState } from 'react';
import { createPortal } from 'react-dom';
import { app, useStore } from '../store';
import { joinGame } from '../net/session';
import { addPremades, deleteChar, listChars, missingPremades, remember, saveSheet, updateChar, type CharEntry } from '../net/characters';
import { DND_CLASS } from '../game/dnd/dados';
import { classLabel, raceOf, type CharacterSheet } from '../game/dnd/ficha';
import { CharacterCreator } from './criador/CharacterCreator';
import { FichaView } from './criador/FichaView';
import { Progressao } from './criador/Progressao';
import { Crumbs, Mode } from './menuParts';
import { CloseBtn } from './botoes';
import { Glifo } from './glifos';

// Menu do jogador: seus personagens (fichas), criar personagem e entrar na mesa de um mestre.

export function MenuPlayer({ onBack }: { onBack: () => void }) {
  const connecting = useStore(app, (s) => s.connecting);
  const [chars, setChars] = useState(() => { addPremades(); return listChars(); });
  const [sel, setSel] = useState<string | null>(chars[0]?.id ?? null);
  const [editing, setEditing] = useState<CharacterSheet | 'new' | null>(chars.length === 0 ? 'new' : null);
  const [viewing, setViewing] = useState<CharacterSheet | null>(null);
  const [name, setName] = useState(localStorage.getItem('mesa-name') ?? '');
  const [room, setRoom] = useState(localStorage.getItem('mesa-last-room') ?? '');
  const [online, setOnline] = useState(false);
  const char = chars.find((c) => c.id === sel) ?? null;

  const join = () => {
    if (!char) { app.set({ error: 'Escolha um personagem.' }); return; }
    const code = room.trim().toUpperCase();
    if (!code) { app.set({ error: 'Digite o código da sala que o mestre passou.' }); return; }
    remember('mesa-name', name.trim());
    remember('mesa-last-room', code);
    updateChar(char.id, { lastPlayedAt: Date.now(), lastRoom: code });
    joinGame(code, name.trim() || char.name, char.name, char.classId, online, char.sheet);
  };

  return (
    <div className="form">
      <Crumbs items={[['‹ início', onBack], ['Jogador', null]]} />
      <label>Seu nome (como o grupo te vê)</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ana" maxLength={32} />

      <h4 style={{ marginTop: 12 }}>Seus personagens</h4>
      <div className="chars">
        {chars.map((c) => (
          <CharCard key={c.id} c={c} on={c.id === sel} onClick={() => setSel(c.id)}
            onView={c.sheet ? () => setViewing(c.sheet!) : undefined}
            onEdit={c.sheet ? () => setEditing(c.sheet!) : undefined}
            onDelete={() => {
              if (!confirm(`Apagar a ficha de ${c.name}? Não dá para desfazer.`)) return;
              deleteChar(c.id);
              const left = listChars();
              setChars(left);
              if (sel === c.id) setSel(left[0]?.id ?? null);
            }} />
        ))}
        <button className="char new" onClick={() => setEditing('new')}>
          <b>+ Criar personagem</b>
          <span>nova ficha (Livro do Jogador)</span>
        </button>
      </div>
      {missingPremades().length > 0 && (
        <button className="link small" style={{ marginTop: 4 }} onClick={() => { addPremades(true); setChars(listChars()); }}>
          + repor personagens prontos de teste ({missingPremades().map((p) => p.name).join(', ')})
        </button>
      )}

      <div className="card" style={{ marginTop: 10 }}>
        <h4>Entrar numa mesa</h4>
        <div className="small">
          {char ? <>Com: <span className="gold">{char.name}</span>{char.sheet ? '' : <span className="dim"> (ficha antiga, sem raça/atributos)</span>}</> : <span className="dim">Escolha um personagem acima.</span>}
        </div>
        <label>Código da sala (o mestre te passa)</label>
        <input className="code" value={room} onChange={(e) => setRoom(e.target.value.toUpperCase())} placeholder="EX: K7Q2M" maxLength={12}
          onKeyDown={(e) => e.key === 'Enter' && join()} />
        <Mode online={online} setOnline={setOnline} />
        <button className="primary" disabled={connecting || !char} onClick={join}>{connecting ? 'conectando...' : 'Entrar na mesa'}</button>
      </div>

      {editing && createPortal(
        <div className="overlay">
          <CharacterCreator
            initial={editing === 'new' ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSave={(sheet) => {
              if (listChars().some((c) => c.id !== sheet.id && c.name.trim().toLowerCase() === sheet.name.toLowerCase())) {
                alert('Você já tem um personagem com esse nome.');
                return;
              }
              // sem espaço no navegador: o criador fica aberto para não perder a ficha
              if (!saveSheet(sheet)) { alert(app.get().error ?? 'Não deu para guardar a ficha.'); return; }
              setChars(listChars());
              setSel(sheet.id);
              setEditing(null);
              app.set({ error: null });
            }}
          />
        </div>,
        document.body,
      )}

      {viewing && createPortal(
        <div className="overlay" onClick={() => setViewing(null)}>
          <div className="creator view" onClick={(e) => e.stopPropagation()}>
            <div className="cr-head">
              <span className="gold serif">Ficha</span>
              <span className="grow" />
              <CloseBtn onClick={() => setViewing(null)} />
            </div>
            <div className="cr-body solo">
              <FichaView s={viewing} />
              {viewing.classes.map((e) => DND_CLASS[e.classId] && (
                <div key={e.classId}>
                  <h4 style={{ marginTop: 16 }}>Progressão do {DND_CLASS[e.classId].name} (1º ao 20º nível)</h4>
                  <Progressao cl={DND_CLASS[e.classId]} subclass={e.subclass} current={e.level} />
                </div>
              ))}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

function CharCard({ c, on, onClick, onDelete, onView, onEdit }: {
  c: CharEntry; on: boolean; onClick: () => void; onDelete: () => void; onView?: () => void; onEdit?: () => void;
}) {
  const s = c.sheet;
  const cl = DND_CLASS[s?.classId ?? c.classId];
  const { race } = s ? raceOf(s) : { race: undefined };
  return (
    <div className={'char' + (on ? ' on' : '')} onClick={onClick} role="button" tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}>
      <b>{c.name}</b>
      <span>{[race?.name, s ? classLabel(s) : cl?.name ?? c.classId].filter(Boolean).join(' · ')}{s && s.classes.length > 1 ? ` · nível ${s.level}` : ''}</span>
      <span className="dim">{c.id.startsWith('pronto-') ? 'pronto para testar · ' : ''}{c.lastPlayedAt ? `jogou em ${new Date(c.lastPlayedAt).toLocaleDateString('pt-BR')}` : 'ainda não jogou'}</span>
      <span className="char-actions">
        {onView && <button className="link" onClick={(e) => { e.stopPropagation(); onView(); }}>ficha</button>}
        {onEdit && <button className="link" onClick={(e) => { e.stopPropagation(); onEdit(); }}>editar</button>}
      </span>
      <button className="x" title="Apagar ficha" onClick={(e) => { e.stopPropagation(); onDelete(); }}><Glifo id="lixo" /></button>
    </div>
  );
}
