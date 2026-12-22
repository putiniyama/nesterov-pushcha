import type { SaveData } from '../state/GameState';
import { P as base, rgb } from './palette';
import { moonWash, windowGlow } from './nightLight';
import { makeCanvas, px, fill, line, disc, hash, fillPoly, pointInPoly } from './pixels';
import { LOCATIONS } from '../data/locations';

// На маленькой карте зелень и охра должны явно отличаться от серого тумана.
const P = {
  ...base,
  grass: '#429366', grass2: '#61ac6b', grass3: '#30775a',
  field: '#eeb85c', field2: '#d99343', hill: '#8aba68', hill2: '#e7c36d',
  forest: '#155e55', forest2: '#339064', forest3: '#153d49',
  water: '#227bb5', water2: '#83dfed', roof: '#ea543b', roof2: '#ba3827',
};

export const MAP_W = 320;
export const MAP_H = 180;

// Стилизованный контур Нестеровского района (не в масштабе).
export const DISTRICT: number[][] = [
  [30, 40], [60, 24], [120, 18], [180, 16], [240, 20], [292, 28], [300, 60], [294, 100],
  [302, 126], [290, 158], [250, 168], [200, 168], [150, 166], [100, 158], [60, 142], [34, 110], [24, 72],
];
// Индексы вершин, между которыми идёт госграница (восток — Литва, юг — Польша).
const BORDER_FROM = 5, BORDER_TO = 13;

const FOREST: number[][] = [
  [112, 154], [128, 132], [160, 120], [200, 122], [236, 132], [252, 150], [246, 170], [104, 170],
];
const RIVER: number[][] = [[128, 14], [134, 36], [126, 58], [136, 80], [132, 100], [140, 122], [136, 144], [142, 172]];
const RAILWAY: number[][] = [[20, 50], [80, 48], [140, 47], [204, 46], [262, 41], [306, 38]];
const OLD_RAIL: number[][] = [[98, 16], [118, 62], [132, 100], [146, 132], [156, 172]];
const LAKE = { x: 274, y: 146, rx: 17, ry: 12 };

function inLake(x: number, y: number): boolean {
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  const a = Math.atan2(dy, dx);
  const r = 1 + 0.16 * Math.sin(3 * a) + 0.1 * Math.cos(5 * a + 1) + 0.06 * Math.sin(7 * a + 2);
  return Math.hypot(dx, dy) < r;
}

function polyline(ctx: CanvasRenderingContext2D, pts: number[][], c: string, t = 1): void {
  for (let i = 0; i < pts.length - 1; i++) line(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c, t);
}

function samplePolyline(pts: number[][], step: number): [number, number, number, number][] {
  // точки вдоль ломаной + направление
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    for (let d = 0; d < len; d += step) out.push([x0 + ((x1 - x0) * d) / len, y0 + ((y1 - y0) * d) / len, (x1 - x0) / len, (y1 - y0) / len]);
  }
  return out;
}

function house(ctx: CanvasRenderingContext2D, x: number, y: number, roof: string = P.roof): void {
  fill(ctx, x, y + 2, 4, 2, P.wall);
  fill(ctx, x, y + 1, 4, 1, roof);
  fill(ctx, x + 1, y, 2, 1, roof);
  px(ctx, x + 1, y + 3, P.ink3);
}

