import { P } from './palette';

/** Мягкий ореол вокруг освещённых окон; растрируется один раз вместе с фоном. */
export function windowGlow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, radius);
  glow.addColorStop(0, '#ffcb8055');
  glow.addColorStop(1, '#ffcb8000');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** Холодный свет идёт сверху справа; затенённая сторона сохраняет детали. */
export function moonWash(ctx: CanvasRenderingContext2D): void {
  const { width, height } = ctx.canvas;
  const light = ctx.createLinearGradient(0, height, width, 0);
  light.addColorStop(0, P.night + '80');
  light.addColorStop(0.55, P.night2 + '39');
  light.addColorStop(1, P.water2 + '24');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
  // Свет у верхушек и холодная тень у ног связывают передний и дальний планы.
  const depth = ctx.createLinearGradient(0, height * 0.1, 0, height);
  depth.addColorStop(0, '#bbd7e813');
  depth.addColorStop(0.55, '#bbd7e800');
  depth.addColorStop(1, '#101e392d');
  ctx.fillStyle = depth;
  ctx.fillRect(0, 0, width, height);
}
