import { P } from './palette';
import { moonWash, windowGlow } from './nightLight';
import { PixelGrid, makeCanvas, px, fill, disc, hash, fillPoly } from './pixels';
import { seg } from './battle';

// Локация 2 «Водонапорная башня»: двор у подножия, наружная лестница с двумя площадками
// и галерея наверху — с гнездом Тимофея и ржавым флюгером.
// Мир шире и выше экрана: камера едет за Никой в обе стороны.

export const TW_W = 480;
export const TW_H = 420;

/** [x, y, ширина, высота] */
export type Rect = [number, number, number, number];

/** Где что стоит. Координаты — «ноги» объекта (низ по центру). */
export const TW = {
  start: { x: 75, y: 389 },
  draft: { x: 236, y: 294 },
  pigeon: { x: 276, y: 198 },
  nest: { x: 172, y: 90 },
  vane: { x: 336, y: 92 },
  toolbox: { x: 384, y: 370 },
  oil: { x: 284, y: 292 },
};

export const YARD: Rect = [10, 354, 460, 48];
export const LANDING1: Rect = [182, 280, 128, 22];
export const LANDING2: Rect = [182, 184, 128, 22];
export const GALLERY: Rect = [126, 62, 228, 46];

/** Где можно ходить. Пролёты лестницы стыкуются с площадками внахлёст. */
export const FLOORS: Rect[] = [
  YARD,
  [292, 298, 16, 60], // пролёт A: двор → площадка 1
  LANDING1,
  [186, 250, 16, 34], // пролёт B, низ
  [186, 204, 16, 26], // пролёт B, верх
  LANDING2,
  [290, 150, 16, 38], // пролёт C, низ
  [290, 104, 16, 24], // пролёт C, верх
  GALLERY,
];

/** Стёртые туманом ступени: пока Ника их не дорисует, пройти нельзя. */
export const GAPS = {
  gap1: [186, 228, 16, 24] as Rect,
  gap2: [290, 126, 16, 26] as Rect,
};
export type GapId = keyof typeof GAPS;

export interface TProp { key: string; x: number; y: number; solid?: [number, number] }

export const TW_PROPS: TProp[] = [
  { key: 'tw_bench', x: 96, y: 372, solid: [24, 3] },
  { key: 'tw_toolbox', x: TW.toolbox.x, y: TW.toolbox.y, solid: [14, 3] },
  { key: 'tw_lamp', x: 150, y: 390, solid: [3, 2] },
  { key: 'op_sign', x: 206, y: 374, solid: [4, 3] },
  { key: 'op_bush', x: 334, y: 378, solid: [14, 4] },
  { key: 'op_bush', x: 26, y: 389, solid: [23, 8] },
  { key: 'op_bush', x: 455, y: 389, solid: [23, 8] },
];

/** Пять веток для гнезда: две во дворе, по одной на площадках и на галерее. */
export const BRANCHES = [
  { x: 119, y: 386 },
  { x: 421, y: 390 },
  { x: 196, y: 293 },
  { x: 222, y: 197 },
  { x: 222, y: 82 },
];

/** Что можно осмотреть ПРОБЕЛОМ (тексты — в data/tower.ts). */
export const TW_LOOKS: { key: string; x: number; y: number; r: number }[] = [
  { key: 'door', x: 240, y: 352, r: 16 },
  { key: 'sign', x: 206, y: 372, r: 12 },
  { key: 'bench', x: 96, y: 370, r: 16 },
  { key: 'lamp', x: 150, y: 388, r: 10 },
  { key: 'window1', x: 237, y: 280, r: 14 },
  { key: 'window2', x: 237, y: 184, r: 14 },
  { key: 'tank', x: 240, y: 62, r: 30 },
  { key: 'view', x: 240, y: 108, r: 26 },
];

// ---------- фон ----------

