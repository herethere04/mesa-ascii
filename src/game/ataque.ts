import type { AttackKey, CombatState, Creature, Effect, GameState, Intent, ItemInstance } from './types';
import { canAct, cleaveBonus, cleaveTurn, greatWeaponReroll, hateAura, powerAttack, smiteDice } from '../rust/combat';
import { core, numbers } from '../rust/core';
import { classTable } from '../rust/powers';
import { critFrom, martialDie, sneakDice } from '../rust/stance';
import { dualWielder } from './armas';
import { loadOf } from './carga';
import { away } from './conjurar';
import { d20, fmtMod, rnd, roll } from './dice';
import { SPELL } from './dnd/dados';
import {
  AB_NAME, addEffect, addressOf, addToInventory, adjustDamage, attackInfo, attackOptions, critMode, type Ctx, d20Faces, damage, type DieFace,
  distantRefusal, dropEffect, faceSum, fmtM, type GameEvent, giveTemp, isConstruct, isFiend, isTurnOf, isUndead, log, magicResistant, markStruck,
  offhandReady, owns, type Result, ridersFor, rollAttack, rollSave, settleConcentration, stressPen, topSum, twfWeapon, twoHanded, why,
} from './engine';
import { dist } from './grid';
import { item, ITEMS, newUid } from './items';
import { attacksPerAction, castingStats, classLevel, classLevels, riderDamage, RIDERS, weaponBoost } from './magia';
import { AMMO, ammoLeft, effect, extraAttacks, feat, leftOf, lv, maneuversOf, rageDamage, shoot, useUp } from './poderes';
import { abilityScore, magicActive } from './sintonia';
import { mod, saveBonus } from './templates';
import { afterHit, afterMiss, onHitExtras } from './usarPoder';
import { rangedField } from './vision';

// Ataque com arma: do pedido até o dano, com tudo o que muda a jogada (talentos, estilos, magias, poderes).

