import { MetaData, SaveData, newMeta, migrateSave } from './GameState';

const SAVE_KEY = 'nesterov-pushcha/save-v1';
const META_KEY = 'nesterov-pushcha/meta-v1';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* хранилище недоступно (приватный режим) — играем без сохранений */
  }
}

/** Ручные сохранения: три слота, отдельно от автосохранения («Продолжить»). */
export const SLOT_COUNT = 3;
const slotKey = (n: number) => `nesterov-pushcha/slot-${n}`;

export interface SlotData { savedAt: number; data: SaveData }

export const Slots = {
  load: (n: number): SlotData | null => {
    const s = read<SlotData>(slotKey(n));
    return s && s.data && s.data.version === 1 ? { savedAt: s.savedAt, data: migrateSave(s.data) } : null;
  },
  save: (n: number, data: SaveData) => write(slotKey(n), { savedAt: Date.now(), data: JSON.parse(JSON.stringify(data)) }),
  any: (): boolean => Array.from({ length: SLOT_COUNT }, (_, i) => Slots.load(i + 1)).some(Boolean),
  clearAll: () => { for (let i = 1; i <= SLOT_COUNT; i++) try { localStorage.removeItem(slotKey(i)); } catch { /* */ } },
};

export const Storage = {
  loadSave: (): SaveData | null => {
    const s = read<SaveData>(SAVE_KEY);
    return s && s.version === 1 ? migrateSave(s) : null;
  },
  save: (s: SaveData) => write(SAVE_KEY, s),
  clearSave: () => { try { localStorage.removeItem(SAVE_KEY); } catch { /* */ } },
  loadMeta: (): MetaData => read<MetaData>(META_KEY) ?? newMeta(),
  saveMeta: (m: MetaData) => write(META_KEY, m),
  resetAll: () => {
    try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(META_KEY); } catch { /* */ }
    Slots.clearAll();
  },
};

/** Текущая игра в памяти: общая для всех сцен. */
export const Session: { save: SaveData | null; meta: MetaData } = {
  save: null,
  meta: newMeta(),
};
