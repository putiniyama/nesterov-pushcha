import { MetaData, SaveData, newMeta } from './GameState';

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

export const Storage = {
  loadSave: (): SaveData | null => {
    const s = read<SaveData>(SAVE_KEY);
    return s && s.version === 1 ? s : null;
  },
  save: (s: SaveData) => write(SAVE_KEY, s),
  clearSave: () => { try { localStorage.removeItem(SAVE_KEY); } catch { /* */ } },
  loadMeta: (): MetaData => read<MetaData>(META_KEY) ?? newMeta(),
  saveMeta: (m: MetaData) => write(META_KEY, m),
  resetAll: () => { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(META_KEY); } catch { /* */ } },
};

/** Текущая игра в памяти: общая для всех сцен. */
export const Session: { save: SaveData | null; meta: MetaData } = {
  save: null,
  meta: newMeta(),
};