/** Цветная карта района без тумана. */
export function drawMapColor(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(MAP_W, MAP_H);
  fill(ctx, 0, 0, MAP_W, MAP_H, P.ink);
  // фон-«бумага» за пределами района: редкие точки
  for (let y = 0; y < MAP_H; y += 1)
    for (let x = 0; x < MAP_W; x += 1) if (hash(x, y, 1) > 0.985) px(ctx, x, y, P.ink3);

  // земля
  fillPoly(ctx, DISTRICT, (x, y) => {
    const h = hash(x, y, 2);
    return h > 0.86 ? P.grass2 : h < 0.1 ? P.grass3 : P.grass;
  });

  // поля у Ясной Поляны
  const fields = [[78, 26, 22, 12], [102, 24, 20, 10], [84, 52, 18, 12], [56, 44, 20, 14], [150, 24, 26, 12], [222, 52, 24, 12]];
  fields.forEach(([fx, fy, fw, fh], i) => {
    for (let y = fy; y < fy + fh; y++)
      for (let x = fx; x < fx + fw; x++)
        if (pointInPoly(x, y, DISTRICT)) px(ctx, x, y, (x + y + i) % 4 < 2 ? P.field : P.field2);
  });

  // лес (Роминтенская пуща / Красный лес)
  fillPoly(ctx, FOREST, (x, y) => (pointInPoly(x + 0.5, y + 0.5, DISTRICT) ? P.forest : null));
  for (let y = 112; y < 172; y += 3)
    for (let x = 100; x < 256; x += 3) {
      const jx = x + Math.floor(hash(x, y, 3) * 3), jy = y + Math.floor(hash(x, y, 4) * 2);
      if (!pointInPoly(jx, jy, FOREST) || !pointInPoly(jx, jy + 2, DISTRICT)) continue;
      // ёлочка 3×4
      px(ctx, jx + 1, jy, P.forest2);
      fill(ctx, jx, jy + 1, 3, 1, P.forest2);
      px(ctx, jx + 1, jy + 2, P.forest3);
    }
  // отдельные рощи
  for (const [gx, gy, r] of [[60, 120, 8], [250, 70, 7], [96, 76, 5], [46, 86, 6]] as const)
    for (let y = -r; y <= r; y += 3)
      for (let x = -r; x <= r; x += 3)
        if (x * x + y * y <= r * r) {
          const jx = gx + x + Math.floor(hash(x, y, 7) * 2);
          px(ctx, jx + 1, gy + y, P.forest2);
          fill(ctx, jx, gy + y + 1, 3, 1, P.forest);
          px(ctx, jx + 1, gy + y + 2, P.forest3);
        }

  // возвышенность: контуры
  const hx = 272, hy = 82;
  for (let y = -22; y <= 22; y++)
    for (let x = -26; x <= 26; x++) {
      const d = Math.sqrt((x / 26) ** 2 + (y / 22) ** 2);
      if (d > 1) continue;
      const ring = Math.floor(d * 4);
      const edge = Math.abs(d * 4 - Math.round(d * 4)) < 0.09;
      if (edge && d > 0.1) px(ctx, hx + x, hy + y, P.hill);
      else if (ring === 0) px(ctx, hx + x, hy + y, hash(x, y, 5) > 0.5 ? P.hill2 : P.field2);
    }

  // просёлочные дороги
  const roads = [
    [[204, 46], [180, 66], [140, 84], [100, 92], [74, 92]],
    [[204, 46], [196, 80], [170, 110], [150, 138]],
    [[150, 138], [200, 136], [262, 128]],
    [[108, 44], [96, 70], [74, 92]],
  ];
  for (const r of roads) samplePolyline(r, 1).forEach(([x, y], k) => { if (k % 5 !== 4) px(ctx, x, y, P.road); });

  // река Красная
  polyline(ctx, RIVER, P.water, 2);
  for (const [x, y] of samplePolyline(RIVER, 5)) px(ctx, x, y, P.water2);

  // озёра
  for (let y = LAKE.y - LAKE.ry - 2; y <= LAKE.y + LAKE.ry + 2; y++)
    for (let x = LAKE.x - LAKE.rx - 2; x <= LAKE.x + LAKE.rx + 2; x++) {
      if (inLake(x, y)) px(ctx, x, y, (y % 4 === 0 && hash(x, y, 6) > 0.6) ? P.water2 : P.water);
      else if (inLake(x - 1, y) || inLake(x + 1, y) || inLake(x, y - 1) || inLake(x, y + 1)) px(ctx, x, y, P.field);
    }
  disc(ctx, 240, 156, 3, P.water); // Мариново
  px(ctx, 239, 155, P.water2);

  // железная дорога на восток
  for (const [x, y] of samplePolyline(RAILWAY, 3)) {
    if (!pointInPoly(x, y, DISTRICT) && (x < 24 || x > 304)) continue;
    fill(ctx, x, y - 1, 1, 3, P.tie);
  }
  polyline(ctx, RAILWAY, P.rail);
  // старая линия через мост — пунктир
  samplePolyline(OLD_RAIL, 2).forEach(([x, y], i) => { if (i % 2 === 0 && pointInPoly(x, y, DISTRICT)) px(ctx, x, y, P.tie); });
  // мост
  fill(ctx, 128, 98, 9, 4, P.ink3);
  fill(ctx, 128, 98, 9, 1, P.wall);
  px(ctx, 130, 102, P.ink3); px(ctx, 134, 102, P.ink3);

  // Нестеров
  for (const [x, y, r] of [[196, 36, 0], [202, 34, 1], [210, 36, 0], [214, 48, 1], [198, 50, 0], [206, 52, 0], [190, 44, 1], [220, 40, 0], [180, 50, 1], [176, 62, 0]] as const)
    house(ctx, x, y, r ? P.roof2 : P.roof);
  // вокзал
  fill(ctx, 200, 40, 10, 4, P.wall);
  fill(ctx, 200, 39, 10, 1, P.roof2);
  fill(ctx, 204, 36, 2, 3, P.wall);
  px(ctx, 204, 37, P.ink3);
  // Опушка за городом: кромка леса и поле
  for (const [x, y] of [[230, 50], [235, 52], [240, 55], [222, 51], [238, 62], [244, 60]] as const) {
    disc(ctx, x, y, 2, P.forest);
    px(ctx, x - 1, y - 1, P.forest2);
  }
  fill(ctx, 224, 62, 1, 2, P.wall); // пугало
  fill(ctx, 223, 62, 3, 1, P.tie);
  // водонапорная башня
  fill(ctx, 167, 52, 2, 6, P.roof2);
  fill(ctx, 165, 49, 6, 3, P.roof);
  px(ctx, 168, 48, P.roof2);
  // Чистые Пруды: кирха и пруд
  fill(ctx, 70, 84, 6, 5, P.wall);
  fill(ctx, 71, 79, 2, 5, P.wall);
  px(ctx, 71, 78, P.roof2); px(ctx, 72, 78, P.roof2);
  fill(ctx, 70, 84, 6, 1, P.roof);
  house(ctx, 80, 88); house(ctx, 64, 94);
  disc(ctx, 82, 98, 2, P.water);
  // Ясная Поляна
  house(ctx, 104, 36); house(ctx, 112, 38, P.roof2); house(ctx, 100, 50);
  // Краснолесье
  house(ctx, 146, 132); house(ctx, 154, 134, P.roof2); house(ctx, 148, 142);

  // граница района
  for (let i = 0; i < DISTRICT.length; i++) {
    const a = DISTRICT[i], b = DISTRICT[(i + 1) % DISTRICT.length];
    const border = i >= BORDER_FROM && i < BORDER_TO;
    samplePolyline([a, b], 1).forEach(([x, y], k) => {
      if (border) { if (k % 4 < 2) px(ctx, x, y, P.border); }
      else px(ctx, x, y, P.grass3);
    });
  }

  ctx.save();
  ctx.globalAlpha = .5;
  moonWash(ctx);
  ctx.restore();
  windowGlow(ctx, 205, 42, 9);
  for (const x of [201, 204, 207]) px(ctx, x, 42, P.gold);
  // тропа между точками
  const path = LOCATIONS.map((l) => [l.x, l.y]);
  samplePolyline(path, 3).forEach(([x, y]) => px(ctx, x, y, P.paper));
  return c;
}

