import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, newMeta, migrateSave, SaveData } from '../src/state/GameState';
import { Storage, Slots } from '../src/state/storage';

const store = new Map<string, string>();
const mockLocalStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => { store.clear(); },
  key: (i: number) => Array.from(store.keys())[i] ?? null,
  get length() { return store.size; },
};

Object.defineProperty(globalThis, 'localStorage', { value: mockLocalStorage, configurable: true });

beforeEach(() => { store.clear(); });

test('migrateSave дописывает недостающие поля, не портя существующие', () => {
  const raw = { ...newGame('nika', newMeta()) } as Partial<SaveData>;
  delete raw.items;
  delete raw.flags;
  delete raw.power;
  const migrated = migrateSave(raw as SaveData);
  assert.ok(Array.isArray(migrated.items) && migrated.items.length > 0);
  assert.deepEqual(migrated.flags, []);
  assert.equal(migrated.power, 0);

  migrated.items = ['pie'];
  migrated.flags = ['custom_flag'];
  migrated.power = 7;
  const again = migrateSave(migrated);
  assert.deepEqual(again.items, ['pie']);
  assert.deepEqual(again.flags, ['custom_flag']);
  assert.equal(again.power, 7);
});

test('Slots сохраняет, загружает и очищает ручные слоты', () => {
  assert.equal(Slots.any(), false);
  const s = newGame('nika', newMeta());
  s.current = 3;
  Slots.save(2, s);
  assert.equal(Slots.any(), true);
  assert.equal(Slots.load(1), null);
  assert.equal(Slots.load(2)?.data.current, 3);
  Slots.clearAll();
  assert.equal(Slots.any(), false);
});

test('Storage.resetAll очищает автосохранение, мету и все ручные слоты', () => {
  const meta = newMeta();
  meta.runsCompleted = 2;
  const s = newGame('nika', meta);
  Storage.saveMeta(meta);
  Storage.save(s);
  Slots.save(1, s);
  Slots.save(3, s);

  Storage.resetAll();

  assert.equal(Storage.loadSave(), null);
  assert.equal(Storage.loadMeta().runsCompleted, 0);
  assert.equal(Slots.any(), false);
});
