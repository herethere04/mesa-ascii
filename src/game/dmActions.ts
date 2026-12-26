import type { Creature, GameState, Intent, ItemDef, ItemInstance } from './types';
import { newTownScene } from './mapas';
import { initiative } from '../rust/combat';
import { core } from '../rust/core';
import { gatherCells } from './grid';
import { d20, fmtMod, rnd } from './dice';
import { monsterToCreature } from './dnd/monstros';
import { tarokkaReading } from './dnd/ravenloft';
import {
  addEffect, addressOf, addToInventory, announceTurn, d20Faces, damage, endConcentration, finishAttune, type GameEvent, giftNat1, initEvent, joinCombat, leaveCombat,
  legacyInitiative, log, nextTurn, rallyAtInitiative, type Result, STACKABLE, stressPen,
} from './engine';
import { inst, ITEMS, newUid } from './items';
import { creatureFromTemplate, saveBonus } from './templates';
import { attuneWorn } from './sintonia';
import { forgetDaylight, setLights } from './luzes';
import { boxOf, keepBox, LOCK_DC } from './moveis';
import { rest } from './usarPoder';

// Pedidos do mestre: cena, criaturas, combate, terrores e descanso. `applyIntent` já conferiu que quem pede é o mestre.

type DmIntent = Extract<Intent, { t: `dm.${string}` }>;
export const forDm = (intent: Intent): intent is DmIntent => intent.t.startsWith('dm.');

function startCombat(s: GameState, ids: string[], events: GameEvent[]) {
  const alive = ids.map((id) => s.creatures[id]).filter((c): c is Creature => !!c && !c.dead);
  if (!alive.length) return;
  const {order,turn} = core?.initiative ? initiative(s,alive) : legacyInitiative(s,alive);
  s.combat = { round: 1, turn, order, movedSquares: 0, actionUsed: false, bonusUsed: false };
  for (const c of alive) delete c.used?.checkmate; // o intervalo da Xeque-Mate conta em rodadas deste combate
  log(s, 'combat', `⚔ COMBATE! Iniciativa: ${order.map((o) => `${s.creatures[o.creatureId].name} ${o.initiative} (d20 ${o.roll}${fmtMod(o.initiative - o.roll)})`).join(' · ')}`);
  for (const o of order) events.push(initEvent(s.creatures[o.creatureId], o));
  for (const c of alive) rallyAtInitiative(s, c);
  announceTurn(s, events);
}

