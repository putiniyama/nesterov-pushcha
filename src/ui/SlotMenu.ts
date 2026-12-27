import { inputHint } from './touch';
import Phaser from 'phaser';
import { W } from '../config';
import { P } from '../art/palette';
import { drawPanel } from '../scenes/BaseScene';
import type { BaseScene, Action } from '../scenes/BaseScene';
import { Sfx } from './sfx';
import { Slots, SLOT_COUNT, SlotData } from '../state/storage';
import { LOCATIONS } from '../data/locations';
import { HEROES } from '../data/story';
import { completedCount } from '../state/GameState';

/** Окно со слотами сохранений: 'save' — записать в слот, 'load' — загрузить из слота. */
export class SlotMenu {
  active = false;
  private objs: Phaser.GameObjects.GameObject[] = [];
  private rows: { title: Phaser.GameObjects.Text; info: Phaser.GameObjects.Text }[] = [];
  private footer!: Phaser.GameObjects.Text;
  private sel = 0;
  private confirming = false;
  private mode: 'save' | 'load' = 'save';
  private slots: (SlotData | null)[] = [];
  private onPick?: (slot: number) => void;
  private onClose?: () => void;

  constructor(private scene: BaseScene) {}

  open(mode: 'save' | 'load', onPick: (slot: number) => void, onClose: () => void): void {
    this.close();
    const s = this.scene;
    this.mode = mode;
    this.onPick = onPick;
    this.onClose = onClose;
    this.sel = 0;
    this.confirming = false;
    this.slots = Array.from({ length: SLOT_COUNT }, (_, i) => Slots.load(i + 1));
    const x = 34, y = 24, w = W - 68, h = 132;
    const g = s.add.graphics().setDepth(200);
    drawPanel(g, x, y, w, h, P.ink, P.gold, 0.97);
    const head = s.text(W / 2, y + 6, mode === 'save' ? 'Сохранить игру' : 'Загрузить игру', { size: 8, color: P.gold, origin: [0.5, 0] }).setDepth(201);
    this.rows = this.slots.map((sl, i) => ({
      title: s.text(x + 10, y + 24 + i * 30, '', { size: 7 }).setDepth(201),
      info: s.text(x + 18, y + 34 + i * 30, describe(sl), { size: 5, color: P.fogLight }).setDepth(201),
    }));
    this.footer = s.text(W / 2, y + h - 10, '', { size: 5, color: P.pencil, origin: [0.5, 0] }).setDepth(201);
    this.objs = [g, head, this.footer, ...this.rows.flatMap((r) => [r.title, r.info])];
    this.rows.forEach((_, i) => {
      const row = s.add.zone(x + 3, y + 20 + i * 30, w - 6, 28).setOrigin(0)
        .setDepth(202).setInteractive({ useHandCursor: true });
      row.on('pointerdown', () => {
        if (this.confirming && this.sel !== i) { this.handle('cancel'); return; }
        this.sel = i;
        this.refresh();
        this.handle('confirm');
      });
      this.objs.push(row);
    });
    const close = s.text(x + w - 9, y + 6, 'Назад', { size: 7, color: P.paper, origin: [1, 0] })
      .setDepth(202).setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => this.handle('cancel'));
    this.objs.push(close);
    this.scene.touchOverlay='menu';
    this.active = true;
    this.refresh();
  }

  private refresh(): void {
    this.rows.forEach((r, i) => {
      const on = i === this.sel;
      r.title.setText(`${on ? '>' : ' '} Слот ${i + 1}`).setColor(on ? P.gold : P.paperDark);
    });
    this.footer.setText(inputHint(this.confirming
      ? `Перезаписать слот ${this.sel + 1}? ПРОБЕЛ — да · ESC — нет`
      : '↑ ↓ выбрать · ПРОБЕЛ — ' + (this.mode === 'save' ? 'сохранить' : 'загрузить') + ' · ESC — назад', this.confirming ? `Перезаписать слот ${this.sel + 1}? Коснись слота ещё раз или нажми «Назад»` : 'Коснись нужного слота'));
    this.footer.setColor(this.confirming ? P.hurt : P.pencil);
  }

  /** true — клавиша обработана окном. */
  handle(a: Action): boolean {
    if (!this.active) return false;
    if (this.confirming) {
      if (a === 'confirm') this.pick();
      else if (a === 'cancel') { Sfx.cancel(); this.confirming = false; this.refresh(); }
      return true;
    }
    if (a === 'up' || a === 'down') {
      this.sel = (this.sel + (a === 'up' ? -1 : 1) + SLOT_COUNT) % SLOT_COUNT;
      Sfx.move();
      this.refresh();
    } else if (a === 'confirm') {
      const filled = !!this.slots[this.sel];
      if (this.mode === 'load' && !filled) { Sfx.deny(); return true; }
      if (this.mode === 'save' && filled) { Sfx.move(); this.confirming = true; this.refresh(); return true; }
      this.pick();
    } else if (a === 'cancel') {
      Sfx.cancel();
      const c = this.onClose;
      this.close();
      c?.();
    }
    return true;
  }

  private pick(): void {
    const n = this.sel + 1, cb = this.onPick;
    Sfx.confirm();
    this.close();
    cb?.(n);
  }

  close(): void {
    for (const o of this.objs) o.destroy();
    this.objs = [];
    this.rows = [];
    if(this.active)this.scene.touchOverlay=undefined;
    this.active = false;
  }
}

function describe(sl: SlotData | null): string {
  if (!sl) return '— пусто —';
  const d = sl.data;
  const role = HEROES.find(h=>h.id===d.heroId);
  const hero = role ? role.role.split(',')[0] : d.heroId;
  const place = LOCATIONS[d.current]?.name ?? '';
  const t = new Date(sl.savedAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  const when = `${pad(t.getDate())}.${pad(t.getMonth() + 1)} ${pad(t.getHours())}:${pad(t.getMinutes())}`;
  return `${hero} · ${place} · мест: ${completedCount(d)}/${LOCATIONS.length} · ${when}`;
}
