import { chapters, encounter, progress } from './journey';
import { restored, STOPS } from './bridge';
import { LOCATIONS } from './locations';
import { hasFlag, type SaveData } from '../state/GameState';

const shortNames = ['Опушка','Башня','Ясная Поляна','Чистые Пруды','Токаревка','Краснолесье','Пуща','Озеро','Высота'];
const tasks = ['Найди пугало','Собери гнездо','Верни коням масть','Найди строки','Дорисуй билет',
  'Подпиши снимки','Найди следы','Поймай отражения','Восстанови маршрут'];

export const points = LOCATIONS.map(({x,y,id}) => ({
  x: Math.round(89 + x * .75), y: Math.round(11 + y * .844), label: shortNames[id],
}));

export function objective(s: SaveData, id: number) {
  const count = (prefix: string) => s.flags.filter(f=>f.startsWith(prefix) && /^\d+$/.test(f.slice(prefix.length))).length;
  switch (id) {
    case 0: return !s.guide.present || hasFlag(s,'opushka_training') ? 'Иди по тропе вправо' : tasks[id];
    case 1: return hasFlag(s,'tower_nest') ? 'Найди Флюгера' : 'Ветки   '+count('tower_branch')+' / 5';
    case 2: return count('polyana_horse')===4 ? 'Найди Жеребца' : 'Кони   '+count('polyana_horse')+' / 4';
    case 3: return hasFlag(s,'ponds_poem') ? 'Найди Письмо' : 'Строки   '+count('ponds_scrap')+' / 4';
    case 4: return 'Арки   '+restored(s)+' / '+STOPS.length;
    default: {
      const chapter = chapters[id-5];
      const enemy = encounter(s,id);
      if (enemy) return chapter.foes.includes(enemy) ? 'Найди Блёклого' : 'Найди Хранителя';
      return ['Снимки','Следы','Отражения','Маршрут'][id-5]+'   '+progress(s,id)+' / '+chapter.count;
    }
  }
}

export function chapterStatus(s: SaveData, id: number) {
  const result = s.completed[id];
  const solved = hasFlag(s, 'album_' + id);
  return {
    objective: result ? '' : objective(s,id),
    status: result === 'erase' ? 'Место стёрто' : result ? 'Цвет вернулся' : tasks[id],
    album: solved ? 'Рисунок собран' : result ? 'Рисунок не собран' : 'Собери рисунок',
    action: result ? 'Открыть альбом' : 'Войти в главу',
  };
}

const DIRS: Record<string, readonly [number, number]> = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
};

// Стрелки на карте ведут по визуальному направлению тропы к ближайшему соседнему узлу.
export function routeTarget(s: SaveData, key: string) {
  const dir = DIRS[key];
  const current = s.current;
  if (!dir) return current;
  const from = points[current];
  if (!from) return current;
  let best = current;
  let bestScore = 0;
  for (const next of [current - 1, current + 1]) {
    const to = points[next];
    if (!to) continue;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    if (!len) continue;
    const score = (dx * dir[0] + dy * dir[1]) / len;
    if (score > bestScore) {
      bestScore = score;
      best = next;
    }
  }
  return best;
}
