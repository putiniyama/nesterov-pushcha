import { P } from './palette';
import { moonWash, windowGlow } from './nightLight';
import { PixelGrid, makeCanvas, px, fill, disc, hash } from './pixels';
import { seg } from './battle';
import type { Face } from './enemies';

// Локация 3 «Ясная Поляна»: конюшня, загон с выцветшим табуном, яблоня, поилка
// и холм, на котором стоит вожак — Серый жеребец.
// Мир больше экрана в обе стороны: камера едет за Никой.

export const PY_W = 640;
export const PY_H = 300;

/** [x, y, ширина, высота] */
export type Rect = [number, number, number, number];

/** Где что стоит. Координаты — «ноги» объекта (низ по центру). */
export const PY = {
  start: { x: 22, y: 186 },
  gadfly: { x: 214, y: 264 },
  saddle: { x: 206, y: 100 },
  stallion: { x: 588, y: 160 },
  apple: { x: 114, y: 250 },
  trough: { x: 196, y: 214 },
  door: { x: 99, y: 92 },
  plate: { x: 132, y: 92 },
  hay: { x: 572, y: 262 },
};

/** Где можно ходить: вся поляна, кроме кромки леса сверху и кустов снизу. */
export const FLOOR: Rect = [0, 58, PY_W, 236];

/** Загон: внутри табун. Калитка — в левой стенке. */
export const PADDOCK = { x: 250, y: 112, w: 220, h: 120, gateTop: 152, gateBot: 192 };

/** Четыре коня и масть, которую им надо вернуть (по порядку: рыжий, гнедой, вороной, серый в яблоках). */
export const HORSES = [
  { x: 300, y: 152 },
  { x: 404, y: 144 },
  { x: 334, y: 210 },
  { x: 428, y: 204 },
];

/** Цветные следы копыт: по одному на каждую масть. */
export const TRACES = [
  { x: 44, y: 132 },
  { x: 152, y: 284 },
  { x: 372, y: 272 },
  { x: 528, y: 76 },
];

export interface PProp { key: string; x: number; y: number; solid?: [number, number] }

export const PY_PROPS: PProp[] = [
  { key: 'py_appletree', x: 98, y: 244, solid: [8, 5] },
  { key: 'py_trough', x: PY.trough.x, y: PY.trough.y, solid: [22, 4] },
  { key: 'py_rail', x: PY.saddle.x, y: PY.saddle.y + 2, solid: [30, 3] },
  { key: 'py_hay', x: PY.hay.x, y: PY.hay.y, solid: [26, 5] },
  { key: 'op_sign', x: 40, y: 208, solid: [4, 3] },
  { key: 'op_tree', x: 300, y: 62, solid: [8, 5] },
  { key: 'op_pine', x: 476, y: 62, solid: [6, 4] },
  { key: 'op_tree', x: 624, y: 64, solid: [8, 5] },
  { key: 'op_bush', x: 262, y: 298 },
  { key: 'op_bush', x: 486, y: 298 },
  { key: 'op_bush', x: 612, y: 296 },
  { key: 'op_stump', x: 470, y: 270, solid: [8, 3] },
  { key: 'op_rock', x: 30, y: 274, solid: [8, 3] },
];

/** Куда нельзя зайти: конюшня и изгородь загона (кроме калитки). */
export function pyWalls(): Rect[] {
  const { x, y, w, h, gateTop, gateBot } = PADDOCK;
  return [
    [24, 58, 152, 34], // конюшня
    [x, y - 4, w, 4], // верх изгороди
    [x, y + h - 4, w, 4], // низ
    [x + w - 4, y - 4, 4, h], // правая стенка
    [x, y - 4, 4, gateTop - y + 4], // левая — над калиткой
    [x, gateBot, 4, y + h - gateBot], // левая — под калиткой
  ];
}

