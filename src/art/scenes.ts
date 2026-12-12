import { P } from './palette';
import { makeCanvas, px, fill, line, disc, hash } from './pixels';
import { nikaFrame } from './characters';

export const SLIDE_W = 288;
export const SLIDE_H = 108;

function sky(ctx: CanvasRenderingContext2D, w: number, h: number, bands: string[]): void {
  const bh = h / bands.length;
  bands.forEach((c, i) => {
    fill(ctx, 0, Math.floor(i * bh), w, Math.ceil(bh) + 1, c);
    // дизеринг на стыке полос
    if (i > 0) for (let x = 0; x < w; x++) if ((x + i) % 2 === 0) px(ctx, x, Math.floor(i * bh) - 1, c);
  });
}

function pine(ctx: CanvasRenderingContext2D, x: number, base: number, h: number, c: string): void {
  for (let i = 0; i < h; i++) {
    const half = Math.floor(((h - i) / h) * (h / 3)) + (i % 3 === 0 ? 1 : 0);
    fill(ctx, x - half, base - i, half * 2 + 1, 1, c);
  }
}

function fogBands(ctx: CanvasRenderingContext2D, w: number, y0: number, y1: number, c: string, density: number, seed: number): void {
  for (let y = y0; y < y1; y++)
    for (let x = 0; x < w; x++) {
      const wave = Math.sin(x * 0.05 + y * 0.3 + seed) * 0.5 + 0.5;
      if (hash(x, y, seed) < density * wave) px(ctx, x, y, c);
    }
}

/** Фон заставки: ночная пуща, озеро и луна. 320×180 */
export function drawTitleBg(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(320, 180);
  sky(ctx, 320, 120, [P.night, P.night, P.night2, P.sky1, P.sky2]);
  for (let i = 0; i < 70; i++) px(ctx, Math.floor(hash(i, 1, 21) * 320), Math.floor(hash(i, 2, 21) * 90), hash(i, 3, 21) > 0.7 ? P.white : P.fogLight);
  disc(ctx, 252, 34, 12, P.sky1);
  disc(ctx, 252, 34, 10, P.moon);
  fill(ctx, 246, 32, 4, 2, P.fogLight);
  fill(ctx, 254, 38, 3, 1, P.fogLight);
  // озеро
  fill(ctx, 0, 120, 320, 60, P.waterDark);
  for (let y = 122; y < 180; y += 3)
    for (let x = 0; x < 320; x++) if (hash(x, y, 22) > 0.93) fill(ctx, x, y, 3, 1, P.water);
  // лунная дорожка
  for (let y = 124; y < 176; y += 2) {
    const w = 4 + Math.floor(hash(1, y, 23) * 8);
    fill(ctx, 248 - w / 2 + Math.floor(Math.sin(y) * 2), y, w, 1, P.moon);
  }
  // дальний и ближний лес
  for (let x = 0; x < 330; x += 7) pine(ctx, x, 122, 14 + Math.floor(hash(x, 0, 24) * 10), P.night2);
  for (let x = -4; x < 330; x += 11) pine(ctx, x, 124, 20 + Math.floor(hash(x, 0, 25) * 16), P.forest3);
  fill(ctx, 0, 120, 320, 4, P.forest3);
  fogBands(ctx, 320, 104, 132, P.fog, 0.35, 26);
  return c;
}