function drawStairs(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  fill(ctx, x, y, w, h, P.ink2);
  for (let ty = y + h - 3; ty >= y; ty -= 4) {
    fill(ctx, x + 1, ty, w - 2, 2, P.metal);
    fill(ctx, x + 1, ty, w - 2, 1, P.metalLight);
    fill(ctx, x + 1, ty + 2, w - 2, 1, P.metalDark);
  }
  fill(ctx, x, y, 1, h, P.metalDark);
  fill(ctx, x + w - 1, y, 1, h, P.metalDark);
}

/** Дорисованные ступени — отдельная текстура поверх стёртого места. */
export function drawStepsCanvas(w: number, h: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w, h);
  drawStairs(ctx, 0, 0, w, h);
  return c;
}

function drawLanding(ctx: CanvasRenderingContext2D, [x, y, w, h]: Rect): void {
  fill(ctx, x, y, w, h, P.metalDark);
  for (let j = y + 1; j < y + h; j += 3) fill(ctx, x, j, w, 1, P.metal);
  for (let i = x + 2; i < x + w; i += 4) fill(ctx, i, y, 1, h, P.ink3);
  fill(ctx, x, y, w, 1, P.ink2);
  // перила по краю
  fill(ctx, x, y + h - 1, w, 1, P.metalLight);
  for (let i = x; i < x + w; i += 8) fill(ctx, i, y + h - 1, 1, 4, P.metalDark);
  fill(ctx, x, y + h + 3, w, 1, P.ink3);
}

/** Стёртое место: чистая бумага, пунктир карандаша. */
function drawErased(ctx: CanvasRenderingContext2D, [x, y, w, h]: Rect): void {
  fill(ctx, x, y, w, h, P.paper);
  for (let i = 0; i < w; i += 2) { px(ctx, x + i, y, P.pencil); px(ctx, x + i, y + h - 1, P.pencil); }
  for (let j = 0; j < h; j += 2) { px(ctx, x, y + j, P.pencil); px(ctx, x + w - 1, y + j, P.pencil); }
  for (let ty = y + 3; ty < y + h - 1; ty += 4) for (let i = 2; i < w - 2; i += 3) px(ctx, x + i, ty, P.paperDark);
}

