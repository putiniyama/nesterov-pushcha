import type { AttackId } from './battles';

/** Собирает цикл атак, не повторяя последний приём на стыке циклов. */
export function attackCycle(attacks: AttackId[], last: AttackId | undefined, shuffle: (ids: AttackId[]) => AttackId[]): AttackId[] {
  const deck = shuffle([...attacks]);
  if (deck.length > 1 && deck[0] === last) deck.push(deck.shift()!);
  return deck;
}
