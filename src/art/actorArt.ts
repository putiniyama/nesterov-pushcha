import { detailTerrain } from './detailTerrain';
import { PixelGrid, makeCanvas } from './pixels';
import { P } from './palette';

export const ACTOR_DENSITY = 4;

/** Мелкие штрихи поверх цветовых пятен: металл, перья, строчки и сгибы бумаги. */
const accents: Record<string, [string, string][]> = {
  scarecrow: [
    [P.strawLight, 'M3 16 Q21 13.8 48 16 M19 12 Q23 10 31 11'],
    [P.gold, 'M23 13 l2 -1 2 1 -2 1.4 Z'],
    [P.paperDark, 'M18 37 Q20 38 22 37 M30 38 l2 -1 M20 46 l2 -2'],
  ],
  vane: [[P.rustLight, 'M17 14 Q21 21 29 18 Q24 18 21 15'], [P.metal, 'M8 26.5 H39 M24 33 V42 M25 55 V62']],
  pigeon: [[P.ink3, 'M13 14 Q16 21 25 20 M15 14 Q18 18 24 18'], [P.fogLight, 'M7 6 Q9 4.5 11 7']],
  draft: [[P.moon, 'M7 13 Q7 7 15 6 M19 20 Q24 24 29 23'], [P.water2, 'M10 19 Q13 22 17 21']],
  gadfly: [[P.water2, 'M10 8 Q9 5 5 3 M16 8 Q17 4 21 3'], [P.moon, 'M7 4 l1.8 .2 M18 4 l2 -.4']],
  saddle: [[P.goldDark, 'M14 13 h3 v3 h-3 Z'], [P.paper, 'M17 10 Q22 10 26 6 M6 14 Q9 15 12 14']],
  stallion: [[P.paperDark, 'M17 10 Q20 13 24 14 M26 23 Q31 17 38 20 M46 22 Q50 21 51 24']],
  typo: [[P.water2, 'M8 8 Q12 7 19 8 M8 22 v4 q2 2 7 1 M24.5 16 l1 -.4']],
  hush: [[P.white, 'M13 12 Q17 13 20 9 M26 6 Q30 4 34 6'], [P.fog, 'M4 12 q1.5 3 4 3']],
  letter: [[P.white, 'M6 14 L24 25 M6 36 l10 -8'], [P.goldDark, 'M24 28 q1 -2 4 -1 M26 27 l1 1']],
  locked_tracker: [[P.pencil, 'M2 3.2 Q7 4 13 2.8 M12 13 l2 1']],
  locked_master: [[P.pencil, 'M5 2 Q10 1.5 14 3.6 M14 11 v5']],
  locked_musician: [[P.pencil, 'M4 12 v4 M6 12 v4 M8 12 v4 M10 12 v4']],
};

/** Каждый кадр увеличивается отдельно, чтобы его край не брал цвет соседней позы. */
export function paintActor(grid: PixelGrid, texture: string, pose = ''): HTMLCanvasElement {
  const [base, ctx] = makeCanvas(grid.w, grid.h);
  grid.drawTo(ctx, 0, 0, 1, false);
  const canvas = detailTerrain(detailTerrain(base));
  const ink = canvas.getContext('2d')!;
  ink.scale(ACTOR_DENSITY, ACTOR_DENSITY);
  ink.globalCompositeOperation = 'source-atop';
  const light = ink.createLinearGradient(0, 0, grid.w * 0.65, grid.h);
  light.addColorStop(0, '#dde7f41c');
  light.addColorStop(0.48, '#ffffff00');
  light.addColorStop(1, '#161b3d34');
  ink.fillStyle = light;
  ink.fillRect(0, 0, grid.w, grid.h);
  ink.lineWidth = 0.52;
  ink.lineCap = ink.lineJoin = 'round';
  if (texture.endsWith('_red')) ink.translate(1, 1);
  const key = texture.replace(/_(red|gold)$/, '');
  const strokes = accents[key] ?? [];
  function stroke(color: string, path: string): void {
    ink.strokeStyle = color;
    ink.stroke(new Path2D(path));
  }
  ink.globalAlpha = 0.65;
  for (const [color, path] of strokes) stroke(color, path);
  if (texture === 'nika' || texture === 'nikab') {
    if (texture === 'nikab' || pose.startsWith('right')) {
      ink.translate(texture === 'nikab' ? grid.w - 8 : grid.w, 0);
      ink.scale(-1, 1);
    }
    if (texture === 'nika' ? /[24]$/.test(pose) : pose === 'idle1') ink.translate(0, 1);
    stroke(P.hairLight, 'M4.6 4 Q6.5 1.7 9.4 2.4');
    stroke(P.hairDark, 'M10 4 Q12 5 11.6 7');
    stroke(P.coatLight, 'M4.7 12 L5.3 14.5 M5 16.8 l2 .2');
  } else if (texture === 'stork' && pose.startsWith('idle') || texture === 'storkb' && !['act1','defend'].includes(pose)) {
    if (texture === 'storkb') { ink.translate(grid.w - 8, 0); ink.scale(-1, 1); }
    stroke(P.pencil, 'M10 10.5 Q11 12.5 14 13 M11.4 10.2 Q13 12 15 12');
  } else if (texture.startsWith('py_horse')) {
    stroke(P.paperDark, 'M14 12 Q17 9 21 10 M25 12 q2 0 3 2');
  }
  return canvas;
}
