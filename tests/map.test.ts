import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composeMap, MAP_H, MAP_W } from '../src/art/map';
import { LOCATIONS } from '../src/data/locations';
import { chapterStatus } from '../src/data/route';
import { completeLocation, completedCount, newGame, newMeta, type SaveData } from '../src/state/GameState';

// Однотонная подложка позволяет отличить исходный пиксель от затуманенного без DOM.
function render(completed: SaveData['completed']) {
  const data = new Uint8ClampedArray(MAP_W * MAP_H * 4).fill(255);
  const dst = {
    clearRect() {}, drawImage() {},
    getImageData: () => ({ data }), putImageData() {},
  } as unknown as CanvasRenderingContext2D;
  composeMap(dst, {} as HTMLCanvasElement, completed);
  return data;
}

test('Мирная и силовая победы одинаково открывают карту во всех девяти главах', () => {
  const spare = newGame('nika',newMeta()), erase = newGame('nika',newMeta());
  for (const {id,x,y} of LOCATIONS) {
    const center = (y * MAP_W + x) * 4;
    assert.notEqual(render(erase.completed)[center], 255);
    completeLocation(spare,id,id ? 'spare' : 'calm');
    completeLocation(erase,id,id ? 'erase' : 'calm');
    const map = render(erase.completed);
    assert.equal(map[center], 255);
    assert.deepEqual(map, render(spare.completed));
    assert.equal(chapterStatus(erase,id).status, 'Цвет вернулся');
    assert.equal(completedCount(erase), id+1);
  }
  assert.ok(render(erase.completed).every(value => value === 255));
  assert.equal(erase.erasedKeepers, 8);
  assert.equal(spare.erasedKeepers, 0);
});