/** Иллюстрации пролога, 288×108 каждая. */
export function drawIntroSlide(i: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(SLIDE_W, SLIDE_H);
  const W = SLIDE_W, H = SLIDE_H;
  switch (i) {
    case 0: {
      // рельсы уходят на восток, закат
      sky(ctx, W, 64, [P.sky1, P.sky2, P.sky3, P.sky4, P.sky5]);
      fill(ctx, 0, 64, W, H - 64, P.grass3);
      for (let y = 64; y < H; y++) for (let x = 0; x < W; x++) if (hash(x, y, 30) > 0.9) px(ctx, x, y, P.grass);
      const vx = 150, vy = 64;
      for (let k = 0; k < 12; k++) {
        const t = (k / 12) ** 2;
        const y = vy + t * (H - vy);
        const half = 4 + t * 70;
        fill(ctx, vx - half, y, half * 2, 1 + Math.floor(t * 3), P.tie);
      }
      line(ctx, vx - 2, vy, vx - 74, H, P.rail, 2);
      line(ctx, vx + 2, vy, vx + 74, H, P.rail, 2);
      // вокзал слева
      fill(ctx, 20, 38, 70, 26, P.ink2);
      fill(ctx, 46, 22, 16, 16, P.ink2);
      fill(ctx, 50, 14, 8, 8, P.ink2);
      disc(ctx, 54, 30, 4, P.paperDark);
      line(ctx, 54, 30, 54, 27, P.ink); line(ctx, 54, 30, 56, 31, P.ink);
      for (let k = 0; k < 4; k++) fill(ctx, 26 + k * 16, 48, 6, 8, P.gold);
      // столб и провода
      fill(ctx, 230, 26, 2, 38, P.ink2);
      line(ctx, 200, 30, 288, 28, P.ink2);
      break;
    }
    case 1: {
      // старые карты, названия перечёркнуты
      fill(ctx, 0, 0, W, H, P.paperDark);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hash(x, y, 31) > 0.95) px(ctx, x, y, P.paper);
      for (let k = 0; k < 9; k++) {
        const y0 = 6 + k * 12;
        for (let x = 0; x < W; x += 2) px(ctx, x, y0 + Math.round(Math.sin(x * 0.04 + k) * 3), P.pencil);
      }
      for (let k = 0; k < 5; k++) {
        const x = 18 + k * 54, y = 18 + (k % 2) * 40;
        fill(ctx, x, y, 44, 14, P.paper);
        fill(ctx, x, y, 44, 1, P.ink3); fill(ctx, x, y + 13, 44, 1, P.ink3);
        fill(ctx, x, y, 1, 14, P.ink3); fill(ctx, x + 43, y, 1, 14, P.ink3);
        for (let j = 0; j < 5; j++) fill(ctx, x + 5 + j * 7, y + 5, 5, 4, P.pencil);
        if (k < 4) line(ctx, x + 2, y + 7, x + 41, y + 6, P.red, 1);
      }
      disc(ctx, 230, 90, 10, P.red);
      disc(ctx, 230, 90, 8, P.paperDark);
      break;
    }
    case 2: {
      // серый туман с озера
      sky(ctx, W, 56, [P.fogLight, P.fog, P.fog]);
      fill(ctx, 0, 56, W, H - 56, P.waterDark);
      for (let y = 58; y < H; y += 3) for (let x = 0; x < W; x++) if (hash(x, y, 32) > 0.9) fill(ctx, x, y, 4, 1, P.water);
      for (let x = 0; x < W + 8; x += 9) pine(ctx, x, 58, 10 + Math.floor(hash(x, 0, 33) * 8), P.ink3);
      fogBands(ctx, W, 30, 90, P.fogLight, 0.55, 34);
      fogBands(ctx, W, 60, 108, P.fog, 0.45, 35);
      break;
    }
    case 3: {
      // мир становится наброском: слева цвет, справа карандаш
      fill(ctx, 0, 0, W, H, P.paper);
      fill(ctx, 0, 0, W / 2, 80, P.sky5);
      fill(ctx, 0, 80, W / 2, H - 80, P.grass);
      for (let k = 0; k < 5; k++) {
        const x = 12 + k * 56, base = 80;
        const colored = x < W / 2 - 30;
        const hgt = 30 + (k % 2) * 10;
        if (colored) {
          fill(ctx, x, base - hgt, 40, hgt, P.wall);
          for (let j = 0; j < 8; j++) fill(ctx, x - 2 + j, base - hgt - 8 + j, 44 - j * 2, 1, P.roof);
          fill(ctx, x + 8, base - hgt + 10, 8, 8, P.gold);
          fill(ctx, x + 24, base - 14, 8, 14, P.roof2);
        } else {
          line(ctx, x, base, x, base - hgt, P.pencil); line(ctx, x + 40, base, x + 40, base - hgt, P.pencil);
          line(ctx, x - 2, base - hgt, x + 20, base - hgt - 12, P.pencil);
          line(ctx, x + 20, base - hgt - 12, x + 42, base - hgt, P.pencil);
          line(ctx, x, base, x + 40, base, P.pencil);
          for (let j = 0; j < 40; j += 3) if (hash(x + j, 1, 36) > 0.5) line(ctx, x + j, base - 2, x + j + 3, base - 6, P.paperDark);
        }
      }
      for (let y = 0; y < H; y++) if (y % 2) px(ctx, W / 2, y, P.pencil);
      break;
    }
    case 4: {
      // часы встали в 6:47
      fill(ctx, 0, 0, W, H, P.ink2);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hash(x, y, 37) > 0.97) px(ctx, x, y, P.ink3);
      const cx = W / 2, cy = H / 2;
      disc(ctx, cx, cy, 44, P.goldDark);
      disc(ctx, cx, cy, 41, P.paper);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        fill(ctx, cx + Math.sin(a) * 36 - 1, cy - Math.cos(a) * 36 - 1, k % 3 === 0 ? 3 : 2, k % 3 === 0 ? 3 : 2, P.ink);
      }
      const ah = ((6 + 47 / 60) / 12) * Math.PI * 2, am = (47 / 60) * Math.PI * 2;
      line(ctx, cx, cy, cx + Math.sin(ah) * 20, cy - Math.cos(ah) * 20, P.ink, 3);
      line(ctx, cx, cy, cx + Math.sin(am) * 32, cy - Math.cos(am) * 32, P.ink, 2);
      disc(ctx, cx, cy, 3, P.red);
      break;
    }
    default: {
      // одна жёлтая фигурка в сером мире
      fill(ctx, 0, 0, W, H, P.fog);
      fill(ctx, 0, 76, W, H - 76, P.pencil);
      for (let k = 0; k < 7; k++) {
        const x = k * 44 - 6, hgt = 34 + (k % 3) * 8;
        fill(ctx, x, 76 - hgt, 34, hgt, P.fogLight);
        line(ctx, x, 76 - hgt, x + 17, 66 - hgt, P.pencil); line(ctx, x + 17, 66 - hgt, x + 34, 76 - hgt, P.pencil);
        fill(ctx, x + 6, 76 - hgt + 8, 6, 6, P.fog);
      }
      fogBands(ctx, W, 40, 108, P.fogLight, 0.3, 38);
      nikaFrame('down', 0).drawTo(ctx, W / 2 - 16, 40, 2);
      break;
    }
  }
  return c;
}

export const INTRO_SLIDES = 6;

/** Полоса тумана для параллакса, бесшовная по горизонтали. */
export function drawFogStrip(w: number, h: number, color: string, seed: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const t = 1 - Math.abs(y - h / 2) / (h / 2);
      const wave = Math.sin((x / w) * Math.PI * 4 + seed) * 0.25 + 0.75;
      if (hash(x, y, seed) < t * t * wave * 0.6) px(ctx, x, y, color);
    }
  return c;
}
