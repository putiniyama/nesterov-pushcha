import { P } from './palette';
import { PixelGrid } from './pixels';
import { nikaFrame, HERO_H } from './characters';

// Всё для боя: позы героев, пугало, Искра, снаряды, иконки вещей, «!» над головой.
// Герои в бою стоят слева и смотрят вправо, поэтому позы рисуем «влево» и зеркалим.

function blit(dst: PixelGrid, src: PixelGrid, ox: number, oy: number): void {
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const c = src.get(x, y);
    if (c) dst.set(ox + x, oy + y, c);
  }
}

/** Линия по пикселям толщиной 1. */
export function seg(g: PixelGrid, x0: number, y0: number, x1: number, y1: number, c: string, t = 1): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
    g.rect(x, y, t, t, c);
  }
}

// ---------- Ника ----------

export const NIKA_BW = 28;
export const NIKA_BH = HERO_H;
const NX = 8; // где стоит тело внутри кадра (спереди место для карандаша)

export type NikaPose = 'idle0' | 'idle1' | 'attack1' | 'attack2' | 'attack3' | 'defend' | 'act1' | 'act2' | 'item' | 'spare' | 'hurt' | 'cheer';
export const NIKA_POSES: NikaPose[] = ['idle0', 'idle1', 'attack1', 'attack2', 'attack3', 'defend', 'act1', 'act2', 'item', 'spare', 'hurt', 'cheer'];

function nikaBase(frame = 0): PixelGrid {
  const g = new PixelGrid(NIKA_BW, NIKA_BH);
  blit(g, nikaFrame('left', frame, false), NX, 0);
  return g;
}

/** Убрать руку, нарисованную в кадре ходьбы (она у Ники «в кармане» плаща). */
function hideArm(g: PixelGrid): void {
  for (let y = 12; y <= 16; y++) g.rect(NX + 6, y, 2, 1, P.coat);
  g.rect(NX + 6, 17, 2, 1, P.coatShade);
}

function pencil(g: PixelGrid, x0: number, y0: number, x1: number, y1: number): void {
  seg(g, x0, y0, x1, y1, P.gold);
  g.set(x1, y1, P.ink3); // грифель
}

export function nikaPose(p: NikaPose): PixelGrid {
  const g = nikaBase(p === 'idle1' ? 2 : 0);
  const o = NX;
  switch (p) {
    case 'attack1': // замах карандашом за спину
      hideArm(g);
      seg(g, o + 8, 12, o + 11, 9, P.coatShade, 2);
      g.rect(o + 13, 8, 2, 2, P.skin);
      pencil(g, o + 14, 7, o + 17, 2);
      break;
    case 'attack2': // выпад — карандаш вперёд
      hideArm(g);
      g.rect(o + 1, 12, 6, 2, P.coatShade);
      g.rect(o - 1, 12, 2, 2, P.skin);
      g.rect(o - 6, 12, 5, 1, P.gold);
      g.set(o - 7, 12, P.skinShade).set(o - 8, 12, P.ink3);
      break;
    case 'attack3': // добивка вниз
      hideArm(g);
      seg(g, o + 5, 13, o + 2, 16, P.coatShade, 2);
      g.rect(o + 1, 17, 2, 2, P.skin);
      pencil(g, o, 19, o - 4, 22);
      break;
    case 'defend': // закрылась скетчбуком
      hideArm(g);
      g.rect(o - 1, 6, 5, 12, P.bag);
      g.rect(o - 1, 6, 1, 12, P.bagDark);
      g.rect(o + 3, 7, 1, 10, P.paper);
      g.set(o + 1, 11, P.gold); // значок на обложке
      g.rect(o + 4, 11, 1, 2, P.skin);
      break;
    case 'act1':
    case 'act2': { // рисует в раскрытом скетчбуке
      hideArm(g);
      g.rect(o - 2, 11, 7, 4, P.paper);
      g.rect(o + 1, 11, 1, 4, P.paperDark);
      g.rect(o - 2, 15, 7, 1, P.bag);
      g.set(o - 1, 12, P.pencil).set(o, 13, P.pencil).set(o + 3, 12, P.pencil).set(o + 2, 13, P.pencil);
      if (p === 'act1') { g.set(o + 3, 10, P.skin); pencil(g, o + 4, 9, o + 3, 10); g.set(o + 5, 8, P.gold); }
      else { g.set(o, 10, P.skin); g.set(o + 1, 9, P.gold).set(o + 2, 8, P.gold); g.set(o, 11, P.ink3); }
      break;
    }
    case 'item': // поднимает вещь (сама вещь — отдельный спрайт)
      hideArm(g);
      seg(g, o + 5, 12, o + 2, 8, P.coatShade, 2);
      g.rect(o + 1, 7, 2, 2, P.skin);
      break;
    case 'spare': // протянутая открытая ладонь
      hideArm(g);
      g.rect(o + 1, 11, 6, 2, P.coatShade);
      g.rect(o - 1, 10, 2, 3, P.skin);
      g.set(o - 1, 9, P.skin);
      break;
    case 'cheer': // рука вверх
      hideArm(g);
      g.rect(o + 6, 6, 2, 6, P.coatShade);
      g.rect(o + 6, 4, 2, 2, P.skin);
      g.set(o + 4, 9, P.skinShade); // улыбка
      break;
    case 'hurt': // зажмурилась
      g.set(o + 4, 6, P.skinShade).set(o + 3, 6, P.skinShade);
      g.set(o + 3, 8, P.ink3);
      break;
  }
  return g.outline().mirrored();
}

