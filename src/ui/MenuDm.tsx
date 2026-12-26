import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bestiario } from './bestiario/Bestiario';
import { app, useStore } from '../store';
import { newBlankCampaign, newDemoCampaign, newTownCampaign } from '../game/demo';
import { applyIntent } from '../game/engine';
import { townOf, unpackMaps } from '../game/mapas';
import type { GameState, SceneData, TileCode } from '../game/types';
import { deleteSave, exportSave, hostGame, listSaves, loadSave, saveGame } from '../net/session';
import { CampaignMap, PlacePreview, PREVIEW_COLORS, freeMapSpot } from './CampaignMap';
import { Crumbs, Mode, randomRoom } from './menuParts';
import { Glifo } from './glifos';

// Menu do mestre: campanhas > mapa da campanha > lugar > abrir a mesa.

const AMBIENT: Record<SceneData['ambient'], string> = { night: 'Noite', dusk: 'Crepúsculo', day: 'Dia' };
const DM_CTX = { isDm: true, playerKey: 'dm' };

/** Grava a campanha; sem espaço no navegador, avisa no menu em vez de quebrar a tela. */
function store(g: GameState): boolean {
  try {
    saveGame(g);
    return true;
  } catch (e) {
    app.set({ error: e instanceof DOMException ? 'Sem espaço no navegador para salvar a campanha. Exporte uma cópia e apague campanhas antigas.' : `Não foi possível salvar a campanha: ${(e as Error).message}` });
    return false;
  }
}

export function MenuDm({ onBack }: { onBack: () => void }) {
  const [saves, setSaves] = useState(listSaves);
  // saves antigos sem a contagem de lugares no índice: abre cada um uma vez só, não a cada desenho
  const places = useMemo(() => new Map(saves.map((sv) => [sv.id, sv.scenes ?? Object.keys(loadSave(sv.id)?.scenes ?? {}).length])), [saves]);
  const [game, setGame] = useState<GameState | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [bestiary, setBestiary] = useState(false);


  const open = (g: GameState) => {
    setGame(g);
    setPlace(g.activeSceneId);
    app.set({ error: null });
  };

  // grava e força o React a redesenhar (o estado é mutado pelas regras)
  const persist = (g: GameState) => {
    store(g);
    setGame({ ...g });
    setSaves(listSaves());
  };

  if (game) {
    return (
      <CampaignView
        game={game}
        place={place}
        setPlace={setPlace}
        persist={persist}
        onBack={() => { setGame(null); setPlace(null); setSaves(listSaves()); }}
      />
    );
  }

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const raw = JSON.parse(await f.text()) as GameState;
      if (raw.version !== 1 || !raw.scenes) throw new Error();
      const st = unpackMaps(raw);
      const same = saves.find((x) => x.id === st.campaign.id);
      if (same && !confirm(`Já existe a campanha "${same.name}" neste navegador. Substituir pela importada?`)) return;
      if (!store(st)) return;
      setSaves(listSaves());
      open(st);
    } catch {
      app.set({ error: 'Arquivo de save inválido.' });
    }
  };

  return (
    <div className="form">
      <Crumbs items={[['‹ início', onBack], ['Mestre', null]]} />
      <button className="char new bs-open" onClick={() => setBestiary(true)}>
        <b><Glifo id="bestiario" /> Bestiário</b>
        <span>criaturas prontas do SRD e as suas: ver, criar e editar</span>
      </button>
      {bestiary && createPortal(
        <div className="overlay"><Bestiario onClose={() => setBestiary(false)} /></div>,
        document.body,
      )}
      <h4>Suas campanhas</h4>
      {saves.length === 0 && !creating && <div className="hint">Nenhuma campanha ainda. Crie a primeira abaixo.</div>}
      <div className="list tall">
        {saves.map((s) => {
          const n = places.get(s.id) ?? 0;
          return (
            <div key={s.id} className="save-row">
              <button onClick={() => { const st = loadSave(s.id); if (st) open(st); else app.set({ error: 'Não foi possível abrir esta campanha. O arquivo original foi preservado.' }); }}>
                <span className="gold">{s.name}</span>{' '}
                <span className="dim">{n} {n === 1 ? 'lugar' : 'lugares'} · {new Date(s.updatedAt).toLocaleString('pt-BR')}</span>
              </button>
              <button title="Exportar (.json)" onClick={() => { const st = loadSave(s.id); if (st) exportSave(st); }}><Glifo id="baixar" /></button>
              <button className="x" title="Apagar campanha" onClick={() => {
                if (confirm(`Apagar a campanha "${s.name}"? Não dá para desfazer.`)) { deleteSave(s.id); setSaves(listSaves()); }
              }}><Glifo id="lixo" /></button>
            </div>
          );
        })}
      </div>
      {creating ? (
        <NewCampaign onCancel={() => setCreating(false)} onCreate={(g) => { if (!store(g)) return; setSaves(listSaves()); setCreating(false); open(g); }} />
      ) : (
        <div className="row">
          <button className="on" onClick={() => setCreating(true)}>+ Nova campanha</button>
          <label className="file">
            Importar campanha (.json)
            <input type="file" accept=".json" onChange={(e) => onImport(e.target.files?.[0])} />
          </label>
        </div>
      )}
    </div>
  );
}

