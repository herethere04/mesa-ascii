import { forgetDaylight } from '../game/luzes';
import { core, request } from './core';
import { newUid } from '../game/items';
import { tileAt } from '../game/grid';
import type { GameState, Intent, SceneData } from '../game/types';
import type { GameEvent } from '../game/engine';

interface Change {
  error?: string;
  message?: string;
  event?: GameEvent;
  movement?: Record<string, boolean>;
  create?: SceneData;
  active?: string;
  positions?: Array<{ id: string; x: number; y: number }>;
  scene?: Partial<SceneData>;
  remove?: string[];
  rules?: GameState['rules'];
}

// Envia somente a parte do estado usada pela operação. A campanha e as
// referências às criaturas permanecem estáveis para a interface e a rede.
export function applyAction(s: GameState, intent: Intent, dm: boolean): Change | undefined {
  if (!core) return;
  const input: Record<string, unknown> = { intent };
  const sc = s.scenes[s.activeSceneId];
  const pcs = () => Object.values(s.creatures).filter(c => c.kind === 'pc').map(c => c.id);
  switch (intent.t) {
    case 'chat':
      input.intent = { ...intent, text: intent.text.slice(0, 500) };
      break;
    case 'dm.setCanMove':
      if (s.creatures[intent.id]) input.address = s.creatures[intent.id].ownerKey || 'dm';
      break;
    case 'dm.setCanMoveAll':
      // personagens dos jogadores e o que eles comandam (familiares, companheiros)
      input.pcs = Object.values(s.creatures).filter(c => c.kind === 'pc' || !!c.ownerKey).map(c => c.id);
      break;
    case 'dm.newScene':
      input.uid = newUid('s');
      break;
    case 'dm.setScene': {
      const dest = s.scenes[intent.sceneId];
      if (dest) input.scene = { id: dest.id, name: dest.name, spawn: dest.spawn };
      if (intent.movePlayers) input.pcs = pcs();
      break;
    }
    case 'dm.paint':
      // construções do mapa pronto não são pintáveis: o desenho delas não acompanharia
      if (sc.mapa) input.intent = { ...intent, cells: intent.cells.filter(({ x, y }) => 'gdswbt#'.includes(tileAt(sc, x, y))), tile: intent.tile === ' ' ? 'd' : intent.tile };
      input.scene = { w: sc.w, h: sc.h, tiles: sc.tiles };
      break;
    case 'dm.placeProp':
      input.scene = { props: sc.props };
      input.uid = newUid('p');
      input.rot = Math.random() * Math.PI * 2;
      input.scale = 0.85 + Math.random() * 0.3;
      break;
    case 'dm.removeAt':
      input.scene = { id: sc.id, props: sc.props };
      input.containers = Object.values(s.containers).map(({id, sceneId, x, y}) => ({id, sceneId, x, y}));
      break;
    case 'dm.setAmbient': case 'dm.setWeather': case 'dm.setMoonlight': case 'dm.setRules':
      break;
    default: return;
  }
  const changes = request<Change>(JSON.stringify(input), engine => engine.action(dm));
  if (changes.error) return changes;
  if (changes.scene) Object.assign(sc, changes.scene);
  if (intent.t === 'dm.setAmbient') forgetDaylight(sc);
  if (changes.create) s.scenes[changes.create.id] = changes.create;
  if (changes.active) { s.activeSceneId = changes.active; s.combat = null; }
  if (changes.rules) s.rules = changes.rules;
  for (const { id, x, y } of changes.positions ?? []) Object.assign(s.creatures[id], { sceneId: changes.active, x, y });
  for (const id of changes.remove ?? []) delete s.containers[id];
  for (const [id, allowed] of Object.entries(changes.movement ?? {})) s.canMove[id] = allowed;
  return changes;
}
