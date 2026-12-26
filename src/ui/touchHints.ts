/** Команды, которые сейчас принимает игра. Строка без действия скрывает кнопку. */
const prompts: Record<string, [stick: string, confirm: string, back?: string, note?: string]> = {
  Editor: ['Выбор','Открыть','Назад'], editorBattle: ['Выбор','Принять','Назад'],
  Title: ['Выбор','Начать'],
  Intro: ['', 'Дальше', 'Пропуск'],
  Question: ['', 'Дальше'], LocationIntro: ['', 'Войти'], Ending: ['', 'Дальше'],
  Select: ['Выбор','Выбрать','Назад'], Detail: ['Выбор','Выбрать','Назад'],
  Map: ['Маршрут','Войти','Меню'], visited: ['Маршрут','Альбом','Меню'],
  Album: ['Фрагмент','Выбрать','Карта'], Journal: ['Листать','Дальше','Карта'],
  Revisit: ['', 'Дальше', 'Карта'], dialog: ['', 'Дальше'], choice: ['Выбор', 'Выбрать'],
  menu: ['Выбор','Выбрать','Назад'], field: ['Идти','Осмотр','Карта'],
  Bridge: ['По берегу','Билет','Карта'], fishing: ['', 'Подсечь','Отмена'],
  sketch: ['Рисовать','','Отмена'], dodge: ['Уворот','Точно','','Удерживай'],
  bar: ['', 'Удар'], rhythm: ['', 'В такт'], stamp: ['', 'Печать'], jump: ['', 'Прыжок'],
  trial: ['Движение',''], wind: ['Направление',''], busy: ['',''],
  firstCmd:['Команда','Выбрать'], cmd:['Команда','Выбрать','Назад'], list:['Выбор','Выбрать','Назад'],
};
export function touchPrompt(key:string) {
  const [stick,confirm,back='',note='']=prompts[key] ?? ['Выбор','Выбрать'];
  const analog=['field','sketch','dodge','trial'].includes(key);
  return {stick,confirm,back,note,analog,focus:key==='dodge',map:key==='Map'||key==='visited'};
}
