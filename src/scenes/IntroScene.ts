import { inputHint } from '../ui/touch';
import { loadArt } from '../art/loadArt';
import Phaser from 'phaser';
import { BaseScene, Action } from './BaseScene';
import { W, H } from '../config';
import { P, hex } from '../art/palette';
import { INTRO } from '../data/story';
import { Typewriter } from '../ui/Typewriter';
import { Sfx } from '../ui/sfx';

const captions = ['НЕСТЕРОВ', 'КАРТА ИЗ АЛЬБОМА', 'ВИШТЫНЕЦКОЕ ОЗЕРО', 'СЕРЫЙ ТУМАН', 'ВОКЗАЛ  ·  6:47', 'ДЕТСКИЙ АЛЬБОМ'];
const FRAME_W = 214;
const FRAME_H = 120;

/** Кадр 2: пролог. ПРОБЕЛ — дальше, удержание ESC — пропустить. */
export class IntroScene extends BaseScene {
  private idx = 0;
  private img!: Phaser.GameObjects.Image;
  private label!: Phaser.GameObjects.Text;
  private body!: Phaser.GameObjects.Text;
  private tw!: Typewriter;
  private next!: Phaser.GameObjects.Text;
  private escAt = 0;
  private skipBar!: Phaser.GameObjects.Graphics;
  private dots!: Phaser.GameObjects.Graphics;

  constructor() { super('Intro'); }

  preload() {
    loadArt(this, 'night_ponds_hd', 'intro_0', 'intro_1', 'intro_2', 'intro_3', 'intro_4', 'intro_5');
  }

  create(): void {
    this.setup(P.ink);
    this.nightBackdrop('title_bg', 0.28);
    this.idx = 0;
    this.escAt = 0;

    const x = Math.round((W - FRAME_W) / 2);
    const y = 6;
    const frame = this.add.graphics();
    frame.fillStyle(hex(P.paperDark), 1).fillRect(x - 2, y - 2, FRAME_W + 4, FRAME_H + 4);
    frame.fillStyle(hex(P.ink), 1).fillRect(x - 1, y - 1, FRAME_W + 2, FRAME_H + 2);
    frame.fillStyle(hex(P.gold), 0.9);
    frame.fillRect(x - 2, y - 2, 4, 1).fillRect(x - 2, y - 2, 1, 4);
    frame.fillRect(x + FRAME_W - 2, y - 2, 4, 1).fillRect(x + FRAME_W + 1, y - 2, 1, 4);
    frame.fillRect(x - 2, y + FRAME_H + 1, 4, 1).fillRect(x - 2, y + FRAME_H - 2, 1, 4);
    frame.fillRect(x + FRAME_W - 2, y + FRAME_H + 1, 4, 1).fillRect(x + FRAME_W + 1, y + FRAME_H - 2, 1, 4);

    this.img = this.add.image(x, y, 'intro_0').setOrigin(0, 0).setDisplaySize(FRAME_W, FRAME_H);
    this.label = this.text(18, y + FRAME_H + 4, '', { size: 6, color: P.gold, shadow: P.ink });
    this.body = this.text(18, y + FRAME_H + 14, '', { size: 8, wrap: W - 36, lineSpacing: 2, color: P.white, shadow: P.ink });
    this.tw = new Typewriter(this, this.body, 0.9);
    this.next = this.text(W - 14, H - 6, inputHint('ПРОБЕЛ','Дальше  ›'), { size: 5, color: P.gold, origin: [1, 1] }).setVisible(false);
    this.blink(this.next);
    this.dots = this.add.graphics();
    this.text(14, H - 6, inputHint('держи ESC — пропустить','Удерживай «Пропуск»'), { size: 5, color: P.paperDark, origin: [0, 1] });
    this.skipBar = this.add.graphics();

    this.tapToAdvance();
    const releaseSkip = () => { this.escAt = 0; this.skipBar.clear(); };
    this.game.events.on(Phaser.Core.Events.BLUR, releaseSkip);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, releaseSkip);
    });
    this.onKey(
      (a, e) => this.handle(a, e),
      (a) => { if (a === 'cancel') releaseSkip(); },
    );
    this.showSlide();
  }

  private showSlide(): void {
    this.tweens.killTweensOf(this.img);
    this.img.setTexture(`intro_${this.idx}`).setDisplaySize(FRAME_W, FRAME_H).setAlpha(0);
    this.tweens.add({ targets: this.img, alpha: 1, duration: 400, ease: 'Quad.easeOut' });
    this.label.setText('0' + (this.idx + 1) + '   /   ' + captions[this.idx]);
    this.next.setVisible(false);
    this.tw.start(INTRO[this.idx], () => this.next.setVisible(true));
    // точки прогресса
    this.dots.clear();
    INTRO.forEach((_, i) => {
      this.dots.fillStyle(hex(i === this.idx ? P.gold : P.ink3), 1);
      this.dots.fillRect(W / 2 - INTRO.length * 5 + i * 10, H - 9, 8, 1);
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
