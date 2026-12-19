import { makeCanvas, PixelGrid } from './pixels';
import { P } from './palette';
import { seg } from './battle';
import type { Face } from './enemies';

export const LATE_WIDTH = 660;
export const LATE_DECK = 105;

/** 6. Краснолесье: тёплый сумрак сельского музея. */
export function krasView(): HTMLCanvasElement {
  const [canvas, c] = makeCanvas(LATE_WIDTH, 180);
  // деревянные стены
  c.fillStyle = '#251d1a'; c.fillRect(0, 0, LATE_WIDTH, LATE_DECK);
  for (let x = 0; x < LATE_WIDTH; x += 22) {
    c.fillStyle = x % 44 === 0 ? '#2e241f' : '#29201c';
    c.fillRect(x, 0, 20, LATE_DECK);
  }
  // окна с ночными елями
  for (const wx of [64, 210, 356, 502]) {
    c.fillStyle = '#182438'; c.fillRect(wx, 18, 46, 52);
    c.fillStyle = '#24364a'; c.fillRect(wx, 42, 46, 28);
    c.fillStyle = '#0e1724';
    for (let tx = wx + 4; tx < wx + 44; tx += 12) {
      c.beginPath(); c.moveTo(tx - 6, 70); c.lineTo(tx, 34 + (tx % 10)); c.lineTo(tx + 6, 70); c.fill();
    }
    // рама
    c.fillStyle = '#5a4332';
    c.fillRect(wx - 2, 16, 50, 3); c.fillRect(wx - 2, 69, 50, 4);
    c.fillRect(wx - 2, 16, 3, 56); c.fillRect(wx + 45, 16, 3, 56);
    c.fillRect(wx + 22, 16, 2, 54); c.fillRect(wx, 42, 46, 2);
  }
  // плинтус и дощатый пол
  c.fillStyle = '#3b2b20'; c.fillRect(0, LATE_DECK - 4, LATE_WIDTH, 5);
  const floor = c.createLinearGradient(0, LATE_DECK, 0, 180);
  floor.addColorStop(0, '#4c3829'); floor.addColorStop(1, '#1d1510');
  c.fillStyle = floor; c.fillRect(0, LATE_DECK, LATE_WIDTH, 180 - LATE_DECK);
  for (let y = LATE_DECK + 6; y < 180; y += 9) {
    c.fillStyle = '#2b1e16'; c.fillRect(0, y, LATE_WIDTH, 1);
  }
  // мягкие лампы под потолком
  for (const lx of [105, 235, 365, 495]) {
    c.fillStyle = '#1b1412'; c.fillRect(lx, 0, 1, 14);
    const glow = c.createRadialGradient(lx, 18, 2, lx, 28, 38);
    glow.addColorStop(0, 'rgba(242, 213, 145, 0.35)');
    glow.addColorStop(1, 'rgba(242, 213, 145, 0)');
    c.fillStyle = glow; c.fillRect(lx - 40, 0, 80, 76);
    c.fillStyle = '#f2d591'; c.fillRect(lx - 3, 14, 7, 3);
  }
  return canvas;
}

/** 7. Роминтенская пуща: туманный ночной лес. */
export function romView(): HTMLCanvasElement {
  const [canvas, c] = makeCanvas(LATE_WIDTH, 180);
  const sky = c.createLinearGradient(0, 0, 0, LATE_DECK);
  sky.addColorStop(0, '#101829'); sky.addColorStop(1, '#364454');
  c.fillStyle = sky; c.fillRect(0, 0, LATE_WIDTH, 180);
  // дальние стволы
  for (let x = 10; x < LATE_WIDTH; x += 26) {
    c.fillStyle = '#23313d';
    c.fillRect(x, 0, 7 + (x % 5), LATE_DECK + 8);
  }
  // полосы тумана
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i % 2 ? 'rgba(182, 198, 210, 0.16)' : 'rgba(130, 148, 162, 0.12)';
    c.fillRect(0, 32 + i * 13, LATE_WIDTH, 10);
  }
  // ближние ели и стволы
  for (let x = 0; x < LATE_WIDTH; x += 48) {
    const h = 4 + (x % 7);
    c.fillStyle = '#141e27';
    c.fillRect(x + 12, 0, h + 6, LATE_DECK + 4);
    c.fillStyle = '#1f2d38';
    c.fillRect(x + 13, 0, 2, LATE_DECK + 4);
    c.beginPath();
    c.moveTo(x - 10, 38); c.lineTo(x + 18, 0); c.lineTo(x + 46, 38); c.fill();
  }
  // мшистая тропа
  const ground = c.createLinearGradient(0, LATE_DECK, 0, 180);
  ground.addColorStop(0, '#2a3b34'); ground.addColorStop(0.4, '#1d2925'); ground.addColorStop(1, '#0e1513');
  c.fillStyle = ground; c.fillRect(0, LATE_DECK, LATE_WIDTH, 180 - LATE_DECK);
  for (let i = 0; i < 120; i++) {
    c.fillStyle = i % 3 ? '#3b4e43' : '#647670';
    c.fillRect((i * 83) % LATE_WIDTH, LATE_DECK + (i * 19) % 72, 3 + (i % 5), 1);
  }
  return canvas;
}