/** Любой исход главы возвращает краски. Когда пройдены все главы, туман уходит целиком. */
export function composeMap(dst: CanvasRenderingContext2D, color: HTMLCanvasElement, completed: SaveData['completed']): void {
  dst.clearRect(0, 0, MAP_W, MAP_H);
  dst.drawImage(color, 0, 0);
  const places = LOCATIONS.filter(loc => completed[loc.id]);
  if (places.length === LOCATIONS.length) return;
  const img = dst.getImageData(0, 0, MAP_W, MAP_H);
  const d = img.data;
  const [fr, fg, fb] = rgb(P.fog);
  for (let y = 0; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++) {
      // Мягкий край с дизерингом в последних шести пикселях.
      const radius = 36 - 6 * hash(x, y, 9);
      if (places.some(p => (x-p.x)**2 + (y-p.y)**2 < radius**2)) continue;
      if (!pointInPoly(x + 0.5, y + 0.5, DISTRICT)) continue; // за границей района туман не рисуем
      const i = (y * MAP_W + x) * 4;
      const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
      // в туман: серо-лиловая гамма, чуть светлее
      const k = 0.18 + l * 0.85;
      d[i] = Math.round(fr * k);
      d[i + 1] = Math.round(fg * k);
      d[i + 2] = Math.round(fb * (k + 0.04));
    }
  dst.putImageData(img, 0, 0);
}
