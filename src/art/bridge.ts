import { makeCanvas, PixelGrid } from './pixels';
import { P } from './palette';
import { seg } from './battle';
import type { Face } from './enemies';

export const BRIDGE_WIDTH = 660;
export const DECK = 105;
export const JOINTS = [112, 292, 460];
export const SPAN = 44;

/** Вид с насыпи. Панорама используется и в бою на мосту. */
export function bridgeView(): HTMLCanvasElement {
  const [canvas, c] = makeCanvas(BRIDGE_WIDTH, 180);
  const sky = c.createLinearGradient(0, 0, 0, 180);
  sky.addColorStop(0, '#182039'); sky.addColorStop(0.52, '#bc9387'); sky.addColorStop(1, '#283d53');
  c.fillStyle = sky; c.fillRect(0, 0, BRIDGE_WIDTH, 180);
  const disc = (x: number, y: number, r: number, color: string) => {
    c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  };
  disc(375, 49, 13, '#f2d5a5');
  for (let x = 0; x < BRIDGE_WIDTH; x++) {
    const hill = 75 + Math.sin(x / 47) * 7 + Math.sin(x / 17) * 2;
    c.fillStyle = '#66677a'; c.fillRect(x, hill, 1, 100);
    c.fillStyle = '#384955'; c.fillRect(x, hill + 11 + Math.sin(x / 29) * 7, 1, 90);
  }
  const river = c.createLinearGradient(0, 91, 0, 180);
  river.addColorStop(0, '#85949e'); river.addColorStop(1, '#253d55');
  c.fillStyle = river; c.fillRect(0, 94, BRIDGE_WIDTH, 86);
  for (let i = 0; i < 280; i++) {
    const x = (i * 193) % BRIDGE_WIDTH, y = 95 + (i * 31) % 85;
    c.fillStyle = Math.abs(x - 375) < (y - 70) / 3 ? '#d9b393' : '#688594';
    c.fillRect(x, y, 2 + i % 12, 1);
  }
  for (const x of [48, 208, 385, 550]) {
    c.fillStyle = '#353c48'; c.fillRect(x, 109, 16, 54);
    c.fillStyle = '#63656a'; c.fillRect(x + 2, 112, 5, 48);
    c.fillStyle = '#283945'; c.fillRect(x - 3, 157, 22, 6);
  }
  for (let x = 0; x < BRIDGE_WIDTH; x++) {
    if (JOINTS.some(j => x >= j && x < j + SPAN)) continue;
    c.fillStyle = P.woodDark; c.fillRect(x, DECK, 1, 7);
    c.fillStyle = x % 9 === 0 ? P.woodDark : P.wood; c.fillRect(x, DECK - 2, 1, 2);
    c.fillStyle = P.metal; c.fillRect(x, DECK - 4, 1, 1);
    c.fillStyle = P.ink3; c.fillRect(x, DECK + 6 + Math.abs(12 - x % 24), 1, 3);
    if (x % 18 === 0) { c.fillRect(x, DECK - 14, 2, 12); }
    c.fillRect(x, DECK - 14, 1, 1);
  }
  return canvas;
}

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
