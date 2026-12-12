import { P } from './palette';
import { moonWash, windowGlow } from './nightLight';
import { PixelGrid, makeCanvas, px, fill, disc, hash } from './pixels';
import { seg } from './battle';
import type { Face } from './enemies';

// Локация 4 «Чистые Пруды»: усадьба поэта с белой кирхой, сад, два пруда,
// беседка со столиком и почтовый ящик у ворот, где живёт неотправленное письмо.

export const PD_W = 560;
export const PD_H = 300;

/** [x, y, ширина, высота] */
export type Rect = [number, number, number, number];

/** Где что стоит. Координаты — «ноги» объекта (низ по центру). */
export const PD = {
  start: { x: 18, y: 262 },
  door: { x: 280, y: 96 },
  mailbox: { x: 398, y: 110 },
  gazebo: { x: 280, y: 200 },
  typo: { x: 186, y: 128 },
  hush: { x: 330, y: 268 },
};

/** Где можно ходить (кроме прудов — у них своя проверка). */
export const FLOOR: Rect = [0, 62, PD_W, 232];

/** Пруды — эллипсы: центр и радиусы. */
export const PONDS = [
  { cx: 110, cy: 196, rx: 64, ry: 38 },
  { cx: 452, cy: 206, rx: 62, ry: 40 },
];

export function inPond(x: number, y: number): boolean {
  return PONDS.some((p) => ((x - p.cx) / p.rx) ** 2 + ((y - p.cy) / p.ry) ** 2 < 1);
}

/** Четыре обрывка стихотворения: весна, лето, осень, зима. */
export const SCRAPS = [
  { x: 58, y: 112 }, // под цветущей яблоней
  { x: 196, y: 222 }, // у кувшинок на левом пруду
  { x: 502, y: 132 }, // под клёном
  { x: 474, y: 286 }, // на заиндевевшей скамейке
];

export interface PdProp { key: string; x: number; y: number; solid?: [number, number] }

export const PD_PROPS: PdProp[] = [
  { key: 'pd_blossom', x: 40, y: 104, solid: [8, 5] },
  { key: 'pd_maple', x: 524, y: 122, solid: [8, 5] },
  { key: 'pd_bench', x: 474, y: 280, solid: [26, 3] },
  { key: 'pd_gazebo', x: PD.gazebo.x, y: PD.gazebo.y, solid: [50, 8] },
  { key: 'pd_mailbox', x: PD.mailbox.x, y: PD.mailbox.y, solid: [8, 3] },
  { key: 'op_sign', x: 46, y: 276, solid: [4, 3] },
  { key: 'op_bush', x: 150, y: 290 },
  { key: 'op_bush', x: 238, y: 296 },
  { key: 'op_bush', x: 372, y: 296 },
  { key: 'op_bush', x: 548, y: 292 },
  { key: 'op_pine', x: 12, y: 70, solid: [6, 4] },
  { key: 'op_tree', x: 156, y: 72, solid: [8, 5] },
  { key: 'op_tree', x: 418, y: 70, solid: [8, 5] },
  { key: 'op_rock', x: 350, y: 160, solid: [8, 3] },
];

/** Кирха: нельзя зайти «внутрь стены». */
export function pdWalls(): Rect[] {
  return [[192, 62, 176, 34]];
}

/** Что можно осмотреть ПРОБЕЛОМ (тексты — в data/ponds.ts). */
export const PD_LOOKS: { key: string; x: number; y: number; r: number }[] = [
  { key: 'door', x: PD.door.x, y: PD.door.y, r: 16 },
  { key: 'church', x: 230, y: 96, r: 30 },
  { key: 'pondL', x: 110, y: 196, r: 70 },
  { key: 'pondR', x: 452, y: 206, r: 70 },
  { key: 'sign', x: 46, y: 274, r: 12 },
  { key: 'blossom', x: 40, y: 102, r: 14 },
  { key: 'maple', x: 524, y: 120, r: 14 },
  { key: 'bench', x: 474, y: 280, r: 18 },
];

// ---------- фон ----------

function pathAt(ctx: CanvasRenderingContext2D, pts: [number, number][], w: number): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n;
      for (let dy = -w; dy <= w; dy++)
        for (let dx = -w; dx <= w; dx++) {
          if (dx * dx + dy * dy > w * w) continue;
          const X = Math.round(x + dx), Y = Math.round(y + dy);
          px(ctx, X, Y, hash(X, Y, 120) > 0.8 ? P.cobble : hash(X, Y, 121) > 0.5 ? P.road : P.dirtLight);
        }
    }
  }
}

