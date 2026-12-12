import { P } from './palette';
import { moonWash } from './nightLight';
import { PixelGrid, makeCanvas, px, fill, disc, hash } from './pixels';

// Локация 1 «Опушка»: широкая поляна у кромки леса, огород с пугалом,
// в конце — узкая тропинка в лес (к следующей локации).

export const OP_W = 960;
export const OP_H = 180;

/** Где что стоит. Координаты — «ноги» объекта (низ по центру). */
export const OP = {
  start: { x: 26, y: 116 },
  scarecrow: { x: 652, y: 104 },
  sign: { x: 62, y: 100 },
  exitX: 946, // дальше — тропинка к водонапорной башне
  exitSign: { x: 912, y: 84 },
  garden: { x: 604, y: 80, w: 100, h: 34 },
};

/** Тропинка: центральная линия и ширина. */
const PATH: [number, number, number][] = [
  [0, 116, 12], [70, 112, 12], [150, 120, 12], [250, 112, 11], [350, 104, 11], [440, 110, 11],
  [540, 118, 10], [610, 122, 10], [700, 120, 9], [790, 108, 8], [860, 100, 6], [910, 96, 5], [960, 96, 4],
];

export interface Prop { key: string; x: number; y: number; solid?: [number, number] }

/** Деревья, кусты, пни. solid — размер «пятна», в которое нельзя зайти (ширина, высота у основания). */
export const PROPS: Prop[] = [
  // большие деревья по краям поляны
  { key: 'op_tree', x: 120, y: 62, solid: [8, 5] },
  { key: 'op_pine', x: 196, y: 58, solid: [6, 4] },
  { key: 'op_tree', x: 300, y: 64, solid: [8, 5] },
  { key: 'op_tree', x: 470, y: 60, solid: [8, 5] },
  { key: 'op_pine', x: 520, y: 66, solid: [6, 4] },
  { key: 'op_tree', x: 760, y: 62, solid: [8, 5] },
  { key: 'op_pine', x: 840, y: 60, solid: [6, 4] },
  { key: 'op_tree', x: 236, y: 172, solid: [8, 5] },
  { key: 'op_pine', x: 410, y: 176, solid: [6, 4] },
  { key: 'op_tree', x: 560, y: 174, solid: [8, 5] },
  { key: 'op_tree', x: 812, y: 176, solid: [8, 5] },
  // мелочь
  { key: 'op_bush', x: 100, y: 150, solid: [14, 4] },
  { key: 'op_bush', x: 330, y: 150, solid: [14, 4] },
  { key: 'op_bush', x: 700, y: 158, solid: [14, 4] },
  { key: 'op_bush', x: 880, y: 140, solid: [14, 4] },
  { key: 'op_stump', x: 180, y: 140, solid: [8, 3] },
  { key: 'op_stump', x: 520, y: 140, solid: [8, 3] },
  { key: 'op_rock', x: 270, y: 90, solid: [8, 3] },
  { key: 'op_rock', x: 760, y: 138, solid: [8, 3] },
  { key: 'op_log', x: 400, y: 88, solid: [20, 4] },
  { key: 'op_sign', x: OP.sign.x, y: OP.sign.y, solid: [4, 3] },
  { key: 'op_signpost', x: OP.exitSign.x, y: OP.exitSign.y, solid: [4, 3] },
  // тыквы на огороде
  { key: 'op_pumpkin', x: 616, y: 92 },
  { key: 'op_pumpkin', x: 690, y: 96 },
  { key: 'op_pumpkin', x: 624, y: 110 },
  { key: 'op_pumpkin', x: 684, y: 112 },
];

/** Прямоугольники, куда нельзя зайти: кромка леса, кусты по краю, сужение у выхода. */
export function walls(): [number, number, number, number][] {
  const r: [number, number, number, number][] = [
    [-20, 0, 20, OP_H], // левый край
    [0, 0, OP_W, 44], // лес сверху
    [0, 166, OP_W, 20], // кусты снизу
    [880, 0, 100, 76], // лес смыкается у тропинки
    [880, 118, 100, 70],
    [OP.scarecrow.x - 3, OP.scarecrow.y - 4, 6, 4], // столб пугала
  ];
  for (const p of PROPS) if (p.solid) r.push([p.x - p.solid[0] / 2, p.y - p.solid[1], p.solid[0], p.solid[1]]);
  return r;
}