/** Caminho em TS (?motor=ts) das moedas padrão; a decisão de verdade está em `rust/src/actions/gear.rs`. */
function coinsToPurse(d: ItemDef, q: number, purse: number): { error?: string; purse?: number; got?: string } | null {
  if (!d.coin) return null;
  if (!Number.isInteger(q) || q < 1 || q > 9999) return { error: 'Quantidade inválida (1 a 9999).' };
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const num = (x: number) => x.toFixed(2).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
  const po = r2(q * d.value);
  return { purse: r2(purse + po), got: d.coin === 'po' ? `${num(po)} po` : `${num(q)} ${d.coin} (${num(po)} po)` };
}
export function applyDm(s: GameState, intent: DmIntent): Result {
  const events: GameEvent[] = [];
  const fail = (error: string): Result => ({ ok: false, error, events: [] });

  switch (intent.t) {
    case 'dm.setCanMove':
      s.canMove[intent.id] = intent.allowed;
      if (s.creatures[intent.id]) events.push({ k: 'toast', to: addressOf(s.creatures[intent.id]), text: intent.allowed ? 'O mestre liberou seu movimento.' : 'O mestre travou seu movimento.', tone: 'info' });
      return { ok: true, events };

    case 'dm.setCanMoveAll':
      // personagens dos jogadores e o que eles comandam (familiares, companheiros)
      for (const c of Object.values(s.creatures)) if (c.kind === 'pc' || c.ownerKey) s.canMove[c.id] = intent.allowed;
      events.push({ k: 'toast', to: 'all', text: intent.allowed ? 'Movimento liberado para todos.' : 'Movimento travado.', tone: 'info' });
      return { ok: true, events };

    case 'dm.startCombat':
      startCombat(s, intent.ids, events);
      return { ok: true, events };

    case 'dm.addToCombat': {
      const c = s.creatures[intent.id];
      if (!s.combat || !c) return fail('Sem combate.');
      if (s.combat.order.some((o) => o.creatureId === c.id)) return fail('Já está no combate.');
      joinCombat(s, c, events);
      return { ok: true, events };
    }

    case 'dm.nextTurn':
      nextTurn(s, events);
      return { ok: true, events };

    case 'dm.endCombat':
      s.combat = null;
      log(s, 'combat', 'Fim do combate.');
      events.push({ k: 'toast', to: 'all', text: 'Fim do combate', tone: 'info' });
      return { ok: true, events };

    case 'dm.spawn': {
      const sceneId = intent.sceneId ?? s.activeSceneId;
      const c = intent.monster ? monsterToCreature(intent.monster, sceneId, intent.x, intent.y) : creatureFromTemplate(intent.templateId, sceneId, intent.x, intent.y);
      s.creatures[c.id] = c;
      attuneWorn(c);
      log(s, 'dm', `${c.name} (${c.className}) apareceu.`, { to: 'dm' });
      return { ok: true, events };
    }

    case 'dm.updateCreature': {
      const c = s.creatures[intent.id];
      if (!c) return fail('?');
      Object.assign(c, intent.patch);
      return { ok: true, events };
    }

    case 'dm.removeCreature': {
      const c = s.creatures[intent.id];
      if (!c) return { ok: true, events };
      leaveCombat(s, intent.id, events);
      if (c.concentration) endConcentration(s, c, 'saiu da mesa');
      delete s.creatures[intent.id];
      delete s.canMove[intent.id];
      // personagem de jogador: o jogador continua na sala e pode voltar pela ficha
      if (c.ownerKey) log(s, 'system', `O mestre retirou ${c.name} da mesa.`);
      return { ok: true, events };
    }

    case 'dm.giveItem': {
      const c = s.creatures[intent.id];
      if (!c || !ITEMS[intent.itemId]) return fail('?');
      const coin = coinsToPurse(ITEMS[intent.itemId], intent.qty ?? 1, c.gold);
      if (coin) {
        if (coin.error) return fail(coin.error);
        c.gold = coin.purse!;
        log(s, 'system', `${c.name} recebeu ${coin.got}.`);
        return { ok: true, events };
      }
      const q = intent.qty ?? 1;
      if (!Number.isInteger(q) || q < 1 || q > 99) return fail('Quantidade inválida (1 a 99).');
      const stack = STACKABLE.includes(ITEMS[intent.itemId].type);
      for (let k = 0; k < (stack ? 1 : q); k++) addToInventory(c, inst(intent.itemId, stack ? q : 1));
      attuneWorn(c);
      log(s, 'system', `${c.name} recebeu ${q > 1 ? `${q} × ` : ''}${ITEMS[intent.itemId].name}.`);
      return { ok: true, events };
    }

    case 'dm.paint': {
      const sc = s.scenes[s.activeSceneId];
      const arr = sc.tiles.split('');
      for (const { x, y } of intent.cells) if (x >= 0 && y >= 0 && x < sc.w && y < sc.h) arr[y * sc.w + x] = intent.tile;
      sc.tiles = arr.join('');
      return { ok: true, events };
    }

    case 'dm.placeProp': {
      const sc = s.scenes[s.activeSceneId];
      sc.props = sc.props.filter((p) => !(p.x === intent.x && p.y === intent.y));
      sc.props.push({ id: newUid('p'), kind: intent.kind, x: intent.x, y: intent.y, rot: Math.random() * Math.PI * 2, scale: 0.85 + Math.random() * 0.3 });
      return { ok: true, events };
    }

    case 'dm.removeAt': {
      const sc = s.scenes[s.activeSceneId];
      sc.props = sc.props.filter((p) => !(p.x === intent.x && p.y === intent.y));
      for (const b of Object.values(s.containers)) if (b.kind !== 'movel' && b.sceneId === sc.id && b.x === intent.x && b.y === intent.y) delete s.containers[b.id];
      return { ok: true, events };
    }

    case 'dm.lights': {
      const sc = s.scenes[s.activeSceneId];
      setLights(sc, !!intent.on);
      log(s, 'system', intent.on ? 'As luzes do lugar se acendem.' : 'As luzes do lugar se apagam.');
      return { ok: true, events };
    }

    case 'dm.placeChest': {
      const id = newUid('b');
      const loot = ['potion_heal', 'ruby', 'coin_purse', 'ration', 'silver_ring', 'dagger', 'stew', 'map_scrap'];
      const items: ItemInstance[] = [];
      for (let i = 0; i < 2 + rnd(3); i++) items.push(inst(loot[rnd(loot.length) - 1]));
      s.containers[id] = { id, name: 'Baú', kind: 'chest', sceneId: s.activeSceneId, x: intent.x, y: intent.y, rot: 0, items, gold: rnd(30), open: false };
      return { ok: true, events };
    }

    // olhar, trancar e esvaziar um baú ou móvel (o caminho normal é o Rust, em gear.ts)
    case 'dm.look': case 'dm.lock': case 'dm.takeOut': {
      const b = boxOf(s, intent.container);
      if (!b) return fail('Não há nada aqui.');
      if (intent.t === 'dm.lock') {
        const dc = intent.dc ?? b.dc ?? LOCK_DC;
        if (!Number.isInteger(dc) || dc < 1 || dc > 30) return fail('A CD da fechadura vai de 1 a 30.');
        b.dc = dc;
        b.locked = intent.on || undefined;
        if (intent.on) b.open = false;
      } else if (intent.t === 'dm.takeOut') {
        b.items = b.items.filter((i) => intent.itemUid !== 'all' && i.uid !== intent.itemUid);
        if (intent.itemUid === 'gold' || intent.itemUid === 'all') b.gold = 0;
      } else events.push({ k: 'openLoot', to: 'dm', container: intent.container, wait: 0 });
      keepBox(s, b);
      return { ok: true, events };
    }

    case 'dm.addItemToContainer': {
      const b = boxOf(s, intent.container);
      if (!b || !ITEMS[intent.itemId]) return fail('?');
      keepBox(s, b);
      const coin = coinsToPurse(ITEMS[intent.itemId], intent.qty ?? 1, b.gold);
      if (coin) {
        if (coin.error) return fail(coin.error);
        b.gold = coin.purse!;
        return { ok: true, events };
      }
      const q = intent.qty ?? 1;
      if (!Number.isInteger(q) || q < 1 || q > 99) return fail('Quantidade inválida (1 a 99).');
      const stack = STACKABLE.includes(ITEMS[intent.itemId].type);
      for (let k = 0; k < (stack ? 1 : q); k++) b.items.push(inst(intent.itemId, stack ? q : 1));
      return { ok: true, events };
    }

    case 'dm.setScene': {
      const sc = s.scenes[intent.sceneId];
      if (!sc) return fail('?');
      s.activeSceneId = sc.id;
      s.combat = null;
      if (intent.movePlayers) {
        const pcs = Object.values(s.creatures).filter((c) => c.kind === 'pc');
        const spots = [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [-1, -1], [2, 0], [0, 2]];
        pcs.forEach((c, i) => {
          const [dx, dy] = spots[i % spots.length];
          c.sceneId = sc.id; c.x = sc.spawn.x + dx; c.y = sc.spawn.y + dy;
        });
      }
      log(s, 'system', `Cena: ${sc.name}`);
      events.push({ k: 'toast', to: 'all', text: sc.name, tone: 'info' });
      return { ok: true, events };
    }

    case 'dm.newScene': {
      if (!['day', 'night', 'dusk'].includes(intent.ambient)) return fail('Configuração de cenário inválida.');
      if (typeof intent.base !== 'string' || intent.base.length !== 1 || !' gdswb#'.includes(intent.base)) return fail('Terreno inválido.');
      const id = newUid('s');
      const w = Math.min(80, Math.max(8, intent.w)), h = Math.min(80, Math.max(8, intent.h));
      s.scenes[id] = { id, name: intent.name, w, h, tiles: intent.base.repeat(w * h), props: [], ambient: intent.ambient, weather: 'clear', spawn: { x: Math.floor(w / 2), y: Math.floor(h / 2) } };
      s.activeSceneId = id;
      s.combat = null;
      return { ok: true, events };
    }

    case 'dm.addMap': {
      const sc = intent.mapa === 'vallaki' ? newTownScene(newUid('s')) : null;
      if (!sc) return fail('Este mapa não está disponível neste navegador.');
      s.scenes[sc.id] = sc;
      s.activeSceneId = sc.id;
      s.combat = null;
      return { ok: true, events };
    }

    case 'dm.teleport': {
      const sc = s.scenes[s.activeSceneId], ids = [...new Set(intent.ids)].filter((id) => s.creatures[id]);
      if (!ids.length) return fail('Escolha quem vai ser teleportado.');
      if (!Number.isInteger(intent.x) || !Number.isInteger(intent.y)) return fail('Lugar inválido.');
      const cells = gatherCells(s, sc.id, ids, intent.x, intent.y);
      if (!cells.length) return fail('Não dá para chegar aí: escolha um piso livre.');
      if (cells.length < ids.length) return fail('Não cabem todos aí: escolha um lugar mais aberto.');
      ids.forEach((id, i) => {
        const c = s.creatures[id];
        c.sceneId = sc.id; c.x = cells[i] % sc.w; c.y = Math.floor(cells[i] / sc.w);
        events.push({ k: 'warp', id, x: c.x, y: c.y });
      });
      log(s, 'system', `✦ O mestre leva ${ids.map((id) => s.creatures[id].name).join(', ')} para outro ponto de ${sc.name}.`);
      return { ok: true, events };
    }

    case 'dm.setWeather':
      s.scenes[s.activeSceneId].weather = intent.weather;
      return { ok: true, events };

    // ------------------------------------------------------------ horror gótico
    case 'dm.stress': {
      const names: string[] = [];
      for (const id of intent.ids) {
        const c = s.creatures[id];
        if (!c) continue;
        c.stress = Math.max(0, (c.stress ?? 0) + intent.delta);
        names.push(`${c.name} (${c.stress})`);
      }
      if (!names.length) return fail('Ninguém selecionado.');
      log(s, 'system', `${intent.delta > 0 ? '😰 Estresse sobe' : '😌 Estresse desce'}: ${names.join(', ')}.`);
      return { ok: true, events };
    }
    case 'dm.exhaustion': {
      const names: string[] = [];
      for (const id of intent.ids) {
        const c = s.creatures[id];
        if (!c) continue;
        c.exhaustion = Math.max(0, Math.min(6, (c.exhaustion ?? 0) + intent.delta));
        names.push(`${c.name} (${c.exhaustion})`);
      }
      if (!names.length) return fail('Ninguém selecionado.');
      log(s, 'system', `Exaustão: ${names.join(', ')}.`);
      return { ok: true, events };
    }
    case 'dm.fear': {
      const dc = intent.dc ?? 15;
      const res: string[] = [];
      for (const id of intent.ids) {
        const c = s.creatures[id];
        if (!c || c.dead) continue;
        if (c.effects?.some((e) => e.dread)) { res.push(`${c.name} é imune`); continue; }
        const b = saveBonus(c, 'wis') - stressPen(s, c), r = d20(), tot = r.value + b;
        if (tot < dc) addEffect(c, { spell: 'fear', name: 'Medo', by: c.id, cond: 'amedrontado', ttlOwnEnds: 1 });
        res.push(`${c.name} ${r.value}${fmtMod(b)} = ${tot} ${tot < dc ? '(amedrontado)' : '(resiste)'}`);
        events.push({ k: 'dice', to: addressOf(c) === 'dm' ? 'dm' : 'all', who: c.name, id: c.id, label: `Medo (Sabedoria CD ${dc})`, value: tot, detail: `d20 ${r.value} ${fmtMod(b)}`, faces: d20Faces(r), mod: b, vs: dc, vsLabel: 'CD', tone: tot < dc ? 'bad' : 'good' });
        if (r.value === 1) giftNat1(s, c, events);
      }
      if (!res.length) return fail('Ninguém selecionado.');
      log(s, 'combat', `😱 Teste de Medo (Sabedoria CD ${dc}; falhou = amedrontado até o fim do próximo turno): ${res.join('; ')}.`);
      return { ok: true, events };
    }
    case 'dm.mist': {
      const names: string[] = [];
      for (const id of intent.ids) {
        const c = s.creatures[id];
        if (!c) continue;
        c.inMist = intent.on;
        names.push(c.name);
      }
      if (!names.length) return fail('Ninguém selecionado.');
      log(s, 'system', intent.on ? `🌫 Na névoa: ${names.join(', ')}. No começo de cada turno, Constituição CD 20 ou exaustão.` : `🌫 Fora da névoa: ${names.join(', ')}.`);
      return { ok: true, events };
    }
    case 'dm.curse': {
      const c = s.creatures[intent.id];
      if (!c) return fail('Criatura não encontrada.');
      if (intent.curse) {
        (c.curses ??= []).push(intent.curse);
        log(s, 'secret', `[mestre] Maldição em ${c.name}: ${intent.curse.name} — ${intent.curse.burden}.`, { to: 'dm' });
        log(s, 'combat', `☠ ${c.name} foi amaldiçoado: ${intent.curse.name}.`);
      } else if (intent.remove !== undefined && c.curses?.[intent.remove]) {
        const [gone] = c.curses.splice(intent.remove, 1);
        log(s, 'combat', `✧ A maldição ${gone.name} deixa ${c.name}.`);
      }
      return { ok: true, events };
    }
    case 'dm.tarokka': {
      const cards = tarokkaReading();
      log(s, 'secret', `[mestre] 🂠 Leitura das cartas: ${cards.map((x) => `${x.pos}: ${x.card}`).join(' · ')}.`, { to: 'dm' });
      events.push({ k: 'toast', to: 'dm', text: 'Leitura das cartas no registro (só o mestre vê).', tone: 'info' });
      return { ok: true, events };
    }

    case 'dm.setMoonlight':
      s.scenes[s.activeSceneId].moonlight = intent.on;
      log(s, 'system', intent.on ? 'Lua cheia: a noite fica em penumbra.' : 'A lua se esconde: a noite volta à escuridão.');
      return { ok: true, events };

    case 'dm.setAmbient':
      s.scenes[s.activeSceneId].ambient = intent.ambient;
      forgetDaylight(s.scenes[s.activeSceneId]);
      return { ok: true, events };

    case 'dm.setRules':
      s.rules = intent.rules;
      log(s, 'system', 'O mestre atualizou as regras da casa.');
      return { ok: true, events };

    case 'dm.resolveDecision': {
      const d = s.decisions.find((x) => x.id === intent.id);
      s.decisions = s.decisions.filter((x) => x.id !== intent.id);
      if (!d) return { ok: true, events };
      if (intent.action === 'combat') {
        const v = s.creatures[d.victimId];
        if (v) v.hostile = true;
        events.push({ k: 'combatPrompt', to: 'dm', ids: [d.thiefId, d.victimId] });
      } else log(s, 'secret', `[mestre] ${s.creatures[d.victimId]?.name ?? '?'} deixou passar.`, { to: 'dm' });
      return { ok: true, events };
    }

    case 'dm.heal': {
      const c = s.creatures[intent.id];
      if (!c) return fail('?');
      if (intent.amount < 0) {
        if (c.dead) return fail('Já está morto.');
        // o registro é público: de companheiro sai só a mudança, sem quanto resta
        if (c.kind === 'pc' || c.ownerKey) log(s, 'system', `${c.name}: ${intent.amount} PV${c.kind === 'pc' ? ` (${Math.max(0, c.hp + intent.amount)}/${c.maxHp})` : ''}.`);
        else log(s, 'secret', `${c.name}: ${intent.amount} PV (${Math.max(0, c.hp + intent.amount)}/${c.maxHp}).`, { to: 'dm' });
        damage(s, c, -intent.amount, events, false); // aplica morte/inconsciência como num golpe
        return { ok: true, events };
      }
      const before = c.hp;
      c.hp = Math.min(c.maxHp, c.hp + intent.amount);
      if (c.hp > before) events.push({ k: 'heal', id: c.id, amount: c.hp - before });
      if (c.hp > 0) { c.conditions = c.conditions.filter((x) => x !== 'inconsciente' && x !== 'morto'); c.dead = false; delete c.deathSaves; }
      if (c.kind === 'pc' || c.ownerKey) log(s, 'system', `${c.name}: +${intent.amount} PV${c.kind === 'pc' ? ` (${c.hp}/${c.maxHp})` : ''}.`);
      else log(s, 'secret', `${c.name}: +${intent.amount} PV (${c.hp}/${c.maxHp}).`, { to: 'dm' });
      return { ok: true, events };
    }

    case 'dm.rest': {
      const names: string[] = [];
      for (const id of intent.ids) {
        const c = s.creatures[id];
        if (!c || c.dead) continue;
        names.push(c.name);
        // exaustão: um nível a menos por descanso longo (a da névoa não sai enquanto estiver nela)
        if (intent.kind === 'long' && c.exhaustion && !c.inMist) c.exhaustion--;
        rest(s, c, intent.kind === 'long', { endConcentration, finishAttune }, events);
      }
      if (!names.length) return fail('Ninguém para descansar.');
      log(s, 'system', intent.kind === 'long'
        ? `🌙 Descanso longo: ${names.join(', ')} recuperam todos os PV, espaços de magia e habilidades.`
        : `☕ Descanso curto: ${names.join(', ')} recuperam o fôlego, os usos de descanso curto e gastam dados de vida.`);
      events.push({ k: 'toast', to: 'all', text: intent.kind === 'long' ? 'Descanso longo' : 'Descanso curto', tone: 'good' });
      return { ok: true, events };
    }

    case 'dm.assign': {
      const c = s.creatures[intent.id];
      if (!c) return fail('?');
      c.ownerKey = intent.ownerKey ?? undefined;
      return { ok: true, events };
    }
  }
  return fail('Ação desconhecida.');
}
