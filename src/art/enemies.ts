import { P } from './palette';
import { PixelGrid, hash } from './pixels';
import { seg } from './battle';

// Враги локации 2 «Водонапорная башня»: Ржавый флюгер (Хранитель),
// Сквозняк и Голубь-набросок (Блёклые) и их снаряды.
// У каждого врага три кадра — как у пугала: idle / happy / hurt.

export type Face = 'idle' | 'happy' | 'hurt';
export const FACES: Face[] = ['idle', 'happy', 'hurt'];

/** Глаз 3×3: обычный, «^» (радость), «x» (больно). */
function eye(g: PixelGrid, x: number, y: number, face: Face, c: string = P.ink): void {
  if (face === 'idle') g.rect(x, y, 2, 2, c);
  else if (face === 'happy') g.set(x - 1, y + 1, c).set(x, y, c).set(x + 1, y, c).set(x + 2, y + 1, c);
  else g.set(x - 1, y - 1, c).set(x + 1, y - 1, c).set(x, y, c).set(x - 1, y + 1, c).set(x + 1, y + 1, c);
}

// ---------- Ржавый флюгер ----------

export const VANE_W = 48;
export const VANE_H = 72;

/** Петушок со стрелкой на шесте. Смотрит влево; повернуть на восток — отзеркалить. */
export function vane(face: Face): PixelGrid {
  const g = new PixelGrid(VANE_W, VANE_H);
  // шест и крепление
  g.rect(23, 28, 3, 40, P.metalDark);
  g.rect(23, 28, 1, 40, P.metal);
  g.rect(19, 64, 11, 3, P.metalDark);
  g.rect(17, 67, 15, 5, P.rustDark);
  g.rect(18, 67, 13, 1, P.rust);
  // крестовина (симметричная: флюгер разворачивается зеркально)
  g.rect(8, 44, 33, 2, P.metalDark);
  g.rect(6, 43, 3, 4, P.rust);
  g.rect(40, 43, 3, 4, P.rust);
  g.rect(23, 50, 3, 2, P.rust);
  // Кованая распорка и латунные заклёпки на оси флюгера.
  seg(g, 14, 46, 23, 54, P.metalDark);
  seg(g, 34, 46, 26, 54, P.metalDark);
  g.set(15, 46, P.metalLight).set(33, 46, P.metalLight).set(24, 45, P.gold);

  // стрелка
  g.rect(5, 26, 38, 2, P.metalDark);
  g.rect(1, 26, 1, 2, P.metal);
  g.rect(2, 25, 1, 4, P.metal);
  g.rect(3, 24, 2, 6, P.metal);
  g.rect(42, 23, 2, 8, P.rustDark);
  g.rect(44, 24, 2, 6, P.rust);

  // петушок
  for (let y = -5; y <= 5; y++)
    for (let x = -9; x <= 9; x++) {
      if ((x * x) / 81 + (y * y) / 25 > 1) continue;
      g.set(25 + x, 17 + y, y > 2 ? P.rustDark : hash(x, y, 31) > 0.85 ? P.rustLight : P.rust);
    }
  seg(g, 32, 14, 39, 4, P.rust, 2);
  seg(g, 33, 16, 43, 8, P.rustDark, 2);
  seg(g, 33, 18, 44, 14, P.rust, 2);
  g.rect(15, 10, 5, 7, P.rust);
  g.rect(12, 4, 7, 7, P.rust);
  g.rect(12, 1, 2, 3, P.red).rect(14, 2, 2, 2, P.red).rect(16, 1, 2, 3, P.red);
  g.rect(9, 7, 3, 2, P.gold);
  g.rect(13, 11, 2, 2, P.red);
  g.rect(22, 22, 1, 4, P.rustDark).rect(27, 22, 1, 4, P.rustDark);
  g.set(20, 15, P.rustLight).set(29, 13, P.rustLight).set(17, 6, P.rustLight);
  eye(g, 14, 6, face);
  if (face === 'idle') g.set(13, 5, P.ink).set(15, 4, P.ink); // сердитая бровь
  if (face === 'hurt') { g.set(30, 17, null).set(31, 18, null).set(21, 12, P.rustDark); }
  return g.outline();
}

// ---------- Сквозняк ----------

export const DRAFT_W = 36;
export const DRAFT_H = 32;

/** Холодный вихрь с лицом: дует щёки. */
export function draft(face: Face): PixelGrid {
  const g = new PixelGrid(DRAFT_W, DRAFT_H);
  for (let y = -10; y <= 10; y++)
    for (let x = -10; x <= 10; x++) {
      const d = x * x + y * y;
      if (d > 104) continue;
      g.set(16 + x, 14 + y, d > 60 && x + y > 2 ? P.fog : P.fogLight);
    }
  seg(g, 23, 20, 30, 25, P.fog, 3);
  seg(g, 30, 25, 34, 22, P.fogLight, 2);
  seg(g, 34, 22, 33, 18, P.fog, 1);
  seg(g, 5, 10, 1, 8, P.fogLight, 1);
  seg(g, 6, 17, 1, 18, P.fogLight, 1);
  // завиток внутри
  for (const [x, y] of [[11, 7], [12, 6], [14, 5], [16, 5], [18, 6], [21, 9], [22, 11]]) g.set(x, y, P.white);
  eye(g, 11, 12, face, P.ink3);
  eye(g, 19, 12, face, P.ink3);
  if (face === 'idle') { g.rect(15, 17, 3, 3, P.ink3); g.set(16, 18, P.fog); } // дует «о»
  else if (face === 'happy') { g.rect(14, 18, 5, 1, P.ink3); g.set(13, 17, P.ink3).set(19, 17, P.ink3); }
  else for (let i = 0; i < 5; i++) g.set(14 + i, 18 + (i % 2), P.ink3);
  g.set(9, 16, P.blush).set(22, 16, P.blush);
  return g.outline(P.ink3);
}

