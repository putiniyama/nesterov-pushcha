import type { SaveData } from './GameState';

// В первых версиях игры сохранялась сама попытка, без копии состояния на входе.
// У моста и в последних главах записывался только факт встречи с Блёклым.
const prefixes = ['opushka_', 'tower_', 'polyana_', 'ponds_', 'bridge_'];
const encounters = [
  [], ['draft', 'pigeon'], ['gadfly', 'saddle'], ['typo', 'hush'],
  ['nut', 'horn'], ['moth', 'photo'], ['wolf', 'lost'], ['wave', 'reed'], [],
];

export function alreadyCounted(s: SaveData, enemy: string): boolean {
  return s.flags.includes('legacy_counted_' + enemy);
}

/** Меняем только копию для перезапуска. Загрузка слота продолжает текущую попытку. */
export function rewindLegacyChapter(start: SaveData): void {
  const id = start.current;
  const prefix = prefixes[id];
  const enemies = encounters[id];
  const flags = new Set(start.flags);
  const local = (flag: string) => prefix
    ? flag.startsWith(prefix) || (id === 0 && flag === 'feather_sketch')
    : flag === 'intro_' + id || flag === 'secret_' + id || flag.startsWith('page_' + id + '_')
      || (flag.startsWith('met_') && enemies.includes(flag.slice(4)));
  if (!start.flags.some(local)) return;
  start.flags = start.flags.filter(flag => !local(flag));

  const bosses = (choice: 'spare' | 'erase') => start.completed.filter(c => c === choice).length;
  const count = (chapter: number, choice: 'spare' | 'erase') =>
    encounters[chapter].filter(key => flags.has(prefixes[chapter] + key + '_' + choice)).length;
  let spared, erased;
  if (id < 4) {
    spared = count(id, 'spare');
    erased = count(id, 'erase');
  } else {
    const played = enemies.filter(key => flags.has((id === 4 ? 'bridge_' : 'met_') + key));
    if (!played.length) return;
    // Отделяем известные исходы предыдущих глав от общего счёта.
    const known = (choice: 'spare' | 'erase') =>
      bosses(choice) + count(1, choice) + count(2, choice) + count(3, choice);
    const good = Math.max(0, start.memory - known('spare'));
    const bad = Math.max(0, start.emptiness - known('erase'));
    if (good && bad && good + bad > played.length) {
      // Исходы разных глав смешаны. Сохраняем прежний выбор и не начисляем
      // за этих врагов ни очки, ни силу второй раз при повторном прохождении.
      for (const key of played) start.flags.push('legacy_counted_' + key);
      return;
    }
    spared = Math.min(good, played.length);
    erased = Math.min(bad, played.length - spared);
  }
  start.memory -= Math.min(spared, Math.max(0, start.memory - bosses('spare')));
  erased = Math.min(erased, Math.max(0, start.emptiness - bosses('erase')));
  start.emptiness -= erased;
  if (erased) {
    // Каждая победа давала 1–2%. Оставляем максимум, который мог быть
    // заработан до главы, включая тень, чью память уже вернул Мастер.
    const previous = start.emptiness + Number(flags.has('repaired'));
    start.power = Math.max(0, Math.min(start.power - erased, previous * 2));
  }
}
