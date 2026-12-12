import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attackCycle } from '../src/data/attackCycle';
import { ENEMIES } from '../src/data/battles';

test('каждый враг использует все приёмы за цикл, без повтора на стыке', () => {
  for (const enemy of Object.values(ENEMIES)) {
    const original = [...enemy.attacks];
    for (const last of original) {
      const deck = attackCycle(enemy.attacks, last, ids => ids.reverse());
      assert.deepEqual([...deck].sort(), [...original].sort());
      if (original.length > 1) assert.notEqual(deck[0], last);
      assert.deepEqual(enemy.attacks, original);
    }
  }
});
