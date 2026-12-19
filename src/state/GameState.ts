import { LOCATIONS, LAST_LOCATION } from '../data/locations';

/**
 * Как пройдена локация: Хранителя пощадили или развеяли.
 * 'calm' — спокойная локация без Хранителя (Опушка): на ветку сюжета не влияет.
 */
export type Choice = 'spare' | 'erase' | 'calm';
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
  /** Вещи в рюкзаке (id из data/items.ts). */
  items: string[];
  /** Разовые события на локациях: 'opushka_feather', 'opushka_training'… */
  flags: string[];
  /** Прибавка к урону Ники в процентах: +1–2% за каждого развеянного врага. */
  power: number;
}

/** Данные между прохождениями. */
export interface MetaData {
  version: 1;
  runsCompleted: number;
  endingsSeen: ('good' | 'bad')[];
  /** Сколько новых игр подряд начато без гида (после 5 он возвращается). */
  gamesWithoutGuide?: number;
}

export const GUIDE_STAYS_FOR = 3; // гид сопровождает локации 1–3
/** Через сколько новых игр без гида Тимофей появляется снова. */
export const GUIDE_RETURNS_AFTER = 5;

export function newMeta(): MetaData {
  return { version: 1, runsCompleted: 0, endingsSeen: [] };
}

export function isFirstRun(meta: MetaData): boolean {
  return meta.runsCompleted === 0;
}

/**
 * Будет ли гид в новой игре. Всегда — пока игра ни разу не пройдена;
 * потом — снова после каждых пяти новых игр без него. Меняет счётчик в meta.
 */
export function rollGuide(meta: MetaData): boolean {
  if (isFirstRun(meta)) return true;
  const without = meta.gamesWithoutGuide ?? 0;
  if (without >= GUIDE_RETURNS_AFTER) { meta.gamesWithoutGuide = 0; return true; }
  meta.gamesWithoutGuide = without + 1;
  return false;
}

/** Новая игра. Меняет meta (счётчик игр без гида) — её нужно сохранить. */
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
    guide: { present: rollGuide(meta), gone: null, seen: [] },
    items: [...START_ITEMS],
    flags: [],
    power: 0,
  };
}

export const START_ITEMS = ['pie', 'berries', 'berries'];

/** Старые сохранения (до Опушки) — дописываем недостающие поля. */
export function migrateSave(s: SaveData): SaveData {
  if (!Array.isArray(s.items)) s.items = [...START_ITEMS];
  if (!Array.isArray(s.flags)) s.flags = [];
  if (typeof s.power !== 'number') s.power = 0;
  return s;
}

export function hasFlag(s: SaveData, f: string): boolean {
  return s.flags.includes(f);
}

export function setFlag(s: SaveData, f: string): void {
  if (!s.flags.includes(f)) s.flags.push(f);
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
  else if (choice === 'erase') { s.emptiness += 1; s.erasedKeepers += 1; }
  s.unlocked = Math.min(LAST_LOCATION, Math.max(s.unlocked, id + 1));
}

/** Встреча с Блёклым: успокоили (+Память) или развеяли (+Пустота). Карту не открывает. */
export function completeEncounter(s: SaveData, choice: 'spare' | 'erase'): void {
  if (choice === 'spare') s.memory += 1;
  else s.emptiness += 1;
}

/** Развеян враг — Ника становится сильнее на 1–2%. Возвращает прибавку. */
export function growPower(s: SaveData, rnd: () => number = Math.random): number {
  const add = rnd() < 0.5 ? 1 : 2;
  s.power += add;
  return add;
}

export function isGameFinished(s: SaveData): boolean {
  return s.completed[LAST_LOCATION] !== null;
}

/** Истинная концовка («Путь Чистого листа»): все места пройдены и ни один враг не развеян. */
export function isTrueRoute(s: SaveData): boolean {
  return isGameFinished(s) && !isBadRoute(s) && s.emptiness === 0 && s.erasedKeepers === 0;
}

/** Какую сцену с гидом показать сейчас (или null). Порядок важен: плохой путь — сразу. */
export function nextGuideEvent(s: SaveData): GuideEvent | null {
  if (!s.guide.present) return null;
  const done = completedCount(s);
  if (s.erasedKeepers > 0 || (done >= GUIDE_STAYS_FOR && isBadRoute(s))) return 'leave_bad';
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
