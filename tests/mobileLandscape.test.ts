import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapRotatedPointer, mapDpadDelta, dpadDirections, attachPhaserLandscape } from '../src/ui/mobileLandscape';

test('mapRotatedPointer точно переводит все углы и центр холста при повороте 90° по часовой', () => {
  // Экран портретный 390×844, повёрнутый холст 16:9 занимает по центру [0..390] × [75..768]
  const rect = { left: 0, top: 75, width: 390, height: 693 };
  const W = 1672, H = 941;

  // Верх-лево игры → визуальный верх-право экрана (390, 75)
  assert.deepEqual(mapRotatedPointer(390, 75, rect, W, H), { x: 0, y: 0 });
  // Верх-право игры → визуальный низ-право экрана (390, 768)
  assert.deepEqual(mapRotatedPointer(390, 768, rect, W, H), { x: W, y: 0 });
  // Низ-лево игры → визуальный верх-лево экрана (0, 75)
  assert.deepEqual(mapRotatedPointer(0, 75, rect, W, H), { x: 0, y: H });
  // Низ-право игры → визуальный низ-лево экрана (0, 768)
  assert.deepEqual(mapRotatedPointer(0, 768, rect, W, H), { x: W, y: H });
  // Центр → центр
  const mid = mapRotatedPointer(195, 75 + 693 / 2, rect, W, H);
  assert.ok(Math.abs(mid.x - W / 2) < 0.01);
  assert.ok(Math.abs(mid.y - H / 2) < 0.01);
});

test('mapDpadDelta и dpadDirections корректно распознают все 8 направлений с поворотом и без', () => {
  const rect = { left: 100, top: 200, width: 120, height: 120 }; // центр (160, 260), радиус 60
  const r = 60;

  // Без поворота (обычный ландшафт)
  assert.deepEqual(dpadDirections(0, 0, r), []);
  assert.deepEqual(dpadDirections(40, 0, r), ['ArrowRight']);
  assert.deepEqual(dpadDirections(-40, 0, r), ['ArrowLeft']);
  assert.deepEqual(dpadDirections(0, -40, r), ['ArrowUp']);
  assert.deepEqual(dpadDirections(0, 40, r), ['ArrowDown']);
  assert.deepEqual(dpadDirections(35, -35, r), ['ArrowRight', 'ArrowUp']);
  assert.deepEqual(dpadDirections(-35, 35, r), ['ArrowLeft', 'ArrowDown']);

  // С поворотом 90° CW:
  // экранный +X (вправо по телефону) = игровой UP (-dy)
  const up = mapDpadDelta(200, 260, rect, true);
  assert.deepEqual(dpadDirections(up.dx, up.dy, r), ['ArrowUp']);
  // экранный -X (влево по телефону) = игровой DOWN (+dy)
  const down = mapDpadDelta(120, 260, rect, true);
  assert.deepEqual(dpadDirections(down.dx, down.dy, r), ['ArrowDown']);
  // экранный +Y (вниз по телефону) = игровой RIGHT (+dx)
  const right = mapDpadDelta(160, 300, rect, true);
  assert.deepEqual(dpadDirections(right.dx, right.dy, r), ['ArrowRight']);
  // экранный -Y (вверх по телефону) = игровой LEFT (-dx)
  const left = mapDpadDelta(160, 220, rect, true);
  assert.deepEqual(dpadDirections(left.dx, left.dy, r), ['ArrowLeft']);
  // диагональ: вверх-вправо в игре = экранный (+X, +Y)
  const upRight = mapDpadDelta(195, 295, rect, true);
  assert.deepEqual(dpadDirections(upRight.dx, upRight.dy, r), ['ArrowRight', 'ArrowUp']);
});

test('attachPhaserLandscape корректно центрирует и пересчитывает касания при повороте 90°', () => {
  const prevDoc = (globalThis as Record<string, unknown>).document;
  const prevWin = (globalThis as Record<string, unknown>).window;
  const prevRaf = (globalThis as Record<string, unknown>).requestAnimationFrame;

  const classes = new Set<string>(['mobile-mode', 'mobile-portrait']);
  const props = new Map<string, string>();
  const fakeShell = {
    classList: {
      contains: (c: string) => classes.has(c),
      toggle: (c: string, force?: boolean) => {
        const next = force ?? !classes.has(c);
        if (next) classes.add(c);
        else classes.delete(c);
        return next;
      },
    },
    style: {
      setProperty: (k: string, v: string) => props.set(k, v),
    },
  };

  (globalThis as Record<string, unknown>).document = {
    getElementById: (id: string) => (id === 'game-shell' ? fakeShell : null),
  };
  (globalThis as Record<string, unknown>).window = {
    innerWidth: 390,
    innerHeight: 844,
    scrollX: 0,
    scrollY: 0,
    matchMedia: (q: string) => ({ matches: q.includes('coarse') }),
  };
  (globalThis as Record<string, unknown>).requestAnimationFrame = () => 0;

  try {
    const canvasStyle = { marginLeft: '', marginTop: '' };
    const parentSize = {
      width: 390,
      height: 844,
      setSize(w: number, h: number) {
        this.width = w;
        this.height = h;
      },
    };
    const fakeScale = {
      width: 1672,
      height: 941,
      parent: { clientWidth: 844, clientHeight: 390 },
      parentSize,
      displaySize: {
        width: 693, height: 390, aspectMode: 3,
        setAspectMode(mode: number) {this.aspectMode=mode; return this;},
      },
      getParentBounds: () => false,
      updateCenter: () => {
        canvasStyle.marginLeft = 'BROKEN';
        canvasStyle.marginTop = 'BROKEN';
      },
      refresh() {
        this.getParentBounds();
        if(this.displaySize.aspectMode===0) {
          this.displaySize.width=parentSize.width;
          this.displaySize.height=parentSize.height;
        }
        this.updateCenter();
      },
    };
    const fakeInput = {
      transformPointer: () => {},
    };
    const fakeGame = {
      canvas: {
        get offsetWidth() {return fakeScale.displaySize.width;},
        offsetHeight: 390,
        style: canvasStyle,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }),
      },
      scale: fakeScale,
      input: fakeInput,
      events: { once: () => {} },
    };

    attachPhaserLandscape(fakeGame as never);

    // Холст занимает всю поверхность после поворота, без отступов.
    assert.equal(fakeScale.displaySize.width,844);
    assert.equal(parentSize.width, 844);
    assert.equal(parentSize.height, 390);
    assert.equal(canvasStyle.marginLeft, '0px');
    assert.equal(canvasStyle.marginTop, '0px');

    // Касание в визуальный верх-право экрана (390, 0) должно попасть в (0, 0) игры
    const pointer = { position: { x: -1, y: -1 }, prevPosition: { x: 0, y: 0 }, smoothFactor: 0 };
    (fakeInput.transformPointer as (p: typeof pointer, x: number, y: number, m: boolean) => void)(pointer, 390, 0, false);
    assert.deepEqual(pointer.position, { x: 0, y: 0 });
  } finally {
    if (prevDoc === undefined) delete (globalThis as Record<string, unknown>).document;
    else (globalThis as Record<string, unknown>).document = prevDoc;
    if (prevWin === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = prevWin;
    if (prevRaf === undefined) delete (globalThis as Record<string, unknown>).requestAnimationFrame;
    else (globalThis as Record<string, unknown>).requestAnimationFrame = prevRaf;
  }
});
