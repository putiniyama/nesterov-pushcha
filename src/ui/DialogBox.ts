import Phaser from 'phaser';
import { W } from '../config';
import { P, hex } from '../art/palette';
import { drawPanel } from '../scenes/BaseScene';
import type { BaseScene, Action } from '../scenes/BaseScene';
import { Typewriter } from './Typewriter';

export interface Speaker {
  name: string;
  portrait: string; // ключ текстуры 32×32
  pitch?: number;
}

/** Окно диалога внизу экрана: портрет, имя, текст по буквам. */
export class DialogBox {
  active = false;
  private objs: Phaser.GameObjects.GameObject[] = [];
  private body!: Phaser.GameObjects.Text;
  private nameText!: Phaser.GameObjects.Text;
  private portrait!: Phaser.GameObjects.Image;
  private arrow!: Phaser.GameObjects.Graphics;
  private tw!: Typewriter;
  private lines: string[] = [];
  private idx = 0;
  private onDone?: () => void;

  constructor(private scene: BaseScene, private y = 124) {}

  show(speaker: Speaker, lines: string[], onDone?: () => void): void {
    this.destroyObjs();
    const s = this.scene;
    const y = this.y, h = 52;
    const g = s.add.graphics().setDepth(100);
    drawPanel(g, 4, y, W - 8, h, P.ink, P.paper, 0.95);
    g.fillStyle(hex(P.ink3), 1).fillRect(9, y + 9, 34, 34);
    this.portrait = s.add.image(10, y + 10, speaker.portrait).setOrigin(0, 0).setDepth(101);
    this.nameText = s.text(50, y + 5, speaker.name, { size: 7, color: P.gold }).setDepth(101);
    this.body = s.text(50, y + 16, '', { size: 8, wrap: W - 66, lineSpacing: 1 }).setDepth(101);
    this.arrow = s.add.graphics().setDepth(101);
    this.arrow.fillStyle(hex(P.gold), 1);
    this.arrow.fillRect(W - 16, y + h - 9, 5, 1).fillRect(W - 15, y + h - 8, 3, 1).fillRect(W - 14, y + h - 7, 1, 1);
    this.arrow.setVisible(false);
    this.objs = [g, this.portrait, this.nameText, this.body, this.arrow];
    this.tw = new Typewriter(s, this.body, speaker.pitch ?? 1);
    this.lines = lines;
    this.idx = 0;
    this.onDone = onDone;
    this.active = true;
    // окно «выезжает» снизу
    for (const o of [g, this.portrait, this.nameText, this.body]) {
      const go = o as unknown as { y: number };
      const target = go.y;
      go.y = target + 8;
      s.tweens.add({ targets: o, y: target, duration: 140, ease: 'Quad.easeOut' });
    }
    s.tweens.add({ targets: this.arrow, y: 1, duration: 300, yoyo: true, repeat: -1, ease: 'Stepped' });
    this.typeLine();
  }

  private typeLine(): void {
    this.arrow.setVisible(false);
    this.tw.start(this.lines[this.idx], () => this.arrow.setVisible(true));
  }

  /** Возвращает true, если клавиша обработана окном. */
  handle(a: Action): boolean {
    if (!this.active) return false;
    if (a !== 'confirm') return true; // пока открыт диалог — остальное игнорируем
    if (!this.tw.done) { this.tw.skip(); return true; }
    this.idx++;
    if (this.idx < this.lines.length) this.typeLine();
    else this.close();
    return true;
  }

  close(): void {
    this.active = false;
    this.tw?.destroy();
    this.destroyObjs();
    const cb = this.onDone;
    this.onDone = undefined;
    cb?.();
  }

  private destroyObjs(): void {
    for (const o of this.objs) o.destroy();
    this.objs = [];
  }
}
