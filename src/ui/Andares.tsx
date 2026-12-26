import { useEffect } from 'react';
import { HOUSE_NAMES, levelName, placeAt, townOf } from '../game/mapas';
import { app, shownGame, ui, useStore } from '../store';
import { CloseBtn } from './botoes';
import { climb, controllable, goToFloor } from './controller';

// Painel de andares da cidade: aparece quando há uma construção aberta e deixa ver ou visitar os andares.

export function Andares() {
  const floor = useStore(ui, (s) => s.floor), hover = useStore(ui, (s) => s.hoverHouse), selected = useStore(ui, (s) => s.selectedId), stream = useStore(ui, (s) => s.stream);
  useStore(app, (s) => s.game);
  const isDm = useStore(app, (s) => s.role) === 'dm' && !stream;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const f = ui.get().floor, g = shownGame(), t = g && townOf(g.scenes[g.activeSceneId]);
      if (!f || !t || (e.key !== 'PageUp' && e.key !== 'PageDown') || ui.get().panel === 'sheet') return;
      e.preventDefault();
      const next = f.level + (e.key === 'PageUp' ? 1 : -1), n = t.houses[f.id].levels.length;
      if (f.level < 0) goToFloor(f.id, n - 1); else if (next >= n) { if (ui.get().casa || app.get().role === 'dm') goToFloor(f.id, -1); } else if (next >= 0) goToFloor(f.id, next);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const g = shownGame(), sc = g?.scenes[g.activeSceneId], t = townOf(sc);
  if (!g || !sc || !t) return null;
  const tip = hover !== null && (hover !== floor?.id || (isDm && floor!.level < 0)) ? t.houses[hover] : null;
  const h = floor ? t.houses[floor.id] : null, sel = selected ? g.creatures[selected] : null, at = sel && sel.sceneId === sc.id && controllable(g, sel.id) ? placeAt(sc, sel.x, sel.y) : null;
  return (
    <>
      {tip && <div className="casa-dica"><b>{HOUSE_NAMES[tip.kind]}</b><span>{isDm ? 'clique para olhar dentro' : 'clique para ir até a porta'}</span></div>}
      {h && floor && (!isDm || floor.level >= 0) && (
        <div className="andares" role="group" aria-label="Andares">
          <div className="andares-nome">{HOUSE_NAMES[h.kind]}</div>
          {isDm && <CloseBtn className="dm-x" title="Sair e ver por fora" onClick={() => goToFloor(h.id, -1)} />}
          {h.levels.map((_, k) => h.levels.length - 1 - k).map((k) => {
            const here = at?.house.id === h.id && at.level === k;
            return (
              <div key={k} className="andar">
                <button className={floor.level === k ? 'on' : ''} disabled={!isDm && at?.house.id !== h.id} onClick={() => goToFloor(h.id, k)}>{levelName(h, k)}{here && <i title={`${sel!.name} está aqui`} />}</button>
                {isDm && at?.house.id === h.id && Math.abs(at.level - k) === 1 && <button className="ir" title={`${sel!.name}: ${k > at.level ? 'subir' : 'descer'}`} onClick={() => climb(k)}>{k > at.level ? '▲' : '▼'}</button>}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