/** Mapas de partida de uma campanha nova. */
const STARTS = [
  { id: 'vallaki', name: 'Vallaki', info: 'A cidade inteira em escala real, com casas de vários andares', campaign: 'Vallaki' },
  { id: 'demo', name: 'Clareira e masmorra', info: 'Demonstração pronta para jogar, com inimigos e baús', campaign: 'A Clareira dos Ciprestes' },
  { id: 'blank', name: 'Em branco', info: 'Um terreno vazio para você desenhar', campaign: 'Nova Campanha' },
] as const;

function NewCampaign({ onCancel, onCreate }: { onCancel: () => void; onCreate: (g: GameState) => void }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<(typeof STARTS)[number]['id']>('vallaki');
  const start = STARTS.find((s) => s.id === kind)!;
  const create = () => {
    const n = name.trim() || start.campaign;
    const g = kind === 'vallaki' ? newTownCampaign(n) : kind === 'demo' ? newDemoCampaign(n) : newBlankCampaign(n);
    if (g) onCreate(g); else app.set({ error: 'O mapa de Vallaki não abriu neste navegador.' });
  };
  return (
    <div className="card">
      <h4>Nova campanha</h4>
      <label>Nome</label>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={start.campaign} maxLength={48}
        onKeyDown={(e) => e.key === 'Enter' && create()} />
      <label>Mapa</label>
      <div className="mapas">
        {STARTS.map((s) => <button key={s.id} className={`mapa-pronto ${kind === s.id ? 'on' : ''}`} aria-pressed={kind === s.id} onClick={() => setKind(s.id)}><b>{s.name}</b><span>{s.info}</span></button>)}
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="primary" style={{ marginTop: 0 }} onClick={create}>Criar campanha</button>
        <button className="link" onClick={onCancel}>cancelar</button>
      </div>
    </div>
  );
}

function CampaignView({ game, place, setPlace, persist, onBack }: {
  game: GameState;
  place: string | null;
  setPlace: (id: string) => void;
  persist: (g: GameState) => void;
  onBack: () => void;
}) {
  const [room, setRoom] = useState(randomRoom());
  const [online, setOnline] = useState(false);
  const [adding, setAdding] = useState(false);
  const connecting = useStore(app, (s) => s.connecting);
  const sc = place ? game.scenes[place] : null;

  const code = room.trim().toUpperCase();
  const openTable = () => {
    if (!sc) return;
    // sala vazia: todas as mesas sem código cairiam no mesmo canal
    if (!code) { app.set({ error: 'Escreva o código da sala.' }); return; }
    if (game.activeSceneId !== sc.id) applyIntent(game, { t: 'dm.setScene', sceneId: sc.id, movePlayers: true }, DM_CTX);
    hostGame(game, code, online);
  };

  return (
    <div className="form">
      <Crumbs items={[['‹ campanhas', onBack], [game.campaign.name, null]]} />
      <h4>Mapa da campanha</h4>
      <div className="hint" style={{ marginTop: 0 }}>Clique num lugar para ver os detalhes. Arraste para reorganizar o mapa. ⚑ = onde o grupo está.</div>
      <CampaignMap
        game={game}
        selected={place}
        onSelect={setPlace}
        onMove={(id, pos) => { game.scenes[id].mapPos = pos; persist(game); }}
      />
      <div className="row">
        {adding
          ? <NewPlace onCancel={() => setAdding(false)} onCreate={(p) => {
              const before = game.activeSceneId, fight = game.combat; // criar um lugar não encerra o combate salvo
              const spot = freeMapSpot(game);
              applyIntent(game, p ? { t: 'dm.newScene', ...p } : { t: 'dm.addMap', mapa: 'vallaki' }, DM_CTX);
              const id = game.activeSceneId;
              game.activeSceneId = before;
              game.combat = fight;
              game.scenes[id].mapPos = spot;
              persist(game);
              setPlace(id);
              setAdding(false);
            }} />
          : <button onClick={() => setAdding(true)}>+ Novo lugar</button>}
      </div>

      {sc && <PlaceCard key={sc.id} game={game} sc={sc} persist={persist} />}

      {sc && (
        <div className="card">
          <h4>Abrir a mesa em: {sc.name}</h4>
          <label>Código da sala (passe para os jogadores)</label>
          <div className="row">
            <input className="code" value={room} onChange={(e) => setRoom(e.target.value.toUpperCase())} maxLength={12} />
            <button onClick={() => setRoom(randomRoom())}>sortear</button>
            <button onClick={() => navigator.clipboard?.writeText(room)} title="Copiar o código">copiar</button>
          </div>
          <Mode online={online} setOnline={setOnline} />
          {game.activeSceneId !== sc.id && <div className="hint">Os personagens dos jogadores serão levados para este lugar.</div>}
          <button className="primary" disabled={connecting || !code} onClick={openTable}>{connecting ? 'abrindo...' : 'Abrir a mesa'}</button>
        </div>
      )}
    </div>
  );
}

