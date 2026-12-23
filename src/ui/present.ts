import { app, events, shownEvents, stage, ui, type StageRoll } from '../store';
import type { GameEvent } from '../game/engine';
import type { GameState } from '../game/types';

// Diretor de cena do combate. Os eventos do motor chegam todos de uma vez; aqui eles entram numa
// fila e são mostrados no ritmo da mesa: o dado rola, para, o resultado fica na tela um pouco e só
// então o golpe aparece no boneco e a vida cai. Enquanto isso a tela mostra o estado de antes
// (`stage.frozen`), para o resultado não aparecer antes do dado parar.

/** Tempo do dado rolando e do resultado parado na tela (ms). */
const T = {
  d20: { roll: 1500, hold: 2300 },
  dmg: { roll: 1200, hold: 1700 },
  init: { roll: 1500, hold: 2000 },
  other: { roll: 1300, hold: 1800 },
};
/** Depois do golpe/efeito: tempo para ver o número de dano antes de a vida cair. */
const AFTER_IMPACT_MS = 1400;
/** Depois que o painel dos dados some: pausa para a mesa olhar o mapa antes do golpe/magia. */
const BEFORE_ANIM_MS = 700;
/** Golpe de arma sem o braço (avanço genérico): do começo do avanço até acertar o alvo. */
const LUNGE_MS = 330;

/**
 * A tela informa aqui, ao tocar a animação de uma magia ou de um golpe com o braço, quanto falta
 * para ela atingir o alvo (s). `next` é o evento que vem logo depois do golpe (acerto/erro): o
 * golpe crítico já nasce com os dois cortes.
 */
export const fxClock: { impact: number; next: GameEvent | null } = { impact: 0, next: null };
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
  // golpes e magias esperam a fila: se vierem dados atrás, a animação toca depois deles
  const waits = e.k === 'attack' || e.k === 'smite' || (e.k === 'spell' && !e.src);
  if (!waits && !running && !queue.length && !stage.get().frozen) { shownEvents.emit(e); return; }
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
  pending = [];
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

/** Tempo a mais no palco quando um ajuste (−5 do golpe poderoso) entra depois do dado. */
export const POST_MS = 1900;
/** Tempo a mais quando o escudo da CA secreta quebra. */
export const BREAK_MS = 1500;

async function showRoll(e: Extract<GameEvent, { k: 'dice' }>) {
  const t = e.faces?.some((f) => f.sides === 20) ? T.d20 : /dano/i.test(e.label) ? T.dmg : T.other;
  // CA secreta: todos (o mestre também) veem "?" até o escudo quebrar
  const hidden = !!e.acHidden;
  const roll: StageRoll = {
    key: ++key, who: e.who, label: e.label, value: e.value, detail: e.detail, tone: e.tone,
    faces: e.faces ?? [], mod: e.mod, vs: e.vs, vsLabel: e.vsLabel, outcome: e.outcome, applied: e.applied, post: e.post, times: e.times, top: e.top, landAt: performance.now() + t.roll,
    acHidden: hidden || undefined, acBreak: (hidden && e.acBreak) || undefined,
  };
  stage.set({ roll });
  armSafety();
  await wait(t.roll + t.hold + (e.post?.length ? POST_MS : 0) + (roll.acBreak ? BREAK_MS : 0));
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

/** Golpes e magias guardados até os dados da ação pararem. */
let pending: GameEvent[] = [];
/** Toca os golpes/magias guardados e espera até atingirem o alvo. */
async function playPending(next: GameEvent | null = null) {
  if (!pending.length) return false;
  const list = pending;
  pending = [];
  // tira o painel dos dados da frente e espera um pouco: a animação começa com a tela limpa
  if (stage.get().roll) {
    stage.set({ roll: null });
    await sleep(BEFORE_ANIM_MS);
  }
  let ms = 0;
  fxClock.next = next;
  for (const e of list) {
    fxClock.impact = 0;
    shownEvents.emit(e);
    ms = Math.max(ms, fxClock.impact ? fxClock.impact * 1000 : e.k === 'spell' ? 900 : LUNGE_MS);
  }
  fxClock.next = null;
  await sleep(ms);
  return true;
}
/** Há dados desta ação na fila (antes do próximo golpe/magia)? */
const diceAhead = (id: string) => {
  for (const q of queue) {
    if (q.k === 'dice' && q.group !== 'init') return true;
    if (q.k === 'spell' || (q.k === 'attack' && q.id !== id)) return false;
  }
  return false;
};

async function pump() {
  if (running) return;
  running = true;
  // os eventos de uma mesma ação chegam um atrás do outro (no jogador, uma mensagem cada): espera juntar
  await sleep(60);
  let impact = false;
  while (queue.length) {
    const e: GameEvent = queue.shift()!;
    if (e.k === 'smite') {
      // Destruição Divina: a lâmina acende antes do golpe que ela acompanha
      const at = pending.findIndex((p) => p.k === 'attack' && p.id === e.id);
      if (at >= 0) pending.splice(at, 0, e); else shownEvents.emit(e);
    } else if (e.k === 'attack' || e.k === 'spell') {
      // a magia já mostrou o golpe: o 'attack' de uma magia de ataque vem junto dela
      if (pending.some((p) => p.k === 'spell' && p.id === e.id) && e.k === 'attack') { pending.push(e); continue; }
      if (pending.length) { await playPending(); impact = true; }
      if (!queue.length) await sleep(80); // no jogador os dados podem chegar logo depois
      if (diceAhead(e.id)) { pending.push(e); continue; }
      pending.push(e);
      await playPending();
      impact = true;
    } else if (e.k === 'dice' && e.group === 'init') {
      const group = [e];
      for (let tries = 0; tries < 3; tries++) {
        while (isInit(queue[0])) group.push(queue.shift() as DiceEv);
        if (queue.length) break;
        await sleep(40);
      }
      await showInit(group);
    } else if ((e.k === 'dice' || e.k === 'steal') && e.to === 'dm' && ui.get().stream) {
      // transmitindo: rolagem secreta e furto não aparecem na tela (ficam no registro do mestre)
    } else if (e.k === 'dice') {
      await showRoll(e);
    } else {
      // dados parados: agora o golpe/magia, e só então o acerto, o erro e o resto
      if (await playPending(e)) impact = true;
      shownEvents.emit(e);
    }
    if (!queue.length) {
      if (await playPending()) impact = true;
      if (impact) { impact = false; await sleep(AFTER_IMPACT_MS); }
    }
  }
  running = false;
  clearTimeout(safety);
  // o resultado aparece: vida, mortes, ordem de iniciativa
  stage.set({ frozen: null, roll: null });
}
