import Phaser from 'phaser';
import { BaseScene, Action } from './BaseScene';
import { W, H } from '../config';
import { P, hex } from '../art/palette';
import { INTRO } from '../data/story';
import { SLIDE_W, SLIDE_H } from '../art/scenes';
import { Typewriter } from '../ui/Typewriter';
import { Sfx } from '../ui/sfx';

/** Кадр 2: пролог. ПРОБЕЛ — дальше, удержание ESC — пропустить. */
export class IntroScene extends BaseScene {
  private idx = 0;
  private img!: Phaser.GameObjects.Image;
  private body!: Phaser.GameObjects.Text;
  private tw!: Typewriter;
  private next!: Phaser.GameObjects.Text;
  private escAt = 0;
  private skipBar!: Phaser.GameObjects.Graphics;
  private dots!: Phaser.GameObjects.Graphics;

  constructor() { super('Intro'); }

  create(): void {
    this.setup(P.ink);
    this.nightBackdrop('title_bg', 0.25);
    this.idx = 0;
    this.escAt = 0;
    const x = (W - SLIDE_W) / 2, y = 10;
    const frame = this.add.graphics();
    frame.fillStyle(hex(P.paperDark), 1).fillRect(x - 2, y - 2, SLIDE_W + 4, SLIDE_H + 4);
    frame.fillStyle(hex(P.ink), 1).fillRect(x - 1, y - 1, SLIDE_W + 2, SLIDE_H + 2);
    this.img = this.add.image(x, y, 'intro0').setOrigin(0, 0);
    this.body = this.text(x + 2, y + SLIDE_H + 10, '', { size: 8, wrap: SLIDE_W - 4, lineSpacing: 2 });
    this.tw = new Typewriter(this, this.body, 0.9);
    this.next = this.text(W - 14, H - 6, 'ПРОБЕЛ', { size: 5, color: P.gold, origin: [1, 1] }).setVisible(false);
    this.blink(this.next);
    this.dots = this.add.graphics();
    this.text(14, H - 6, 'держи ESC — пропустить', { size: 5, color: P.ink3, origin: [0, 1] });
    this.skipBar = this.add.graphics();

    this.onKey(
      (a, e) => this.handle(a, e),
      (a) => { if (a === 'cancel') { this.escAt = 0; this.skipBar.clear(); } },
    );
    this.showSlide();
  }

  private showSlide(): void {
    this.img.setTexture(`intro${this.idx}`).setAlpha(0);
    this.tweens.add({ targets: this.img, alpha: 1, duration: 450 });
    this.next.setVisible(false);
    this.tw.start(INTRO[this.idx], () => this.next.setVisible(true));
    // точки прогресса
    this.dots.clear();
    INTRO.forEach((_, i) => {
      this.dots.fillStyle(hex(i === this.idx ? P.gold : P.ink3), 1);
      this.dots.fillRect(W / 2 - INTRO.length * 3 + i * 6, H - 9, 3, 3);
    });
  }

  private handle(a: Action, e: KeyboardEvent): void {
    if (a === 'cancel') {
      if (!e.repeat) this.escAt = this.time.now;
      return;
    }
    if (a !== 'confirm' || e.repeat) return;
    if (!this.tw.done) { this.tw.skip(); return; }
    Sfx.move();
    this.idx++;
    if (this.idx >= INTRO.length) this.finish();
    else this.showSlide();
  }

  private finish(): void {
    this.tw.destroy();
    this.go('Question', undefined, 600);
  }

  update(): void {
    if (!this.escAt || this.leaving) return;
    const t = Math.min(1, (this.time.now - this.escAt) / 900);
    this.skipBar.clear();
    this.skipBar.fillStyle(hex(P.gold), 1).fillRect(14, H - 4, Math.round(90 * t), 1);
    if (t >= 1) { Sfx.cancel(); this.finish(); }
  }
}