// ---------- Аист Тимофей ----------

export const STORK_BW = 28;
export const STORK_BH = 24;
const SX = 8;

export type StorkPose = 'idle0' | 'idle1' | 'attack1' | 'attack2' | 'defend' | 'act1' | 'act2' | 'item' | 'spare' | 'hurt';
export const STORK_POSES: StorkPose[] = ['idle0', 'idle1', 'attack1', 'attack2', 'defend', 'act1', 'act2', 'item', 'spare', 'hurt'];

function storkBody(g: PixelGrid, wing = true): void {
  const o = SX;
  g.rect(o + 6, 8, 7, 1, P.stork);
  g.rect(o + 5, 9, 9, 5, P.stork);
  g.rect(o + 6, 14, 7, 1, P.storkShade);
  if (wing) {
    g.rect(o + 10, 10, 5, 4, P.storkBlack);
    g.rect(o + 14, 11, 2, 2, P.storkBlack);
    g.set(o + 11, 10, P.ink3);
  }
  g.rect(o + 7, 15, 1, 7, P.beak);
  g.rect(o + 10, 15, 1, 7, P.beak);
  g.rect(o + 5, 22, 3, 1, P.beakDark);
  g.rect(o + 9, 22, 3, 1, P.beakDark);
}

/** Голова: hx,hy — левый верхний угол головы 4×3, клюв влево. */
function storkHead(g: PixelGrid, hx: number, hy: number, eye: string = P.eye): void {
  g.rect(hx, hy, 4, 3, P.stork);
  g.set(hx + 1, hy + 1, eye);
  g.rect(hx - 4, hy + 2, 4, 1, P.beak);
  g.rect(hx - 3, hy + 3, 3, 1, P.beakDark);
}

export function storkPose(p: StorkPose): PixelGrid {
  const g = new PixelGrid(STORK_BW, STORK_BH);
  const o = SX;
  switch (p) {
    case 'idle0':
    case 'idle1':
    case 'item': {
      const dy = p === 'idle1' ? 1 : 0;
      storkBody(g);
      g.rect(o + 5, 5 + dy, 2, 4, P.stork);
      g.set(o + 6, 6 + dy, P.storkShade);
      storkHead(g, o + 4, 2 + dy);
      break;
    }
    case 'attack1': // откинул голову назад
      storkBody(g);
      g.rect(o + 7, 3, 2, 6, P.stork);
      storkHead(g, o + 6, 0);
      break;
    case 'attack2': // клюёт вперёд
      storkBody(g);
      g.rect(o + 1, 7, 6, 2, P.stork);
      g.set(o + 3, 8, P.storkShade);
      g.rect(o - 3, 5, 4, 3, P.stork);
      g.set(o - 2, 6, P.eye);
      g.rect(o - 8, 7, 5, 1, P.beak);
      g.rect(o - 7, 8, 4, 1, P.beakDark);
      break;
    case 'defend': // закрылся крыльями
      storkBody(g, false);
      g.rect(o + 5, 6, 2, 3, P.stork);
      storkHead(g, o + 4, 4);
      g.rect(o + 3, 8, 11, 7, P.storkBlack);
      g.rect(o + 3, 8, 11, 1, P.storkShade);
      g.rect(o + 3, 9, 1, 6, P.ink3);
      break;
    case 'act1':
    case 'act2': // взмах крыльями
      storkBody(g, p === 'act2');
      g.rect(o + 5, 5, 2, 4, P.stork);
      storkHead(g, o + 4, 2);
      if (p === 'act1') {
        g.rect(o + 9, 2, 6, 7, P.stork);
        g.rect(o + 10, 0, 7, 3, P.storkBlack);
        g.rect(o + 15, 3, 2, 3, P.storkBlack);
      }
      break;
    case 'spare': // поклон
      storkBody(g);
      g.rect(o + 4, 7, 3, 2, P.stork);
      g.rect(o + 1, 7, 4, 3, P.stork);
      g.set(o + 2, 8, P.eye);
      seg(g, o + 1, 10, o - 1, 14, P.beak);
      seg(g, o + 2, 10, o, 14, P.beakDark);
      break;
    case 'hurt':
      storkBody(g);
      g.rect(o + 6, 4, 2, 5, P.stork);
      g.rect(o + 6, 2, 4, 3, P.stork);
      g.set(o + 7, 3, P.hurt);
      g.rect(o + 2, 3, 4, 1, P.beak);
      g.rect(o + 2, 5, 4, 1, P.beakDark);
      break;
  }
  return g.outline().mirrored();
}

