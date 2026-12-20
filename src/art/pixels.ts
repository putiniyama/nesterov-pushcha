import { P } from './palette';

const litColors = new Map<string, string>();

function moonlit(color: string, highlight: boolean): string {
  const key = color + (highlight ? '+' : '-');
  const cached = litColors.get(key);
  if (cached) return cached;
  const rgb = parseInt(color.slice(1), 16);
  const light = highlight ? [198, 219, 244] : [16, 23, 45];
  const amount = highlight ? 0.19 : 0.17;
  const result = '#' + light.map((channel, i) => {
    const original = (rgb >> (16 - 8 * i)) & 255;
    return Math.round(original + (channel - original) * amount).toString(16).padStart(2, '0');
  }).join('');
  litColors.set(key, result);
  return result;
}

/** Сетка пикселей: рисуем по клеткам, потом добавляем обводку и переносим на canvas. */
export class PixelGrid {
  readonly data: (string | null)[];
  constructor(readonly w: number, readonly h: number) {
    this.data = new Array(w * h).fill(null);
  }
  set(x: number, y: number, c: string | null): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = c;
    return this;
  }
  get(x: number, y: number): string | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.data[y * this.w + x];
  }
  rect(x: number, y: number, w: number, h: number, c: string | null): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  }
  /** Обводка снаружи силуэта (4 соседа). */
  outline(c: string = P.outline): this {
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push([x, y]);
      }
    for (const [x, y] of add) this.set(x, y, c);
    return this;
  }
  mirrored(): PixelGrid {
    const g = new PixelGrid(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) g.set(this.w - 1 - x, y, this.get(x, y));
    return g;
  }
  /** Перекрасить все непустые пиксели в один цвет (силуэт). */
  silhouette(c: string): PixelGrid {
    const g = new PixelGrid(this.w, this.h);
    for (let i = 0; i < this.data.length; i++) g.data[i] = this.data[i] ? c : null;
    return g;
  }
  drawTo(ctx: CanvasRenderingContext2D, ox: number, oy: number, scale = 1, edgeLight = true): void {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = this.data[y * this.w + x];
        if (!c) continue;
        // Верхняя грань ткани, перьев и металла ловит лунный свет.
        // Сохраняем цвет глаз, контура и сигнала атаки.
        const shade = edgeLight && this.w >= 12 && c !== P.eye && c !== P.ink && c !== P.outline && c !== P.red;
        const upperEdge = this.get(x, y - 1) !== c;
        const lowerEdge = this.get(x, y + 1) !== c;
        ctx.fillStyle = shade && upperEdge !== lowerEdge ? moonlit(c, upperEdge) : c;
        ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
      }
  }
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

export function px(ctx: CanvasRenderingContext2D, x: number, y: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

export function fill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Линия Брезенхэма, толщина t. */
export function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, c: string, t = 1): void {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  ctx.fillStyle = c;
  for (;;) {
    ctx.fillRect(x0 - Math.floor(t / 2), y0 - Math.floor(t / 2), t, t);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

export function disc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, c: string): void {
  ctx.fillStyle = c;
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) ctx.fillRect(cx + x, cy + y, 1, 1);
}

/** Детерминированный «шум» для дизеринга. */
export function hash(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function pointInPoly(x: number, y: number, poly: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function fillPoly(ctx: CanvasRenderingContext2D, poly: number[][], colorAt: (x: number, y: number) => string | null): void {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs)), x1 = Math.ceil(Math.max(...xs));
  const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++)
      if (pointInPoly(x + 0.5, y + 0.5, poly)) {
        const c = colorAt(x, y);
        if (c) px(ctx, x, y, c);
      }
}

export function seg(g: PixelGrid, x0: number, y0: number, x1: number, y1: number, c: string, t = 1): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
    g.rect(x, y, t, t, c);
  }
}
