import { LOCATIONS, LAST_LOCATION } from '../data/locations';

/** Как пройдена локация: Хранителя пощадили или развеяли. */
export type Choice = 'spare' | 'erase';
export type GuideGone = null | 'farewell' | 'bad';
export type GuideEvent = 'hello' | 'after1' | 'after2' | 'farewell' | 'leave_bad';

export interface GuideState {
  /** Гид сейчас рядом с героем. */
  present: boolean;
  /** Почему ушёл (null — ещё не уходил или его не было в этом прохождении). */
  gone: GuideGone;
  /** Уже показанные реплики-события. */
  seen: GuideEvent[];
}

export interface SaveData {
  version: 1;
  heroId: string;
  /** Самая дальняя открытая точка карты (0..8). */
  unlocked: number;
  /** Где стоит герой на карте. */
  current: number;
  completed: (Choice | null)[];
  memory: number; // «Память» — успокоенные Блёклые
  emptiness: number; // «Пустота» — развеянные Блёклые
  erasedKeepers: number;
  guide: GuideState;
}

/** Данные между прохождениями. */
export interface MetaData {
  version: 1;
  runsCompleted: number;
  endingsSeen: ('good' | 'bad')[];
}

export const GUIDE_STAYS_FOR = 3; // гид сопровождает локации 1–3

export function newMeta(): MetaData {
  return { version: 1, runsCompleted: 0, endingsSeen: [] };
}

export function isFirstRun(meta: MetaData): boolean {
  return meta.runsCompleted === 0;
}

export function newGame(heroId: string, meta: MetaData): SaveData {
  return {
    version: 1,
    heroId,
    unlocked: 0,
    current: 0,
    completed: LOCATIONS.map(() => null),
    memory: 0,
    emptiness: 0,
    erasedKeepers: 0,
    // Гид появляется только при первом прохождении игры.
    guide: { present: isFirstRun(meta), gone: null, seen: [] },
  };
}

export function completedCount(s: SaveData): number {
  return s.completed.filter((c) => c !== null).length;
}

/**
 * Плохой путь (Путь Ластика): развеян хотя бы один Хранитель
 * или больше 30% встреченных Блёклых.
 */
export function isBadRoute(s: SaveData): boolean {
  const met = s.memory + s.emptiness;
  return s.erasedKeepers > 0 || (met >= 3 && s.emptiness / met > 0.3);
}

export function completeLocation(s: SaveData, id: number, choice: Choice): void {
  if (s.completed[id]) return;
  s.completed[id] = choice;
  if (choice === 'spare') s.memory += 1;
  else { s.emptiness += 1; s.erasedKeepers += 1; }
  s.unlocked = Math.min(LAST_LOCATION, Math.max(s.unlocked, id + 1));
}

export function isGameFinished(s: SaveData): boolean {
  return s.completed[LAST_LOCATION] !== null;
}

/** Какую сцену с гидом показать сейчас (или null). Порядок важен: плохой путь — сразу. */
export function nextGuideEvent(s: SaveData): GuideEvent | null {
  if (!s.guide.present) return null;
  if (isBadRoute(s)) return 'leave_bad';
  const done = completedCount(s);
  if (done >= GUIDE_STAYS_FOR) return 'farewell';
  const seen = (e: GuideEvent) => s.guide.seen.includes(e);
  if (!seen('hello')) return 'hello';
  if (done >= 1 && !seen('after1')) return 'after1';
  if (done >= 2 && !seen('after2')) return 'after2';
  return null;
}

export function applyGuideEvent(s: SaveData, e: GuideEvent): void {
  if (!s.guide.seen.includes(e)) s.guide.seen.push(e);
  if (e === 'farewell' || e === 'leave_bad') {
    s.guide.present = false;
    s.guide.gone = e === 'farewell' ? 'farewell' : 'bad';
  }
}

export function finishRun(meta: MetaData, s: SaveData): 'good' | 'bad' {
  const ending = isBadRoute(s) ? 'bad' : 'good';
  meta.runsCompleted += 1;
  if (!meta.endingsSeen.includes(ending)) meta.endingsSeen.push(ending);
  return ending;
}
