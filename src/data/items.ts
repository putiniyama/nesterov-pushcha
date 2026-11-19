export interface ItemInfo {
  id: string;
  name: string;
  /** Сколько HP возвращает. */
  heal: number;
  desc: string;
  icon: 'pie' | 'berries' | 'feather';
}

export const ITEMS: Record<string, ItemInfo> = {
  pie: { id: 'pie', name: 'Пирожок', heal: 40, desc: 'С яблоком, ещё тёплый. +40 HP', icon: 'pie' },
  berries: { id: 'berries', name: 'Земляника', heal: 20, desc: 'Горсть с опушки. +20 HP', icon: 'berries' },
  feather: { id: 'feather', name: 'Перо аиста', heal: 99, desc: 'Белое, с чёрным кончиком. Лечит полностью.', icon: 'feather' },
};