/** 8. Виштынецкое озеро: лунный берег и деревянные мостки. */
export function lakeView(): HTMLCanvasElement {
  const [canvas, c] = makeCanvas(LATE_WIDTH, 180);
  const sky = c.createLinearGradient(0, 0, 0, 88);
  sky.addColorStop(0, '#0f162c'); sky.addColorStop(1, '#2b3e5e');
  c.fillStyle = sky; c.fillRect(0, 0, LATE_WIDTH, 92);
  // звёзды и луна
  for (let i = 0; i < 70; i++) {
    c.fillStyle = i % 5 === 0 ? '#f6e7c4' : '#b7c7dd';
    c.fillRect((i * 131) % LATE_WIDTH, (i * 23) % 52, 1, 1);
  }
  c.fillStyle = '#f2e0b4'; c.beginPath(); c.arc(410, 34, 11, 0, Math.PI * 2); c.fill();
  // дальний силуэт возвышенности
  for (let x = 0; x < LATE_WIDTH; x++) {
    const hill = 68 + Math.sin(x / 65) * 9 + Math.sin(x / 23) * 3;
    c.fillStyle = '#1d2b40'; c.fillRect(x, hill, 1, 28);
  }
  // вода
  const water = c.createLinearGradient(0, 86, 0, 180);
  water.addColorStop(0, '#365678'); water.addColorStop(1, '#102033');
  c.fillStyle = water; c.fillRect(0, 86, LATE_WIDTH, 94);
  for (let i = 0; i < 240; i++) {
    const x = (i * 179) % LATE_WIDTH, y = 88 + (i * 29) % 86;
    c.fillStyle = Math.abs(x - 410) < (y - 60) * 0.45 ? '#e6cc9b' : '#4a7094';
    c.fillRect(x, y, 3 + (i % 10), 1);
  }
  // деревянные мостки вдоль берега
  c.fillStyle = '#332419'; c.fillRect(0, LATE_DECK + 2, LATE_WIDTH, 10);
  for (let x = 0; x < LATE_WIDTH; x += 12) {
    c.fillStyle = x % 24 === 0 ? '#5c4330' : '#4e3929';
    c.fillRect(x, LATE_DECK - 2, 11, 5);
  }
  for (let x = 24; x < LATE_WIDTH; x += 58) {
    c.fillStyle = '#291d14'; c.fillRect(x, LATE_DECK + 10, 6, 44);
  }
  // камыши
  for (let x = 18; x < LATE_WIDTH; x += 74) {
    for (let k = -1; k <= 1; k++) {
      c.fillStyle = '#2f4536'; c.fillRect(x + k * 5, LATE_DECK - 22 - (k === 0 ? 6 : 0), 2, 24);
      c.fillStyle = '#5a3b2a'; c.fillRect(x + k * 5 - 1, LATE_DECK - 24 - (k === 0 ? 6 : 0), 4, 5);
    }
  }
  return canvas;
}

