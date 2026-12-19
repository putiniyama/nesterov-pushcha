import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOCATIONS } from '../src/data/locations';
import { ENEMIES } from '../src/data/battles';
import { ITEMS } from '../src/data/items';
import { START_ITEMS } from '../src/state/GameState';
import { EPILOGUE_SLIDES } from '../src/data/story';

test('все 9 локаций имеют уникальные id, координаты в пределах 320x180 и свою сцену', () => {
  assert.equal(LOCATIONS.length, 9);
  assert.equal(EPILOGUE_SLIDES.length, 9);
  LOCATIONS.forEach((loc, i) => {
    assert.equal(loc.id, i, `локация ${loc.name} имеет неверный id`);
    assert.ok(loc.x >= 0 && loc.x <= 320, `x вне границ у ${loc.name}`);
    assert.ok(loc.y >= 0 && loc.y <= 180, `y вне границ у ${loc.name}`);
    assert.ok(loc.scene && loc.scene.length > 0, `нет сцены у ${loc.name}`);
  });
});

test('данные всех врагов согласованы: Осмотреть, АТК/ЗАЩ, атаки, босс-музыка и достижимая пощада', () => {
  for (const [key, e] of Object.entries(ENEMIES)) {
    assert.equal(e.id, key);
    assert.ok(e.acts.some((a) => a.check), `у ${key} нет действия Осмотреть`);
    assert.ok(e.check.includes(`АТК ${e.atk}`), `у ${key} в check неверный АТК (ожидалось ${e.atk}): ${e.check}`);
    assert.ok(e.check.includes(`ЗАЩ ${e.def}`), `у ${key} в check неверный ЗАЩ (ожидалось ${e.def}): ${e.check}`);
    assert.ok(e.attacks.length > 0, `у ${key} пустой список атак`);
    if (e.keeper && e.id !== 'scarecrow') {
      assert.equal(e.music, 'boss', `у Хранителя ${key} должна быть музыка boss`);
    }
    const soloActs = e.acts.filter((a) => a.who === 'nika' && !a.need && !a.check);
    assert.ok(soloActs.length > 0, `у ${key} нет доступных действий Ники`);
    const maxOnce = soloActs.reduce((sum, a) => sum + a.mercy, 0);
    const hasRepeat = soloActs.some((a) => a.repeatMercy > 0);
    assert.ok(maxOnce >= 100 || hasRepeat, `у ${key} невозможно набрать 100% пощады в одиночку`);
  }
});

test('все стартовые предметы существуют в каталоге ITEMS', () => {
  for (const id of START_ITEMS) {
    assert.ok(ITEMS[id], `стартовый предмет ${id} отсутствует в ITEMS`);
  }
});
