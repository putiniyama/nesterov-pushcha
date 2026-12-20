import { P } from './palette';
import { PixelGrid } from './pixels';

export type Dir = 'down' | 'up' | 'left' | 'right';
export const DIRS: Dir[] = ['down', 'up', 'left', 'right'];
/** Кадры: 0 — стоит, 1..4 — шаги. */
export const WALK_FRAMES = 5;
export const HERO_W = 16;
export const HERO_H = 24;

// ---------- Ника ----------

function nikaHead(g: PixelGrid, y0: number, dir: Dir): void {
  // макушка
  g.rect(5, y0, 6, 1, P.hair);
  g.rect(4, y0 + 1, 8, 1, P.hair);
  g.rect(3, y0 + 2, 10, 6, P.hair);
  g.rect(6, y0 + 1, 2, 1, P.hairLight);
  g.rect(4, y0 + 2, 2, 1, P.hairLight);

  if (dir === 'down') {
    g.rect(5, y0 + 4, 6, 4, P.skin);
    g.rect(6, y0 + 8, 4, 1, P.skin);
    g.rect(4, y0 + 3, 8, 1, P.hair); // чёлка
    g.set(6, y0 + 4, P.hairDark).set(9, y0 + 4, P.hairDark);
    g.set(6, y0 + 5, P.eye).set(9, y0 + 5, P.eye);
    g.set(5, y0 + 7, P.blush).set(10, y0 + 7, P.blush);
    g.rect(3, y0 + 7, 2, 2, P.hairDark); // пряди по бокам
    g.rect(11, y0 + 7, 2, 2, P.hairDark);
    g.rect(13, y0 + 3, 1, 4, P.hair); // хвост сбоку
    g.set(13, y0 + 7, P.hairDark);
    g.set(12, y0 + 2, P.gold); // карандаш за ухом
  } else if (dir === 'up') {
    g.rect(4, y0 + 8, 8, 1, P.hairDark);
    g.rect(7, y0 + 4, 2, 6, P.hairDark); // хвост по центру
    g.set(7, y0 + 3, P.red).set(8, y0 + 3, P.red); // резинка
    g.set(3, y0 + 2, P.gold);
  } else {
    // профиль, смотрит влево
    g.rect(3, y0 + 4, 4, 4, P.skin);
    g.set(2, y0 + 6, P.skin); // нос
    g.rect(4, y0 + 8, 3, 1, P.skin);
    g.rect(3, y0 + 3, 4, 1, P.hair);
    g.set(4, y0 + 5, P.eye);
    g.set(4, y0 + 7, P.blush);
    // Световой блик на глазу и отдельная прядь делают профиль читаемее
    // даже при маленьком размере спрайта.
    g.set(5, y0 + 5, P.white);
    g.rect(7, y0 + 4, 5, 5, P.hair);
    g.set(8, y0 + 5, P.skinShade); // ухо
    g.set(8, y0 + 3, P.gold); // карандаш
    g.set(9, y0 + 3, P.gold);
    g.rect(12, y0 + 3, 2, 2, P.red);
    g.rect(13, y0 + 4, 2, 5, P.hair); // хвост
    g.set(14, y0 + 9, P.hairDark);
  }
}