// ---------- Пугало ----------

export const SCARE_W = 52;
export const SCARE_H = 74;
const OY = 7; // место над шляпой для пера

export type ScareFace = 'idle' | 'happy' | 'hurt';

export function scarecrow(face: ScareFace = 'idle'): PixelGrid {
  const g = new PixelGrid(SCARE_W, SCARE_H);
  const y = (v: number) => OY + v;
  // столб
  g.rect(24, y(22), 4, SCARE_H - y(22), P.wood);
  g.rect(27, y(22), 1, SCARE_H - y(22), P.woodDark);
  // перекладина-руки
  g.rect(4, y(27), 44, 3, P.wood);
  // рукава
  g.rect(7, y(25), 38, 6, P.shirt);
  g.rect(7, y(30), 38, 1, P.shirtDark);
  for (const x of [12, 19, 33, 40]) g.rect(x, y(25), 1, 6, P.shirtDark);
  // солома из рукавов (кисти)
  for (const [x, dir] of [[6, -1], [45, 1]] as const) {
    for (let i = 0; i < 6; i++) {
      const len = 3 + ((i * 7) % 3);
      seg(g, x, y(25 + i), x + dir * len, y(24 + i + (i % 2)), i % 2 ? P.strawDark : P.straw);
    }
  }
  // рубаха
  g.rect(17, y(24), 18, 20, P.shirt);
  g.rect(33, y(24), 2, 20, P.shirtDark);
  for (const row of [28, 32, 36, 40]) {
    g.rect(18, y(row), 6, 1, P.shirtDark).rect(27, y(row), 5, 1, P.shirtDark);
  }
  g.rect(25, y(26), 1, 16, P.shirtDark);
  g.set(24, y(29), P.paper).set(24, y(34), P.paper).set(24, y(39), P.paper);
  // заплатка
  g.rect(19, y(34), 4, 4, P.patch);
  g.set(19, y(34), P.redDark).set(22, y(37), P.redDark).set(20, y(35), P.paper).set(21, y(36), P.paper);
  // солома снизу и у ворота
  for (let x = 17; x <= 34; x++) {
    const len = 2 + ((x * 5) % 4);
    seg(g, x, y(44), x + ((x % 3) - 1), y(44 + len), x % 2 ? P.straw : P.strawDark);
  }
  for (let x = 20; x <= 31; x += 2) g.set(x, y(23), P.straw).set(x + 1, y(22), P.strawLight);

  // тыква
  const cx = 26, cy = y(16), rx = 10, ry = 7;
  for (let j = -ry; j <= ry; j++)
    for (let i = -rx; i <= rx; i++) {
      if ((i * i) / (rx * rx) + (j * j) / (ry * ry) > 1.05) continue;
      let c: string = P.pumpkin;
      if (i === -5 || i === 0 || i === 5) c = P.pumpkinDark;
      if (j > ry - 2) c = P.pumpkinDark;
      g.set(cx + i, cy + j, c);
    }
  g.rect(cx - 8, cy - 4, 2, 2, P.pumpkinLight);
  g.set(cx - 7, cy - 2, P.pumpkinLight);
  // лицо
  const carve = '#3a1c10', glow = P.gold;
  if (face === 'idle') {
    tri(g, cx - 5, cy - 2, carve, glow);
    tri(g, cx + 3, cy - 2, carve, glow);
  } else if (face === 'happy') {
    for (const ex of [cx - 5, cx + 3]) g.set(ex, cy - 1, carve).set(ex + 1, cy - 2, carve).set(ex + 2, cy - 1, carve);
  } else {
    for (const ex of [cx - 5, cx + 3]) g.set(ex, cy - 2, carve).set(ex + 2, cy - 2, carve).set(ex + 1, cy - 1, carve).set(ex, cy, carve).set(ex + 2, cy, carve);
  }
  // улыбка
  const wide = face === 'happy' ? 1 : 0;
  g.set(cx - 7 - wide, cy + 1, carve).set(cx + 7 + wide, cy + 1, carve);
  g.rect(cx - 6 - wide, cy + 2, 13 + wide * 2, 1, carve);
  g.rect(cx - 5, cy + 3, 11, 1 + wide, carve);
  for (const tx of [cx - 3, cx + 1, cx + 3]) g.set(tx, cy + 2, glow);
  if (face === 'hurt') g.rect(cx - 5, cy + 2, 11, 1, P.pumpkinDark);

  // шляпа: поля шире размаха рук
  g.rect(19, y(0), 14, 1, P.straw);
  g.rect(18, y(1), 16, 7, P.straw);
  g.rect(18, y(5), 16, 2, P.patch); // лента
  g.rect(0, y(8), 52, 2, P.straw);
  g.rect(2, y(10), 48, 1, P.strawDark);
  for (let x = 0; x < 52; x += 3) g.set(x, y(8 + (x % 2)), P.strawLight);
  for (let x = 19; x < 33; x += 3) g.set(x, y(2 + (x % 3)), P.strawDark);
  // перо Тимофея за лентой: белое, кончик чёрный
  seg(g, 32, y(6), 40, y(-5), P.stork, 2);
  seg(g, 33, y(7), 41, y(-4), P.storkShade);
  seg(g, 38, y(-3), 41, y(-7), P.storkBlack, 2);
  g.set(32, y(7), P.storkShade);

  return g.outline();
}

