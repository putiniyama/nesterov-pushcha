import { canEnter, completeEncounter, completeLocation, hasFlag, setFlag, type SaveData } from '../state/GameState';
import { alreadyCounted } from '../state/legacyChapter';

export const STOPS = [
  {
    x: 54, enemy: 'nut', foeX: 99,
    clue: 'В реке видны отражения всех пяти арок. Как провести линию над опорами?',
    options: ['По прямой', 'Полукругом вверх', 'Углом вверх'], answer: 1,
    retry: 'Ника сверяет набросок с отражением. У свода нет углов.',
    reveal: 'Ника обводит первую из трёх выцветших арок. На обороте проступает печать с номером 17. Что-то звякнуло в траве.',
  },
  {
    x: 151, enemy: 'horn', foeX: 194,
    clue: 'Из-под средней арки доносится протяжное «у-у-у». На билете над мостом тянется дым. Чей это голос?',
    options: ['Реки', 'Ветра', 'Паровоза'], answer: 2,
    retry: 'Ника замечает под струйкой дыма маленькую трубу. Что когда-то шло по рельсам?',
    reveal: 'Средняя арка снова в цвете. Теперь на билете видна труба паровоза. Осталось дорисовать один свод.',
  },
  {
    x: 237, enemy: 'rail', foeX: 288,
    clue: 'На печати теперь можно разобрать «Музей Краснолесья». А в строке назначения уцелело «Красно…». Куда ехал поезд?',
    options: ['В Краснолесье', 'В Нестеров', 'В Чистые Пруды'], answer: 0,
    retry: 'Первые буквы на билете совпадают с названием посёлка на музейной печати.',
    reveal: '«Краснолесье». Все пять арок снова в цвете. Из рисунка доносится стук колёс. Тук-тук, тук… И тишина.',
  },
];

export function opening(s: SaveData): string[] {
  return [
    s.completed[3] === 'spare'
      ? 'С берега Красной Ника видит знакомую бумажную птицу. Та роняет на тропу старый билет.'
      : 'Письмо роняет старый билет на берег Красной. В уголке прилипли клочки чёрной кляксы.',
    'На билете мост в Токаревке. Из пяти арок выцвели три средние. Название станции тоже стёрлось.',
    '«Сверю рисунок с отражением». Иди вправо по берегу. Под жёлтой стрелкой открой билет.',
  ];
}

export function ending(spared: boolean): string[] {
  return [
    spared ? '«Краснолесье… Теперь помню». Рельс отбивает четвёртый удар. На рисунке поезд доезжает до другого берега.'
      : 'Рельс свободен. Все пять арок в цвете, но с рисунка исчез поезд.',
    '«Из альбома Землемера». Ника срисовывает в скетчбук печать музея Краснолесья и номер 17.',
    'Ника убирает билет в рюкзак. Им можно один раз выйти из обычного боя на карту.',
  ];
}

export function restored(s: SaveData): number {
  return STOPS.filter((_, i) => hasFlag(s, 'bridge_span' + i)).length;
}

export function resolveBridgeFight(s: SaveData, enemy: string, result: 'spare' | 'erase'): void {
  const next = STOPS.findIndex(stop => !hasFlag(s, 'bridge_' + stop.enemy));
  if (!canEnter(s, 4) || STOPS[next]?.enemy !== enemy || !hasFlag(s, 'bridge_span' + next)) return;
  setFlag(s, 'bridge_' + enemy);
  if (enemy === 'rail') {
    completeLocation(s, 4, result);
    s.items.push('ticket');
  } else if (!alreadyCounted(s, enemy)) completeEncounter(s, result);
}
