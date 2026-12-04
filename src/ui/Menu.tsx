import { useEffect, useRef, useState } from 'react';
import { app, useStore } from '../store';
import { Renderer } from '../render/Renderer';
import { newBlankCampaign, newDemoCampaign } from '../game/demo';
import { CLASSES } from '../game/templates';
import { deleteSave, hostGame, joinGame, listSaves, loadSave } from '../net/session';
import type { GameState } from '../game/types';

const TITLE = String.raw`
 __  __ _____ ____    _       _    ____   ____ ___ ___
|  \/  | ____/ ___|  / \     / \  / ___| / ___|_ _|_ _|
| |\/| |  _| \___ \ / _ \   / _ \ \___ \| |    | | | |
| |  | | |___ ___) / ___ \ / ___ \ ___) | |___ | | | |
|_|  |_|_____|____/_/   \_/_/   \_\____/ \____|___|___|`;

const randomRoom = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

export function Menu() {
  const bg = useRef<HTMLDivElement>(null);
  const connecting = useStore(app, (s) => s.connecting);
  const error = useStore(app, (s) => s.error);
  const [tab, setTab] = useState<'host' | 'join'>('host');
  const [room, setRoom] = useState(randomRoom());
  const [online, setOnline] = useState(false);
  const [campaign, setCampaign] = useState('demo');
  const [campName, setCampName] = useState('A Clareira dos Ciprestes');
  const [saves, setSaves] = useState(listSaves());
  const [imported, setImported] = useState<GameState | null>(null);
  const [name, setName] = useState(localStorage.getItem('mesa-name') ?? '');
  const [charName, setCharName] = useState(localStorage.getItem('mesa-char') ?? '');
  const [classId, setClassId] = useState('rogue');
  const [joinRoom, setJoinRoom] = useState(localStorage.getItem('mesa-last-room') ?? '');

  // cena de fundo girando devagar
  useEffect(() => {
    if (!bg.current) return;
    const r = new Renderer(bg.current);
    const demo = newDemoCampaign();
    r.sync(demo);
    r.focus(14, 15, true);
    r.setDensity(7);
    const t = setInterval(() => r.rotate(0.0025), 16);
    return () => { clearInterval(t); r.dispose(); };
  }, []);

  const host = () => {
    let state: GameState | null = null;
    if (campaign === 'demo') state = newDemoCampaign(campName || 'Campanha');
    else if (campaign === 'blank') state = newBlankCampaign(campName || 'Campanha');
    else if (campaign === 'import') state = imported;
    else state = loadSave(campaign);
    if (!state) { app.set({ error: 'Escolha uma campanha válida.' }); return; }
    hostGame(state, room.trim().toUpperCase(), online);
  };

  const join = () => {
    if (!charName.trim()) { app.set({ error: 'Dê um nome ao seu personagem.' }); return; }
    localStorage.setItem('mesa-name', name);
    localStorage.setItem('mesa-char', charName);
    localStorage.setItem('mesa-last-room', joinRoom);
    joinGame(joinRoom.trim().toUpperCase(), name || charName, charName.trim(), classId, online);
  };

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const st = JSON.parse(await f.text()) as GameState;
      if (st.version !== 1 || !st.scenes) throw new Error();
      setImported(st);
      setCampaign('import');
    } catch {
      app.set({ error: 'Arquivo de save inválido.' });
    }
  };

  return (
    <div className="menu">
      <div className="menu-bg" ref={bg} />
      <div className="menu-panel">
        <pre className="title">{TITLE}</pre>
        <div className="subtitle">“Acendam as tochas. A noite é longa e os dados não perdoam.”</div>
        <div className="dim small" style={{ marginTop: -8, marginBottom: 12 }}>mesa de RPG por turnos · P2P · regras SRD 5.2 + regras da casa</div>
        <div className="tabs">
          <button className={tab === 'host' ? 'on' : ''} onClick={() => setTab('host')}>[ Mestre: abrir mesa ]</button>
          <button className={tab === 'join' ? 'on' : ''} onClick={() => setTab('join')}>[ Jogador: entrar ]</button>
        </div>

        {tab === 'host' ? (
          <div className="form">
            <label>Campanha</label>
            <div className="list">
              <button className={campaign === 'demo' ? 'on' : ''} onClick={() => setCampaign('demo')}>+ Nova: demonstração (clareira e masmorra)</button>
              <button className={campaign === 'blank' ? 'on' : ''} onClick={() => setCampaign('blank')}>+ Nova: em branco</button>
              {saves.map((s) => (
                <div key={s.id} className="save-row">
                  <button className={campaign === s.id ? 'on' : ''} onClick={() => setCampaign(s.id)}>
                    &gt; {s.name} <span className="dim">{new Date(s.updatedAt).toLocaleString('pt-BR')}</span>
                  </button>
                  <button className="x" title="Apagar save" onClick={() => { if (confirm(`Apagar o save "${s.name}"? Não dá para desfazer.`)) { deleteSave(s.id); setSaves(listSaves()); } }}>x</button>
                </div>
              ))}
              <label className="file">
                {imported && campaign === 'import' ? `> Importado: ${imported.campaign.name}` : '^ Importar save (.json)'}
                <input type="file" accept=".json" onChange={(e) => onImport(e.target.files?.[0])} />
              </label>
            </div>
            {(campaign === 'demo' || campaign === 'blank') && (
              <>
                <label>Nome da campanha</label>
                <input value={campName} onChange={(e) => setCampName(e.target.value)} />
              </>
            )}
            <label>Código da sala</label>
            <div className="row">
              <input value={room} onChange={(e) => setRoom(e.target.value.toUpperCase())} maxLength={12} />
              <button onClick={() => setRoom(randomRoom())}>sortear</button>
            </div>
            <Mode online={online} setOnline={setOnline} />
            <button className="primary" disabled={connecting} onClick={host}>{connecting ? 'abrindo...' : '>> ABRIR MESA'}</button>
          </div>
        ) : (
          <div className="form">
            <label>Código da sala (o mestre te passa)</label>
            <input value={joinRoom} onChange={(e) => setJoinRoom(e.target.value.toUpperCase())} placeholder="EX: K7Q2M" maxLength={12} />
            <div className="row2">
              <div>
                <label>Seu nome</label>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ana" />
              </div>
              <div>
                <label>Nome do personagem</label>
                <input value={charName} onChange={(e) => setCharName(e.target.value)} placeholder="Lia Mão-Leve" />
              </div>
            </div>
            <label>Classe (se for um personagem novo)</label>
            <div className="classes">
              {CLASSES.map((c) => (
                <button key={c.id} className={classId === c.id ? 'on' : ''} onClick={() => setClassId(c.id)} title={c.desc}>
                  <b>{c.name}</b>
                  <span>{c.desc}</span>
                </button>
              ))}
            </div>
            <Mode online={online} setOnline={setOnline} />
            <button className="primary" disabled={connecting} onClick={join}>{connecting ? 'conectando...' : '>> ENTRAR NA MESA'}</button>
          </div>
        )}
        {error && <div className="error">! {error}</div>}
        <div className="foot dim">Dica: para testar sozinho, abra a mesa em modo Local e entre como jogador em outra aba.</div>
      </div>
    </div>
  );
}

function Mode({ online, setOnline }: { online: boolean; setOnline: (b: boolean) => void }) {
  return (
    <>
      <label>Conexão</label>
      <div className="row">
        <button className={!online ? 'on' : ''} onClick={() => setOnline(false)}>Local (abas deste PC)</button>
        <button className={online ? 'on' : ''} onClick={() => setOnline(true)}>Online (P2P pela internet)</button>
      </div>
    </>
  );
}