export function drawPonds(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(PD_W, PD_H);

  // трава сада: пятна тумана
  for (let y = 0; y < PD_H; y++)
    for (let x = 0; x < PD_W; x++) {
      const h = hash(x, y, 110);
      let col: string = h > 0.85 ? P.meadow2 : h < 0.12 ? P.meadowDark : P.meadow;
      const patch = hash(x >> 4, y >> 4, 111);
      if (hash(x, y, 112) < patch * patch * 0.5) col = h > 0.5 ? P.fogLight : P.fog;
      px(ctx, x, y, col);
    }

  // дорожки: от входа к беседке, к кирхе и к почтовому ящику
  pathAt(ctx, [[0, 262], [120, 262], [220, 250], [270, 222]], 5);
  pathAt(ctx, [[280, 186], [280, 140], [280, 96]], 5);
  pathAt(ctx, [[280, 128], [340, 120], [398, 116]], 4);
  pathAt(ctx, [[296, 214], [360, 262], [474, 290]], 4);

  // пруды: вода с рябью, тёмный край, кувшинки
  PONDS.forEach((p, pi) => {
    for (let y = p.cy - p.ry - 2; y <= p.cy + p.ry + 2; y++)
      for (let x = p.cx - p.rx - 2; x <= p.cx + p.rx + 2; x++) {
        const d = ((x - p.cx) / p.rx) ** 2 + ((y - p.cy) / p.ry) ** 2;
        if (d > 1.08) continue;
        let col: string;
        if (d > 1) col = P.dirtDark; // берег
        else if (d > 0.86) col = P.waterDark;
        else {
          const glintX = p.cx + p.rx * 0.24 + 3 * Math.sin(y * 0.55);
          const glintWidth = 2 + 8 * hash(y, pi, 115);
          const moonlit = y % 4 === 0 && Math.abs(x - glintX) < glintWidth;
          col = moonlit ? P.fogLight : hash(x >> 3, y, 113 + pi) > 0.92 ? P.water2 : P.water;
        }
        px(ctx, x, y, col);
      }
    // камыш по краю
    for (let i = 0; i < 16; i++) {
      const a = hash(i, pi, 114) * Math.PI * 2;
      const x = Math.round(p.cx + Math.cos(a) * (p.rx + 2)), y = Math.round(p.cy + Math.sin(a) * (p.ry + 2));
      if (Math.sin(a) < -0.2) continue;
      fill(ctx, x, y - 5, 1, 6, P.grass3);
      px(ctx, x, y - 6, P.woodDark);
    }
  });
  // кувшинки на левом пруду (там лежит «летняя» строка)
  for (const [x, y] of [[150, 200], [160, 186], [136, 214], [92, 182]] as const) {
    disc(ctx, x, y, 3, P.grass2);
    px(ctx, x + 1, y - 1, P.water);
    px(ctx, x, y, hash(x, y, 115) > 0.5 ? P.flowerPink : P.white);
  }

  // клумбы
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(hash(i, 1, 116) * PD_W), y = 70 + Math.floor(hash(i, 2, 116) * 220);
    const a = hash(i, 3, 116) > 0.7 ? P.flowerBlue : P.paperDark;
    px(ctx, x, y + 1, P.grass3); px(ctx, x, y, P.fog);
    px(ctx, x - 1, y, a); px(ctx, x + 1, y, a); px(ctx, x, y - 1, a);
  }

  // живая изгородь сверху
  fill(ctx, 0, 0, PD_W, 40, P.forest3);
  for (const [row, r, col] of [[12, 9, P.forest3], [28, 8, P.forest], [42, 7, P.forest2]] as const)
    for (let x = -6; x < PD_W + 10; x += 9) {
      const j = hash(x, row, 117);
      disc(ctx, x + Math.floor(j * 5), row + Math.floor(j * 6), r - Math.floor(j * 2), hash(x, row, 118) < 0.3 ? P.pencil : col);
    }

  // кирха: белые стены, черепичная крыша, башенка со шпилем
  const kx = 196, kw = 168, roofY = 30, wallY = 52, base = 96;
  for (let y = roofY; y < wallY; y++) {
    const inset = Math.round((wallY - y) * 0.6);
    for (let x = kx - 4 + inset; x < kx + kw + 4 - inset; x++) px(ctx, x, y, (y - roofY) % 4 === 3 ? P.roof2 : hash(x >> 2, y, 119) > 0.85 ? P.roof2 : P.roof);
  }
  fill(ctx, kx - 4, wallY - 1, kw + 8, 2, P.roof2);
  for (let y = wallY + 1; y < base; y++)
    for (let x = kx; x < kx + kw; x++) px(ctx, x, y, hash(x, y, 122) > 0.93 ? P.paperDark : x > kx + kw - 8 ? P.paperDark : P.wall);
  fill(ctx, kx, base - 4, kw, 4, P.cobbleDark);
  // окна-арки
  for (const wx of [212, 238, 314, 340]) {
    fill(ctx, wx, 62, 8, 18, P.ink3);
    disc(ctx, wx + 4, 62, 4, P.ink3);
    fill(ctx, wx + 4, 58, 1, 22, P.wall);
    px(ctx, wx + 2, 66, P.water2);
  }
  // дверь
  fill(ctx, 272, 70, 16, 26, P.woodDark);
  disc(ctx, 280, 70, 8, P.woodDark);
  fill(ctx, 274, 72, 12, 24, P.wood);
  fill(ctx, 280, 66, 1, 30, P.woodDark);
  // башенка
  fill(ctx, 270, 8, 20, 30, P.wood);
  fill(ctx, 284, 8, 6, 30, P.woodDark);
  for (let x = 271; x < 289; x += 3) fill(ctx, x, 9, 1, 28, P.woodDark);
  fill(ctx, 268, 28, 24, 2, P.woodDark);
  fill(ctx, 276, 16, 8, 10, P.ink3);
  disc(ctx, 280, 16, 4, P.ink3);
  for (let y = 0; y < 10; y++) fill(ctx, 280 - Math.floor(y / 1.2), y - 2, Math.floor(y / 1.2) * 2 + 1, 1, P.roof2);
  fill(ctx, 280, -2, 1, 4, P.gold);

  moonWash(ctx);
  for (const wx of [212, 238, 314, 340]) {
    windowGlow(ctx, wx + 4, 69, 13);
    fill(ctx, wx + 1, 64, 2, 12, P.strawLight);
    fill(ctx, wx + 5, 64, 2, 12, P.goldDark);
  }
  // кусты по нижнему краю
  for (let x = -4; x < PD_W + 6; x += 8) {
    disc(ctx, x + Math.floor(hash(x, 2, 123) * 4), 297, 6, P.forest);
    disc(ctx, x + 3, 301, 6, P.forest3);
  }
  return c;
}

