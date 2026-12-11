import { app, events, shownEvents, stage, type StageRoll } from '../store';
import type { GameEvent } from '../game/engine';
import type { GameState } from '../game/types';

// Diretor de cena do combate. Os eventos do motor chegam todos de uma vez; aqui eles entram numa
// fila e são mostrados no ritmo da mesa: o dado rola, para, o resultado fica na tela um pouco e só
// então o golpe aparece no boneco e a vida cai. Enquanto isso a tela mostra o estado de antes
// (`stage.frozen`), para o resultado não aparecer antes do dado parar.

/** Tempo do dado rolando e do resultado parado na tela (ms). */
const T = {
  d20: { roll: 1050, hold: 950 },
  dmg: { roll: 750, hold: 950 },
  init: { roll: 1300, hold: 1600 },
  other: { roll: 900, hold: 1000 },
};
/** Se algo travar, a tela volta ao estado atual depois disso. */
const SAFETY_MS = 20000;

const queue: GameEvent[] = [];
let running = false;
let skip: (() => void) | null = null;
let key = 0;
let safety: number | undefined;

// avisos locais (erros, "fulano entrou") não esperam a fila
events.on((e) => shownEvents.emit(e));

const isStaged = (e: GameEvent) => e.k === 'dice';

function armSafety() {
  clearTimeout(safety);
  safety = window.setTimeout(() => {
    queue.length = 0;
    running = false;
    stage.set({ frozen: null, roll: null });
  }, SAFETY_MS);
}

/** Anfitrião: segura a tela no estado de antes da ação (cópia feita antes de aplicar). */
export function freezeAt(g: GameState) {
  if (!stage.get().frozen) stage.set({ frozen: g });
  armSafety();
}

/** Põe um evento do motor na fila de apresentação. */
export function present(e: GameEvent) {
  if (isStaged(e) && !stage.get().frozen) {
    // jogador: o evento chega antes do estado novo; segura o estado atual na tela
    const g = app.get().game;
    if (g) stage.set({ frozen: g });
    armSafety();
  }
  if (!running && !queue.length && !stage.get().frozen) { shownEvents.emit(e); return; }
  queue.push(e);
  void pump();
}

/** Clique no dado: pula para o próximo passo. */
export function skipRoll() {
  skip?.();
}

/** Ao sair da mesa: limpa tudo. */
export function resetStage() {
  queue.length = 0;
  skip?.();
  clearTimeout(safety);
  stage.set({ frozen: null, roll: null, banner: null });
}

function wait(ms: number) {
  return new Promise<void>((res) => {
    const done = () => { clearTimeout(t); skip = null; res(); };
    const t = setTimeout(done, ms);
    skip = done;
  });
}

async function showRoll(e: Extract<GameEvent, { k: 'dice' }>) {
  const t = e.faces?.some((f) => f.sides === 20) ? T.d20 : /dano/i.test(e.label) ? T.dmg : T.other;
  const roll: StageRoll = {
    key: ++key, who: e.who, label: e.label, value: e.value, detail: e.detail, tone: e.tone,
    faces: e.faces ?? [], mod: e.mod, vs: e.vs, vsLabel: e.vsLabel, outcome: e.outcome, landAt: performance.now() + t.roll,
  };
  stage.set({ roll });
  armSafety();
  await wait(t.roll + t.hold);
}

async function showInit(list: DiceEv[]) {
  const rows = list.map((e) => ({ id: e.id, who: e.who, value: e.value, roll: e.faces?.[0]?.value ?? e.value - (e.mod ?? 0), mod: e.mod ?? 0 }));
  stage.set({
    roll: {
      key: ++key, who: '', label: 'Iniciativa', value: 0, detail: '', faces: [], rows,
      landAt: performance.now() + T.init.roll,
    },
  });
  armSafety();
  await wait(T.init.roll + T.init.hold + rows.length * 90);
}

const sleep = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));
type DiceEv = Extract<GameEvent, { k: 'dice' }>;
const isInit = (e: GameEvent | undefined): e is DiceEv => e?.k === 'dice' && e.group === 'init';

async function pump() {
  if (running) return;
  running = true;
  // os eventos de uma mesma ação chegam um atrás do outro (no jogador, uma mensagem cada): espera juntar
  await sleep(40);
  while (queue.length) {
    const e: GameEvent = queue.shift()!;
    if (e.k === 'dice' && e.group === 'init') {
      const group = [e];
      for (let tries = 0; tries < 3; tries++) {
        while (isInit(queue[0])) group.push(queue.shift() as DiceEv);
        if (queue.length) break;
        await sleep(40);
      }
      await showInit(group);
    } else if (e.k === 'dice') {
      await showRoll(e);
    } else {
      shownEvents.emit(e);
      // a animação da magia toca antes do dado rolar
      if (e.k === 'spell') await sleep(900);
    }
  }
  running = false;
  clearTimeout(safety);
  // o resultado aparece: vida, mortes, ordem de iniciativa
  stage.set({ frozen: null, roll: null });
}
