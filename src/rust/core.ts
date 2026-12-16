interface Core {
  memory: WebAssembly.Memory;
  reserve(n: number): number;
  occupancy(w: number, h: number): void;
  movement(dm: boolean, owned: boolean, unable: boolean, walkable: boolean, combat: boolean,
    enlisted: boolean, turn: boolean, active: boolean, unlocked: boolean, force: boolean,
    speed: number, dash: number, spent: number): number;
  finish_walk(w: number, spent: number, deduct: boolean, facing: number): void;
  reach(w: number, h: number, start: number, budget: number, alternate: boolean): void;
  route(end: number): number;
  illuminate(w: number, h: number, ambient: number): void;
  vision(w: number, h: number, start: number, blind: boolean, dark: number, truth: number, sense: number): void;
  sight(w: number, h: number, x: number, y: number, tx: number, ty: number): number;
  terrain(size: number): number;
  overlay(n: number, limit: number, hover: number, target: number): void;
  advance(dt: number, facing: number, current: number): number;
  flicker(t: number, flames: number): void;
  pose(dt: number, t: number, distance: number, attack: number, cast: number, hit: number, legs: number, human: boolean): void;
  camera(az: number, pitch: number, distance: number, x: number, z: number): void;
  output(): number;
  dice_prepare(critical: boolean): number;
  dice_result(): number;
  choose_d20(a: number, b: number, adv: boolean): number;
  action(dm: boolean): number;
  bytes(len: number): number;
  valid_save(): number;
  recipient(broadcast: boolean, dmOnly: boolean, host: boolean, owner: boolean): number;
  revision(current: number): number;
  accepts(welcomed: boolean, welcome: boolean, current: number, received: number): number;
  admission(owned: boolean, sheet: boolean, template: boolean): number;
  spawn_cell(w: number, h: number, x: number, y: number): number;
  chess(w: number, h: number, x: number, y: number, kind: number): number;
  carried_kg(gold: number, equipped: number): number;
  capacity(str: number, factor: number): void;
  load(kg: number, max: number, heavy: number, light: number, variant: boolean): number;
  speed(base: number, bonus: number, stuck: boolean, exhaustion: number, slow: boolean, load: number): number;
  spell_resource(base: number, requested: number, free: number, normal: number, spent: number,
    pact: number, pactSpent: number): number;
  spell_profile(): number;
  spell_area(shape: number, size: number, fromSelf: boolean, x: number, y: number, tx: number, ty: number): void;
  initiative(dex: boolean, current: number): number;
  advance_turn(current: number, round: number): number;
  expire_effects(): void;
  spend_action(turn: boolean, bonus: boolean, used: boolean, bonusUsed: boolean): number;
  cast_cost(time: number, turn: boolean, leveled: boolean, used: boolean, bonusUsed: boolean, castLevel: boolean, castBonus: boolean): number;
  attack_cost(off: boolean, light: boolean, bonus: boolean, action: boolean, left: number): number;
  attacks_left(started: boolean, left: number, perAction: number): number;
  mitigate(amount: number, immune: boolean, resistant: boolean, vulnerable: boolean, other: boolean): number;
  injury(hp: number, temp: number, amount: number, lethal: boolean, concentrating: boolean): void;
  dispatch(dm: boolean): number;
  advantage(pos: number, neg: number): number;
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
  if (!core) return true;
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
