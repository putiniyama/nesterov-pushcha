import { loadArt } from '../art/loadArt';
import Phaser from 'phaser';
import { BaseScene, Action } from './BaseScene';
import { W, H } from '../config';
import { P, hex } from '../art/palette';
import { INTRO } from '../data/story';
const captions = ['НЕСТЕРОВ','НАД ГОРОДОМ','ВИШТЫНЕЦКОЕ ОЗЕРО','СЕРЫЙ ТУМАН','ВОКЗАЛ  ·  6:47','СКЕТЧБУК НИКИ'];
import { Typewriter } from '../ui/Typewriter';
import { Sfx } from '../ui/sfx';

/** Кадр 2: пролог. ПРОБЕЛ — дальше, удержание ESC — пропустить. */
export class IntroScene extends BaseScene {
  private idx = 0;
  private img!: Phaser.GameObjects.Image;
  private dial!: Phaser.GameObjects.Image;
  private label!: Phaser.GameObjects.Text;
  private body!: Phaser.GameObjects.Text;
  private tw!: Typewriter;
  private next!: Phaser.GameObjects.Text;
  private escAt = 0;
  private skipBar!: Phaser.GameObjects.Graphics;
  private dots!: Phaser.GameObjects.Graphics;

  constructor() { super('Intro'); }

  preload() { loadArt(this, 'platform','arrival','mist','homecoming'); }

  create(): void {
    this.setup(P.ink);
    this.idx=0;
    this.escAt=0;
    this.img=this.add.image(160,75,'arrival','0');
    this.dial=this.add.image(159,67,'station_dial').setDisplaySize(93,93);
    this.add.image(160,90,'intro_scrim').setDisplaySize(W,H);
    this.label=this.text(14,119,'',{size:6,color:P.gold,shadow:P.ink});
    this.body=this.text(14,131,'',{size:8,wrap:292,lineSpacing:2,color:P.white,shadow:P.ink});
    this.tw = new Typewriter(this, this.body, 0.9);
    this.next = this.text(W - 14, H - 6, 'ПРОБЕЛ', { size: 5, color: P.gold, origin: [1, 1] }).setVisible(false);
    this.blink(this.next);
    this.dots = this.add.graphics();
    this.text(14, H - 6, 'держи ESC — пропустить', { size: 5, color: P.paperDark, origin: [0, 1] });
    this.skipBar = this.add.graphics();

    this.tapToAdvance();
    this.onKey(
      (a, e) => this.handle(a, e),
      (a) => { if (a === 'cancel') { this.escAt = 0; this.skipBar.clear(); } },
    );
    this.showSlide();
  }

  private showSlide(): void {
    this.tweens.killTweensOf([this.img,this.dial]);
    const shots=[
      ['platform','station'],['platform','railway'],['arrival','2'],
      ['mist','3'],['platform','clock'],['homecoming','sketch'],
    ];
    const [key,frame]=shots[this.idx];
    this.img.setTexture(key,frame).setAlpha(0);
    const scale = Math.max(324/this.img.width,140/this.img.height);
    this.img.setScale(scale).setY(this.idx===3?68:77);
    this.dial.setVisible(this.idx===4).setAlpha(0);
    this.dial.setPosition(147,71).setDisplaySize(95,95);
    this.tweens.add({targets:[this.img,this.dial],alpha:1,duration:380});
    this.label.setText('0'+(this.idx+1)+'   /   '+captions[this.idx]);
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