// ---------- предметы ----------

export function gazeboGrid(): PixelGrid {
  const g = new PixelGrid(58, 52);
  // пол
  g.rect(3, 44, 52, 6, P.wood).rect(3, 48, 52, 2, P.woodDark);
  // столбы
  for (const x of [5, 18, 38, 51]) g.rect(x, 18, 3, 27, P.wall).rect(x + 2, 18, 1, 27, P.paperDark);
  // перила по бокам
  g.rect(5, 34, 16, 2, P.wall).rect(38, 34, 16, 2, P.wall);
  // столик с листом и чернильницей
  g.rect(21, 34, 16, 2, P.wood).rect(23, 36, 2, 9, P.woodDark).rect(33, 36, 2, 9, P.woodDark);
  g.rect(24, 32, 7, 2, P.paper).rect(33, 31, 2, 3, P.ink2);
  // купол
  for (let y = 0; y < 18; y++) {
    const half = Math.round(4 + (y / 17) * 25);
    for (let x = -half; x <= half; x++) g.set(29 + x, y + 1, y > 14 ? P.forest3 : (x + y) % 6 === 0 ? P.forest3 : P.forest);
  }
  g.rect(28, 0, 2, 2, P.gold);
  return g.outline();
}

export function mailboxGrid(): PixelGrid {
  const g = new PixelGrid(16, 26);
  g.rect(7, 10, 2, 16, P.woodDark);
  g.rect(1, 2, 14, 10, P.flowerBlue).rect(1, 2, 14, 2, P.water2).rect(1, 10, 14, 2, P.shirtDark);
  g.rect(4, 5, 8, 1, P.ink2); // прорезь
  g.rect(6, 7, 4, 2, P.gold); // рожок
  return g.outline();
}

function treeCanopy(g: PixelGrid, colors: [string, string, string], seed: number): void {
  for (const [cx, cy, r] of [[18, 16, 13], [9, 22, 8], [27, 22, 8], [18, 8, 9]] as const)
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        if (x * x + y * y > r * r + r * 0.6) continue;
        const h = hash(cx + x, cy + y, seed);
        let col = colors[0];
        if (y > r * 0.35 || (x > r * 0.4 && h > 0.3)) col = colors[1];
        if (h > 0.88) col = colors[2];
        g.set(cx + x, cy + y, col);
      }
}