/** Что можно осмотреть ПРОБЕЛОМ (тексты — в data/polyana.ts). */
export const PY_LOOKS: { key: string; x: number; y: number; r: number }[] = [
  { key: 'door', x: PY.door.x, y: PY.door.y, r: 16 },
  { key: 'trough', x: PY.trough.x, y: PY.trough.y, r: 18 },
  { key: 'sign', x: 40, y: 206, r: 12 },
  { key: 'hay', x: PY.hay.x, y: PY.hay.y, r: 20 },
  { key: 'apple', x: 98, y: 242, r: 14 },
  { key: 'forest', x: 380, y: 62, r: 40 },
];

// ---------- кони ----------

export interface Coat { body: string; shade: string; mane: string; legs: string; spots?: string; blaze?: string; line: string }

/** Масти по порядку следов: рыжий, гнедой, вороной, серый в яблоках. */
export const COATS: Coat[] = [
  { body: P.hair, shade: P.hairDark, mane: P.hairLight, legs: P.hair, line: P.outline },
  { body: P.bag, shade: P.bagDark, mane: P.storkBlack, legs: P.storkBlack, blaze: P.white, line: P.outline },
  { body: P.ink3, shade: P.ink2, mane: P.ink, legs: P.ink2, line: P.outline },
  { body: P.fogLight, shade: P.fog, mane: P.white, legs: P.fog, spots: P.white, line: P.outline },
];
export const COAT_NAMES = ['рыжий', 'гнедой', 'вороной', 'серый в яблоках'];
/** Цвет следа на траве (и масти в тексте). */
export const TRACE_COLORS = [P.hair, P.bag, P.ink3, P.fogLight];

export const SKETCH: Coat = { body: P.paper, shade: P.paperDark, mane: P.pencil, legs: P.paper, line: P.pencil };
/** Вожак до пощады: серый, выцветший. */
export const STALLION_GREY: Coat = { body: P.fog, shade: P.pencil, mane: P.fogLight, legs: P.pencil, line: P.ink3 };
/** Вожак, вспомнивший имя: золотистый, со звёздочкой. */
export const STALLION_GOLD: Coat = { body: P.coatShade, shade: P.goldDark, mane: P.woodDark, legs: P.woodDark, blaze: P.white, line: P.outline };

/**
 * Конь в профиль, смотрит влево. k — масштаб (1 — на поляне, 1.8 — вожак в бою).
 * Рисуем фигурами в «единицах» маленького коня и умножаем на k.
 */