function pathAt(x: number): [number, number] {
  for (let i = 0; i < PATH.length - 1; i++) {
    const [x0, y0, w0] = PATH[i], [x1, y1, w1] = PATH[i + 1];
    if (x >= x0 && x <= x1) {
      const t = (x - x0) / (x1 - x0);
      const s = t * t * (3 - 2 * t);
      return [y0 + (y1 - y0) * s, w0 + (w1 - w0) * t];
    }
  }
  return [PATH[PATH.length - 1][1], PATH[PATH.length - 1][2]];
}

/** Фон всей локации одним полотном. */
export function drawOpushka(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(OP_W, OP_H);

  // трава с дизерингом; ближе к лесу темнее
  for (let y = 0; y < OP_H; y++)
    for (let x = 0; x < OP_W; x++) {
      const h = hash(x, y, 1);
      const shade = y < 58 ? (58 - y) / 30 : 0;
      let col: string = h > 0.82 ? P.meadow2 : h < 0.12 ? P.meadowDark : P.meadow;
      if (shade > 0 && hash(x, y, 2) < shade) col = P.meadowDark;
      px(ctx, x, y, col);
    }
  // кочки травы
  for (let i = 0; i < 900; i++) {
    const x = Math.floor(hash(i, 3, 3) * OP_W), y = 46 + Math.floor(hash(i, 4, 3) * 120);
    px(ctx, x, y, P.grass3); px(ctx, x + 2, y, P.grass3); px(ctx, x + 1, y - 1, P.grass2);
  }

  // огород вокруг пугала: вскопанные грядки
  const gd = OP.garden;
  fill(ctx, gd.x, gd.y, gd.w, gd.h, P.dirtDark);
  for (let y = gd.y + 2; y < gd.y + gd.h; y += 5) {
    fill(ctx, gd.x + 2, y, gd.w - 4, 2, P.dirt);
    for (let x = gd.x + 5; x < gd.x + gd.w - 4; x += 7) { px(ctx, x, y - 1, P.grass2); px(ctx, x + 1, y - 2, P.grass); }
  }
  for (let x = gd.x; x < gd.x + gd.w; x += 4) { px(ctx, x, gd.y - 1, P.wood); px(ctx, x, gd.y + gd.h, P.wood); } // плетень

  // тропинка
  for (let x = 0; x < OP_W; x++) {
    const [cy, w] = pathAt(x);
    const wob = Math.round((hash(x, 0, 5) - 0.5) * 2);
    const top = Math.round(cy - w / 2) + wob, bot = Math.round(cy + w / 2) + wob;
    for (let y = top; y <= bot; y++) {
      let col: string = P.dirt;
      if (y === top || y === bot) col = P.dirtDark;
      else if (y === top + 1) col = P.dirtLight;
      else if (hash(x, y, 6) > 0.93) col = P.dirtDark;
      px(ctx, x, y, col);
    }
  }

  // цветы
  const flowers: [string, string][] = [[P.gold, P.coatShade], [P.flowerBlue, P.shirtDark], [P.white, P.gold], [P.flowerPink, P.redDark]];
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(hash(i, 7, 7) * OP_W), y = 50 + Math.floor(hash(i, 8, 7) * 112);
    const [py] = pathAt(x);
    if (Math.abs(y - py) < 10) continue;
    if (x > gd.x - 4 && x < gd.x + gd.w + 4 && y > gd.y - 4 && y < gd.y + gd.h + 4) continue;
    const [a, b] = flowers[Math.floor(hash(i, 9, 7) * flowers.length)];
    px(ctx, x, y + 1, P.grass3);
    px(ctx, x, y, b);
    px(ctx, x - 1, y, a); px(ctx, x + 1, y, a); px(ctx, x, y - 1, a);
  }

  // кромка леса сверху: стволы и кроны в несколько рядов
  fill(ctx, 0, 0, OP_W, 30, P.forest3);
  for (let x = 0; x < OP_W; x += 5) {
    const h = hash(x, 1, 11);
    fill(ctx, x + 2, 26, 2, 14 + Math.floor(h * 6), P.woodDark);
  }
  for (let x = 18; x < OP_W; x += 67) {
    const foot = 47 + Math.floor(hash(x, 6, 19) * 5);
    fill(ctx, x, 23, 3, foot - 23, P.fog);
    fill(ctx, x, 23, 1, foot - 23, P.paperDark);
    for (let y = 26; y < foot; y += 5) fill(ctx, x + y % 2, y, 2, 1, P.pencil);
  }
  for (const [row, r, col] of [[10, 9, P.forest3], [22, 8, P.forest], [32, 7, P.forest2]] as const)
    for (let x = -6; x < OP_W + 10; x += 9) {
      const j = hash(x, row, 12);
      disc(ctx, x + Math.floor(j * 5), row + Math.floor(j * 6), r - Math.floor(j * 2), col);
      px(ctx, x + 1, row - r + 3, P.grass2);
    }

  // у выхода лес смыкается: сверху и снизу стена, посередине — тропинка
  for (let x = 876; x < OP_W + 8; x += 7) {
    for (let y = 36; y < 74; y += 8) disc(ctx, x + Math.floor(hash(x, y, 13) * 4), y, 6, hash(x, y, 14) > 0.5 ? P.forest : P.forest3);
    for (let y = 124; y < OP_H + 6; y += 8) disc(ctx, x + Math.floor(hash(x, y, 15) * 4), y, 6, hash(x, y, 16) > 0.5 ? P.forest2 : P.forest);
  }
  // тень в просвете тропинки — туда уходит дорога
  for (let y = 76; y < 120; y++)
    for (let x = 930; x < OP_W; x++)
      if (hash(x, y, 17) < (x - 930) / 34) px(ctx, x, y, (x + y) % 2 ? P.forest3 : P.meadowDark);

  moonWash(ctx);
  // Свет сквозь просветы в кронах ложится на опушку узкими полосами.
  ctx.save();
  ctx.globalAlpha = 0.13;
  for (let x = 28; x < OP_W; x += 87) {
    for (let y = 33; y < 62; y += 2) {
      fill(ctx, x - Math.floor((y - 33) / 2), y, 4 + Math.floor((y - 33) / 4), 1, P.moon);
    }
  }
  ctx.restore();
  // кусты по нижнему краю
  for (let x = -4; x < OP_W + 6; x += 8) {
    disc(ctx, x + Math.floor(hash(x, 2, 18) * 4), 174, 7, P.forest);
    disc(ctx, x + 3, 178, 6, P.forest3);
    px(ctx, x + 2, 168, P.grass2);
  }
  return c;
}

