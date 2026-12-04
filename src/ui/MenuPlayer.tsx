import { useState } from 'react';
import { app, useStore } from '../store';
import { CLASSES, CLASS_BY_ID } from '../game/templates';
import { joinGame } from '../net/session';
import { createChar, deleteChar, listChars, updateChar, type CharEntry } from '../net/characters';
import { Crumbs, Mode } from './menuParts';

// Menu do jogador: seus personagens, criar personagem (ficha) e entrar na mesa de um mestre.

export function MenuPlayer({ onBack }: { onBack: () => void }) {
  const connecting = useStore(app, (s) => s.connecting);
  const [chars, setChars] = useState(listChars());
  const [sel, setSel] = useState<string | null>(chars[0]?.id ?? null);
  const [creating, setCreating] = useState(chars.length === 0);
  const [name, setName] = useState(localStorage.getItem('mesa-name') ?? '');
  const [room, setRoom] = useState(localStorage.getItem('mesa-last-room') ?? '');
  const [online, setOnline] = useState(false);
  const char = chars.find((c) => c.id === sel) ?? null;

  if (creating) {
    return (
      <CreateChar
        onBack={chars.length ? () => setCreating(false) : onBack}
        onCreate={(c) => { setChars(listChars()); setSel(c.id); setCreating(false); }}
      />
    );
  }

  const join = () => {
    if (!char) { app.set({ error: 'Escolha um personagem.' }); return; }
    const code = room.trim().toUpperCase();
    if (!code) { app.set({ error: 'Digite o código da sala que o mestre passou.' }); return; }
    localStorage.setItem('mesa-name', name.trim());
    localStorage.setItem('mesa-last-room', code);
    updateChar(char.id, { lastPlayedAt: Date.now(), lastRoom: code });
    joinGame(code, name.trim() || char.name, char.name, char.classId, online);
  };

  return (
    <div className="form">
      <Crumbs items={[['‹ início', onBack], ['Jogador', null]]} />
      <label>Seu nome (como o grupo te vê)</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ana" maxLength={32} />

      <h4 style={{ marginTop: 12 }}>Seus personagens</h4>
      <div className="chars">
        {chars.map((c) => (
          <CharCard key={c.id} c={c} on={c.id === sel} onClick={() => setSel(c.id)} onDelete={() => {
            if (!confirm(`Apagar a ficha de ${c.name}? Não dá para desfazer.`)) return;
            deleteChar(c.id);
            const left = listChars();
            setChars(left);
            if (sel === c.id) setSel(left[0]?.id ?? null);
          }} />
        ))}
        <button className="char new" onClick={() => setCreating(true)}>
          <b>+ Criar personagem</b>
          <span>nova ficha</span>
        </button>
      </div>

      <div className="card" style={{ marginTop: 10 }}>
        <h4>Entrar numa mesa</h4>
        <div className="small">
          {char ? <>Com: <span className="gold">{char.name}</span>, {CLASS_BY_ID[char.classId]?.name ?? char.classId}</> : <span className="dim">Escolha um personagem acima.</span>}
        </div>
        <label>Código da sala (o mestre te passa)</label>
        <input className="code" value={room} onChange={(e) => setRoom(e.target.value.toUpperCase())} placeholder="EX: K7Q2M" maxLength={12}
          onKeyDown={(e) => e.key === 'Enter' && join()} />
        <Mode online={online} setOnline={setOnline} />
        <button className="primary" disabled={connecting || !char} onClick={join}>{connecting ? 'conectando...' : '>> ENTRAR NA MESA'}</button>
      </div>
    </div>
  );
}

function CharCard({ c, on, onClick, onDelete }: { c: CharEntry; on: boolean; onClick: () => void; onDelete: () => void }) {
  const cl = CLASS_BY_ID[c.classId];
  return (
    <div className={'char' + (on ? ' on' : '')} onClick={onClick} role="button" tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}>
      <b>{c.name}</b>
      <span>{cl?.name ?? c.classId}</span>
      <span className="dim">{c.lastPlayedAt ? `jogou em ${new Date(c.lastPlayedAt).toLocaleDateString('pt-BR')}` : 'ainda não jogou'}</span>
      <button className="x" title="Apagar ficha" onClick={(e) => { e.stopPropagation(); onDelete(); }}>x</button>
    </div>
  );
}

function CreateChar({ onBack, onCreate }: { onBack: () => void; onCreate: (c: CharEntry) => void }) {
  const [name, setName] = useState('');
  const [classId, setClassId] = useState('rogue');
  const create = () => {
    if (!name.trim()) { app.set({ error: 'Dê um nome ao seu personagem.' }); return; }
    if (listChars().some((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase())) {
      app.set({ error: 'Você já tem um personagem com esse nome.' });
      return;
    }
    app.set({ error: null });
    onCreate(createChar(name, classId));
  };
  return (
    <div className="form">
      <Crumbs items={[['‹ voltar', onBack], ['Jogador', null], ['Novo personagem', null]]} />
      <h4>Criar personagem</h4>
      <label>Nome do personagem</label>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Lia Mão-Leve" maxLength={32}
        onKeyDown={(e) => e.key === 'Enter' && create()} />
      <label>Classe</label>
      <div className="classes">
        {CLASSES.map((c) => (
          <button key={c.id} className={classId === c.id ? 'on' : ''} onClick={() => setClassId(c.id)} title={c.desc}>
            <b>{c.name}</b>
            <span>{c.desc}</span>
          </button>
        ))}
      </div>
      <div className="hint">Por enquanto a ficha tem nome e classe; raça, atributos e antecedente entram no criador de ficha completo.</div>
      <button className="primary" onClick={create}>&gt;&gt; CRIAR FICHA</button>
    </div>
  );
}