function drawHorse(g: PixelGrid, k: number, c: Coat, face: Face | null, ox = 0, oy = 0): void {
  const X = (v: number) => Math.round(ox + v * k), Y = (v: number) => Math.round(oy + v * k);
  const t = (v: number) => Math.max(1, Math.round(v * k));
  // хвост
  seg(g, X(29), Y(10), X(31), Y(16), c.mane, t(2));
  seg(g, X(31), Y(16), X(30), Y(21), c.mane, t(2));
  // ноги (дальние темнее)
  for (const [lx, far] of [[13, true], [26, true], [10, false], [23, false]] as const) {
    g.rect(X(lx), Y(16), t(2), Y(25) - Y(16), far ? c.shade : c.legs);
    g.rect(X(lx), Y(25), t(2), t(1), P.ink2); // копыто
  }
  // туловище
  const cx = 19 * k + ox, cy = 13 * k + oy, rx = 10 * k, ry = 5.2 * k;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      let col = dy > 0.45 ? c.shade : c.body;
      if (c.spots && dy < 0.45 && hash(x >> 1, y >> 1, 81) > 0.72) col = c.spots;
      g.set(x, y, col);
    }
  // шея
  for (let i = 0; i <= 10; i++) {
    const s = i / 10;
    const x0 = X(11 - s * 4), x1 = X(16 - s * 6), y = Y(12 - s * 8);
    for (let x = x0; x <= x1; x++) g.rect(x, y, 1, t(1), c.body);
  }
  // голова и морда
  g.rect(X(3), Y(2), X(10) - X(3), Y(6) - Y(2), c.body);
  g.rect(X(1), Y(4), X(5) - X(1), Y(8) - Y(4), c.body);
  g.rect(X(1), Y(7), X(5) - X(1), t(1), c.shade);
  g.set(X(2), Y(5), c.shade); // ноздря
  if (c.blaze) seg(g, X(4), Y(2), X(2), Y(5), c.blaze, t(1));
  // уши
  g.rect(X(8), Y(0), t(1), Y(2) - Y(0), c.body);
  g.rect(X(9), Y(0.5), t(1), Y(2) - Y(0.5), c.shade);
  // грива
  seg(g, X(9), Y(1), X(15), Y(9), c.mane, t(1.6));
  // глаз
  const ex = X(5.5), ey = Y(3.2);
  if (!face || face === 'idle') {
    g.rect(ex, ey, t(1), t(1), P.ink);
    if (face === 'idle') { g.set(ex - 1, ey - 1, P.ink); g.set(ex + t(1), ey - 1, P.ink); } // нахмурился
  } else if (face === 'happy') {
    g.set(ex - 1, ey + 1, P.ink).set(ex, ey, P.ink).set(ex + 1, ey, P.ink).set(ex + 2, ey + 1, P.ink);
  } else {
    g.set(ex - 1, ey - 1, P.ink).set(ex + 1, ey - 1, P.ink).set(ex, ey, P.ink).set(ex - 1, ey + 1, P.ink).set(ex + 1, ey + 1, P.ink);
  }
}

export const HORSE_W = 34;
export const HORSE_H = 28;

/** Конь табуна: набросок карандашом или в своей масти. */
export function horseGrid(coat: Coat): PixelGrid {
  const g = new PixelGrid(HORSE_W, HORSE_H);
  drawHorse(g, 1, coat, null, 1, 1);
  g.outline(coat.line);
  if (coat === SKETCH) for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.get(x, y) === P.pencil && hash(x, y, 82) < 0.12) g.set(x, y, null);
  return g;
}

export const STALLION_W = 62;
export const STALLION_H = 52;

/** Вожак: крупнее, с развевающейся гривой. */
export function stallionGrid(face: Face, coat: Coat = STALLION_GREY): PixelGrid {
  const g = new PixelGrid(STALLION_W, STALLION_H);
  drawHorse(g, 1.8, coat, face, 2, 3);
  // пряди гривы на ветру
  for (const [x, y] of [[20, 6], [23, 10], [26, 14]]) seg(g, x, y, x + 5, y - 2, coat.mane, 1);
  for (const [x, y] of [[21, 6], [24, 10], [27, 14]]) seg(g, x, y, x + 3, y - 1, coat.shade, 1);
  if (face === 'hurt') g.set(30, 20, null).set(31, 21, null).set(40, 18, coat.shade);
  return g.outline(coat.line);
}

// ---------- Блёклые ----------

export const GADFLY_W = 26;
export const GADFLY_H = 22;