// ---------- предметы ----------

export function treeGrid(): PixelGrid {
  const g = new PixelGrid(36, 48);
  g.rect(16, 28, 5, 20, P.wood);
  g.rect(19, 28, 2, 20, P.woodDark);
  g.rect(13, 46, 11, 2, P.woodDark); // корни
  g.set(14, 45, P.wood).set(22, 45, P.wood);
  for (const [cx, cy, r] of [[18, 16, 13], [9, 22, 8], [27, 22, 8], [18, 8, 9]] as const)
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        if (x * x + y * y > r * r + r * 0.6) continue;
        const h = hash(cx + x, cy + y, 21);
        let col: string = P.forest2;
        if (y > r * 0.35 || (x > r * 0.4 && h > 0.3)) col = P.forest;
        if (y < -r * 0.4 && x < 0 && h > 0.45) col = P.grass2;
        g.set(cx + x, cy + y, col);
      }
  return g.outline();
}

export function pineGrid(): PixelGrid {
  const g = new PixelGrid(24, 46);
  g.rect(11, 38, 3, 8, P.woodDark);
  for (let layer = 0; layer < 5; layer++) {
    const top = 2 + layer * 7, half = 4 + layer * 2;
    for (let y = 0; y < 9; y++) {
      const w = Math.round((half * (y + 1)) / 9);
      for (let x = -w; x <= w; x++) g.set(12 + x, top + y, x > w * 0.3 ? P.forest3 : x < -w * 0.5 && y < 4 ? P.forest2 : P.forest);
    }
  }
  return g.outline();
}