export function drawTower(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(TW_W, TW_H);

  const sky = ctx.createLinearGradient(0, 0, 0, 315);
  sky.addColorStop(0, '#91b9dd');
  sky.addColorStop(.5, '#bdc8e4');
  sky.addColorStop(.79, '#efb8a5');
  sky.addColorStop(1, '#ffce91');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, TW_W, TW_H);

  // город вдали — серый, туман уже стёр его цвет
  for (const [from, to] of [[-6, 172], [306, TW_W + 6]]) {
    for (let x = from, i = 0; x < to; i++) {
      const w = 26 + Math.floor(hash(i, from, 52) * 12);
      const h = 34 + Math.floor(hash(i, from, 53) * 26);
      const top = 352 - h;
      disc(ctx, x + w / 2, top - 8, 9, P.fog);
      fill(ctx, x, top, w, h, P.pencil);
      fillPoly(ctx, [[x - 2, top + 1], [x + w / 2, top - 12], [x + w + 2, top + 1]], () => P.ink3);
      for (let wy = top + 6; wy < 344; wy += 10)
        for (let wx = x + 4; wx < x + w - 4; wx += 8) fill(ctx, wx, wy, 3, 4, hash(wx, wy, 54) > 0.7 ? P.paperDark : P.fog);
      x += w + 3;
    }
  }

  // ствол башни — кирпич
  const sx0 = 170, sx1 = 310, sy0 = 112, sy1 = 354;
  for (let y = sy0; y < sy1; y++)
    for (let x = sx0; x < sx1; x++) {
      const row = Math.floor((y - sy0) / 4), off = row % 2 ? 4 : 0;
      let col: string;
      if ((y - sy0) % 4 === 3 || (x - sx0 + off) % 8 === 7) col = P.mortar;
      else if (x > sx1 - 14 || x < sx0 + 5) col = P.brickDark;
      else col = hash(x >> 3, row, 55) > 0.8 ? P.brickLight : hash(x >> 3, row, 56) < 0.15 ? P.brickDark : P.brick;
      px(ctx, x, y, col);
    }
  for(const cx of [185,221,259,295]){
    const w=cx===185||cx===295?10:15;
    for(let x=-w;x<=w;x++){
      const top=136-Math.round(Math.sqrt(w*w-x*x));
      fill(ctx,cx+x,top,1,337-top,x<2-w?'#261b3488':'#130f241c');
      fill(ctx,cx+x,top,1,4,'#241c31aa');
    }
  }
  // цоколь
  // Два выступающих пояса кладки подчёркивают цилиндрический ствол.
  for (const y of [145, 245]) {
    fill(ctx, sx0 - 2, y, sx1 - sx0 + 4, 4, P.brickDark);
    fill(ctx, sx0 + 5, y, sx1 - sx0 - 18, 1, P.brickLight);
    for (let x = sx0 + 6; x < sx1 - 4; x += 8) px(ctx, x, y + 1, P.mortar);
  }
  for (let y = 336; y < sy1; y++) for (let x = sx0 - 2; x < sx1 + 2; x++) px(ctx, x, y, (x >> 3) % 2 === (y >> 3) % 2 ? P.fog : P.pencil);
  fill(ctx, sx0 - 2, 336, sx1 - sx0 + 4, 1, P.fogLight);
  // дверь с аркой и замком
  fill(ctx, 230, 326, 20, 28, P.woodDark);
  disc(ctx, 240, 327, 10, P.woodDark);
  fill(ctx, 232, 324, 16, 30, P.wood);
  disc(ctx, 240, 325, 8, P.wood);
  for (let x = 235; x < 248; x += 4) fill(ctx, x, 320, 1, 34, P.woodDark);
  fill(ctx, 244, 338, 3, 4, P.gold);
  // окна: нижнее разбито — оттуда дует
  for (const [wy, broken] of [[254, true], [158, false]] as const) {
    fill(ctx, 229, wy, 16, 20, P.brickDark);
    disc(ctx, 237, wy + 1, 8, P.brickDark);
    fill(ctx, 231, wy + 2, 12, 18, P.ink2);
    disc(ctx, 237, wy + 3, 6, P.ink2);
    if (broken) {
      for (const [a, b, c2, d] of [[231, 8, 236, 2], [236, 2, 239, 10], [239, 10, 243, 5]]) for (let i = 0; i <= 6; i++) px(ctx, a + ((c2 - a) * i) / 6, wy + b + ((d - b) * i) / 6, P.fogLight);
    } else {
      fill(ctx, 236, wy + 2, 1, 18, P.metalDark);
      fill(ctx, 231, wy + 10, 12, 1, P.metalDark);
      px(ctx, 233, wy + 5, P.water2);
    }
  }
  moonWash(ctx);
  windowGlow(ctx, 237, 167, 16);
  for (const wx of [232, 238]) {
    fill(ctx, wx, 161, 3, 6, P.goldDark);
    fill(ctx, wx, 170, 3, 6, P.strawLight);
  }
  // карниз под галереей
  fill(ctx, sx0 - 6, 108, sx1 - sx0 + 12, 6, P.brickDark);
  for (let x = sx0 - 4; x < sx1 + 4; x += 6) fill(ctx, x, 114, 3, 3, P.brickDark);
  fill(ctx, sx0 - 6, 108, sx1 - sx0 + 12, 1, P.brickLight);
  // кронштейны галереи
  for (const bx of [132, 160, 320, 348]) for (let i = 0; i < 10; i++) fill(ctx, bx + (bx < 240 ? i : -i), 108 + i, 2, 1, P.woodDark);

  // Кирпичный оголовок станционной башни с плоской крышкой.
  for(let y=19;y<66;y++)for(let x=170;x<310;x++){
    const row=Math.floor(y/3);
    const seam=y%3===0||(x+row%2*4)%8===0;
    px(ctx,x,y,seam?'#663e40':x<195?'#754040':hash(x>>3,row,6)>.55?'#a2543c':'#b36945');
  }
  for(const x of [182,213,252,289])fill(ctx,x,29,5,12,P.ink2);
  fill(ctx,166,17,148,4,P.ink);
  fill(ctx,171,16,138,1,P.wood);
  fill(ctx,170,53,140,2,P.woodDark);

  // Серая плитка верхней галереи, как и в бою с флюгером.
  const [gx, gy, gw, gh] = GALLERY;
  for (let y = gy; y < gy + gh; y++)
    for (let x = gx; x < gx + gw; x++) {
      const row = Math.floor((y-gy)/6);
      const col = Math.floor((x-gx)/14);
      const seam = (y-gy)%6===5 || (x-gx)%14===13;
      px(ctx,x,y,seam?'#414852':(y-gy)%6===0?'#afb3b4':hash(col,row,58)>.55?'#767c87':'#868995');
    }
  fill(ctx, gx, 64, gw, 2, P.ink3); // тень от бака
  // перила спереди (проход к лестнице открыт)
  for (let x = gx; x < gx + gw; x++) {
    if (x >= 288 && x <= 308) continue;
    px(ctx, x, gy + gh - 2, P.metalLight);
    if ((x - gx) % 8 === 0) fill(ctx, x, gy + gh - 2, 1, 5, P.metalDark);
  }
  fill(ctx, gx, gy + gh + 2, gw, 1, P.ink3);

  // лестницы и площадки
  for (const r of FLOORS.slice(1)) {
    if (r === LANDING1 || r === LANDING2 || r === GALLERY) continue;
    drawStairs(ctx, ...r);
  }
  drawLanding(ctx, LANDING1);
  drawLanding(ctx, LANDING2);
  for (const r of Object.values(GAPS)) drawErased(ctx, r);
  // тень от лестницы на стене
  for (const [x, y, w, h] of FLOORS.slice(1)) if (w === 16) for (let j = y; j < y + h; j += 2) px(ctx, x + w, j, P.brickDark);

  // двор: брусчатка
  for (let y = 352; y < TW_H; y++)
    for (let x = 0; x < TW_W; x++) {
      const row = Math.floor((y - 352) / 5), off = row % 2 ? 3 : 0;
      let col: string = (y - 352) % 5 === 4 || (x + off) % 7 === 6 ? P.cobbleDark : hash(x >> 2, row, 59) > 0.8 ? P.road : P.cobble;
      if (hash(x, y, 60) > 0.985) col = P.grass3; // травинки между камней
      px(ctx, x, y, col);
    }
  for (let x = 160; x < 320; x++) if (hash(x, 1, 61) < 0.7) px(ctx, x, 354, P.ink3); // тень башни
  fill(ctx, 0, 405, TW_W, 15, P.grass3);
  return c;
}