/** Овод-клякса: чернильное пятно с крылышками и большими глазами. */
export function gadflyGrid(face: Face): PixelGrid {
  const g = new PixelGrid(GADFLY_W, GADFLY_H);
  // крылья
  for (const [cx, cy] of [[8, 5], [18, 5]])
    for (let y = -4; y <= 3; y++) for (let x = -4; x <= 4; x++) if ((x * x) / 16 + (y * y) / 12 <= 1) g.set(cx + x, cy + y, hash(x, y, cx) > 0.7 ? P.white : P.fogLight);
  // клякса
  for (let y = -6; y <= 6; y++)
    for (let x = -8; x <= 8; x++) {
      const r = 6.5 + Math.sin(Math.atan2(y, x) * 5) * 1.2;
      if (x * x + y * y <= r * r) g.set(13 + x, 13 + y, P.ink2);
    }
  for (const [x, y] of [[4, 18], [21, 19], [11, 20], [17, 21]]) g.rect(x, y, 2, 2, P.ink2); // капли
  g.rect(9, 9, 3, 1, P.ink3).set(8, 10, P.ink3);
  // глаза
  for (const ex of [9, 15]) {
    g.rect(ex, 11, 4, 4, P.white);
    if (face === 'idle') g.rect(ex + 1, 12, 2, 2, P.ink);
    else if (face === 'happy') { g.rect(ex, 11, 4, 4, P.ink2); g.set(ex, 13, P.white).set(ex + 1, 12, P.white).set(ex + 2, 12, P.white).set(ex + 3, 13, P.white); }
    else { g.set(ex, 11, P.ink).set(ex + 3, 11, P.ink).set(ex + 1, 12, P.ink).set(ex + 2, 13, P.ink).set(ex, 14, P.ink).set(ex + 3, 14, P.ink); }
  }
  g.rect(12, 16, 2, 1, face === 'happy' ? P.blush : P.ink3); // хоботок
  return g.outline(P.paper);
}

export const SADDLE_W = 32;
export const SADDLE_H = 26;

/** Пустое седло: выцветшая кожа, стремя висит, на передней луке — глаза. */
export function saddleGrid(face: Face): PixelGrid {
  const g = new PixelGrid(SADDLE_W, SADDLE_H);
  // сиденье — изогнутое
  for (let x = 2; x < 30; x++) {
    const dip = Math.round(Math.sin(((x - 2) / 27) * Math.PI) * 4);
    const top = 3 + dip;
    g.rect(x, top, 1, 9 - dip, x > 22 ? P.pencil : P.fog);
    g.set(x, top, P.fogLight);
  }
  g.rect(1, 1, 5, 6, P.fog).rect(1, 1, 5, 1, P.fogLight); // передняя лука
  g.rect(26, 2, 5, 5, P.pencil); // задняя
  // попона
  g.rect(4, 12, 24, 5, P.paperDark);
  for (let x = 5; x < 27; x += 3) g.set(x, 16, P.pencil);
  // ремень и стремя
  g.rect(14, 12, 2, 7, P.ink3);
  g.rect(11, 19, 8, 1, P.metal).rect(11, 19, 1, 5, P.metal).rect(18, 19, 1, 5, P.metal).rect(11, 24, 8, 1, P.metalLight);
  // лицо на передней луке
  if (face === 'idle') { g.set(8, 6, P.ink).set(12, 6, P.ink); g.rect(9, 9, 3, 1, P.ink3); }
  else if (face === 'happy') { g.set(7, 7, P.ink).set(8, 6, P.ink).set(9, 7, P.ink).set(11, 7, P.ink).set(12, 6, P.ink).set(13, 7, P.ink); g.rect(9, 9, 3, 1, P.blush); }
  else { g.set(7, 5, P.ink).set(9, 7, P.ink).set(8, 6, P.ink).set(11, 5, P.ink).set(13, 7, P.ink).set(12, 6, P.ink); }
  return g.outline(P.ink3);
}

// ---------- предметы ----------

export function traceGrid(i: number): PixelGrid {
  const g = new PixelGrid(11, 9);
  const c = TRACE_COLORS[i];
  // подкова-след
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
    const dx = x - 3, dy = y - 3;
    const d = dx * dx + dy * dy;
    if (d <= 10 && d >= 3 && !(dy > 1 && Math.abs(dx) < 2)) g.set(2 + x, 1 + y, c);
  }
  if (i === 3) g.set(3, 3, P.white).set(7, 2, P.white);
  g.set(0, 7, c).set(10, 6, c).set(9, 0, c); // брызги краски
  return g.outline(i === 2 ? P.paper : P.outline);
}

