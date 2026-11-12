import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newGame, newMeta, completeLocation, nextGuideEvent, applyGuideEvent, isBadRoute, finishRun,
} from '../src/state/GameState';

function playEvents(s: ReturnType<typeof newGame>) {
  const shown: string[] = [];
  for (let e = nextGuideEvent(s); e; e = nextGuideEvent(s)) { shown.push(e); applyGuideEvent(s, e); }
  return shown;
}

test('гид есть только в первом прохождении', () => {
  const meta = newMeta();
  assert.equal(newGame('nika', meta).guide.present, true);
  meta.runsCompleted = 1;
  const s = newGame('nika', meta);
  assert.equal(s.guide.present, false);
  assert.equal(nextGuideEvent(s), null);
});

test('добрый путь: гид здоровается, комментирует 1 и 2, прощается после 3-й локации', () => {
  const s = newGame('nika', newMeta());
  assert.deepEqual(playEvents(s), ['hello']);
  completeLocation(s, 0, 'spare');
  assert.deepEqual(playEvents(s), ['after1']);
  completeLocation(s, 1, 'spare');
  assert.deepEqual(playEvents(s), ['after2']);
  completeLocation(s, 2, 'spare');
  assert.deepEqual(playEvents(s), ['farewell']);
  assert.equal(s.guide.present, false);
  assert.equal(s.guide.gone, 'farewell');
  completeLocation(s, 3, 'spare');
  assert.deepEqual(playEvents(s), []);
});

test('плохой путь: гид уходит сразу после развеянного Хранителя', () => {
  const s = newGame('nika', newMeta());
  playEvents(s);
  completeLocation(s, 0, 'erase');
  assert.equal(isBadRoute(s), true);
  assert.deepEqual(playEvents(s), ['leave_bad']);
  assert.equal(s.guide.gone, 'bad');
});

test('развеять после ухода гида — гид уже не возвращается', () => {
  const s = newGame('nika', newMeta());
  playEvents(s);
  for (let i = 0; i < 3; i++) { completeLocation(s, i, 'spare'); playEvents(s); }
  completeLocation(s, 3, 'erase');
  assert.deepEqual(playEvents(s), []);
  assert.equal(s.guide.gone, 'farewell');
});

test('открытие точек и концовки', () => {
  const meta = newMeta();
  const s = newGame('nika', meta);
  for (let i = 0; i < 9; i++) completeLocation(s, i, 'spare');
  assert.equal(s.unlocked, 8);
  assert.equal(finishRun(meta, s), 'good');
  assert.equal(meta.runsCompleted, 1);
});