function tri(g: PixelGrid, x: number, y: number, c: string, glow: string): void {
  g.rect(x, y, 3, 1, c);
  g.set(x + 1, y + 1, c);
  g.set(x + 1, y, glow);
}

/** Шляпа отдельно — для атаки «Шляпа по ветру». */
export function hatBullet(): PixelGrid {
  const g = new PixelGrid(26, 8);
  g.rect(8, 0, 10, 1, P.straw);
  g.rect(7, 1, 12, 4, P.straw);
  g.rect(7, 3, 12, 1, P.patch);
  g.rect(0, 5, 26, 2, P.straw);
  g.rect(1, 7, 24, 1, P.strawDark);
  return g.outline();
}

// ---------- Искра и снаряды ----------

export function sparkGrid(): PixelGrid {
  const g = new PixelGrid(9, 9);
  for (let y = -4; y <= 4; y++)
    for (let x = -4; x <= 4; x++) {
      const d = Math.abs(x) + Math.abs(y);
      if (d <= 1) g.set(4 + x, 4 + y, P.sparkCore);
      else if (d <= 3) g.set(4 + x, 4 + y, P.spark);
      else if ((x === 0 || y === 0) && d <= 4) g.set(4 + x, 4 + y, P.gold);
    }
  return g;
}

export function strawBullet(): PixelGrid {
  const g = new PixelGrid(4, 8);
  seg(g, 2, 0, 1, 7, P.straw);
  seg(g, 3, 0, 2, 7, P.strawDark);
  g.set(1, 0, P.strawLight);
  return g;
}

export function seedBullet(): PixelGrid {
  const g = new PixelGrid(4, 5);
  g.rect(1, 0, 2, 5, P.paper);
  g.rect(0, 1, 4, 3, P.paper);
  g.rect(3, 1, 1, 3, P.paperDark);
  g.set(1, 1, P.white);
  return g.outline(P.ink3);
}

// ---------- мелочи ----------

export function sparkle(): PixelGrid {
  const g = new PixelGrid(5, 5);
  g.rect(2, 0, 1, 5, P.white).rect(0, 2, 5, 1, P.white).set(2, 2, P.gold);
  return g;
}

export function exclaim(): PixelGrid {
  const g = new PixelGrid(9, 13);
  g.rect(1, 0, 7, 10, P.white);
  g.rect(0, 1, 9, 8, P.white);
  g.set(3, 10, P.white).set(2, 11, P.white).set(3, 11, P.white).set(2, 12, P.white);
  g.rect(4, 2, 1, 4, P.red).rect(3, 2, 3, 3, P.red).set(4, 7, P.red);
  return g.outline();
}