export function appleTreeGrid(): PixelGrid {
  const g = new PixelGrid(40, 46);
  g.rect(18, 26, 5, 20, P.wood).rect(21, 26, 2, 20, P.woodDark);
  g.rect(15, 44, 11, 2, P.woodDark);
  seg(g, 20, 30, 12, 22, P.wood, 2);
  for (const [cx, cy, r] of [[20, 15, 13], [10, 20, 8], [30, 20, 8], [20, 7, 8]] as const)
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        if (x * x + y * y > r * r + r * 0.6) continue;
        const h = hash(cx + x, cy + y, 83);
        // листва выцвела: только местами зелёная
        let col: string = h > 0.55 ? P.fog : P.fogLight;
        if (y > r * 0.35) col = P.pencil;
        if (hash(cx + x, cy + y, 84) > 0.9) col = P.grass2;
        g.set(cx + x, cy + y, col);
      }
  for (const [x, y] of [[13, 14], [27, 11], [22, 22], [9, 22]]) g.rect(x, y, 2, 2, P.paperDark); // серые яблоки
  return g.outline(P.ink3);
}

export function appleGrid(): PixelGrid {
  const g = new PixelGrid(7, 7);
  g.rect(1, 2, 5, 4, P.red).rect(2, 1, 3, 6, P.red);
  g.set(2, 2, P.flowerPink).set(5, 5, P.redDark).set(4, 6, P.redDark);
  g.set(3, 0, P.woodDark).set(4, 0, P.grass);
  return g.outline();
}

export function troughGrid(): PixelGrid {
  const g = new PixelGrid(26, 10);
  g.rect(1, 2, 24, 6, P.wood).rect(1, 6, 24, 2, P.woodDark);
  g.rect(3, 2, 20, 2, P.fog).set(8, 2, P.fogLight).set(16, 3, P.fogLight); // вода серая
  g.rect(2, 8, 2, 2, P.woodDark).rect(22, 8, 2, 2, P.woodDark);
  return g.outline();
}

export function railGrid(): PixelGrid {
  const g = new PixelGrid(34, 14);
  g.rect(2, 2, 2, 12, P.woodDark).rect(30, 2, 2, 12, P.woodDark);
  g.rect(0, 3, 34, 2, P.wood).rect(0, 5, 34, 1, P.woodDark);
  g.set(9, 6, P.fog).set(9, 7, P.fog).set(10, 8, P.fog); // обрывок повода
  return g.outline();
}

export function hayGrid(): PixelGrid {
  const g = new PixelGrid(32, 22);
  for (let y = 0; y < 20; y++) {
    const half = Math.round(5 + Math.sqrt(y / 19) * 10);
    for (let x = -half; x <= half; x++) g.set(16 + x, 2 + y, (x * 3 + y * 5) % 7 === 0 ? P.strawDark : (x + y) % 5 === 0 ? P.strawLight : P.straw);
  }
  seg(g, 9, 4, 6, 0, P.straw);
  seg(g, 20, 3, 23, 0, P.strawDark);
  return g.outline();
}

/** Горизонтальный пролёт изгороди (отдельная картинка — чтобы Ника могла стоять за ней). */
export function fenceCanvas(w: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w, 14);
  for (let x = 0; x < w; x += 12) { fill(ctx, x, 0, 3, 14, P.woodDark); fill(ctx, x, 0, 2, 13, P.wood); }
  fill(ctx, 0, 3, w, 2, P.wood); fill(ctx, 0, 5, w, 1, P.woodDark);
  fill(ctx, 0, 8, w, 2, P.wood); fill(ctx, 0, 10, w, 1, P.woodDark);
  fill(ctx, w - 3, 0, 3, 14, P.woodDark);
  return c;
}

// ---------- фон ----------

