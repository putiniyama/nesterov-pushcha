import type Phaser from 'phaser';
import { makeCanvas } from './pixels';

// Размер на карте, высота опоры в кадре и глубина нижней полосы в пикселях мира.
// У яблони и цветущего дерева ствол смещён относительно середины кроны.
const foliage: Record<string, [size: number, base: number, band: number, trunk?: number]> = {
  op_tree: [60, .92, 3], op_pine: [56, .93, 2], py_appletree: [67, .90, 2, .425],
  op_bush: [30, .79, 3], pd_blossom: [66, .90, 2, .39], pd_maple: [69, .90, 2],
  op_log: [36, .79, 6], pd_gazebo: [65, .88, 5], op_rock: [21, .80, 3],
};

const DENSITY = 4;

/** Берём непрозрачную часть основания. У бревна дальний конец выше спила,
 * у лавки две отдельные ножки, у беседки ступенчатый настил. */
function contactMask(image: Phaser.GameObjects.Image, band: number) {
  const frame = image.frame;
  const w = Math.round(image.displayWidth * DENSITY);
  const h = Math.round(image.displayHeight * DENSITY);
  const base = Math.round(h * image.originY);
  const top = base - band * DENSITY;
  const [canvas, ctx] = makeCanvas(w + 4 * DENSITY, (band + 4) * DENSITY);
  // Каждый следующий слой чуть дальше от основания и светлее предыдущего.
  for (let i = 0; i < 9; i++) {
    ctx.globalAlpha = .32 * (1 - i / 9);
    ctx.drawImage(frame.source.image!, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
      2 * DENSITY - Math.floor(i / 2), i - top, w, h);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#091524';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

export function sceneryProp(scene: Phaser.Scene, x: number, y: number, key: string) {
  const entry = foliage[key];
  const image = entry
    ? scene.add.image(x, y, 'foliage', key).setDisplaySize(entry[0], entry[0])
    : scene.add.image(x, y, key);
  image.setOrigin(entry?.[3] ?? .5, entry?.[1] ?? 1).setDepth(y);

  const band = entry?.[2] ?? 2;
  const shade = 'contact_' + key;
  if (!scene.textures.exists(shade)) scene.textures.addCanvas(shade, contactMask(image, band));
  scene.add.image(x - image.displayWidth * image.originX - 2, y - band, shade)
    .setOrigin(0).setScale(1 / DENSITY).setDepth(.55);
  return image;
}
