import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveBridgeFight } from '../src/data/bridge';
import { chapters, resolve } from '../src/data/journey';
import { alreadyCounted } from '../src/state/legacyChapter';
import {
  beginChapter, completeEncounter, completeLocation, newGame, newMeta, repairKeeper,
  restartChapter, setFlag,
} from '../src/state/GameState';

function oldSave(id: number) {
  const s = newGame('master', newMeta());
  for (let i = 0; i < id; i++) completeLocation(s, i, i ? 'spare' : 'calm');
  s.current = id;
  s.items = ['berries', 'pie'];
  s.flags.push('album_' + id);
  if (id > 0) s.flags.push('opushka_training');
  if (id > 1) s.flags.push('tower_nest');
  if (id > 5) s.flags.push('page_5_0', 'met_moth', 'gift_case', 'secret_5');
  return s;
}

const partial = [
  ['opushka_hello', 'opushka_feather', 'feather_sketch', 'opushka_training'],
  ['tower_hello', 'tower_branch2', 'tower_gap1', 'tower_nest', 'tower_oil', 'tower_compass'],
  ['polyana_teach', 'polyana_apple', 'polyana_trace2', 'polyana_horse2', 'polyana_name'],
  ['ponds_hello', 'ponds_scrap1', 'ponds_poem'],
  ['bridge_hello', 'bridge_span0', 'bridge_span1'],
  ...chapters.map((_, i) => ['intro_' + (i + 5), 'secret_' + (i + 5), 'page_' + (i + 5) + '_0']),
];

for (const [id, flags] of partial.entries()) {
  test(`Старый слот главы ${id + 1} продолжается с места сохранения, после поражения задания сбрасываются`, () => {
    const s = oldSave(id);
    const expected = structuredClone(s);
    s.flags.push(...flags);
    const original = structuredClone(s);
    beginChapter(s, id);
    assert.deepEqual(s.flags, original.flags);
    assert.deepEqual(s.checkpoint, expected);
    s.items.pop();
    s.hp = 1;
    const fresh = restartChapter(s);
    assert.deepEqual(fresh, { ...expected, checkpoint: expected });
    assert.deepEqual(restartChapter(original), fresh);
    // Версия с ошибкой создавала контрольную точку прямо в середине главы.
    assert.deepEqual(restartChapter({ ...s, checkpoint: original }), fresh);
    fresh.flags.push(...flags);
    fresh.items.pop();
    assert.deepEqual(restartChapter(fresh), { ...expected, checkpoint: expected });
  });
}

test('Итоги боёв откатываются только в незаконченной главе, даже если на карте выбрана другая', () => {
  const s = oldSave(3);
  s.current = 0;
  s.flags.push('tower_draft_erase', 'polyana_gadfly_spare', 'ponds_hush_erase', 'ponds_typo_spare');
  s.memory += 2;
  s.emptiness = 2;
  s.power = 4;
  const fresh = restartChapter(s);
  assert.equal(fresh.current, 3);
  assert.deepEqual([fresh.memory, fresh.emptiness, fresh.power], [3, 1, 2]);
  assert.deepEqual(fresh.flags, [...oldSave(3).flags, 'tower_draft_erase', 'polyana_gadfly_spare']);
  assert.deepEqual(restartChapter(fresh), fresh);
});

test('Из старых итогов у моста вычитаются обе встречи, каждая затем засчитывается один раз', () => {
  const s = oldSave(4);
  s.flags.push('tower_draft_erase', 'bridge_span0', 'bridge_nut', 'bridge_span1', 'bridge_horn');
  s.memory++;
  s.emptiness = 2;
  s.power = 2;
  const fresh = restartChapter(s);
  assert.deepEqual([fresh.memory, fresh.emptiness, fresh.power], [3, 1, 1]);
  for (const [i, key] of ['nut', 'horn'].entries()) {
    setFlag(fresh, 'bridge_span' + i);
    resolveBridgeFight(fresh, key, 'spare');
    resolveBridgeFight(fresh, key, 'spare');
  }
  assert.deepEqual([fresh.memory, fresh.emptiness, fresh.power], [5, 1, 1]);
});

test('Забытые в старом формате исходы не дают повторную силу или очки за переигранный бой', () => {
  const s = oldSave(6);
  s.flags.push('met_photo', 'met_wolf', 'page_6_0', 'page_6_1');
  s.memory += 2;
  s.emptiness = 1;
  s.power = 2;
  const fresh = restartChapter(s);
  assert.ok(!fresh.flags.includes('met_wolf'));
  assert.ok(fresh.flags.includes('met_photo'));
  assert.ok(alreadyCounted(fresh, 'wolf'));
  assert.ok(!alreadyCounted(fresh, 'lost'));
  for (let i = 0; i < 5; i++) setFlag(fresh, 'page_6_' + i);
  resolve(fresh, 6, 'wolf', 'erase');
  assert.deepEqual([fresh.memory, fresh.emptiness, fresh.power], [s.memory, 1, 2]);
  resolve(fresh, 6, 'lost', 'spare');
  resolve(fresh, 6, 'deer', 'spare');
  assert.equal(fresh.memory, s.memory + 2);
  assert.ok(!alreadyCounted(fresh, 'wolf'));
});

test('После поражения остаются собранный на карте альбом, восстановленная память и выбор финала', () => {
  const s = oldSave(8);
  s.completed[1] = 'erase';
  s.memory--;
  s.emptiness = s.erasedKeepers = 1;
  beginChapter(s, 8);
  setFlag(s, 'album_3');
  assert.ok(repairKeeper(s));
  setFlag(s, 'locked_eraser');
  setFlag(s, 'page_8_1');
  const fresh = restartChapter(s);
  assert.deepEqual(fresh.completed, s.completed);
  assert.deepEqual([fresh.memory, fresh.emptiness, fresh.erasedKeepers], [s.memory, 0, 0]);
  assert.deepEqual(new Set(fresh.flags), new Set(s.flags.filter(f => f !== 'page_8_1')));
  assert.deepEqual(restartChapter(fresh), fresh);
});

test('Обычная точка входа восстанавливает точные вещи, силу и итоги до первого боя', () => {
  const s = oldSave(1);
  const original = structuredClone(s);
  beginChapter(s, 1);
  completeEncounter(s, 'erase');
  s.power = 2;
  s.items.pop();
  s.hp = 12;
  setFlag(s, 'tower_draft_erase');
  beginChapter(s, 1);
  assert.deepEqual(restartChapter(s), { ...original, checkpoint: original });
});