/** outline=false — без обводки (для боевых поз, куда ещё дорисовываются предметы). */
export function nikaFrame(dir: Dir, frame: number, outline = true, role = 'nika'): PixelGrid {
  if (dir === 'right') return nikaFrame('left', frame, outline, role).mirrored();
  const g = new PixelGrid(HERO_W, HERO_H);
  const bob = frame === 2 || frame === 4 ? 1 : 0;
  const y0 = 1 + bob;
  const legTop = y0 + 17;

  // ноги
  if (dir === 'left') {
    if (frame === 1 || frame === 3) {
      const a = frame === 1 ? 4 : 8, b = frame === 1 ? 8 : 4;
      g.rect(a + 1, legTop, 2, 21 - legTop + 1, P.jeans);
      g.rect(b + 1, legTop, 2, 20 - legTop + 1, P.jeansDark);
      g.rect(a, 22, 3, 2, P.boot);
      g.rect(b, 21, 3, 2, P.boot);
    } else {
      g.rect(6, legTop, 3, 21 - legTop + 1, P.jeans);
      g.rect(5, 22, 4, 2, P.boot);
    }
  } else {
    const lift = (side: 'l' | 'r') => (frame === 1 && side === 'l') || (frame === 3 && side === 'r');
    for (const [side, x] of [['l', 5], ['r', 9]] as const) {
      const up = lift(side) ? 1 : 0;
      g.rect(x, legTop, 2, 21 - legTop + 1 - up, side === 'l' ? P.jeans : P.jeansDark);
      g.rect(x, 22 - up, 2, 2, P.boot);
    }
  }

  // плащ
  if (dir === 'left') {
    g.rect(5, y0 + 9, 6, 1, P.coatShade);
    g.rect(4, y0 + 10, 7, 7, P.coat);
    g.rect(4, y0 + 10, 1, 7, P.coatLight);
    g.rect(4, y0 + 16, 7, 1, P.coatShade);
    g.set(7, y0 + 12, P.coatLight);
    g.set(8, y0 + 13, P.coatLight);
    g.rect(10, y0 + 11, 2, 4, P.bag); // рюкзак сзади
    g.set(11, y0 + 10, P.gold).set(11, y0 + 11, P.wood); // карандаш в боковом кармане
    const ax = frame === 1 ? 5 : frame === 3 ? 8 : 6;
    g.rect(ax, y0 + 11, 2, 5, P.coatShade);
    g.rect(ax, y0 + 16, 2, 1, P.skin);
  } else {
    g.rect(5, y0 + 9, 6, 1, P.coatShade);
    g.rect(4, y0 + 10, 8, 7, P.coat);
    g.rect(11, y0 + 10, 1, 7, P.coatShade);
    g.rect(4, y0 + 10, 1, 6, P.coatLight);
    g.rect(4, y0 + 16, 8, 1, P.coatShade);
    g.set(7, y0 + 12, P.coatLight).set(8, y0 + 13, P.coatLight);
    const swingL = frame === 3 ? 1 : 0, swingR = frame === 1 ? 1 : 0;
    g.rect(3, y0 + 10, 1, 6 - swingL, P.coat);
    g.set(3, y0 + 16 - swingL, P.skin);
    g.rect(12, y0 + 10, 1, 6 - swingR, P.coatShade);
    g.set(12, y0 + 16 - swingR, P.skin);
    if (dir === 'down') {
      g.set(8, y0 + 12, P.coatShade).set(8, y0 + 14, P.coatShade);
      g.rect(5, y0 + 14, 2, 1, P.coatShade).set(6, y0 + 15, P.coatLight);
      g.set(5, y0 + 10, P.bag).set(10, y0 + 10, P.bag); // лямки
    } else {
      g.rect(5, y0 + 11, 6, 5, P.bag);
      g.rect(5, y0 + 11, 6, 1, P.bagDark);
      g.set(7, y0 + 13, P.gold); // значок на рюкзаке
    }
  }

  nikaHead(g, y0, dir);
  if (role !== 'nika') {
    const colors = role==='tracker' ? ['#488969','#92d58b','#204846']
      : role==='musician' ? ['#8553aa','#efaae9','#4b356b'] : ['#ce6136','#ffaf63','#763430'];
    const coat: string[] = [P.coat,P.coatLight,P.coatShade];
    for (let i=0;i<g.data.length;i++) {
      const shade = coat.indexOf(g.data[i] ?? '');
      if (shade>=0) g.data[i]=colors[shade];
    }
    if (role==='tracker') {
      g.rect(4,bob,8,3,colors[0]).rect(2,3+bob,12,1,colors[2]).rect(4,2+bob,8,1,P.bag);
      g.set(10,bob,P.gold).set(11,bob,P.white);
    } else if (role==='musician') {
      g.rect(5,bob,6,1,colors[1]).rect(4,y0,1,3,colors[1]).rect(11,y0,1,4,colors[1]);
      g.rect(10,y0+3,3,4,colors[2]).rect(11,y0+4,2,2,colors[1]);
      if (dir!=='left') g.rect(3,y0+3,2,4,colors[2]).rect(3,y0+4,1,2,colors[1]);
    } else if (role==='master') {
      g.rect(3,y0+2,10,1,P.bagDark).rect(4,y0+1,3,3,P.gold).rect(8,y0+1,3,3,P.gold);
      g.set(5,y0+2,P.water2).set(9,y0+2,P.water2);
      g.rect(4,y0+14,7,2,P.bagDark).rect(7,y0+14,2,2,P.gold);
    }
  }
  return outline ? g.outline() : g;
}

