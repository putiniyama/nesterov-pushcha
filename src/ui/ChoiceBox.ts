import Phaser from 'phaser';
import { W } from '../config';
import { P } from '../art/palette';
import { drawPanel } from '../scenes/BaseScene';
import type { BaseScene, Action } from '../scenes/BaseScene';
import { Sfx } from './sfx';

/** Маленькое окно выбора над диалогом: «Давай! / Потом». */
export class ChoiceBox {
  active = false;
  private objs: Phaser.GameObjects.GameObject[] = [];
  private texts: Phaser.GameObjects.Text[] = [];
  private options: string[] = [];
  private sel = 0;
  private onPick?: (i: number) => void;

  constructor(private scene: BaseScene, private fixed = false) {}

  /** w — ширина окна (по умолчанию узкое, для «Да / Нет»). */
  show(options: string[], onPick: (i: number) => void, w = 92): void {
    this.close();
    const s = this.scene;
    const h = 8 + options.length * 11;
    const x = W - w - 6, y = 120 - h;
    const g = s.add.graphics().setDepth(110);
    drawPanel(g, x, y, w, h, P.ink, P.gold, 0.96);
    this.texts = options.map((o, i) => s.text(x + 8, y + 4 + i * 11, o, { size: 7 }).setDepth(111));
    this.objs = [g, ...this.texts];
    if (this.fixed) for (const o of this.objs) s.pinToScreen(o as Phaser.GameObjects.Image);
    this.options = options;
    this.sel = 0;
    this.onPick = onPick;
    this.active = true;
    this.refresh();
  }

  private refresh(): void {
    this.texts.forEach((t, i) => {
      t.setText(`${i === this.sel ? '>' : ' '} ${this.options[i]}`);
      t.setColor(i === this.sel ? P.gold : P.paperDark);
    });
  }

  /** true — клавиша обработана окном. */
  handle(a: Action): boolean {
    if (!this.active) return false;
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right') {
      const d = a === 'up' || a === 'left' ? -1 : 1;
      this.sel = (this.sel + d + this.options.length) % this.options.length;
      Sfx.move();
      this.refresh();
    } else if (a === 'confirm') {
      const pick = this.onPick, i = this.sel;
      Sfx.confirm();
      this.close();
      pick?.(i);
    }
    return true;
  }

  close(): void {
    for (const o of this.objs) o.destroy();
    this.objs = [];
    this.texts = [];
    this.active = false;
    this.onPick = undefined;
  }
}