// ---------- Голубь-набросок ----------

export const PIGEON_W = 34;
export const PIGEON_H = 30;

/** Голубь, от которого туман оставил карандашный набросок: бумага, штриховка, рваный контур. */
export function pigeon(face: Face): PixelGrid {
  const g = new PixelGrid(PIGEON_W, PIGEON_H);
  for (let y = -7; y <= 7; y++)
    for (let x = -10; x <= 10; x++)
      if ((x * x) / 100 + (y * y) / 49 <= 1) g.set(18 + x, 17 + y, y > 4 ? P.paperDark : P.paper);
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y <= 17) g.set(9 + x, 9 + y, P.paper);
  g.rect(9, 11, 5, 6, P.paper);
  g.rect(27, 14, 6, 4, P.paper);
  g.set(33, 15, P.paper).set(33, 16, P.paper);
  g.set(8, 13, P.fogLight).set(9, 14, P.fogLight).set(10, 13, P.fogLight); // переливы на шее — недорисованы
  // штриховка крыла
  for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k += 2) g.set(15 + i * 3 + Math.floor(k / 3), 12 + k, P.pencil);
  g.rect(3, 9, 2, 1, P.pencil).set(4, 10, P.pencil);
  g.rect(16, 24, 1, 4, P.pencil).rect(21, 24, 1, 4, P.pencil);
  g.rect(14, 28, 4, 1, P.pencil).rect(19, 28, 4, 1, P.pencil);
  eye(g, 8, 8, face);
  g.outline(P.pencil);
  // контур местами стёрт
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.get(x, y) === P.pencil && hash(x, y, 41) < 0.14) g.set(x, y, null);
  return g;
}

// ---------- снаряды ----------

export function rustBullet(): PixelGrid {
  const g = new PixelGrid(4, 4);
  g.rect(0, 1, 4, 2, P.rust).rect(1, 0, 2, 4, P.rust);
  g.set(1, 1, P.rustLight).set(3, 2, P.rustDark).set(2, 3, P.rustDark);
  return g;
}

/** Стрелка флюгера; нарисована остриём вправо — поворачивается в полёте. */
export function arrowBullet(): PixelGrid {
  const g = new PixelGrid(11, 5);
  g.rect(0, 2, 8, 1, P.metalLight);
  g.rect(0, 1, 2, 3, P.rust);
  g.rect(8, 1, 1, 3, P.white).rect(9, 2, 1, 1, P.white);
  g.set(7, 0, P.white).set(7, 4, P.white);
  return g;
}

export function dustBullet(): PixelGrid {
  const g = new PixelGrid(5, 5);
  g.rect(1, 0, 3, 5, P.fogLight).rect(0, 1, 5, 3, P.fogLight);
  g.set(1, 1, P.white).set(3, 3, P.fog).set(2, 2, P.white);
  return g;
}

export function featherBullet(): PixelGrid {
  const g = new PixelGrid(4, 8);
  g.rect(1, 0, 2, 7, P.paper);
  g.rect(0, 2, 4, 3, P.paper);
  seg(g, 2, 0, 2, 7, P.pencil);
  g.set(0, 2, P.pencil).set(3, 4, P.pencil);
  return g;
}


// ---------- снаряды (новые атаки) ----------

/** Облачко сквозняка. */
export function puffBullet(): PixelGrid {
  const g = new PixelGrid(9, 7);
  g.rect(2, 1, 5, 5, P.fogLight).rect(1, 2, 7, 3, P.fogLight).rect(0, 3, 9, 2, P.fogLight);
  g.rect(2, 1, 2, 1, P.white).set(6, 5, P.fog).set(7, 4, P.fog);
  return g;
}

/** Снежинка. */
export function flakeBullet(): PixelGrid {
  const g = new PixelGrid(5, 5);
  g.rect(2, 0, 1, 5, P.white).rect(0, 2, 5, 1, P.white);
  g.set(0, 0, P.fogLight).set(4, 0, P.fogLight).set(0, 4, P.fogLight).set(4, 4, P.fogLight).set(2, 2, P.water2);
  return g;
}

/** Хлебная крошка. */
export function crumbBullet(): PixelGrid {
  const g = new PixelGrid(3, 3);
  g.rect(0, 0, 3, 3, P.coatShade).set(0, 0, P.coatLight).set(2, 2, P.bagDark);
  return g;
}

/** Голова голубя-наброска клювом вниз (атака «клевок»). */
export function beakBullet(): PixelGrid {
  const g = new PixelGrid(5, 8);
  g.rect(0, 0, 5, 5, P.paper).set(1, 2, P.ink).set(3, 2, P.ink);
  g.rect(2, 5, 1, 3, P.pencil).set(1, 5, P.pencil).set(3, 5, P.pencil);
  return g.outline(P.pencil);
}

/** Маленький голубь из стайки, летит влево. */
export function birdBullet(): PixelGrid {
  const g = new PixelGrid(8, 5);
  g.rect(1, 2, 6, 2, P.paper).set(0, 2, P.pencil);
  g.rect(3, 0, 2, 2, P.paper).set(7, 3, P.paper);
  return g.outline(P.pencil);
}

/** Красный контур поверх силуэта: Блёклый идёт в атаку. Кадр больше на 2 px с каждой стороны по 1. */
export function redRim(src: PixelGrid): PixelGrid {
  const g = new PixelGrid(src.w + 2, src.h + 2);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) g.set(x + 1, y + 1, src.get(x, y));
  return g.outline(P.red);
}
