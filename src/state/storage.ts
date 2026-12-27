import { ITEMS } from '../data/items';
import { LOCATIONS, LAST_LOCATION } from '../data/locations';
import { HEROES } from '../data/story';
import { MetaData, SaveData, newMeta, migrateSave, completedCount } from './GameState';

// Прямой запуск главы из Vite никогда не меняет обычные сохранения.
const preview = import.meta.env?.DEV && typeof location !== 'undefined'
  ? new URLSearchParams(location.search).get('chapter') : null;
export const previewChapter = preview && /^[1-9]$/.test(preview) ? Number(preview) : 0;
const prefix = previewChapter ? 'nesterov-pushcha/preview-' + previewChapter + '/' : 'nesterov-pushcha/';
const SAVE_KEY = prefix + 'save-v1';
const META_KEY = prefix + 'meta-v1';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  if (Session.editor) return true; // проверки редактора остаются в оперативной памяти
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const count = (n: number) => Number.isSafeInteger(n) && n >= 0;

// Версия сама по себе не гарантирует, что JSON можно передать в сцену.
function restore(s: SaveData | null): SaveData | null {
  if (!s || s.version !== 1 || !Array.isArray(s.completed) || s.completed.length !== LOCATIONS.length ||
      !s.guide || typeof s.guide.present !== 'boolean' || !Array.isArray(s.guide.seen) ||
      ![null, 'farewell', 'bad'].includes(s.guide.gone) ||
      !count(s.memory) || !count(s.emptiness)) return null;
  const done = completedCount(s);
  if (!s.completed.every((c,i) => i >= done ? c === null :
      c === 'spare' || c === 'erase' || (i === 0 && c === 'calm'))) return null;

  migrateSave(s);
  if (!s.hp || !count(s.hp)) delete s.hp;
  if (s.checkpoint) {
    const start = s.checkpoint;
    delete s.checkpoint;
    if (!('checkpoint' in Object(start)) && restore(start) && start.current === done &&
        start.unlocked === done && start.heroId === s.heroId) s.checkpoint = start;
  }
  s.unlocked = Math.min(done, LAST_LOCATION);
  if (!count(s.current) || s.current > s.unlocked) s.current = s.unlocked;
  if (!HEROES.some(h => h.id === s.heroId)) s.heroId = 'nika';
  s.items = s.items.filter(key => typeof key === 'string' && Object.hasOwn(ITEMS,key));
  s.flags = [...new Set(s.flags.filter(f => typeof f === 'string'))];
  s.erasedKeepers = s.completed.filter(c => c === 'erase').length;
  s.emptiness = Math.max(s.emptiness, s.erasedKeepers);
  if (!count(s.power)) s.power = 0;
  return s;
}

function restoreMeta(): MetaData {
  const m = read<MetaData>(META_KEY);
  if (!m || m.version !== 1 || !count(m.runsCompleted)) return newMeta();
  if (!Array.isArray(m.endingsSeen)) m.endingsSeen = [];
  m.endingsSeen = [...new Set(m.endingsSeen.filter(e => ['good','bad','blank'].includes(e)))];
  if (!count(m.gamesWithoutGuide ?? 0)) m.gamesWithoutGuide = 0;
  return m;
}

/** Ручные сохранения: три слота, отдельно от автосохранения («Продолжить»). */
export const SLOT_COUNT = 3;
const slotKey = (n: number) => prefix + 'slot-' + n;

export interface SlotData { savedAt: number; data: SaveData }

export const Slots = {
  load: (n: number): SlotData | null => {
    const s = read<SlotData>(slotKey(n));
    const data = restore(s?.data ?? null);
    return s && data && count(s.savedAt) ? { savedAt: s.savedAt, data } : null;
  },
  save: (n: number, data: SaveData) => write(slotKey(n), { savedAt: Date.now(), data }),
  any: (): boolean => Array.from({ length: SLOT_COUNT }, (_, i) => Slots.load(i + 1)).some(Boolean),
  clearAll: () => { for (let i = 1; i <= SLOT_COUNT; i++) try { localStorage.removeItem(slotKey(i)); } catch { /* */ } },
};

// Не теряем предупреждение об автосохранении при смене сцен.
function autoWrite(key: string, value: unknown): boolean {
  const ok = write(key, value);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('save-status', { detail: { key, ok } }));
  }
  return ok;
}

export const Storage = {
  loadSave: () => restore(read<SaveData>(SAVE_KEY)),
  save: (s: SaveData) => autoWrite(SAVE_KEY, s),
  clearSave: () => { if (Session.editor) return; try { localStorage.removeItem(SAVE_KEY); } catch { /* */ } },
  loadMeta: restoreMeta,
  saveMeta: (m: MetaData) => autoWrite(META_KEY, m),
  resetAll: () => { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(META_KEY); } catch { /* */ } },
};

/** Текущая игра в памяти: общая для всех сцен. */
export const Session: { save: SaveData | null; meta: MetaData; editor?: { id:number; role:number; level:number } } = {
  save: null,
  meta: newMeta(),
};