export function drawPolyana(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(PY_W, PY_H);

  // трава: выцветшая, ближе к холму и лесу — серее
  for (let y = 0; y < PY_H; y++)
    for (let x = 0; x < PY_W; x++) {
      const h = hash(x, y, 85);
      let col: string = h > 0.85 ? P.meadow2 : h < 0.12 ? P.meadowDark : P.meadow;
      // туман съел часть цвета — пятнами, а не ровной рябью
      const patch = hash(x >> 4, y >> 4, 86);
      if (hash(x, y, 99) < patch * patch * 0.55) col = h > 0.5 ? P.fogLight : P.fog;
      px(ctx, x, y, col);
    }
  for (let i = 0; i < 700; i++) {
    const x = Math.floor(hash(i, 3, 87) * PY_W), y = 60 + Math.floor(hash(i, 4, 87) * 236);
    px(ctx, x, y, P.grass3); px(ctx, x + 2, y, P.grass3); px(ctx, x + 1, y - 1, P.grass2);
  }

  // холм вожака
  for (let y = -40; y <= 40; y++)
    for (let x = -70; x <= 70; x++) {
      const d = (x * x) / 4900 + (y * y) / 1600;
      if (d > 1) continue;
      const X = 588 + x, Y = 164 + y;
      px(ctx, X, Y, d > 0.9 ? P.meadowDark : hash(X, Y, 88) > 0.8 ? P.fogLight : P.meadow2);
    }

  // выбитая копытами земля в загоне
  const pd = PADDOCK;
  for (let y = pd.y; y < pd.y + pd.h; y++)
    for (let x = pd.x; x < pd.x + pd.w; x++) {
      const h = hash(x, y, 89);
      if (h < 0.45) px(ctx, x, y, h < 0.1 ? P.dirtDark : P.dirt);
    }
  // тропинка от входа к калитке и к конюшне
  for (let x = 0; x < pd.x; x++) {
    const cy = 186 - Math.max(0, x - 160) * 0.1;
    for (let y = Math.round(cy - 5); y <= Math.round(cy + 5); y++) if (hash(x, y, 90) > 0.2) px(ctx, x, y, y === Math.round(cy - 5) ? P.dirtDark : P.dirt);
  }
  for (let y = 92; y < 182; y++) for (let x = 92; x < 106; x++) if (hash(x, y, 91) > 0.25) px(ctx, x, y, P.dirt);

  // левая и правая стенки загона — сразу на фоне (горизонтальные — отдельными картинками)
  for (const vx of [pd.x, pd.x + pd.w - 4])
    for (let y = pd.y - 4; y < pd.y + pd.h; y++) {
      if (vx === pd.x && y > pd.gateTop && y < pd.gateBot) continue;
      fill(ctx, vx, y, 3, 1, (y - pd.y) % 12 < 3 ? P.woodDark : P.wood);
      px(ctx, vx + 3, y, P.meadowDark);
    }
  // открытая калитка
  for (let i = 0; i < 18; i++) { fill(ctx, pd.x - i, pd.gateTop + 2 + Math.round(i * 0.3), 1, 3, P.wood); px(ctx, pd.x - i, pd.gateTop + 8 + Math.round(i * 0.3), P.woodDark); }

  // цветы — серые, кроме редких
  for (let i = 0; i < 160; i++) {
    const x = Math.floor(hash(i, 7, 92) * PY_W), y = 64 + Math.floor(hash(i, 8, 92) * 226);
    if (x > pd.x - 6 && x < pd.x + pd.w + 6 && y > pd.y - 8 && y < pd.y + pd.h + 6) continue;
    const a = hash(i, 9, 92) > 0.85 ? P.flowerPink : P.paperDark;
    px(ctx, x, y + 1, P.grass3); px(ctx, x, y, P.fog);
    px(ctx, x - 1, y, a); px(ctx, x + 1, y, a); px(ctx, x, y - 1, a);
  }

  // кромка леса сверху
  fill(ctx, 0, 0, PY_W, 34, P.forest3);
  for (let x = 0; x < PY_W; x += 5) fill(ctx, x + 2, 30, 2, 16 + Math.floor(hash(x, 1, 93) * 6), P.woodDark);
  for (const [row, r, col] of [[10, 9, P.forest3], [24, 8, P.forest], [36, 7, P.forest2]] as const)
    for (let x = -6; x < PY_W + 10; x += 9) {
      const j = hash(x, row, 94);
      disc(ctx, x + Math.floor(j * 5), row + Math.floor(j * 6), r - Math.floor(j * 2), hash(x, row, 95) < 0.3 ? P.pencil : col);
    }

  // конюшня: длинный дом с двускатной крышей
  const sx = 24, sw = 152, roofY = 16, wallY = 46, base = 92;
  for (let y = roofY; y < wallY; y++) {
    const inset = Math.round((wallY - y) * 0.5);
    for (let x = sx - 4 + inset; x < sx + sw + 4 - inset; x++) px(ctx, x, y, (y - roofY) % 5 === 4 ? P.roof2 : hash(x >> 2, y, 96) > 0.85 ? P.roof2 : P.roof);
  }
  fill(ctx, sx - 4, wallY - 1, sw + 8, 2, P.roof2);
  for (let y = wallY + 1; y < base; y++)
    for (let x = sx; x < sx + sw; x++) px(ctx, x, y, (x - sx) % 6 === 5 ? P.woodDark : hash(x >> 2, y >> 3, 97) > 0.8 ? P.dirtDark : P.wood);
  fill(ctx, sx, base - 2, sw, 2, P.woodDark);
  // ворота конюшни
  fill(ctx, 86, 58, 26, 34, P.woodDark);
  fill(ctx, 88, 60, 10, 32, P.wood); fill(ctx, 100, 60, 10, 32, P.wood);
  for (const gx of [88, 100]) { for (let i = 0; i < 10; i++) { px(ctx, gx + i, 60 + i * 3, P.woodDark); px(ctx, gx + 9 - i, 60 + i * 3, P.woodDark); } }
  fill(ctx, 98, 60, 2, 32, P.ink2);
  // окошки
  for (const wx of [40, 60, 136, 156]) { fill(ctx, wx, 60, 10, 8, P.ink2); fill(ctx, wx + 4, 60, 1, 8, P.woodDark); fill(ctx, wx, 59, 10, 1, P.woodDark); }
  // табличка у ворот: буквы стёрты
  fill(ctx, 122, 70, 20, 9, P.woodDark);
  fill(ctx, 123, 71, 18, 7, P.paperDark);
  for (let x = 125; x < 139; x += 3) px(ctx, x, 74, P.fog);
  moonWash(ctx);
  for (const wx of [40, 60, 136, 156]) {
    windowGlow(ctx, wx + 5, 64, 13);
    fill(ctx, wx + 1, 61, 3, 5, P.goldDark);
    fill(ctx, wx + 6, 61, 3, 5, P.strawLight);
  }
  // флюгер-конёк на крыше
  for (let x = sx + 3; x < sx + sw; x += 8) {
    fill(ctx, x, wallY + 1, 2, 3, P.woodDark);
    px(ctx, x, wallY + 1, P.wood);
  }
  fill(ctx, sx + 11, roofY, sw - 22, 1, P.cobble);
  fill(ctx, 99, 6, 1, 10, P.metalDark);
  fill(ctx, 95, 6, 9, 3, P.metal); px(ctx, 94, 7, P.metal);

  // кусты по нижнему краю
  for (let x = -4; x < PY_W + 6; x += 8) {
    disc(ctx, x + Math.floor(hash(x, 2, 98) * 4), 296, 6, P.forest);
    disc(ctx, x + 3, 300, 6, P.forest3);
  }
  return c;
}

