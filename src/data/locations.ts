export interface LocationInfo {
  id: number;
  name: string;
  vibe: string; // подзаголовок «вайб»-заставки
  task: string; // спокойное задание (появится в версии с локациями)
  keeper: string; // Хранитель-босс ('' — на локации его нет)
  scene?: string; // своя сцена локации; без неё — заглушка LocationStub
  x: number; // позиция на карте района (320×180)
  y: number;
}

export const LOCATIONS: LocationInfo[] = [
  { id: 0, name: 'Опушка', vibe: 'Тихо, пока тихо', task: 'Потренироваться на пугале', keeper: '', x: 226, y: 58, scene: 'Opushka' },
  { id: 1, name: 'Водонапорная башня', vibe: 'Гнездо над городом', task: 'Починить гнездо аиста', keeper: 'Ржавый флюгер', x: 168, y: 58, scene: 'Tower' },
  { id: 2, name: 'Ясная Поляна', vibe: 'Табун без цвета', task: 'Вернуть коням масть', keeper: 'Серый жеребец', x: 108, y: 44, scene: 'Polyana' },
  { id: 3, name: 'Чистые Пруды', vibe: 'Сад тихих строк', task: 'Собрать рассыпанные строки', keeper: 'Неотправленное письмо', x: 74, y: 92, scene: 'Ponds' },
  { id: 4, name: 'Мост через Красную', vibe: 'Высоко над рекой', task: 'Дорисовать пролёты моста', keeper: 'Клёпаный рельс', scene: 'Bridge', x: 132, y: 100 },
  { id: 5, name: 'Краснолесье', vibe: 'Деревня в лесу', task: 'Расставить экспонаты', keeper: 'Пыльная витрина', scene: 'Krasnolesye', x: 150, y: 138 },
  { id: 6, name: 'Роминтенская пуща', vibe: 'Туман между стволами', task: 'Пройти по следам', keeper: 'Белый Олень', scene: 'Rominten', x: 206, y: 150 },
  { id: 7, name: 'Виштынецкое озеро', vibe: 'Откуда пришёл туман', task: 'Выловить воспоминания', keeper: 'Озёрный сом', scene: 'Vishtynets', x: 262, y: 128 },
  { id: 8, name: 'Виштынецкая возвышенность', vibe: 'Выше тумана', task: 'Нарисовать карту района', keeper: 'Землемер', scene: 'Heights', x: 270, y: 84 },
];

export const LAST_LOCATION = LOCATIONS.length - 1;
