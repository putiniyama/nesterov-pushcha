import { inputHint } from './touch';
import Phaser from 'phaser';
import { W } from '../config';
import { P, hex } from '../art/palette';
import { drawPanel } from '../scenes/BaseScene';
import type { BaseScene, Action } from '../scenes/BaseScene';
import { Typewriter } from './Typewriter';

export interface Speaker {
  name: string;
  portrait?: string; // ключ текстуры 32×32; без портрета — табличка, надпись
  frame?: string;
  pitch?: number;
}

/** Окно диалога внизу экрана: портрет, имя, текст по буквам. */
export class DialogBox {
  active = false;
  private objs: Phaser.GameObjects.GameObject[] = [];
  private body!: Phaser.GameObjects.Text;
  private nameText!: Phaser.GameObjects.Text;
  private portrait?: Phaser.GameObjects.Image;
  private arrow!: Phaser.GameObjects.Graphics;
  private tw!: Typewriter;
  private lines: string[] = [];
  private idx = 0;
  private onDone?: () => void;

  /** fixed — окно закреплено на экране (локации с прокруткой камеры). */
  constructor(private scene: BaseScene, private y = 124, private fixed = false) {}

  show(speaker: Speaker, lines: string[], onDone?: () => void): void {
    this.tw?.destroy();
    this.destroyObjs();
    const s = this.scene;
    const y = this.y, h = 52;
    const g = s.add.graphics().setDepth(100);
    drawPanel(g, 4, y, W - 8, h, P.ink, P.paper, 0.95);
    const tx = speaker.portrait ? 50 : 12;
    this.portrait = undefined;
    if (speaker.portrait) {
      g.fillStyle(hex(P.ink3), 1).fillRect(9, y + 9, 34, 34);
      this.portrait = s.add.image(10, y + 10, speaker.portrait, speaker.frame)
        .setDisplaySize(32, 32).setOrigin(0, 0).setDepth(101);
    }
    this.nameText = s.text(tx, y + 5, speaker.name, { size: 7, color: P.gold }).setDepth(101);
    this.body = s.text(tx, y + (speaker.name ? 16 : 8), '', { size: 8, wrap: W - tx - 16, lineSpacing: 1 }).setDepth(101);
    this.arrow = s.add.graphics().setDepth(101);
    this.arrow.fillStyle(hex(P.gold), 1);
    this.arrow.fillRect(W - 16, y + h - 9, 5, 1).fillRect(W - 15, y + h - 8, 3, 1).fillRect(W - 14, y + h - 7, 1, 1);
    this.arrow.setVisible(false);
    this.objs = [g, this.nameText, this.body, this.arrow];
    if (speaker.name) {
      this.objs.push(s.text(W - 11, y + 6, inputHint('Пробел / Enter  ›','Коснись текста  ›'), {
        size: 5, color: P.paperDark, origin: [1, 0],
      }).setDepth(101));
    }
    if (this.portrait) this.objs.push(this.portrait);
    const advance = s.add.zone(4, y, W - 8, h).setOrigin(0).setDepth(102)
      .setInteractive({ useHandCursor: true });
    advance.on('pointerdown', () => this.handle('confirm'));
    this.objs.push(advance);
    if (this.fixed) for (const o of this.objs) s.pinToScreen(o as Phaser.GameObjects.Image);
    this.tw = new Typewriter(s, this.body, speaker.pitch ?? 1);
    this.lines = lines;
    this.idx = 0;
    this.onDone = onDone;
    this.scene.touchOverlay='dialog';
    this.active = true;
    // окно «выезжает» снизу
    for (const o of this.objs) {
      if (o === this.arrow) continue;
      const go = o as unknown as { y: number };
      const target = go.y;
      go.y = target + 8;
      s.tweens.add({ targets: o, y: target, duration: 140, ease: 'Quad.easeOut' });
    }
    s.tweens.add({ targets: this.arrow, y: this.arrow.y + 1, duration: 300, yoyo: true, repeat: -1, ease: 'Stepped' });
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
    if(this.active)this.scene.touchOverlay=undefined;
    this.active = false;
    this.tw?.destroy();
    this.destroyObjs();
    const cb = this.onDone;
    this.onDone = undefined;
    cb?.();
  }

  private destroyObjs(): void {
    for (const o of this.objs) {
      this.scene.tweens.killTweensOf(o);
      o.destroy();
    }
    this.objs = [];
  }
}