export function bushGrid(): PixelGrid {
  const g = new PixelGrid(18, 12);
  for (const [cx, cy, r] of [[5, 7, 4], [12, 7, 5], [9, 4, 4]] as const)
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++)
        if (x * x + y * y <= r * r + 1) g.set(cx + x, cy + y, y > 1 ? P.forest : P.forest2);
  g.set(6, 4, P.red).set(11, 3, P.red).set(13, 6, P.red); // ягоды
  return g.outline();
}

export function stumpGrid(): PixelGrid {
  const g = new PixelGrid(12, 9);
  g.rect(2, 2, 8, 7, P.wood);
  g.rect(8, 2, 2, 7, P.woodDark);
  g.rect(2, 1, 8, 2, P.dirtLight);
  g.set(5, 2, P.wood).set(6, 1, P.wood);
  g.set(1, 8, P.wood).set(10, 8, P.woodDark);
  return g.outline();
}

export function rockGrid(): PixelGrid {
  const g = new PixelGrid(11, 7);
  g.rect(2, 1, 7, 6, P.fog);
  g.rect(1, 3, 9, 4, P.fog);
  g.rect(6, 2, 4, 5, P.pencil);
  g.rect(3, 2, 2, 1, P.fogLight);
  g.set(2, 6, P.grass2);
  return g.outline();
}

export function logGrid(): PixelGrid {
  const g = new PixelGrid(24, 8);
  g.rect(2, 1, 20, 6, P.wood);
  g.rect(2, 5, 20, 2, P.woodDark);
  g.rect(20, 1, 3, 6, P.dirtLight);
  g.set(21, 3, P.wood);
  for (let x = 4; x < 19; x += 5) g.set(x, 2, P.woodDark);
  g.set(9, 0, P.grass2).set(10, 0, P.grass);
  return g.outline();
}

export function signGrid(): PixelGrid {
  const g = new PixelGrid(14, 16);
  g.rect(6, 7, 2, 9, P.wood);
  g.rect(1, 1, 12, 7, P.wood);
  g.rect(1, 6, 12, 1, P.woodDark);
  g.rect(3, 3, 6, 1, P.dirtLight).rect(3, 5, 4, 1, P.dirtLight);
  return g.outline();
}

export function signpostGrid(): PixelGrid {
  const g = new PixelGrid(18, 20);
  g.rect(7, 2, 2, 18, P.wood);
  // стрелка вправо
  g.rect(2, 4, 12, 5, P.wood);
  g.set(14, 5, P.wood).set(14, 6, P.wood).set(14, 7, P.wood).set(15, 6, P.wood);
  g.rect(2, 8, 12, 1, P.woodDark);
  g.rect(4, 6, 7, 1, P.dirtLight);
  return g.outline();
}

export function pumpkinGrid(): PixelGrid {
  const g = new PixelGrid(10, 8);
  g.rect(1, 2, 8, 6, P.pumpkin);
  g.rect(2, 1, 6, 1, P.pumpkin);
  g.rect(4, 2, 1, 6, P.pumpkinDark).rect(7, 3, 1, 4, P.pumpkinDark);
  g.rect(2, 3, 1, 2, P.pumpkinLight);
  g.rect(4, 0, 2, 1, P.stem);
  g.set(6, 0, P.grass2).set(7, 1, P.grass);
  return g.outline();
}

export function butterflyGrid(frame: 0 | 1): PixelGrid {
  const g = new PixelGrid(5, 4);
  g.rect(2, 0, 1, 4, P.ink3);
  if (frame === 0) g.rect(0, 0, 2, 2, P.white).rect(3, 0, 2, 2, P.white).set(0, 2, P.paperDark).set(4, 2, P.paperDark);
  else g.rect(1, 1, 1, 2, P.white).rect(3, 1, 1, 2, P.white);
  return g;
}
