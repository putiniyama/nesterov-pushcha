import Phaser from 'phaser';
import { BaseScene, Action } from './BaseScene';
import { W, H } from '../config';
import { P, hex } from '../art/palette';
import { INTRO } from '../data/story';
import { SLIDE_W, SLIDE_H } from '../art/scenes';
import { Typewriter } from '../ui/Typewriter';
import { Sfx } from '../ui/sfx';

const HD_SLIDE_W = 228;
const HD_SLIDE_H = 128;

/** Кадр 2: пролог. ПРОБЕЛ — дальше, удержание ESC — пропустить. */
export class IntroScene extends BaseScene {
  private idx = 0;
  private frameW = SLIDE_W;
  private frameH = SLIDE_H;
  private img!: Phaser.GameObjects.Image;
  private body!: Phaser.GameObjects.Text;
  private tw!: Typewriter;
  private next!: Phaser.GameObjects.Text;
  private escAt = 0;
  private skipBar!: Phaser.GameObjects.Graphics;
  private dots!: Phaser.GameObjects.Graphics;

  constructor() { super('Intro'); }

  private slideKey(i: number): string {
    const hd = `intro_hd_${i}`;
    return this.textures.exists(hd) ? hd : `intro${i}`;
  }

  create(): void {
    this.setup(P.ink);
    this.nightBackdrop('title_bg', 0.28);
    this.idx = 0;
    this.escAt = 0;
    const hd = this.textures.exists('intro_hd_0');
    this.frameW = hd ? HD_SLIDE_W : SLIDE_W;
    this.frameH = hd ? HD_SLIDE_H : SLIDE_H;
    const x = Math.round((W - this.frameW) / 2);
    const y = hd ? 6 : 10;
    const frame = this.add.graphics();
    frame.fillStyle(hex(P.paperDark), 1).fillRect(x - 2, y - 2, this.frameW + 4, this.frameH + 4);
    frame.fillStyle(hex(P.ink), 1).fillRect(x - 1, y - 1, this.frameW + 2, this.frameH + 2);
    // золотые уголки рамки
    frame.fillStyle(hex(P.gold), 0.9);
    frame.fillRect(x - 2, y - 2, 4, 1).fillRect(x - 2, y - 2, 1, 4);
    frame.fillRect(x + this.frameW - 2, y - 2, 4, 1).fillRect(x + this.frameW + 1, y - 2, 1, 4);
    frame.fillRect(x - 2, y + this.frameH + 1, 4, 1).fillRect(x - 2, y + this.frameH - 2, 1, 4);
    frame.fillRect(x + this.frameW - 2, y + this.frameH + 1, 4, 1).fillRect(x + this.frameW + 1, y + this.frameH - 2, 1, 4);

    this.img = this.add.image(x, y, this.slideKey(0)).setOrigin(0, 0).setDisplaySize(this.frameW, this.frameH);
    this.body = this.text(18, y + this.frameH + 8, '', { size: 8, wrap: W - 36, lineSpacing: 2, shadow: P.ink });
    this.tw = new Typewriter(this, this.body, 0.9);
    this.next = this.text(W - 14, H - 6, 'ПРОБЕЛ', { size: 5, color: P.gold, origin: [1, 1] }).setVisible(false);
    this.blink(this.next);
    this.dots = this.add.graphics();
    this.text(14, H - 6, 'держи ESC — пропустить', { size: 5, color: P.pencil, origin: [0, 1] });
    this.skipBar = this.add.graphics();

    this.input.on('pointerdown', () => this.advance());
    this.onKey(
      (a, e) => this.handle(a, e),
      (a) => { if (a === 'cancel') { this.escAt = 0; this.skipBar.clear(); } },
    );
    this.showSlide();
  }

  private showSlide(): void {
    this.tweens.killTweensOf(this.img);
    this.img.setTexture(this.slideKey(this.idx)).setDisplaySize(this.frameW, this.frameH).setAlpha(0);
    this.tweens.add({ targets: this.img, alpha: 1, duration: 420, ease: 'Quad.easeOut' });
    this.next.setVisible(false);
    this.tw.start(INTRO[this.idx], () => this.next.setVisible(true));
    // точки прогресса
    this.dots.clear();
    INTRO.forEach((_, i) => {
      this.dots.fillStyle(hex(i === this.idx ? P.gold : P.ink3), 1);
      this.dots.fillRect(W / 2 - INTRO.length * 3 + i * 6, H - 9, 3, 3);
    });
  }

  private advance(): void {
    if (this.leaving) return;
    if (!this.tw.done) { this.tw.skip(); return; }
    Sfx.move();
    this.idx++;
    if (this.idx >= INTRO.length) this.finish();
    else this.showSlide();
  }

  private handle(a: Action, e: KeyboardEvent): void {
    if (a === 'cancel') {
      if (!e.repeat) this.escAt = this.time.now;
      return;
    }
    if (a !== 'confirm' || e.repeat) return;
    this.advance();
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
