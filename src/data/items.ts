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
  icon: 'pie' | 'berries' | 'feather' | 'horseshoe' | 'stamp' | 'loupe' | 'horn' | 'page';
}

export const ITEMS: Record<string, ItemInfo> = {
  ticket: { id: 'ticket', name: 'Билет', heal: 0, icon: 'stamp', desc: 'Один раз выйти из обычного боя на карту.' },
  pie: { id: 'pie', name: 'Пирожок', heal: 40, desc: 'С яблоком, ещё тёплый. +40 HP', icon: 'pie' },
  berries: { id: 'berries', name: 'Земляника', heal: 20, desc: 'Горсть с опушки. +20 HP', icon: 'berries' },
  feather: { id: 'feather', name: 'Перо аиста', heal: 99, desc: 'Белое, с чёрным кончиком. Лечит полностью.', icon: 'feather' },
  horseshoe: { id: 'horseshoe', name: 'Подкова', heal: 0, def: 2, keep: true, desc: 'На счастье. +2 ЗАЩ до конца боя. Не тратится.', icon: 'horseshoe' },
  stamp: { id: 'stamp', name: 'Марка', heal: 0, mercy: 20, keep: true, desc: 'С видом на пруды. Приклеить врагу — +20% ПОЩАДЫ. Не тратится.', icon: 'stamp' },
  loupe: { id: 'loupe', name: 'Лупа', heal: 0, mercy: 10, keep: true, desc: 'С ней «Осмотреть» сразу даёт +10% ПОЩАДЫ. Можно применить и в бою. Не тратится.', icon: 'loupe' },
  horn: { id: 'horn', name: 'Рог пущи', heal: 0, mercy: 25, keep: true, desc: 'Зовёт пущу на помощь. +25% ПОЩАДЫ. Не тратится.', icon: 'horn' },
  blank_page: { id: 'blank_page', name: 'Чистая страница', heal: 50, keep: true, desc: 'С Виштынецкого озера. Возвращает +50 HP. Не тратится.', icon: 'page' },
};
