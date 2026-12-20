import { PixelGrid } from './pixels';
import { P } from './palette';
import { seg } from './battle';
import type { Face } from './enemies';

// Токаревка. Пять одинаковых сводов, длина виадука к высоте около 5:1.
export const ARCH_STEP = 57;
export const FIRST_ARCH = 46;
export const BANK = 151;

export function bridgeActor(id: string, face: Face): PixelGrid {
  const g = new PixelGrid(40, 42);
  if (id === 'rail') {
    for (const x of [10, 25]) g.rect(x, 29, 4, 9, P.metalDark).rect(x - 3, 37, 9, 3, P.rust);
    g.rect(8, 11, 24, 21, P.metalDark).rect(11, 13, 18, 15, P.metal);
    g.rect(4, 8, 32, 5, P.rust).rect(4, 8, 32, 1, P.metalLight);
    g.rect(5, 29, 30, 4, P.rustDark);
    for (const x of [8, 15, 23, 30]) g.set(x, 10, P.metalLight).set(x, 30, P.metal);
    seg(g, 9, 19, 3, 27, P.rust, 2); seg(g, 30, 19, 36, 24, P.metalDark, 2);
  } else if (id === 'nut') {
    for (let y = -9; y <= 9; y++) {
      const w = 11 - Math.max(0, Math.abs(y) - 3);
      g.rect(20 - w, 30 + y, w * 2, 1, y < -4 ? P.metalLight : P.metal);
    }
    g.rect(16, 27, 8, 7, P.metalDark).rect(18, 29, 5, 4, P.ink2);
  } else {
    for (let x = 7; x < 30; x++) {
      const radius = 3 + Math.round((x - 7) ** 2 / 70);
      g.rect(x, 25 - radius, 1, 2 * radius, x % 7 === 0 ? P.goldDark : P.fog);
    }
    g.rect(28, 16, 3, 18, P.metalLight);
    for (let i = 0; i < 3; i++) seg(g, 14 + i * 4, 32, 10 + i * 4, 38, P.fogLight);
  }
  const y = id === 'rail' ? 18 : id === 'nut' ? 24 : 23;
  for (const x of [15, 22]) {
    g.rect(x, y, 3, face === 'idle' ? 2 : 1, face === 'hurt' ? P.redDark : P.ink);
    if (face === 'happy') g.set(x + 1, y - 1, P.ink);
  }
  return g.outline();
}
