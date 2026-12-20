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

// Влево и вправо листают главы по порядку. Вертикальные стрелки следуют изгибам тропы.
export function routeTarget(s: SaveData, key: string) {
  const current = s.current;
  if (key === 'left') return current - 1;
  if (key === 'right') return current + 1;
  if (key !== 'up' && key !== 'down') return current;
  const dy = (i: number) => ((points[i]?.y ?? points[current].y) - points[current].y) * (key === 'up' ? -1 : 1);
  const candidate = dy(current + 1) >= dy(current - 1) ? current + 1 : current - 1;
  return dy(candidate) > 0 ? candidate : current;
}