// ---------- снаряды ----------
// Фон рамки уворота чёрный, поэтому у тёмных снарядов светлый контур.

/** Чернильная капля овода. */
export function blotBullet(): PixelGrid {
  const g = new PixelGrid(4, 4);
  g.rect(0, 1, 4, 2, P.ink3).rect(1, 0, 2, 4, P.ink3).set(1, 1, P.pencil);
  return g.outline(P.paper);
}

/** Капля, падающая сверху. */
export function dropBullet(): PixelGrid {
  const g = new PixelGrid(3, 5);
  g.set(1, 0, P.ink3).rect(0, 1, 3, 4, P.ink3).set(0, 1, P.pencil);
  return g.outline(P.paper);
}

/** Стремя. */
export function stirrupBullet(): PixelGrid {
  const g = new PixelGrid(7, 8);
  g.rect(3, 0, 1, 2, P.fog);
  g.rect(1, 2, 5, 1, P.metalLight).rect(0, 3, 1, 4, P.metalLight).rect(6, 3, 1, 4, P.metalLight).rect(0, 7, 7, 1, P.white);
  return g;
}

/** Кусок повода. */
export function reinBullet(): PixelGrid {
  const g = new PixelGrid(6, 2);
  g.rect(0, 0, 6, 1, P.dirtLight).rect(0, 1, 6, 1, P.dirt);
  return g;
}