/** Цветущая яблоня (весна). */
export function blossomGrid(): PixelGrid {
  const g = new PixelGrid(36, 46);
  g.rect(16, 28, 5, 18, P.wood).rect(19, 28, 2, 18, P.woodDark);
  treeCanopy(g, [P.forest2, P.forest, P.flowerPink], 124);
  for (let i = 0; i < 26; i++) g.set(4 + Math.floor(hash(i, 1, 125) * 28), 2 + Math.floor(hash(i, 2, 125) * 26), hash(i, 3, 125) > 0.5 ? P.white : P.flowerPink);
  return g.outline();
}

/** Клён (осень). */
export function mapleGrid(): PixelGrid {
  const g = new PixelGrid(36, 46);
  g.rect(16, 28, 5, 18, P.wood).rect(19, 28, 2, 18, P.woodDark);
  treeCanopy(g, [P.pumpkin, P.red, P.gold], 126);
  return g.outline();
}

/** Каменная скамейка в инее (зима — посреди лета). */
export function frostBenchGrid(): PixelGrid {
  const g = new PixelGrid(30, 12);
  g.rect(1, 2, 28, 4, P.fog).rect(1, 2, 28, 1, P.white);
  g.rect(3, 6, 4, 6, P.pencil).rect(23, 6, 4, 6, P.pencil);
  for (let x = 2; x < 28; x += 3) g.set(x, 3, P.white);
  g.set(5, 1, P.white).set(14, 1, P.white).set(20, 1, P.white);
  return g.outline();
}

/** Обрывок листа со строкой. */
export function scrapGrid(): PixelGrid {
  const g = new PixelGrid(10, 8);
  g.rect(0, 1, 9, 6, P.paper).set(9, 2, P.paper).set(0, 1, null).set(8, 6, null);
  g.rect(1, 3, 6, 1, P.pencil).rect(1, 5, 4, 1, P.pencil);
  return g.outline(P.ink3);
}

// ---------- враги ----------

export const TYPO_W = 30;
export const TYPO_H = 32;

/** Опечатка: чернильная буква «Е», у которой точки от «Ё» съехали вбок. */
export function typoGrid(face: Face): PixelGrid {
  const g = new PixelGrid(TYPO_W, TYPO_H);
  g.rect(6, 6, 6, 24, P.ink2); // стойка
  g.rect(6, 6, 18, 5, P.ink2).rect(6, 16, 14, 5, P.ink2).rect(6, 25, 18, 5, P.ink2);
  g.rect(7, 7, 1, 22, P.ink3).rect(7, 7, 16, 1, P.ink3);
  // точки «Ё» — не на месте
  g.rect(24, 15, 3, 3, P.ink2).rect(25, 21, 3, 3, P.ink2);
  // красная пометка корректора
  seg(g, 1, 2, 5, 0, P.hurt);
  seg(g, 1, 3, 4, 5, P.hurt);
  // лицо на средней перекладине
  const ey = 17;
  for (const ex of [9, 15]) {
    if (face === 'idle') g.rect(ex, ey, 2, 2, P.white);
    else if (face === 'happy') g.set(ex, ey + 1, P.white).set(ex + 1, ey, P.white).set(ex + 2, ey + 1, P.white);
    else g.set(ex, ey, P.white).set(ex + 2, ey, P.white).set(ex + 1, ey + 1, P.white).set(ex, ey + 2, P.white).set(ex + 2, ey + 2, P.white);
  }
  return g.outline(P.paper);
}

export const HUSH_W = 48;
export const HUSH_H = 22;

/** Тихая строка: бледная полоса текста, которая вьётся, как лента. Лицо — в начале строки. */
export function hushGrid(face: Face): PixelGrid {
  const g = new PixelGrid(HUSH_W, HUSH_H);
  for (let x = 2; x < 46; x++) {
    const y = Math.round(10 + Math.sin(x / 6) * 4);
    g.rect(x, y - 2, 1, 5, x < 14 ? P.paper : P.fogLight);
    if (x > 14 && x % 3 !== 0) g.set(x, y, P.pencil); // буквы — карандашная вязь
  }
  // голова строки
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y <= 26) g.set(8 + x, 10 + y, P.paper);
  if (face === 'idle') { g.rect(5, 9, 2, 1, P.ink3).rect(10, 9, 2, 1, P.ink3); g.rect(7, 13, 3, 1, P.ink3); } // глаза прикрыты
  else if (face === 'happy') { g.set(5, 9, P.ink).set(6, 8, P.ink).set(7, 9, P.ink).set(10, 9, P.ink).set(11, 8, P.ink).set(12, 9, P.ink); g.rect(7, 12, 3, 2, P.blush); }
  else { g.set(5, 8, P.ink).set(7, 10, P.ink).set(10, 8, P.ink).set(12, 10, P.ink); g.rect(7, 13, 3, 1, P.ink); }
  return g.outline(P.pencil);
}

