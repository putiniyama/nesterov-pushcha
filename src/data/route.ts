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

function count(s: SaveData, prefix: string, size: number) {
  return Array.from({length:size}, (_,i) => prefix+i).filter(flag => hasFlag(s,flag)).length;
}

export function objective(s: SaveData, id: number) {
  switch (id) {
    case 0: return !s.guide.present || hasFlag(s,'opushka_training') ? 'Иди по тропе вправо' : tasks[id];
    case 1: {
      const n=count(s,'tower_branch',5);
      return hasFlag(s,'tower_nest') ? 'Найди Флюгера' : n===5 ? 'Собери гнездо' : 'Ветки   '+n+' / 5';
    }
    case 2: {
      const n=count(s,'polyana_horse',4);
      return n===4 ? 'Найди Жеребца' : 'Кони   '+n+' / 4';
    }
    case 3: {
      const n=count(s,'ponds_scrap',4);
      return hasFlag(s,'ponds_poem') ? 'Найди Письмо' : n===4 ? 'Иди в беседку' : 'Строки   '+n+' / 4';
    }
    case 4: {
      const spans=restored(s);
      if (spans===STOPS.length) return 'Найди Рельс';
      if (spans && !hasFlag(s,'bridge_'+STOPS[spans-1].enemy)) return 'Найди Блёклого';
      return 'Арки   '+spans+' / '+STOPS.length;
    }
    default: {
      const chapter = chapters[id-5];
      const enemy = encounter(s,id);
      if (enemy) return chapter.foes.includes(enemy) ? 'Найди Блёклого' : 'Найди Хранителя';
      return ['Снимки','Следы','Отражения','Маршрут'][id-5]+'   '+progress(s,id)+' / '+chapter.count;
    }
  }
}

export function chapterHint(s: SaveData, id: number) {
  if (id===0 && (!s.guide.present || hasFlag(s,'opushka_training'))) return 'Выйди к карте по тропе справа';
  if (id===1) {
    if (hasFlag(s,'tower_nest')) return 'Иди вправо по верхней площадке к Флюгеру';
    if (count(s,'tower_branch',5)===5) return 'Положи ветки в гнездо наверху';
  }
  if (id===2 && count(s,'polyana_horse',4)===4) return 'Ищи Жеребца справа от загона';
  if (id===3 && hasFlag(s,'ponds_poem')) return 'Подойди к почтовому ящику у ворот';
  if (id===4 && STOPS.some((stop,i)=>hasFlag(s,'bridge_span'+i) && !hasFlag(s,'bridge_'+stop.enemy))) return 'Иди вправо по берегу до следующей встречи';
  if (id===7 && encounter(s,id)) return 'Подойди к воде под жёлтой стрелкой';
  if (id>=5 && encounter(s,id)) return 'Подойди к тому, кто появился на пути';
  return LOCATIONS[id].task;
}

export function chapterStatus(s: SaveData, id: number) {
  const result = s.completed[id];
  const solved = hasFlag(s, 'album_' + id);
  return {
    objective: result ? '' : objective(s,id),
    status: result ? 'Цвет вернулся' : tasks[id],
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
    if (!to || next > s.unlocked) continue;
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