function PlaceCard({ game, sc, persist }: { game: GameState; sc: SceneData; persist: (g: GameState) => void }) {
  const [name, setName] = useState(sc.name);
  const rows = townOf(sc)?.groundH ?? sc.h; // os andares guardados abaixo do mapa não contam
  const here = Object.values(game.creatures).filter((c) => c.sceneId === sc.id && !c.dead);
  const foes = here.filter((c) => c.kind === 'npc' && c.hostile).length;
  const npcs = here.filter((c) => c.kind === 'npc' && !c.hostile).length;
  const pcs = here.filter((c) => c.kind === 'pc').map((c) => c.name);
  const chests = Object.values(game.containers).filter((b) => b.sceneId === sc.id && b.kind === 'chest').length;
  const rename = () => {
    const n = name.trim();
    if (n && n !== sc.name) { sc.name = n.slice(0, 40); persist(game); }
  };
  return (
    <div className="card place">
      <input className="place-name" value={name} onChange={(e) => setName(e.target.value)} onBlur={rename}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} title="Clique para renomear" />
      <div className="dim small">
        {AMBIENT[sc.ambient]}{sc.weather === 'rain' ? ', chuva' : ''} · {sc.w}×{rows} quadrados ({sc.w * 1.5}×{rows * 1.5} m)
      </div>
      <div className="small" style={{ margin: '4px 0' }}>
        <span className="foe">{foes} inimigo{foes === 1 ? '' : 's'}</span> · {npcs} NPC{npcs === 1 ? '' : 's'} · <span className="gold">{chests} baú{chests === 1 ? '' : 's'}</span>
        {pcs.length > 0 && <> · <span className="pcs">aqui: {pcs.join(', ')}</span></>}
      </div>
      <PlacePreview game={game} sc={sc} />
      <div className="dim small place-legend">
        <span><i style={{ background: PREVIEW_COLORS.pc }} />jogador</span>
        <span><i style={{ background: PREVIEW_COLORS.foe }} />inimigo</span>
        <span><i style={{ background: PREVIEW_COLORS.boss, borderColor: '#ffd0a0' }} />chefe</span>
        <span><i style={{ background: PREVIEW_COLORS.npc }} />NPC</span>
        <span><i className="sq" style={{ background: PREVIEW_COLORS.chest }} />baú</span>
      </div>
    </div>
  );
}

const BASES: [TileCode, string][] = [['g', 'Grama'], ['d', 'Terra'], ['s', 'Pedra'], [' ', 'Vazio (masmorra)']];

function NewPlace({ onCancel, onCreate }: {
  onCancel: () => void;
  /** null = o mapa pronto de Vallaki */
  onCreate: (p: { name: string; w: number; h: number; base: TileCode; ambient: SceneData['ambient'] } | null) => void;
}) {
  const [name, setName] = useState('');
  const [w, setW] = useState(30);
  const [h, setH] = useState(24);
  const [base, setBase] = useState<TileCode>('g');
  const [ambient, setAmbient] = useState<SceneData['ambient']>('night');
  return (
    <div className="card" style={{ width: '100%' }}>
      <h4>Novo lugar</h4>
      <button className="mapa-pronto" onClick={() => onCreate(null)}><b>Vallaki</b><span>Mapa pronto: a cidade inteira em escala real, com casas de vários andares</span></button>
      <label>Nome</label>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Vila de Pedravelha" maxLength={40} />
      <div className="row2">
        <div><label>Largura (quadrados)</label><input type="number" min={8} max={80} value={w} onChange={(e) => setW(+e.target.value)} /></div>
        <div><label>Altura (quadrados)</label><input type="number" min={8} max={80} value={h} onChange={(e) => setH(+e.target.value)} /></div>
      </div>
      <label>Chão</label>
      <div className="row">{BASES.map(([t, l]) => <button key={t} className={base === t ? 'on' : ''} onClick={() => setBase(t)}>{l}</button>)}</div>
      <label>Ambiente</label>
      <div className="row">
        {(Object.keys(AMBIENT) as SceneData['ambient'][]).map((a) => (
          <button key={a} className={ambient === a ? 'on' : ''} onClick={() => setAmbient(a)}>{AMBIENT[a]}</button>
        ))}
      </div>
      <div className="hint">Depois de abrir a mesa, pinte o terreno e ponha objetos pelo editor de mapa.</div>
      <div className="row">
        <button className="primary" style={{ marginTop: 0 }} onClick={() => onCreate({ name: name.trim() || 'Novo Lugar', w, h, base, ambient })}>Criar lugar</button>
        <button className="link" onClick={onCancel}>cancelar</button>
      </div>
    </div>
  );
}