// ---------- силуэты будущих героев ----------

export type LockedHero = 'tracker' | 'musician' | 'master';

export function lockedHero(kind: LockedHero): PixelGrid {
  const base = nikaFrame('down', 0).silhouette(P.ink3);
  const g = new PixelGrid(HERO_W, HERO_H);
  g.data.splice(0, g.data.length, ...base.data);
  // убираем хвост Ники и добавляем отличительную деталь
  g.rect(13, 0, 3, 12, null);
  const A = '#4d4660';
  if (kind === 'tracker') {
    g.rect(1, 2, 14, 2, A); // широкополая шляпа
    g.rect(4, 0, 8, 2, A);
    g.rect(12, 12, 3, 4, A); // бинокль
  } else if (kind === 'musician') {
    g.rect(2, 11, 12, 6, A); // баян
    g.set(4, 13, P.ink2).set(6, 13, P.ink2).set(8, 13, P.ink2).set(10, 13, P.ink2);
  } else {
    g.rect(3, 1, 10, 2, A); // кепка
    g.rect(11, 3, 4, 1, A);
    g.rect(13, 9, 2, 8, A); // ключ
    g.rect(12, 8, 4, 2, A);
  }
  return g;
}

export { STORK_W, STORK_H, storkFrame, storkPortrait } from './stork';

// ---------- портреты 32×32 для диалогов ----------

export function nikaPortrait(mood: 'calm' | 'surprised' = 'calm'): PixelGrid {
  const g = new PixelGrid(32, 32);
  g.rect(0, 0, 32, 32, P.ink2);
  // волосы
  g.rect(8, 3, 16, 2, P.hair);
  g.rect(6, 5, 20, 4, P.hair);
  g.rect(5, 9, 22, 14, P.hair);
  g.rect(5, 13, 2, 7, P.hairDark);
  g.rect(25, 12, 2, 8, P.hairDark);
  g.rect(10, 4, 5, 1, P.hairLight);
  g.rect(7, 6, 4, 2, P.hairLight);
  // лицо
  g.rect(9, 10, 14, 12, P.skin);
  g.rect(11, 22, 10, 2, P.skin);
  g.rect(8, 9, 16, 2, P.hair); // чёлка
  g.rect(11, 11, 3, 1, P.hairDark);
  g.rect(18, 11, 3, 1, P.hairDark);
  // глаза
  const eh = mood === 'surprised' ? 3 : 2;
  g.rect(12, 14, 2, eh, P.eye);
  g.rect(18, 14, 2, eh, P.eye);
  g.set(12, 14, P.white).set(18, 14, P.white);
  g.rect(10, 18, 2, 1, P.blush);
  g.rect(20, 18, 2, 1, P.blush);
  if (mood === 'surprised') g.rect(15, 20, 2, 2, P.skinShade);
  else g.rect(14, 20, 4, 1, P.skinShade);
  // карандаш и хвост
  g.rect(24, 6, 1, 6, P.gold);
  g.set(24, 5, P.skinShade);
  g.rect(26, 10, 3, 9, P.hair);
  // плащ
  g.rect(6, 24, 20, 8, P.coat);
  g.rect(13, 24, 6, 2, P.skin);
  g.rect(6, 24, 2, 8, P.coatLight);
  g.rect(24, 24, 2, 8, P.coatShade);
  g.rect(12, 26, 1, 6, P.coatShade);
  g.rect(19, 26, 1, 6, P.coatShade);
  g.rect(8, 25, 4, 1, P.coatLight);
  g.rect(20, 25, 4, 1, P.coatShade);
  return g;
}