export function itemIcon(kind: 'pie' | 'berries' | 'feather' | 'horseshoe' | 'stamp' | 'loupe' | 'horn' | 'page'): PixelGrid {
  if (kind === 'loupe') {
    const g = new PixelGrid(11, 11);
    g.rect(2, 1, 5, 5, P.water2).rect(3, 2, 3, 3, P.moon).set(3, 2, P.white);
    g.rect(2, 0, 5, 1, P.goldDark).rect(2, 6, 5, 1, P.goldDark).rect(1, 1, 1, 5, P.goldDark).rect(7, 1, 1, 5, P.goldDark);
    seg(g, 6, 6, 9, 9, P.woodDark, 2);
    g.set(7, 7, P.wood);
    return g.outline();
  }
  if (kind === 'horn') {
    const g = new PixelGrid(11, 11);
    seg(g, 2, 2, 5, 7, P.gold, 2);
    seg(g, 5, 7, 8, 5, P.goldDark, 2);
    g.rect(7, 2, 3, 4, P.gold).set(8, 3, P.ink).set(2, 1, P.moon);
    return g.outline();
  }
  if (kind === 'page') {
    const g = new PixelGrid(11, 11);
    g.rect(2, 1, 7, 9, P.paper).rect(7, 1, 2, 2, P.paperDark).set(8, 1, null);
    g.rect(3, 4, 4, 1, P.pencil).rect(3, 6, 5, 1, P.pencil).rect(3, 8, 3, 1, P.pencil);
    return g.outline();
  }
  const g = new PixelGrid(9, 7);
  if (kind === 'stamp') {
    g.rect(1, 0, 7, 7, P.paper);
    for (let i = 1; i < 8; i += 2) { g.set(i, 0, null); g.set(i, 6, null); }
    g.rect(2, 2, 5, 3, P.water2).rect(2, 4, 5, 1, P.water).set(5, 2, P.white);
  } else if (kind === 'horseshoe') {
    g.rect(1, 0, 2, 6, P.metal).rect(6, 0, 2, 6, P.metal).rect(2, 5, 5, 2, P.metal);
    g.set(1, 0, P.metalLight).set(6, 0, P.metalLight).set(1, 2, P.metalDark).set(7, 2, P.metalDark).set(4, 6, P.metalLight);
  } else if (kind === 'pie') {
    g.rect(1, 2, 7, 4, P.coatShade);
    g.rect(2, 1, 5, 1, P.coatLight);
    g.rect(1, 2, 7, 1, P.coat);
    g.set(3, 3, P.bagDark).set(5, 4, P.bagDark);
  } else if (kind === 'feather') {
    seg(g, 1, 6, 7, 0, P.stork, 1);
    seg(g, 2, 6, 7, 1, P.storkShade, 1);
    g.rect(6, 0, 2, 2, P.storkBlack);
    g.set(0, 6, P.beak);
  } else {
    for (const [x, y] of [[2, 3], [5, 3], [3, 5], [6, 5]]) { g.rect(x, y, 2, 2, P.red); g.set(x, y, P.flowerPink); }
    g.rect(3, 1, 3, 1, P.grass).set(4, 2, P.grass);
  }
  return g.outline();
}

/** Что остаётся от развеянного пугала: кучка соломы, сверху шляпа с пером. */
export const HAY_W = 46;
export const HAY_H = 30;
export function hayPile(): PixelGrid {
  const g = new PixelGrid(HAY_W, HAY_H);
  // кучка
  for (let y = 0; y < 14; y++) {
    const half = Math.round(4 + (y / 13) * 18);
    for (let x = -half; x <= half; x++) {
      const c = (x * 3 + y * 5) % 7 === 0 ? P.strawDark : (x + y) % 5 === 0 ? P.strawLight : P.straw;
      g.set(23 + x, 16 + y, c);
    }
  }
  for (let i = 0; i < 9; i++) seg(g, 6 + i * 4, 28, 3 + i * 4 + (i % 3) * 2, 22 + (i % 2) * 2, i % 2 ? P.strawDark : P.straw);
  seg(g, 2, 27, 0, 24, P.straw);
  seg(g, 43, 27, 45, 23, P.strawDark);
  // шляпа набекрень
  g.rect(14, 13, 22, 2, P.straw).rect(15, 15, 20, 1, P.strawDark);
  g.rect(19, 7, 12, 6, P.straw).rect(19, 10, 12, 2, P.patch);
  g.rect(20, 6, 10, 1, P.straw);
  // перо Тимофея
  seg(g, 30, 10, 36, 2, P.stork, 2);
  seg(g, 35, 3, 37, 0, P.storkBlack, 2);
  return g.outline();
}
