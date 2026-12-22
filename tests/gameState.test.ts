import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newGame, newMeta, completeLocation, completeEncounter, growPower, GUIDE_RETURNS_AFTER, nextGuideEvent, applyGuideEvent, isBadRoute, finishRun,
} from '../src/state/GameState';

function playEvents(s: ReturnType<typeof newGame>) {
  const shown: string[] = [];
  for (let e = nextGuideEvent(s); e; e = nextGuideEvent(s)) { shown.push(e); applyGuideEvent(s, e); }
  return shown;
}

test('гид есть в первом прохождении и пропускает следующее', () => {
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
  completeLocation(s, 0, 'calm');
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

test('плохой путь: гид уходит сразу после развеянной тени', () => {
  const s = newGame('nika', newMeta());
  playEvents(s);
  completeLocation(s, 0, 'calm');
  completeLocation(s, 1, 'erase');
  assert.equal(isBadRoute(s), true);
  assert.deepEqual(playEvents(s), ['leave_bad']);
  assert.equal(s.guide.gone, 'bad');
});

test('развеять после ухода гида — гид уже не возвращается', () => {
  const s = newGame('nika', newMeta());
  playEvents(s);
  for (let i = 0; i < 3; i++) { completeLocation(s, i, i ? 'spare' : 'calm'); playEvents(s); }
  completeLocation(s, 3, 'erase');
  assert.deepEqual(playEvents(s), []);
  assert.equal(s.guide.gone, 'farewell');
});

test('открытие точек и концовки', () => {
  const meta = newMeta();
  const s = newGame('nika', meta);
  for (let i = 0; i < 9; i++) completeLocation(s, i, i ? 'spare' : 'calm');
  assert.equal(s.unlocked, 8);
  assert.equal(finishRun(meta, s), 'good');
  assert.equal(meta.runsCompleted, 1);
});

test('Блёклые: двигают Память и Пустоту, но не открывают карту', () => {
  const s = newGame('nika', newMeta());
  completeEncounter(s, 'spare');
  completeEncounter(s, 'erase');
  assert.equal(s.memory, 1);
  assert.equal(s.emptiness, 1);
  assert.equal(s.unlocked, 0);
});

test('башня: двое Блёклых и Хранитель пощажены — путь добрый', () => {
  const s = newGame('nika', newMeta());
  completeLocation(s, 0, 'calm');
  completeEncounter(s, 'spare');
  completeEncounter(s, 'spare');
  completeLocation(s, 1, 'spare');
  assert.equal(isBadRoute(s), false);
});

test('башня: развеян один Блёклый из трёх встреч — уже плохой путь (порог 30%)', () => {
  const s = newGame('nika', newMeta());
  completeLocation(s, 0, 'calm');
  completeEncounter(s, 'erase');
  assert.equal(isBadRoute(s), false); // пока встреч меньше трёх
  completeEncounter(s, 'spare');
  completeLocation(s, 1, 'spare');
  assert.equal(isBadRoute(s), true);
});

test('исход боя с Флюгером определяет уход после двух развеянных Блёклых', () => {
  for (const result of ['spare', 'erase'] as const) {
    const s = newGame('nika', newMeta());
    completeLocation(s, 0, 'calm');
    completeEncounter(s, 'erase');
    completeEncounter(s, 'erase');
    completeLocation(s, 1, result);
    playEvents(s);
    assert.equal(s.guide.present, result === 'spare');
  }
});

test('Тимофей возвращается после пяти новых игр без него', () => {
  const meta = newMeta();
  meta.runsCompleted = 1;
  const guided: boolean[] = [];
  for (let i = 0; i < GUIDE_RETURNS_AFTER * 2 + 2; i++) guided.push(newGame('nika', meta).guide.present);
  assert.deepEqual(guided, [false, false, false, false, false, true, false, false, false, false, false, true]);
});

test('пока игра не пройдена, гид есть в каждой новой игре', () => {
  const meta = newMeta();
  for (let i = 0; i < 7; i++) assert.equal(newGame('nika', meta).guide.present, true);
});

test('сила Ники растёт на 1–2% за развеянного врага', () => {
  const s = newGame('nika', newMeta());
  assert.equal(s.power, 0);
  assert.equal(growPower(s, () => 0.1), 1);
  assert.equal(growPower(s, () => 0.9), 2);
  assert.equal(s.power, 3);
});

test('Нельзя перепрыгнуть главу, зачесть бой на Опушке или получить награду дважды',()=>{
  const s = newGame('nika',newMeta());
  const start = structuredClone(s);
  for(const i of [-1, 0, 1, 3, 8, 9]) completeLocation(s,i,'erase');
  assert.deepEqual(s,start);
  completeLocation(s,0,'calm');
  completeLocation(s,1,'calm');
  assert.equal(s.unlocked,1);
  completeLocation(s,1,'spare');
  const saved = structuredClone(s);
  completeLocation(s,1,'erase');
  assert.deepEqual(s,saved);
});