export const YARD_EDGE = YARD[1] + YARD[3];
export function yardFence() {
  const [c, ctx] = makeCanvas(TW_W, 19);
  for (const y of [7,14]) {
    fill(ctx,0,y,TW_W,3,P.woodDark);
    fill(ctx,0,y,TW_W,1,P.wood);
  }
  for (let x=1; x<TW_W; x+=7) {
    const y=Math.floor(hash(x,2,18)*3);
    fill(ctx,x,y+2,5,17,P.woodDark);
    fill(ctx,x,y+2,4,16,P.wood);
    fill(ctx,x+1,y+1,3,1,P.woodLight);
    fill(ctx,x,y+2,1,15,P.woodLight);
    px(ctx,x+2,y,P.woodLight);
    for (const d of [8,15]) px(ctx,x+2,d,P.ink2);
  }
  return c;
}

// ---------- предметы ----------

export function benchGrid(): PixelGrid {
  const g = new PixelGrid(28, 14);
  g.rect(1, 2, 26, 2, P.wood).rect(1, 4, 26, 1, P.woodDark);
  g.rect(1, 7, 26, 2, P.wood).rect(1, 9, 26, 1, P.woodDark);
  g.rect(3, 9, 2, 5, P.metalDark).rect(23, 9, 2, 5, P.metalDark);
  g.rect(3, 4, 1, 4, P.metalDark).rect(24, 4, 1, 4, P.metalDark);
  g.rect(9, 6, 6, 2, P.paper).set(10, 6, P.fogLight); // забытая газета
  return g.outline();
}

