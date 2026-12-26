interface Core {
  memory: WebAssembly.Memory;
  reserve(n: number): number;
  occupancy(w: number, h: number): void;
  movement(dm: boolean, owned: boolean, unable: boolean, walkable: boolean, combat: boolean,
    enlisted: boolean, turn: boolean, active: boolean, unlocked: boolean, force: boolean,
    speed: number, dash: number, spent: number): number;
  door?(dm: boolean, owned: boolean, able: boolean, fighting: boolean, turn: boolean, distance: number, isDoor: boolean, open: boolean, blocked: boolean): number;
  finish_walk(w: number, spent: number, deduct: boolean, facing: number): void;
  reach(w: number, h: number, start: number, budget: number, alternate: boolean): void;
  route(end: number): number;
  fixture_lit?(off: number, flipped: number, sunlit: number, byHand: number): number;
  illuminate(w: number, h: number, ambient: number): void;
  vision(w: number, h: number, start: number, blind: boolean, dark: number, truth: number, sense: number): void;
  sight(w: number, h: number, x: number, y: number, tx: number, ty: number): number;
  terrain(size: number): number;
  terrain_town?(w: number, rows: number, size: number): void;
  overlay(n: number, limit: number, hover: number, target: number): void;
  animate_scene(count: number, dt: number, t: number): void;
  advance(dt: number, facing: number, current: number): number;
  flicker(t: number, flames: number): void;
  beast_pose?(kind: number, t: number, weight: number, phase: number, seed: number, attack: number, cast: number, hit: number): void;
  pose(dt: number, t: number, distance: number, attack: number, cast: number, hit: number, legs: number, human: boolean): void;
  camera(az: number, pitch: number, distance: number, x: number, z: number): void;
  chest_frame(t: number, prev: number, seed: number, rich: boolean): number;
  chest_layout(): void;
  bag_frame(t: number, seed: number, rich: boolean, openRest: boolean): number;
  bag_layout(): void;
  relief_bytes(len: number): number;
  relief_height(layer: number, size: number, colorSize: number): number;
  relief_depth(layer: number): number;
  relief_settings(level: number): void;
  relief_adapt(fps: number, scale: number, level: number, fast: number): number;
  relief_lights(count: number): void;
  relief_slow(dt: number, level: number): number;
  relief_box_faces(count: number, floorY: number): void;
  relief_round(radius: number, topY: number, topR: number, topFree: number): void;
  relief_crown(count: number, height: number): number;
  juice_shake(amount: number): void;
  juice_punch(amount: number): void;
  juice_hit(amount: number, critical: boolean): void;
  juice_step(delta: number, rx: number, ry: number, rz: number, ux: number, uy: number, uz: number): void;
  swipe_start(facing: number, height: number, weapon: number, fire: boolean, critical: boolean, side: number, segments: number): number;
  swipe_frame(age: number, duration: number): void;
  strike_start(weapon: number, side: number, critical: boolean, fire: boolean): number;
  strike_trail(handle: number, which: number, age: number, x: number, y: number, z: number, rot: number, segments: number): number;
  strike_clear(): void;
  react_start(amount: number, hp: number, max: number, critical: boolean, miss: boolean, trunk: boolean, pushX: number, pushZ: number, seed: number): number;
  stun_stars(t: number, amount: number, count: number): void;
  output(): number;
  earth_kind(): number;
  earth_cast(n: number): number;
  earth_strike(handle: number, now: number, height: number, amount: number, critical: boolean): number;
  earth_lifted?(handle: number): boolean;
  earth_step(now: number): number;
  earth_clear(): void;
  hit_cast(n: number): number;
  dice_prepare(critical: number): number;
  dice_result(): number;
  choose_d20(a: number, b: number, adv: boolean): number;
  action(dm: boolean): number;
  defense(immune: boolean, resist: boolean, weak: boolean, innate: boolean, effect: boolean, worn: boolean): number;
  defended_damage(amount: number, source: number): number;
  hit_points(hp: number, temp: number, incoming: number): void;
  fallen(hp: number, npc: boolean, lethal: boolean): number;
  mist_level(total: number, exhaustion: number): number;
  cast_turn(time: number, level: number, active: boolean, leveled: boolean, bonusSpell: boolean, action: boolean, bonus: boolean): number;
  spell_slot(base: number, requested: number, free: number, ordinary: number, used: number, pact: number, pactUsed: number): number;
  spell_area(shape: number, size: number, self: boolean, x: number, y: number, tx: number, ty: number, length: number): number;
  reaction_exits(steps: number): number;
  attack_turn(enlisted: boolean, active: boolean, offhand: boolean, ready: boolean, light: boolean,
    bonus: boolean, used: boolean, left: number): number;
  attack_range(distance: number, limit: number, ranged: boolean, shadow: boolean, used: number, prof: number): number;
  distant_target(distance: number, limit: number, sees: boolean, sight: number): number;
  death_save(roll: number, ok: number, fail: number): number;
  death_hit(down: boolean, fails: number, hpBefore: number, amount: number, maxHp: number, crit: boolean): number;
  slot_spent(attack: boolean, hit: boolean): boolean;
  joins_combat(combat: boolean, enlisted: boolean, alive: boolean, sameScene: boolean): boolean;
  remaining_attacks(used: boolean, left: number, perAction: number): number;
  initiative_groups(shared: boolean): number;
  initiative(dex: boolean, current: number): number;
  combat_turn(turn: number, round: number, remove: number): number;
  effect_timers(): void;
  spend_turn(enlisted: boolean, active: boolean, bonus: boolean, action: boolean, used: boolean): number;
  gear(dm: boolean): number;
  campaign(dm: boolean): number;
  ability(dm: boolean): number;
  attune_reason(required: boolean, bound: boolean, busy: boolean, count: number, limit: number, duplicate: boolean, allowed: boolean): number;
  draw_cards(size: number): void;
  heal_hp(hp: number, max: number, amount: number): number;
  bytes(len: number): number;
  valid_save(): number;
  persistence(): number;
  delta_mode(combat: boolean): number;
  delta_status(current: number, base: number, next: number): number;
  log_tail(start: number, end: number, len: number): number;
  recipient(broadcast: boolean, dmOnly: boolean, host: boolean, owner: boolean): number;
  revision(current: number): number;
  accepts(welcomed: boolean, welcome: boolean, current: number, received: number): number;
  admission(owned: boolean, sheet: boolean, template: boolean): number;
  spawn_cell(w: number, h: number, x: number, y: number): number;
  gather(w: number, h: number, x: number, y: number, count: number): number;
  chess(w: number, h: number, x: number, y: number, kind: number): number;
  carried_kg(gold: number, equipped: number): number;
  capacity(str: number, factor: number): void;
  load(kg: number, max: number, heavy: number, light: number, variant: boolean): number;
  held_attack(weapon: boolean, natural: boolean, form: boolean, listed: boolean): number;
  sheet_ac(fixed: number, listed: number, held: number, same: boolean, form: boolean): number;
  class_level(level: number, used: number): number;
  base_score(score: number): number;
  speed(base: number, bonus: number, stuck: boolean, exhaustion: number, slow: boolean, load: number): number;
  spell_profile(): number;
  spell_area(shape: number, size: number, fromSelf: boolean, x: number, y: number, tx: number, ty: number): void;
  dispatch(dm: boolean): number;
  advantage(pos: number, neg: number): number;
  flanking?(melee: boolean): number;
  thrown?(hit: boolean): number;
  smite_dice?(paladin: number, slot: number, undeadFiend: boolean, meleeWeapon: boolean): number;
  power_attack?(feat: boolean, heavyMelee: boolean, wanted: boolean): number;
  cleave_bonus?(feat: boolean, meleeWeapon: boolean, ownTurn: boolean, crit: boolean, dropped: boolean, bonusUsed: boolean): number;
  cleave_turn?(active: boolean, granted: boolean, bonusUsed: boolean): number;
  great_weapon_reroll?(active: boolean): number;
  ranged_crowded?(): number;
  hate_aura?(paladin: number, squares: number, selfOrKin: boolean, able: boolean): number;
  channel_uses?(paladin: number): number;
  dread_aspect?(paladin: number, squares: number, foe: boolean, sees: boolean, immune: boolean): number;
  dread_aspect_retry?(squares: number): number;
  ac_secret?(playerSide: boolean, known: boolean, total: number, ac: number): number;
  fear_closer?(sx: number, sy: number, fx: number, fy: number, x: number, y: number): number;
  fear_ring?(w: number, sx: number, sy: number, fx: number, fy: number): void;
  control_undead?(paladin: number, undead: boolean, cr: number, squares: number, sees: boolean): number;
  can_act?(mask: number): number;
  immobile?(mask: number): number;
  attack_stance?(actor: number, target: number, distance: number, exhaustion: number, heavy: boolean): number;
  strike_result?(natural: number, total: number, ac: number, from: number, target: number, distance: number): number;
  save_stance?(mask: number, ability: number, help: boolean, exhaustion: number): number;
  sneak_dice?(rogue: number, weapon: boolean, odds: number, ally: boolean, used: boolean): number;
  crit_from?(champion: number): number;
  martial_die?(monk: number): number;
  class_table?(kind: number, level: number): number;
  skill_extra?(proficient: boolean, prof: number, half: number, traceless: boolean): number;
  check_face?(face: number, reliable: boolean, glib: boolean): number;
  moon_shape?(druid: number): number;
  save_harm?(damage: number, passed: boolean, half: boolean, evade: boolean, graze: boolean): number;
  worth_retry?(bonus: number, dc: number): number;
  last_stand?(flags: number, massive: boolean): number;
  rage_dc?(used: number): number;
  recover_slots?(level: number): void;
  power_ready?(has: boolean, left: number, need: number, cost: number, fight: boolean, turn: boolean,
    action: boolean, bonus: boolean, reaction: boolean, onlyFight: boolean): number;
  turn_undead?(passed: boolean, cr: number, cleric: number, undead: boolean): number;
  counterspell?(slot: number, level: number, roll: number): number;
  sight_radius?(sight: number, dark: number, truth: number, blind: number): number;
  outcome(natural: number, total: number, ac: number): number;
}