/** Tira separadores do começo e um ")" sobrando no fim do texto de efeito. */
function trimEffect(t: string): string | undefined {
  let r = t.replace(/^[,;(\s]+/, '').trimEnd();
  while (r.endsWith(')') && (r.match(/\(/g)?.length ?? 0) < (r.match(/\)/g)?.length ?? 0)) r = r.slice(0, -1).trimEnd();
  return r || undefined;
}

const SAVE_ABILITY: Record<string, 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'> = { for: 'str', des: 'dex', con: 'con', int: 'int', sab: 'wis', car: 'cha' };

function rerollLow(rr: ReturnType<typeof roll>, label: string): ReturnType<typeof roll> {
  const again = greatWeaponReroll(rr.dice.map((d) => d.value), true);
  if (!again.some(Boolean)) return rr;
  const shown: string[] = [];
  const dice = rr.dice.map((d, i) => {
    if (!again[i]) { shown.push(String(d.value)); return d; }
    const v = rnd(d.sides);
    shown.push(`${d.value}→${v}`);
    return { ...d, value: v };
  });
  const total = rr.total + dice.reduce((n, d, i) => n + d.value - rr.dice[i].value, 0);
  // parte fixa do crítico "máximo + rolagem" (o que não é dado nem modificador)
  const top = rr.total - rr.mod - rr.dice.reduce((n, d) => n + d.value, 0);
  return { ...rr, dice, rolls: dice.map((d) => d.value), total, text: `${label} = ${top ? `máx ${top} + ` : ''}[${shown.join(', ')}] = ${total} (Armas Grandes)` };
}

function legacyAttackCost(enlisted: boolean, cb: CombatState | null, offhand: boolean, ready: boolean) {
  if (enlisted && !cb) return -1;
  if (!ready) return -2;
  if (!cb) return 0;
  if (offhand) return !cb.lightAttack ? -3 : cb.bonusUsed ? -4 : 2;
  return cb.actionUsed && !cb.attacksLeft ? -5 : 1;
}

/**
 * Arma arremessada da mão direita. No acerto ela fica com o alvo (vai para o inventário dele, dá para
 * recuperar saqueando ou furtando); no erro ela se perde. A mão saca a próxima arma igual do inventário.
 * A decisão é do Rust (`thrown` em `rust/src/combat.rs`); devolve a linha do registro.
 */
function throwWeapon(a: Creature, t: Creature, hit: boolean): string {
  const held = a.equipment.mainHand;
  const def = item(held);
  if (!held || !def) return '';
  let flown: ItemInstance;
  if (held.qty > 1) { held.qty--; flown = { uid: newUid(), itemId: held.itemId, qty: 1 }; }
  else { flown = held; a.equipment.mainHand = null; }
  const same = a.inventory.map((x) => Number(x.itemId === held.itemId));
  let code: number;
  if (core?.thrown) {
    numbers(same.length).set(same);
    code = core.thrown(hit);
  } else code = ((same.indexOf(1) + 1) << 1) | Number(hit);
  const parts = [(code & 1)
    ? `${def.name} fica com ${t.name} (dá para recuperar depois).`
    : `${def.name} se perdeu.`];
  if (code & 1) addToInventory(t, flown);
  const reload = (code >> 1) - 1;
  if (!a.equipment.mainHand && reload >= 0 && a.inventory[reload]) {
    const src = a.inventory[reload];
    if (src.qty > 1) { src.qty--; a.equipment.mainHand = { uid: newUid(), itemId: src.itemId, qty: 1 }; }
    else { a.inventory.splice(reload, 1); a.equipment.mainHand = src; }
    parts.push(`${a.name} saca outra ${def.name.toLowerCase()} (${a.inventory.filter((x) => x.itemId === held.itemId).reduce((n, x) => n + x.qty, 0)} sobrando na mochila).`);
  } else if (held.qty >= 1 && a.equipment.mainHand === held) {
    parts.push(`${a.name} ainda tem ${held.qty} na mão.`);
  }
  return parts.join(' ');
}

/** Depois do dano: gasta as destruições e aplica o que elas deixam no alvo (e em volta dele). */
function landRiders(s: GameState, a: Creature, t: Creature, riders: Effect[], events: GameEvent[]) {
  for (const e of riders) {
    const R = RIDERS[e.spell], sp = SPELL[e.spell];
    if (!R.once) continue;
    dropEffect(a, e);
    const dc = a.spellcasting ? castingStats(a, sp).dc : 8 + a.prof, L = e.lvl ?? sp.level, d = riderDamage(e.spell, L);
    const test = (v: Creature) => rollSave(s, v, R.save!, dc, events, `Resistência de ${AB_NAME[R.save!]} contra ${sp.name}`, magicResistant(v));
    if (R.burst) {
      // explode em volta do alvo: a Saraivada pega também o próprio alvo
      const dmg = roll(R.burst.dice ?? d.dice), res: string[] = [];
      const near = Object.values(s.creatures).filter((v) => v.sceneId === t.sceneId && !v.dead && v.id !== a.id && (v.id !== t.id || !R.burst!.dice) && dist(v.x, v.y, t.x, t.y) <= R.burst!.radius);
      const hits = near.map((v) => {
        const save = test(v), [amt, note] = adjustDamage(v, save.ok ? Math.floor(dmg.total / 2) : dmg.total, d.type);
        res.push(`${v.name} ${save.text}: ${save.ok ? 'passou' : 'falhou'} — ${amt} de dano${note}`);
        return [v, amt] as const;
      });
      if (res.length) log(s, 'combat', `✦ ${sp.name} (CD ${dc}, ${dmg.text} ${d.type}): ${res.join('; ')}.`);
      for (const [v, amt] of hits) damage(s, v, amt, events, false);
    } else if (!t.dead && (R.cond || R.burn)) {
      const save = R.cond ? test(t) : null;
      const took = !save?.ok && addEffect(t, {
        spell: e.spell, name: sp.name, by: a.id, conc: true, cond: R.cond ?? 'em chamas', lvl: L,
        retry: R.burn ? { ab: R.cond ? undefined : R.save, dc, dmg: R.cond ? d.dice : R.burn, type: d.type, start: true } : R.retry ? { ab: R.save, dc } : undefined, escape: R.cond === 'impedido' ? dc : undefined, ...R.fx,
      });
      log(s, 'combat', `✦ ${sp.name}: ${t.name} ${save ? `${save.text} vs CD ${dc} — ` : ''}${took ? `fica ${R.cond ?? 'em chamas'}` : 'resiste'}.`);
    }
    settleConcentration(s, a.id, e.spell);
  }
}
export function applyAttack(s: GameState, intent: Extract<Intent, { t: 'attack' }>, ctx: Ctx): Result {
  const events: GameEvent[] = [];
  const fail = (error: string): Result => ({ ok: false, error, events: [] });
  const a = s.creatures[intent.id], t = s.creatures[intent.target];
  if (!a || !t || !owns(s, ctx, a.id)) return fail('Ataque inválido.');
  if (a.id === t.id) return fail('Você não pode atacar a si mesmo.');
  if (a.sceneId !== t.sceneId) return fail(`${t.name} não está neste lugar.`);
  if (t.dead) return fail(`${t.name} já está morto.`);
  if (away(t) || away(a)) return fail(`${away(a) ? a.name : t.name} não está neste plano agora.`);
  const mist = a.effects?.find((e) => e.harmless);
  if (mist) return fail(`${a.name} não consegue atacar: ${mist.name}.`);
  if (a.conditions.includes('inconsciente')) return fail(`${a.name} está inconsciente.`);
  if (!canAct(a)) return fail(`${a.name} não pode agir agora.`);
  const offhand = intent.weapon === 'off' && !intent.extra;
  const reaction = !!ctx.internal && !!intent.reaction;
  const cb = !reaction && s.combat && isTurnOf(s, a.id) ? s.combat : null;
  const enlisted = !reaction && !!s.combat && !cb && s.combat.order.some(o => o.creatureId === a.id);
  const extra = intent.extra ? extraAttacks(a, cb).find((e) => e.id === intent.extra) : undefined;
  if (intent.extra && !extra) return fail('Esse ataque extra não está disponível agora.');
  const free = !!ctx.internal && !!intent.free;
  const key: AttackKey = extra?.key ?? intent.weapon ?? 'main';
  if (!ctx.internal && !extra && !['main', 'off', 'fist'].includes(String(key)) && !attackOptions(a).some((o) => o.key === key)) return fail(`${a.name} não tem esse ataque.`);
  const ready = !offhand || offhandReady(a);
  // ataque bônus do Mestre de Armas Grandes (depois de um crítico ou de derrubar alguém)
  const cleave = !!intent.cleave && !offhand;
  const cost = free ? 0 : extra ? (extra.cost === 'free' ? 3 : cb!.bonusUsed ? -4 : 2) : cleave ? cleaveTurn(!!cb,!!cb?.cleave,!!cb?.bonusUsed)
    : core?.attack_turn
    ? core.attack_turn(enlisted,!!cb,offhand,ready,!!cb?.lightAttack,!!cb?.bonusUsed,!!cb?.actionUsed,cb?.attacksLeft ?? 0)
    : legacyAttackCost(enlisted,cb,offhand,ready);
  switch (cost) {
    case -1: return fail(ctx.isDm ? `Não é a vez de ${a.name}.` : 'Não é o seu turno.');
    case -2: return fail(dualWielder(a) ? 'Para atacar com a outra mão, empunhe uma arma corpo a corpo em cada mão.' : 'Para atacar com a outra mão, empunhe duas armas leves de corpo a corpo.');
    case -3: return fail('Primeiro ataque com a arma da mão direita (ação de Ataque).');
    case -4: return fail('Você já usou sua ação bônus neste turno.');
    case -5: return fail(`${ctx.isDm ? a.name : 'Você'} já usou a ação neste turno.`);
    case -6: return fail('O ataque bônus do Mestre de Armas Grandes vem depois de um crítico ou de derrubar alguém com arma corpo a corpo.');
  }
  const scare = a.effects?.find((e) => e.noAttack === t.id);
  if (scare) return fail(`${a.name} está intimidado (${scare.name}) e não consegue atacar ${t.name} agora.`);
  const info = attackInfo(a, key);
  const lane = info.ranged ? rangedField(s, a)(t) : 'clear';
  if (lane === 'blocked') return fail('Sem linha de visão livre até o alvo.');
  // Toque da Morte banido na mesa: o golpe desarmado volta ao normal
  if (a.darkGift === 'touch_of_death' && s.rules.banTouchOfDeath !== false && info.name === 'Toque Mortal') { info.name = 'Desarmado'; info.extra = undefined; }
  const dd = dist(a.x, a.y, t.x, t.y);
  // Sombra Viva: Golpe Sombrio aumenta o alcance corpo a corpo em 3 m
  const living = a.darkGift === 'living_shadow';
  // à distância: só até o alcance da ficha e só em quem se vê (regra da mesa)
  if (info.ranged) { const no = distantRefusal(a, t.x, t.y, info.range, true, t.name); if (no) return fail(no); }
  // Ataque Estendido: 1,5 m a mais de alcance
  const reach = info.range + Number(intent.maneuver === 'lunge' && !info.ranged && leftOf(a, 'superiority') > 0 && maneuversOf(a).some((m) => m.id === 'lunge'));
  const range = core?.attack_range
    ? core.attack_range(dd,reach,info.ranged,living,a.used?.shadow ?? 0,a.prof)
    : dd <= reach ? 0 : !info.ranged && living && dd <= reach+2 && (a.used?.shadow ?? 0) < a.prof ? 1 : -1;
  if (range < 0) return fail(`${t.name} está fora de alcance (${fmtM(dd)}).`);
  const shadow = range === 1;
  if (!reaction) markStruck(a.id, [t.id]);
  const wpnInst = typeof key === 'number' || key === 'bite' || key === 'fist' || a.stat?.attacks.length ? undefined : key === 'off' ? a.equipment.offHand : a.equipment.mainHand;
  const wpn = item(wpnInst);
  // sem sintonização, a arma mágica é só uma arma comum
  const wpnMagic = magicActive(a, wpnInst);
  // Destruição Divina: o espaço escolhido só é gasto se o golpe acertar
  const paladin = classLevel(a, 'paladin');
  const meleeWeapon = !info.ranged && wpn?.type === 'weapon';
  let smitePay = 0;
  if (intent.smite) {
    if (paladin < 2) return fail('Destruição Divina é do paladino a partir do 2º nível.');
    if (!meleeWeapon) return fail('Destruição Divina só vale para ataque corpo a corpo com arma.');
    const sc = a.spellcasting, i = intent.smite - 1;
    smitePay = !sc ? -1 : core?.spell_slot
      ? core.spell_slot(1,intent.smite,0,sc.slots[i] ?? 0,sc.used[i] ?? 0,sc.pactSlots?.[i] ?? 0,sc.pactUsed?.[i] ?? 0)
      : (sc.slots[i] ?? 0) > (sc.used[i] ?? 0) ? 2 : (sc.pactSlots?.[i] ?? 0) > (sc.pactUsed?.[i] ?? 0) ? 3 : -1;
    if (smitePay < 0) return fail(`Sem espaço de magia de ${intent.smite}º nível para a Destruição Divina.`);
  }
  // Mestre de Armas Grandes: −5 no acerto, +10 no dano (arma corpo a corpo pesada)
  const gwm = feat(a, 'great_weapon_master');
  const bow = info.ranged && wpn?.type === 'weapon' && !!wpn.props?.includes('ranged');
  const power = powerAttack(bow ? feat(a, 'sharpshooter') : gwm, bow || (meleeWeapon && !!wpn?.props?.includes('heavy')), !!intent.power);
  if (intent.power && !power) return fail(bow ? 'O tiro certeiro (−5/+10) é do talento Atirador Aguçado.' : gwm ? 'O golpe poderoso (−5/+10) precisa de arma corpo a corpo pesada.' : 'O golpe poderoso (−5/+10) é do talento Mestre de Armas Grandes.');
  // munição: arcos e bestas dos personagens gastam um tiro do maço
  let ammo = false;
  if (wpn && ammoLeft(a, wpn.id) !== null) {
    if (ammoLeft(a, wpn.id)! <= 0) return fail(`${a.name} está sem ${ITEMS[AMMO[wpn.id]].name.replace(/ \(\d+\)/, '').toLowerCase()} para ${wpn.name}.`);
    ammo = true;
  }
  const strength = !info.ranged && !a.stat?.attacks.length && (key === 'fist' || !wpn?.props?.includes('finesse')) && !(martialDie(classLevel(a, 'monk')) && mod(abilityScore(a, 'dex')) > mod(abilityScore(a, 'str')));
  const mine = !!cb && !reaction;
  const once = (k: string) => { if (!mine) return !reaction && !s.combat; const did = (cb!.did ??= {}); if (did[k]) return false; did[k] = 1; return true; };
  // Ataque Descuidado: decidido antes do primeiro ataque do turno
  if (intent.reckless) {
    if (lv(a, 'barbarian') < 2) return fail('Ataque Descuidado é do bárbaro a partir do 2º nível.');
    if (!effect(a, 'reckless')) {
      if (cb && (cb.attacksMade ?? 0) > 0) return fail('Ataque Descuidado se decide no primeiro ataque do turno.');
      addEffect(a, { spell: 'reckless', name: 'Ataque Descuidado', by: a.id, strikes: 'reckless', open: true, cond: 'descuidado', ttlStart: true });
    }
  }
  if (extra?.id === 'horde' && (!cb?.lastTarget || cb.lastTarget === t.id || !s.creatures[cb.lastTarget] || dist(s.creatures[cb.lastTarget].x, s.creatures[cb.lastTarget].y, t.x, t.y) > 1)) return fail('Destruidor de Hordas pega outra criatura ao lado do primeiro alvo.');
  if (cleave && !meleeWeapon) return fail('O ataque bônus do Mestre de Armas Grandes é com arma corpo a corpo.');
  const silver = ammo && shoot(a, wpn!.id, t);
  if (power) { info.toHit -= 5; info.dmgMod += 10; }
  // Aura de Ódio (Quebrador de Juramento 7º+): o paladino e mortos-vivos/corruptores perto dele somam o Car dele
  // ao dano corpo a corpo; várias auras não se somam, vale a maior
  let hate = 0, hateBy = '';
  if (!info.ranged) {
    const kin = isUndead(a) || isFiend(a);
    for (const p of Object.values(s.creatures)) {
      if (p.sceneId !== a.sceneId) continue;
      const lv = classLevels(p).find((k) => k.id === 'paladin' && k.sub === 'oathbreaker')?.level ?? 0;
      if (!lv || !hateAura(lv, dist(p.x, p.y, a.x, a.y), p.id === a.id || kin, canAct(p))) continue;
      const m = mod(abilityScore(p, 'cha'));
      if (m > hate) { hate = m; hateBy = p.name; }
    }
    if (hate > 0) info.dmgMod += hate;
  }
  // Fúria: dano a mais nos golpes corpo a corpo de Força
  const rage = strength ? rageDamage(a) : 0;
  info.dmgMod += rage + (extra?.bonusDamage ?? 0);
  const nearFoe = Object.values(s.creatures).some((o) => o.id !== a.id && o.id !== t.id && o.sceneId === t.sceneId && !!o.hostile !== !!t.hostile && canAct(o) && dist(o.x, o.y, t.x, t.y) <= 1);
  // Bispo (especial): vantagem no primeiro ataque de cada turno
  const firstAttack = !reaction && (!s.combat || !isTurnOf(s, a.id) || !(s.combat.attacksMade ?? 0));
  const champion = a.stat ? 0 : classLevels(a).find((k) => k.id === 'fighter' && k.sub === 'champion')?.level ?? 0;
  const { r, bl, adv, total, ac, crit, hit, extraMod, advTxt, sec, caTxt } = rollAttack(s, a, t, info.toHit, events, {
    ranged: info.ranged, lane, heavy: loadOf(a, s.rules.encumbrance ?? 'basic') === 'heavy', from: critFrom(champion),
    bite: key === 'bite', first: firstAttack, weapon: true, bulky: !!wpn?.props?.includes('heavy'), strength, reaction,
  });
  const fury = effect(a, 'rage');
  if (fury) fury.fed = true;
  if (mine && !info.ranged) (cb!.did ??= {})[`hit:${t.id}`] = 1;
  if (s.combat && isTurnOf(s, a.id) && !reaction) s.combat.attacksMade = (s.combat.attacksMade ?? 0) + 1;
  if (shadow) { (a.used ??= {}).shadow = (a.used.shadow ?? 0) + 1; log(s, 'combat', `☽ Golpe Sombrio: a sombra de ${a.name} alcança ${t.name} (3 m a mais; ${a.prof - a.used.shadow} uso(s) até o descanso longo).`); }
  if (cb) {
    if (cleave) cb.cleave = false;
    if (cost === 2) cb.bonusUsed = true;
    if (extra) {
      const did = (cb.did ??= {});
      if (extra.res) useUp(a, extra.res);
      if (extra.id === 'flurry') did.strikes--;
      else if (extra.id === 'quiver2') did.quiver = 2;
      else did[extra.id] = 1;
    } else if (cost === 1) {
      (cb.did ??= {}).attack = 1;
      cb.lastTarget ??= t.id;
      // Ataque Extra: a ação de Ataque dá mais de um golpe
      // (uma só com arma de recarga, a menos que seja Especialista em Besta, ou sob Lentidão)
      const loading = !!wpn?.props?.includes('loading') && !a.feats?.includes('crossbow_expert');
      const perAction = cb.actionUsed ? 0 : loading || a.conditions.includes('lento') ? 1 : attacksPerAction(a);
      cb.attacksLeft = core?.remaining_attacks
        ? core.remaining_attacks(cb.actionUsed,cb.attacksLeft ?? 0,perAction)
        : cb.actionUsed ? Math.max(0,(cb.attacksLeft ?? 0)-1) : perAction-1;
      cb.actionUsed = true;
      const w = item(a.equipment.mainHand);
      if (!a.stat?.attacks.length && twfWeapon(a, w)) cb.lightAttack = true;
    }
  }
  a.facing = Math.atan2(t.x - a.x, t.y - a.y);
  const attackAt = events.length;
  events.push({ k: 'attack', id: a.id, target: t.id });
  const hitTxt = power ? `${fmtMod(info.toHit + 5)} −5 golpe poderoso` : fmtMod(info.toHit);
  events.push({
    k: 'dice', to: 'all', who: a.name, id: a.id, label: `${extra ? extra.name : reaction ? 'Ataque de oportunidade' : offhand ? 'Ataque da outra mão' : 'Ataque'} (${info.name}) contra ${t.name}`, value: total, detail: `d20 ${r.value} ${hitTxt} vs ${caTxt}${advTxt}`, tone: hit ? 'good' : 'bad', acHidden: sec > 0 || undefined, acBreak: sec === 2 || undefined,
    faces: d20Faces(r), mod: info.toHit + bl.v + extraMod + (power ? 5 : 0), vs: sec === 1 ? undefined : ac, vsLabel: 'CA', outcome: crit ? 'crit' : r.value === 1 ? 'fumble' : hit ? 'hit' : 'miss',
    post: power ? [{ label: 'golpe poderoso', amount: -5 }] : undefined,
  });
  // arma arremessada: acerto = fica com o alvo; erro = perdida; a mão saca outra igual do inventário
  const thrownNote = key === 'thrown' ? throwWeapon(a, t, hit) : '';
  if (!hit) {
    log(s, 'combat', `${a.name} ataca ${t.name} com ${info.name}: ${r.value} ${hitTxt} = ${total} vs ${caTxt} — ${r.value === 1 ? 'FALHA CRÍTICA' : 'errou'}.${advTxt}`);
    if (thrownNote) log(s, 'combat', thrownNote);
    events.push({ k: 'miss', id: t.id });
    afterMiss(s, a, t, !info.ranged, events);
    return { ok: true, events };
  }
  let dmgTotal: number, dmgText: string;
  const faces: DieFace[] = [];
  // a segunda arma não soma o atributo ao dano (a não ser negativo ou com o estilo Combate com Duas Armas)
  if (offhand && info.dmgMod > 0 && !a.styles?.includes('Combate com Duas Armas')) info.dmgMod = 0;
  // o bônus fixo aparece separado: atributo, +10 do golpe poderoso e a Aura de Ódio
  const extraFlat = (power ? 10 : 0) + hate + rage + (extra?.bonusDamage ?? 0);
  const modTxt = info.dmgMod && extraFlat ? `${fmtMod(info.dmgMod - extraFlat)}${power ? ' +10 golpe poderoso' : ''}${hate > 0 ? ` +${hate} Aura de Ódio` : ''}${rage ? ` +${rage} Fúria` : ''}${extra?.bonusDamage ? ` +${extra.bonusDamage} ${extra.name}` : ''}` : fmtMod(info.dmgMod);
  // crítico: todos os dados do golpe (arma, extras, Destruição Divina) seguem a mesma regra
  const cm = critMode(s, crit);
  // Combate com Armas Grandes: arma corpo a corpo nas duas mãos (também a versátil) rola de novo 1 e 2
  const gwf = meleeWeapon && !offhand && !!a.styles?.includes('Combate com Armas Grandes') && (!!wpn?.props?.includes('twoHanded') || twoHanded(a, key));
  const swing = () => (gwf ? rerollLow(roll(info.damage, cm), info.damage + (crit ? ' (crítico)' : '')) : roll(info.damage, cm));
  let rr = swing();
  // Atacante Bestial: uma vez por turno, o melhor de duas rolagens da arma
  if (meleeWeapon && feat(a, 'savage_attacker') && once('savage')) { const other = swing(); if (other.total > rr.total) rr = other; }
  dmgTotal = rr.total + info.dmgMod;
  dmgText = `${rr.text} ${modTxt}`;
  faces.push(...rr.dice);
  const addDice = (expr: string, name: string) => {
    const x = roll(expr.replace('-', ''), cm), sign = expr.startsWith('-') ? -1 : 1;
    dmgTotal += sign * x.total;
    dmgText += ` ${sign < 0 ? '−' : '+'} ${x.text} (${name})`;
    if (sign > 0) faces.push(...x.dice);
  };
  // Crítico Brutal e Ataques Selvagens: mais dados da arma no crítico (sem dobrar de novo)
  const brutal = crit && meleeWeapon ? classTable('brutal', lv(a, 'barbarian')) + Number(a.raceId === 'half_orc') : 0;
  if (brutal) {
    const x = roll(`${brutal}d${info.damage.match(/d(\d+)/)?.[1] ?? 4}`);
    dmgTotal += x.total;
    dmgText += ` + ${x.text} (crítico brutal)`;
    faces.push(...x.dice);
  }
  if (lv(a, 'ranger', 'hunter') >= 3 && wpn && a.traits?.includes('Assassino de Colossos') && t.hp < t.maxHp && once('colossus')) addDice('1d8', 'Assassino de Colossos');
  if (wpn) for (const e of a.effects ?? []) if (e.weaponDie) addDice(e.weaponDie, e.name);
  // arma mágica: dano extra (Espada Solar contra mortos-vivos, Fêmur contra ínferos e mortos-vivos)
  const xd = wpnMagic ? wpn?.extraDamage : undefined;
  if (xd && (!xd.vs || isUndead(t) || (xd.vs === 'undeadFiend' && isFiend(t)))) {
    const rr = roll(xd.dice, cm);
    dmgTotal += rr.total;
    dmgText += ` + ${rr.text} ${xd.type}`;
    faces.push(...rr.dice);
  }
  // Bispo e Rainha: dano extra no primeiro acerto de cada turno
  const fh = (a.effects ?? []).find((e) => e.firstHit);
  const ownTurn = !!s.combat && isTurnOf(s, a.id) && !reaction;
  if (fh && (!s.combat || (ownTurn && !s.combat.firstHitDone))) {
    const rr = roll(fh.firstHit!, cm);
    dmgTotal += rr.total;
    dmgText += ` + ${rr.text} (${fh.name})`;
    faces.push(...rr.dice);
    if (ownTurn) s.combat!.firstHitDone = true;
  }
  // Ataque Furtivo: uma vez por turno, com acuidade ou à distância
  const rogue = a.stat ? 0 : classLevel(a, 'rogue');
  const sneak = sneakDice(rogue, wpn?.type === 'weapon' && !!(wpn.props?.includes('finesse') || wpn.props?.includes('ranged')),
    adv === 'adv' ? 1 : adv === 'dis' ? -1 : 0, nearFoe, !!s.combat?.sneak?.includes(a.id));
  if (sneak) {
    const rr = roll(`${sneak}d6`, cm);
    dmgTotal += rr.total;
    dmgText += ` + ${rr.text} (Ataque Furtivo)`;
    faces.push(...rr.dice);
    if (s.combat) (s.combat.sneak ??= []).push(a.id);
  }
  // Raio do Enfraquecimento: metade do dano das armas que usam Força
  if (a.conditions.includes('enfraquecido') && !info.ranged && !wpn?.props?.includes('finesse')) { dmgTotal = Math.floor(dmgTotal / 2); dmgText += ', metade por enfraquecido'; }
  // magias que somam dano ao ataque (Bruxaria, Marca do Caçador, Favor Divino, destruições)
  const riders = ridersFor(a, t, true, info.ranged);
  // Flecha Relampejante: o relâmpago toma o lugar do dano da arma
  if (riders.some((e) => e.spell === 'lightning_arrow')) { dmgTotal = 0; dmgText += ', trocado pelo relâmpago'; }
  dmgTotal = Math.max(0, dmgTotal);
  let rolled = dmgTotal;
  const notes: string[] = [];
  // golpe mágico: arma mágica (sintonizada), encantada por magia, ou punho de monge de 6º nível
  const magical = !a.stat && ((wpnMagic && !!(wpn?.rarity || wpn?.bonus)) || (wpn?.type === 'weapon' && weaponBoost(a) > 0)
    || !!a.effects?.some((e) => e.spell === 'shillelagh') || a.conditions.includes('garras') || (wpn?.type !== 'weapon' && classLevel(a, 'monk') >= 6) || !!effect(a, 'sacred'));
  const adjust = (amount: number, type: string, magic = true) => adjustDamage(t, amount, type, magic, !!wpn?.silvered || silver, { by: a });
  let defNote: string;
  [dmgTotal, defNote] = adjust(dmgTotal, info.damageType, magical);
  if (defNote) notes.push(`${why(defNote)} (${info.damageType})`);
  let dmgLine = `${dmgTotal} de dano ${info.damageType}${defNote} [${dmgText}]`;
  // Destruição Divina (espaço gasto agora) e Aprimorada: dano radiante à parte
  const holy = smiteDice(paladin, smitePay > 0 ? intent.smite! : 0, isUndead(t) || isFiend(t), meleeWeapon);
  if (holy > 0) {
    const sc = a.spellcasting!, i = (intent.smite ?? 1) - 1;
    if (smitePay === 2) sc.used[i] = (sc.used[i] ?? 0) + 1;
    if (smitePay === 3) { const u = sc.pactUsed ??= []; u[i] = (u[i] ?? 0) + 1; }
    const rr = gwf ? rerollLow(roll(`${holy}d8`, cm), `${holy}d8${crit ? ' (crítico)' : ''}`) : roll(`${holy}d8`, cm);
    faces.push(...rr.dice);
    const [amt, note] = adjust(rr.total, 'radiante');
    if (note) notes.push(`${why(note)} (radiante)`);
    rolled += rr.total;
    dmgTotal += amt;
    // a animação vem logo depois do golpe na lista: a tela acende a lâmina antes do balanço
    if (smitePay > 0) events.splice(attackAt + 1, 0, { k: 'smite', id: a.id, dark: classLevels(a).some((k) => k.id === 'paladin' && k.sub === 'oathbreaker') });
    const name = smitePay > 0 ? `Destruição Divina ${intent.smite}º${paladin >= 11 ? ' + Aprimorada' : ''}` : 'Destruição Divina Aprimorada';
    dmgLine += ` + ${amt} radiante${note} [${rr.text}, ${name}]`;
  }
  for (const e of riders) {
    const R = RIDERS[e.spell], d = riderDamage(e.spell, e.lvl ?? SPELL[e.spell].level);
    d.type ||= info.damageType; // Marca do Caçador: o tipo da arma
    // Golpe Constritor só fere depois; Saraivada de Espinhos explode à parte
    if ((R.burn && R.cond) || e.spell === 'hail_of_thorns') continue;
    const rr = roll(d.dice, cm), [amt, note] = adjust(rr.total, d.type);
    faces.push(...rr.dice);
    if (note) notes.push(`${why(note)} (${d.type})`);
    rolled += rr.total;
    dmgTotal += amt;
    dmgLine += ` + ${amt} ${d.type}${note} [${rr.text}, ${e.name}]`;
  }
  // Golpe Divino, Sorvedor de Vida, dado de manobra: dano à parte, com o próprio tipo
  const hits = onHitExtras(s, a, { melee: !info.ranged, weapon: !!wpn, type: info.damageType, once, maneuver: intent.maneuver });
  if (hits.error) log(s, 'combat', hits.error);
  for (const x of hits.dice) {
    const rr = roll(x.expr, x.flat ? false : cm), [amt, note] = adjust(rr.total, x.type);
    faces.push(...rr.dice);
    if (note) notes.push(`${why(note)} (${x.type})`);
    rolled += rr.total;
    dmgTotal += amt;
    dmgLine += ` + ${amt} ${x.type}${note} [${rr.text}, ${x.name}]`;
  }
  // dano extra do bloco ("+2d6 de fogo") é rolado junto; outros efeitos ficam para o mestre
  let extraText = info.extra;
  const ex = info.extra?.match(/^\+\s*(\d+d\d+(?:[+-]\d+)?)\s+de\s+([a-zà-úç]+)\s*(.*)$/i);
  // "CD 11 Con reduz à metade", "CD 12 Con ou amaldiçoado": o alvo rola o teste e o resultado vai para o registro
  const sv = info.extra?.match(/CD\s*(\d+)\s+(For|Des|Con|Int|Sab|Car)\b/i);
  const save = sv ? (() => {
    const r = rollSave(s, t, SAVE_ABILITY[sv[2].toLowerCase()], +sv[1], events, '', false, { by: a, type: ex?.[2].toLowerCase(), cond: info.extra?.match(/envenenad|amedrontad|enfeitiçad|paralisad/i)?.[0].replace(/d$/, 'do').toLowerCase(), single: true });
    return { ok: r.ok, text: `teste de ${sv[2]} ${r.text} vs CD ${sv[1]}: ${r.ok ? 'passou' : 'falhou'}` };
  })() : null;
  if (ex) {
    const rr = roll(ex[1], cm);
    faces.push(...rr.dice);
    let raw = Math.max(0, rr.total), saveNote = '';
    if (save) {
      const half = /metade/i.test(ex[3]), onlyFail = /s[óo] se falhar/i.test(ex[3]);
      if (save.ok && half) raw = Math.floor(raw / 2);
      if (save.ok && onlyFail) raw = 0;
      saveNote = ` (${save.text}${save.ok && half ? ', metade' : save.ok && onlyFail ? ', nada' : ''})`;
    }
    const [amt, note] = adjust(raw, ex[2].toLowerCase());
    rolled += Math.max(0, rr.total);
    if (raw !== Math.max(0, rr.total)) notes.push(`passou no teste: ${raw === 0 ? 'nada' : 'metade'} (${ex[2].toLowerCase()})`);
    if (note) notes.push(`${why(note)} (${ex[2].toLowerCase()})`);
    dmgTotal += amt;
    dmgLine += ` + ${amt} de ${ex[2].toLowerCase()}${note} [${rr.text}]${saveNote}`;
    extraText = trimEffect(ex[3]);
  } else if (save && extraText) {
    extraText += ` (${save.text})`;
  }
  log(s, 'combat', `${a.name} ${crit ? 'CRITA' : 'acerta'} ${t.name} com ${info.name} (${r.value} ${hitTxt} = ${total} vs ${caTxt}) — ${dmgLine}.${extraText ? ` Efeito: ${extraText}.` : ''}${advTxt}`);
  if (thrownNote) log(s, 'combat', thrownNote);
  events.push({ k: 'dice', to: 'all', who: a.name, id: a.id, label: `${crit ? 'Dano CRÍTICO' : 'Dano'} em ${t.name}`, value: rolled, detail: dmgLine, tone: 'bad', faces, mod: rolled - faceSum(faces) - topSum(faces, cm), top: topSum(faces, cm) || undefined,
    applied: dmgTotal !== rolled ? [{ who: t.name, amount: dmgTotal, why: notes.join('; ') }] : undefined });
  const flesh = t.hp;
  damage(s, t, dmgTotal, events, crit, { by: a, melee: !info.ranged, weapon: true, attack: true, type: info.damageType });
  landRiders(s, a, t, riders, events);
  if (power) log(s, 'combat', `⚔ ${bow ? 'Tiro certeiro (Atirador Aguçado)' : 'Golpe poderoso (Mestre de Armas Grandes)'}: −5 no acerto, +10 no dano.`);
  if (hate > 0) log(s, 'combat', `☠ Aura de Ódio de ${hateBy}: +${hate} no dano (já somado).`);
  // Mestre de Armas Grandes: crítico ou derrubar alguém libera um ataque como ação bônus
  if (cb && cleaveBonus(gwm, meleeWeapon, true, crit, t.hp <= 0, cb.bonusUsed) && !cb.cleave) {
    cb.cleave = true;
    log(s, 'combat', `⚔ Mestre de Armas Grandes: ${crit ? 'o crítico' : `derrubar ${t.name}`} dá a ${a.name} um ataque com arma como ação bônus.`);
    events.push({ k: 'toast', to: addressOf(a), text: 'Ataque bônus liberado (Mestre de Armas Grandes)', tone: 'good' });
  }
  // Mordida Vampírica: fortalecimento (PV ou bônus na próxima jogada), usos = proficiência
  if (intent.weapon === 'bite' && intent.empower && !isUndead(t) && !isConstruct(t) && (a.used?.bite ?? 0) < a.prof) {
    (a.used ??= {}).bite = (a.used.bite ?? 0) + 1;
    if (intent.empower === 'heal') {
      const before = a.hp;
      a.hp = Math.min(a.maxHp, a.hp + dmgTotal);
      log(s, 'combat', `🦷 ${a.name} se alimenta e recupera ${a.hp - before} PV (${a.prof - a.used.bite} fortalecimento(s) até o descanso longo).`);
    } else {
      addEffect(a, { spell: 'bite_boost', name: 'Fortalecimento', by: a.id, nextBonus: dmgTotal });
      log(s, 'combat', `🦷 ${a.name} se fortalece: +${dmgTotal} na próxima jogada de ataque ou teste (${a.prof - a.used.bite} fortalecimento(s) até o descanso longo).`);
    }
  }
  // Lança Sanguinária: derrubar alguém dá PV temporários
  if (wpnMagic && wpn?.killTempHp && !info.ranged && t.hp <= 0) {
    const rr = roll(wpn.killTempHp);
    giveTemp(a, rr.total);
    log(s, 'combat', `${wpn.name}: ${a.name} ganha ${rr.total} PV temporários (${rr.text}).`);
  }
  // Forma do Pavor: uma vez por turno, quem é atingido testa Sabedoria ou fica amedrontado
  const dread = a.effects?.find((e) => e.dread);
  const turnKey = s.combat ? `${s.combat.round}:${s.combat.turn}` : `${Date.now()}`;
  if (dread && t.hp > 0 && dread.usedTurn !== turnKey) {
    dread.usedTurn = turnKey;
    const dc = a.spellcasting?.dc ?? 8 + a.prof + mod(abilityScore(a, 'cha'));
    const b = saveBonus(t, 'wis') - stressPen(s, t), rr = d20(), tot = rr.value + b;
    if (tot < dc) addEffect(t, { spell: 'dread_fear', name: 'Forma do Pavor', by: a.id, cond: 'amedrontado', ttlEnds: 2 });
    log(s, 'combat', `💀 Forma do Pavor: ${t.name} testa Sabedoria ${rr.value}${fmtMod(b)} = ${tot} vs CD ${dc} — ${tot < dc ? 'fica amedrontado até o fim do próximo turno de ' + a.name : 'resiste'}.`);
  }
  afterHit(s, a, t, { melee: !info.ranged, weapon: !!wpn, dealt: flesh - t.hp, crit, reaction, extra: extra?.id, intent, note: extraText }, events);
  return { ok: true, events };
}