/** 9. Виштынецкая возвышенность: выше тумана, под звёздами. */
export function heightsView(): HTMLCanvasElement {
  const [canvas, c] = makeCanvas(LATE_WIDTH, 180);
  const sky = c.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, '#0a0f24'); sky.addColorStop(0.55, '#253257'); sky.addColorStop(1, '#847b96');
  c.fillStyle = sky; c.fillRect(0, 0, LATE_WIDTH, 180);
  for (let i = 0; i < 110; i++) {
    c.fillStyle = i % 6 === 0 ? '#fff2c9' : '#cfd9ec';
    c.fillRect((i * 157) % LATE_WIDTH, (i * 17) % 66, i % 11 === 0 ? 2 : 1, i % 11 === 0 ? 2 : 1);
  }
  // море тумана внизу
  for (let x = 0; x < LATE_WIDTH; x += 28) {
    const ry = 88 + Math.sin(x / 35) * 6;
    c.fillStyle = 'rgba(216, 224, 235, 0.35)';
    c.beginPath(); c.arc(x, ry + 10, 22, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = 'rgba(182, 192, 208, 0.32)'; c.fillRect(0, 92, LATE_WIDTH, 30);
  // каменистая вершина
  const rock = c.createLinearGradient(0, LATE_DECK - 4, 0, 180);
  rock.addColorStop(0, '#5a5f72'); rock.addColorStop(0.3, '#393d4f'); rock.addColorStop(1, '#181b28');
  c.fillStyle = rock; c.fillRect(0, LATE_DECK - 2, LATE_WIDTH, 180 - LATE_DECK + 2);
  c.fillStyle = '#9aa1b4'; c.fillRect(0, LATE_DECK - 2, LATE_WIDTH, 2);
  for (let i = 0; i < 80; i++) {
    c.fillStyle = i % 2 ? '#4d5366' : '#262938';
    c.fillRect((i * 71) % LATE_WIDTH, LATE_DECK + 3 + (i * 17) % 68, 4 + (i % 7), 2);
  }
  // стол землемера справа
  c.fillStyle = '#473324'; c.fillRect(592, LATE_DECK - 14, 26, 14);
  c.fillStyle = '#f2ead4'; c.fillRect(595, LATE_DECK - 16, 20, 4);
  return canvas;
}

/** Простые спрайты 40×42 для всех новых врагов локаций 6–9. */
export function lateActor(id: string, face: Face): PixelGrid {
  const g = new PixelGrid(40, 42);
  let eyeY = 20;
  switch (id) {
    case 'moth': {
      // широкие пыльные крылья
      for (let y = -8; y <= 7; y++) {
        const w = 13 - Math.abs(y);
        g.rect(18 - w, 20 + y, w, 1, y < 0 ? P.fogLight : P.fog);
        g.rect(22, 20 + y, w, 1, y < 0 ? P.fogLight : P.fog);
      }
      g.rect(18, 13, 4, 15, P.pencil);
      seg(g, 19, 13, 15, 8, P.fogLight); seg(g, 21, 13, 25, 8, P.fogLight);
      eyeY = 17;
      break;
    }
    case 'photo': {
      g.rect(9, 8, 22, 28, P.paper);
      g.rect(11, 10, 18, 19, P.fog);
      g.rect(12, 21, 16, 8, P.pencil);
      g.rect(14, 15, 5, 6, P.paperDark).rect(22, 16, 4, 5, P.paperDark);
      eyeY = 18;
      break;
    }
    case 'showcase': {
      g.rect(6, 5, 28, 34, P.woodDark).rect(8, 7, 24, 30, P.ink2);
      g.rect(9, 17, 22, 2, P.wood).rect(9, 28, 22, 2, P.wood);
      // блики на стекле
      seg(g, 10, 9, 16, 15, P.fogLight); seg(g, 24, 19, 29, 24, P.fogLight);
      g.rect(13, 12, 4, 4, P.goldDark).rect(22, 22, 5, 5, P.metalLight).rect(12, 31, 6, 4, P.paper);
      eyeY = 12;
      break;
    }
    case 'wolf': {
      g.rect(8, 18, 22, 12, P.fog).rect(10, 15, 16, 5, P.fogLight);
      g.rect(10, 30, 4, 9, P.pencil).rect(24, 30, 4, 9, P.pencil);
      g.rect(24, 11, 11, 10, P.fogLight);
      seg(g, 25, 11, 24, 6, P.fog); seg(g, 31, 11, 33, 6, P.fog);
      seg(g, 8, 21, 3, 27, P.fog, 2);
      eyeY = 14;
      break;
    }
    case 'hunter': {
      g.rect(13, 14, 14, 19, P.coatShade).rect(14, 33, 4, 6, P.ink3).rect(22, 33, 4, 6, P.ink3);
      g.rect(14, 6, 12, 9, P.paper).rect(12, 5, 16, 3, P.forest3);
      // фонарь
      seg(g, 26, 20, 32, 20, P.wood);
      g.rect(30, 21, 5, 7, P.gold).rect(31, 22, 3, 5, P.moon);
      eyeY = 10;
      break;
    }
    case 'deer': {
      g.rect(9, 19, 20, 10, P.white).rect(11, 29, 3, 10, P.fogLight).rect(24, 29, 3, 10, P.fogLight);
      g.rect(23, 11, 6, 11, P.white).rect(24, 8, 10, 6, P.white);
      // рога
      seg(g, 25, 8, 21, 2, P.paperDark); seg(g, 23, 5, 18, 4, P.paperDark);
      seg(g, 27, 8, 32, 2, P.paperDark); seg(g, 30, 5, 35, 4, P.paperDark);
      eyeY = 10;
      break;
    }
    case 'wave': {
      for (let x = 6; x < 34; x++) {
        const top = 14 + Math.round(Math.sin(x / 5) * 4);
        g.rect(x, top, 1, 36 - top, x % 4 === 0 ? P.water2 : P.water);
        g.rect(x, top, 1, 2, P.white);
      }
      eyeY = 23;
      break;
    }
    case 'reed': {
      for (const sx of [13, 20, 27]) {
        const h = sx === 20 ? 30 : 24;
        g.rect(sx, 39 - h, 2, h, P.grass);
        g.rect(sx - 1, 34 - h, 4, 8, P.woodDark);
      }
      seg(g, 14, 27, 8, 21, P.grass); seg(g, 28, 29, 34, 23, P.grass);
      eyeY = 20;
      break;
    }
    case 'catfish': {
      g.rect(6, 16, 26, 16, P.waterDark).rect(9, 13, 20, 4, P.water);
      g.rect(28, 19, 8, 10, P.waterDark);
      seg(g, 34, 19, 38, 14, P.water); seg(g, 34, 28, 38, 33, P.water);
      // усы
      seg(g, 9, 25, 2, 31, P.moon); seg(g, 11, 27, 4, 35, P.fogLight);
      eyeY = 20;
      break;
    }
    default: { // surveyor
      g.rect(13, 15, 14, 20, P.ink3).rect(14, 35, 4, 5, P.ink).rect(22, 35, 4, 5, P.ink);
      g.rect(14, 6, 12, 9, P.paper).rect(12, 4, 16, 3, P.ink2);
      // линейка
      seg(g, 8, 14, 8, 34, P.gold, 2);
      for (let y = 16; y <= 32; y += 4) g.set(9, y, P.ink);
      // ластик
      g.rect(29, 20, 6, 8, P.flowerPink).rect(29, 24, 6, 4, P.water2);
      eyeY = 10;
      break;
    }
  }
  const ex1 = id === 'deer' || id === 'wolf' ? 27 : 16;
  const ex2 = id === 'deer' || id === 'wolf' ? 31 : 22;
  for (const x of [ex1, ex2]) {
    g.rect(x, eyeY, 2, face === 'idle' ? 2 : 1, face === 'hurt' ? P.redDark : id === 'wolf' ? P.gold : P.ink);
    if (face === 'happy') g.set(x + 1, eyeY - 1, P.ink);
  }
  return g.outline();
}

export function glassBullet(): PixelGrid {
  return new PixelGrid(6, 5).rect(1, 0, 4, 5, P.water2).rect(2, 1, 2, 3, P.white).outline();
}

export function bubbleBullet(): PixelGrid {
  return new PixelGrid(6, 6).rect(1, 0, 4, 6, P.water2).rect(0, 1, 6, 4, P.water2).rect(2, 1, 2, 2, P.white).outline();
}

export function antlerBullet(): PixelGrid {
  const g = new PixelGrid(9, 7);
  seg(g, 1, 5, 7, 1, P.paper, 2);
  seg(g, 4, 3, 3, 0, P.paperDark);
  seg(g, 6, 2, 8, 4, P.paperDark);
  return g.outline();
}

export function rulerBullet(): PixelGrid {
  const g = new PixelGrid(13, 4);
  g.rect(0, 0, 13, 4, P.gold);
  for (let x = 2; x < 12; x += 2) g.set(x, 0, P.ink);
  return g.outline();
}
