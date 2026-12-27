export interface ItemInfo {
  id: string;
  name: string;
  /** Сколько HP возвращает. */
  heal: number;
  /** Прибавка к защите до конца боя. */
  def?: number;
  /** Прибавка к пощаде врагу (вещь «дарят» врагу). */
  mercy?: number;
  /** Особая вещь: не тратится — после боя возвращается в рюкзак (в бою — один раз). */
  keep?: boolean;
  desc: string;
  icon: 'pie' | 'berries' | 'feather' | 'horseshoe' | 'stamp';
}

export const ITEMS: Record<string, ItemInfo> = {
  ticket: { id: 'ticket', name: 'Билет', heal: 0, icon: 'stamp', desc: 'Один раз выйти из обычного боя на карту.' },
  pie: { id: 'pie', name: 'Пирожок', heal: 20, desc: 'С яблоком, ещё тёплый. +20 HP', icon: 'pie' },
  berries: { id: 'berries', name: 'Земляника', heal: 10, desc: 'Горсть с опушки. +10 HP', icon: 'berries' },
  feather: { id: 'feather', name: 'Перо аиста', heal: 53, desc: 'Белое, с чёрным кончиком. +53 HP', icon: 'feather' },
  horseshoe: { id: 'horseshoe', name: 'Подкова', heal: 0, def: 2, keep: true, desc: '+2 ЗАЩ до конца боя. Раз за бой, не тратится.', icon: 'horseshoe' },
  stamp: { id: 'stamp', name: 'Марка', heal: 0, mercy: 20, keep: true, desc: '+20% пощады. Раз за бой, не тратится.', icon: 'stamp' },
};