export let core: Core | undefined;
export function connect(instance?: WebAssembly.Instance) {
  view = undefined;
  core = instance?.exports as unknown as Core | undefined;
}

// A memória pode crescer durante o cálculo. Recrie a vista ao ler o resultado.
let view: Float64Array | undefined;
export function numbers(n: number) {
  const ptr = core!.reserve(n);
  const memory = core!.memory.buffer;
  if (view?.buffer === memory && view.length === n && view.byteOffset === ptr) return view;
  return view = new Float64Array(memory, ptr, n);
}

const encoder = new TextEncoder();
export function upload(text: string) {
  const data = encoder.encode(text);
  const ptr = core!.bytes(data.length);
  new Uint8Array(core!.memory.buffer, ptr, data.length).set(data);
}

export function validSave(raw: string) {
  if (!core) {
    try {
      const g = JSON.parse(raw) as import('../game/types').GameState;
      const record = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
      return g?.version === 1 && typeof g.campaign?.id === 'string' && typeof g.campaign?.name === 'string'
        && typeof g.activeSceneId === 'string' && Object.hasOwn(g.scenes, g.activeSceneId)
        && Number.isSafeInteger(g.rev) && g.rev >= 0 && Number.isSafeInteger(g.nextLogId) && g.nextLogId >= 0
        && [g.creatures, g.containers, g.scenes, g.players, g.rules].every(record)
        && Object.values(g.creatures).every(c => record(c.equipment) && Array.isArray(c.inventory))
        && Array.isArray(g.log) && Object.values(g.scenes).every(s =>
          Number.isInteger(s.w) && s.w > 0 && Number.isInteger(s.h) && s.h > 0 &&
          typeof s.tiles === 'string' && (s.tiles.length === s.w * s.h || (!s.tiles && !!s.mapa)) && Array.isArray(s.props));
    } catch { return false; }
  }
  upload(raw);
  return !!core.valid_save();
}