export const LETTER_W = 52;
export const LETTER_H = 40;

/** Неотправленное письмо: конверт с сургучной печатью, из-под клапана торчит лист. */
export function letterGrid(face: Face): PixelGrid {
  const g = new PixelGrid(LETTER_W, LETTER_H);
  // торчащий лист
  g.rect(10, 2, 30, 14, P.white);
  for (let y = 5; y < 15; y += 3) g.rect(13, y, 22 - (y % 2) * 6, 1, P.fog);
  // конверт
  g.rect(3, 12, 46, 26, P.paper);
  g.rect(3, 34, 46, 4, P.paperDark);
  // клапан и складки
  for (let i = 0; i < 23; i++) { g.set(3 + i, 12 + Math.round(i * 0.6), P.paperDark); g.set(48 - i, 12 + Math.round(i * 0.6), P.paperDark); }
  seg(g, 3, 37, 18, 26, P.paperDark);
  seg(g, 48, 37, 33, 26, P.paperDark);
  // марка в углу и стёртый адрес
  g.rect(39, 15, 7, 8, P.water2).rect(40, 16, 5, 6, P.water).set(42, 17, P.white);
  // Миниатюра кирхи на марке и зубцы по краям бумаги.
  g.rect(41, 19, 3, 2, P.paper).rect(43, 17, 1, 3, P.paper).set(43, 16, P.roof);
  for (let y = 16; y < 23; y += 2) g.set(39, y, P.white).set(45, y, P.white);
  for (let x = 8; x < 22; x += 2) g.set(x, 30, P.fogLight);
  // печать — рот
  const mx = 26, my = 27;
  if (face === 'idle') g.rect(mx - 3, my, 7, 4, P.red).rect(mx - 2, my + 1, 5, 1, P.redDark);
  else if (face === 'happy') { g.rect(mx - 3, my, 7, 3, P.red); g.set(mx - 4, my - 1, P.red).set(mx + 4, my - 1, P.red); g.rect(mx - 1, my + 1, 3, 1, P.flowerPink); }
  else g.rect(mx - 2, my, 5, 5, P.red).rect(mx - 1, my + 1, 3, 3, P.redDark);
  // глаза на клапане
  const ey = 22;
  for (const ex of [18, 32]) {
    if (face === 'idle') { g.rect(ex, ey, 2, 3, P.ink); g.set(ex - 1, ey - 2, P.ink).set(ex + 2, ey - 1, P.ink); }
    else if (face === 'happy') g.set(ex - 1, ey + 1, P.ink).set(ex, ey, P.ink).set(ex + 1, ey, P.ink).set(ex + 2, ey + 1, P.ink);
    else g.set(ex - 1, ey - 1, P.ink).set(ex + 1, ey - 1, P.ink).set(ex, ey, P.ink).set(ex - 1, ey + 1, P.ink).set(ex + 1, ey + 1, P.ink);
  }
  return g.outline(P.ink3);
}

// ---------- снаряды ----------

export function inkBullet(): PixelGrid {
  const g = new PixelGrid(3, 3);
  g.rect(0, 0, 3, 3, P.ink3).set(0, 0, P.pencil);
  return g;
}

export function paperBullet(): PixelGrid {
  const g = new PixelGrid(5, 4);
  g.rect(0, 0, 5, 4, P.paper).set(4, 0, null).rect(1, 1, 3, 1, P.fog);
  return g;
}

export function envelopeBullet(): PixelGrid {
  const g = new PixelGrid(9, 7);
  g.rect(0, 0, 9, 7, P.paper);
  for (let i = 0; i < 5; i++) { g.set(i, i, P.pencil); g.set(8 - i, i, P.pencil); }
  g.rect(3, 4, 3, 2, P.red);
  return g;
}

export function strikeBullet(vertical: boolean): PixelGrid {
  const g = new PixelGrid(vertical ? 2 : 6, vertical ? 6 : 2);
  g.rect(0, 0, g.w, g.h, P.hurt);
  if (vertical) g.set(0, 0, P.paper); else g.set(0, 0, P.paper);
  return g;
}

/** Почтовый штемпель: круг с волнистыми линиями. */
export function stampBullet(): PixelGrid {
  const g = new PixelGrid(13, 13);
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
    const d = x * x + y * y;
    if (d <= 36 && d >= 22) g.set(6 + x, 6 + y, P.hurt);
  }
  for (const y of [5, 7]) for (let x = 3; x < 10; x++) if ((x + y) % 2) g.set(x, y, P.hurt);
  return g;
}
