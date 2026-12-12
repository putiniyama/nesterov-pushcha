import { makeCanvas } from './pixels';

/** Уточняет углы пиксельных силуэтов по соседним цветам без размытия границ. */
export function detailTerrain(source: HTMLCanvasElement): HTMLCanvasElement {
  const { width, height } = source;
  const input = source.getContext('2d')!.getImageData(0, 0, width, height);
  const pixels = new Uint32Array(input.data.buffer);
  const [canvas, ctx] = makeCanvas(width * 2, height * 2);
  const output = ctx.createImageData(canvas.width, canvas.height);
  const result = new Uint32Array(output.data.buffer);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const center = pixels[i];
      const above = y ? pixels[i - width] : center;
      const below = y + 1 < height ? pixels[i + width] : center;
      const left = x ? pixels[i - 1] : center;
      const right = x + 1 < width ? pixels[i + 1] : center;
      const corner = above !== below && left !== right;
      const top = 2 * y * canvas.width + 2 * x;
      result[top] = corner && above === left ? above : center;
      result[top + 1] = corner && above === right ? above : center;
      result[top + canvas.width] = corner && below === left ? below : center;
      result[top + canvas.width + 1] = corner && below === right ? below : center;
    }
  }
  ctx.putImageData(output, 0, 0);
  return canvas;
}