/** Отпечаток копыта — им «топает» вожак. */
export function hoofBullet(): PixelGrid {
  const g = new PixelGrid(6, 6);
  g.rect(0, 0, 2, 5, P.fogLight).rect(4, 0, 2, 5, P.fogLight).rect(1, 4, 4, 2, P.fogLight).set(0, 0, P.white).set(5, 0, P.white);
  return g;
}

/** Серый конь в прыжке (силуэт), летит влево. */
export function leapBullet(): PixelGrid {
  const g = new PixelGrid(18, 11);
  g.rect(4, 3, 10, 4, P.fog);
  g.rect(1, 1, 4, 3, P.fog).set(0, 3, P.fog).set(3, 0, P.fogLight);
  seg(g, 5, 7, 1, 10, P.fogLight); seg(g, 7, 7, 4, 9, P.fogLight);
  seg(g, 13, 7, 17, 9, P.fogLight); seg(g, 11, 7, 14, 10, P.fogLight);
  seg(g, 14, 3, 17, 5, P.white);
  return g.outline(P.ink3);
}

/** Маленький конь табуна (атака «табун»). */
export function herdBullet(): PixelGrid {
  const g = new PixelGrid(10, 7);
  g.rect(3, 2, 6, 3, P.fogLight).rect(0, 0, 3, 3, P.fogLight).set(9, 2, P.fog);
  g.set(3, 5, P.fog).set(2, 6, P.fog).set(8, 5, P.fog).set(9, 6, P.fog);
  return g;
}

/** Жердь изгороди — через неё надо «перепрыгнуть», проскочив в просвет. */
export function fenceBullet(): PixelGrid {
  const g = new PixelGrid(4, 6);
  g.rect(0, 0, 4, 6, P.wood).rect(3, 0, 1, 6, P.woodDark).set(0, 0, P.dirtLight);
  return g;
}

/** Жеребёнок-провожатый в «пробежке»: золотистый, неопасный. */
export function coltGrid(): PixelGrid {
  const g = new PixelGrid(12, 9);
  g.rect(4, 2, 7, 3, P.coatShade).rect(1, 0, 3, 3, P.coatShade).set(0, 2, P.coatShade);
  g.rect(2, 0, 2, 1, P.woodDark).rect(4, 1, 2, 1, P.woodDark); // грива
  g.set(11, 2, P.woodDark).set(11, 3, P.woodDark);
  for (const [x, d] of [[4, -1], [6, 1], [8, -1], [10, 1]]) { g.set(x, 5, P.goldDark); g.set(x + d, 6, P.goldDark); g.set(x + d, 7, P.ink2); }
  return g.outline();
}