export function toolboxGrid(): PixelGrid {
  const g = new PixelGrid(16, 10);
  g.rect(1, 3, 14, 7, P.red);
  g.rect(1, 3, 14, 1, P.flowerPink);
  g.rect(1, 8, 14, 2, P.redDark);
  g.rect(5, 0, 6, 1, P.metalDark).rect(5, 0, 1, 3, P.metalDark).rect(10, 0, 1, 3, P.metalDark);
  g.rect(7, 5, 2, 2, P.gold);
  return g.outline();
}

export function lampGrid(): PixelGrid {
  const g = new PixelGrid(9, 36);
  g.rect(4, 8, 1, 28, P.metalDark);
  g.rect(3, 33, 3, 3, P.metalDark);
  g.rect(1, 2, 7, 6, P.paperDark);
  g.rect(2, 3, 5, 4, P.fogLight);
  g.rect(0, 1, 9, 1, P.metalDark).rect(3, 0, 3, 1, P.metalDark);
  return g.outline();
}

export function branchGrid(): PixelGrid {
  const g = new PixelGrid(13, 6);
  seg(g, 0, 4, 12, 2, P.wood);
  seg(g, 1, 5, 11, 3, P.woodDark);
  seg(g, 6, 3, 8, 0, P.wood);
  g.set(9, 0, P.grass2).set(12, 1, P.grass);
  return g.outline();
}

export function oilGrid(): PixelGrid {
  const g = new PixelGrid(11, 10);
  g.rect(3, 4, 6, 6, P.metal);
  g.rect(3, 4, 6, 1, P.metalLight);
  g.rect(7, 5, 2, 5, P.metalDark);
  seg(g, 3, 5, 0, 1, P.metalDark);
  g.rect(9, 5, 1, 3, P.metalDark).set(10, 6, P.metalDark);
  g.rect(5, 2, 2, 2, P.rust);
  return g.outline();
}

/** Гнездо: broken — разметано, sketch — дорисовано карандашом, color — в цвете. */
export function nestGrid(kind: 'broken' | 'sketch' | 'color'): PixelGrid {
  const g = new PixelGrid(38, 16);
  if (kind === 'broken') {
    for (let i = 0; i < 9; i++) {
      const x = 2 + Math.floor(hash(i, 1, 71) * 30), y = 6 + Math.floor(hash(i, 2, 71) * 8);
      seg(g, x, y, x + 4 + Math.floor(hash(i, 3, 71) * 4), y - 2 + Math.floor(hash(i, 4, 71) * 4), i % 2 ? P.pencil : P.fog);
    }
    return g;
  }
  const sketch = kind === 'sketch';
  const a = sketch ? P.paper : P.wood, b = sketch ? P.pencil : P.woodDark, inner = sketch ? P.paperDark : P.bagDark;
  for (let y = -5; y <= 5; y++)
    for (let x = -17; x <= 17; x++) {
      if ((x * x) / 289 + (y * y) / 25 > 1) continue;
      g.set(19 + x, 9 + y, (x + y * 3) % 5 === 0 ? b : a);
    }
  for (let y = -2; y <= 1; y++) for (let x = -11; x <= 11; x++) if ((x * x) / 121 + (y * y) / 4 <= 1) g.set(19 + x, 6 + y, inner);
  for (let i = 0; i < 7; i++) {
    const x = 3 + i * 5;
    seg(g, x, 8 + (i % 3), x + (i % 2 ? 4 : -3), 4 + (i % 2), b);
  }
  if (!sketch) g.set(14, 6, P.stork).set(15, 6, P.stork).set(23, 7, P.storkShade); // пух
  return g.outline(sketch ? P.pencil : P.outline);
}