export function dispatch(t: string, dm: boolean) {
  if (!core) return undefined;
  upload(t);
  return core.dispatch(dm);
}

export function advantage(pos: number, neg: number) {
  const result = core ? core.advantage(pos, neg) : Number(!!pos) - Number(!!neg);
  return result > 0 ? 'adv' : result < 0 ? 'dis' : null;
}

export function outcome(natural: number, total: number, ac: number) {
  return core ? core.outcome(natural, total, ac) : natural === 20 ? 2 : Number(natural !== 1 && total >= ac);
}

export function recipient(to: string | undefined, host: boolean, key: string) {
  return core ? !!core.recipient(to === 'all', to === 'dm', host, to === key)
    : to === 'all' || (host && to === 'dm') || to === key;
}

export function accepts(welcomed: boolean, welcome: boolean, current: number, next: number) {
  return core ? !!core.accepts(welcomed, welcome, current, next) :
    Number.isInteger(next) && next >= 0 && (welcomed ? next > current : welcome);
}

const decoder = new TextDecoder();
export function request<T>(input: string, run: (engine: Core) => number): T {
  upload(input);
  const length = run(core!);
  return result<T>(length);
}

export function result<T>(length: number): T {
  const data = new Uint8Array(core!.memory.buffer, core!.output(), length);
  return JSON.parse(decoder.decode(data)) as T;
}
