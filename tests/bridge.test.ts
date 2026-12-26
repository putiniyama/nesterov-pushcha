import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeLocation, newGame, newMeta, setFlag, isBadRoute } from '../src/state/GameState';
import { STOPS, opening, ending, restored, resolveBridgeFight } from '../src/data/bridge';
import { ARCH_CENTERS, archBounds, BANK, WATERLINE } from '../src/art/viaduct';
import { arch } from '../src/data/drawing';

function atBridge(letter: 'spare' | 'erase') {
  const s = newGame('nika', newMeta());
  completeLocation(s, 0, 'calm');
  completeLocation(s, 1, 'spare');
  completeLocation(s, 2, 'spare');
  completeLocation(s, 3, letter);
  s.current = 4;
  return s;
}

test('появление билета зависит от судьбы Письма', () => {
  assert.match(opening(atBridge('spare'))[0], /птицу/);
  assert.match(opening(atBridge('erase'))[0], /клочки/);
});

test('старые отметки моста сохраняют прогресс, Блёклые не открывают Краснолесье', () => {
  const s = atBridge('spare');
  setFlag(s, 'bridge_span0');
  setFlag(s, 'bridge_nut');
  resolveBridgeFight(s, 'nut', 'spare');
  assert.equal(s.memory, 3);
  assert.equal(restored(s), 1);
  setFlag(s, 'bridge_span1');
  resolveBridgeFight(s, 'horn', 'erase');
  assert.equal(s.emptiness, 1);
  assert.equal(s.unlocked, 4);
  assert.equal(s.items.includes('ticket'), false);
});

for (const result of ['spare', 'erase'] as const) {
  test('Хранитель моста — ' + result + ', один билет и переход в Краснолесье', () => {
    const s = atBridge('spare');
    STOPS.forEach((stop, i) => {
      setFlag(s, 'bridge_span' + i);
      resolveBridgeFight(s, stop.enemy, i === 2 ? result : 'spare');
    });
    resolveBridgeFight(s, 'rail', result);
    assert.equal(restored(s), 3);
    assert.equal(s.completed[4], result);
    assert.equal(s.unlocked, 5);
    assert.equal(isBadRoute(s), result === 'erase');
    assert.equal(s.items.filter(i => i === 'ticket').length, 1);
    assert.match(ending(result === 'spare')[1], /Землемера/);
  });
}

test('Билет выдаётся только после трёх арок и встреч по порядку',()=>{
  const s = atBridge('erase');
  resolveBridgeFight(s,'nut','erase');
  setFlag(s,'bridge_span2');
  resolveBridgeFight(s,'rail','spare');
  assert.equal(s.items.includes('ticket'),false);
  assert.equal(s.completed[4],null);
  assert.equal(s.emptiness,1);
});

test('У моста пять пролётов, карандаш обводит только три средних до самой воды', () => {
  assert.equal(ARCH_CENTERS.length,5);
  assert.equal(STOPS.length,ARCH_CENTERS.length-2);
  assert.ok(WATERLINE < BANK);
  for(const [i,x] of ARCH_CENTERS.entries()){
    const {left,right}=archBounds(i);
    if(i) assert.ok(Math.abs(archBounds(i-1).right-left)<1e-6);
    const points=arch(x);
    assert.ok(points.every(([a,b])=>a>left && a<right && b<=WATERLINE));
    assert.equal(points[0][1],WATERLINE);
    assert.equal(points.at(-1)![1],WATERLINE);
  }
});
