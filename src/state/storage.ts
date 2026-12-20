import { MetaData, SaveData, newMeta, migrateSave } from './GameState';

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
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Ручные сохранения: три слота, отдельно от автосохранения («Продолжить»). */
export const SLOT_COUNT = 3;
const slotKey = (n: number) => prefix + 'slot-' + n;

export interface SlotData { savedAt: number; data: SaveData }

export const Slots = {
  load: (n: number): SlotData | null => {
    const s = read<SlotData>(slotKey(n));
    return s && s.data && s.data.version === 1 ? { savedAt: s.savedAt, data: migrateSave(s.data) } : null;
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
  loadSave: (): SaveData | null => {
    const s = read<SaveData>(SAVE_KEY);
    return s && s.version === 1 ? migrateSave(s) : null;
  },
  save: (s: SaveData) => autoWrite(SAVE_KEY, s),
  clearSave: () => { try { localStorage.removeItem(SAVE_KEY); } catch { /* */ } },
  loadMeta: (): MetaData => read<MetaData>(META_KEY) ?? newMeta(),
  saveMeta: (m: MetaData) => autoWrite(META_KEY, m),
  resetAll: () => { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(META_KEY); } catch { /* */ } },
};

/** Текущая игра в памяти: общая для всех сцен. */
export const Session: { save: SaveData | null; meta: MetaData } = {
  save: null,
  meta: newMeta(),
};
