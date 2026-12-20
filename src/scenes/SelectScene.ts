import { loadArt } from '../art/loadArt';
import { roleOpen } from '../state/GameState';
import { Session } from '../state/storage';
const unlock = ['', 'Заверши игру', 'Путь Карандаша или Чистого листа', 'Путь Ластика'];
import Phaser from 'phaser';
import { BaseScene, Action, drawPanel } from './BaseScene';
import { W, H } from '../config';
import { P } from '../art/palette';
import { HEROES, QUESTION } from '../data/story';
import { Sfx } from '../ui/sfx';

const CARD_W = 66, CARD_H = 104, GAP = 9;

interface Card {
  box: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Graphics;
  sprite: Phaser.GameObjects.Sprite;
  baseY: number;
}

/** Кадр 4: четыре карточки, пока открыта одна. */
export class SelectScene extends BaseScene {
  private sel = 0;
  private cards: Card[] = [];
  private note!: Phaser.GameObjects.Text;

  constructor() { super('Select'); }

  init(data: { sel?: number }): void {
    this.sel = data?.sel ?? 0;
  }

  preload() { loadArt(this, 'night_ponds_hd'); }

  create(): void {
    this.setup(P.ink);
    HEROES.forEach(h=>h.open=roleOpen(h.id,Session.meta));
    this.nightBackdrop();
    this.text(W / 2, 8, QUESTION, { size: 9, color: P.paper, origin: [0.5, 0] });
    const total = HEROES.length * CARD_W + (HEROES.length - 1) * GAP;
    const x0 = Math.round((W - total) / 2), y0 = 30;

    this.cards = HEROES.map((h, i) => {
      const x = x0 + i * (CARD_W + GAP);
      const frame = this.add.graphics();
      const tex = h.open ? h.id : `locked_${h.id}`;
      const sprite = this.add.sprite(CARD_W / 2, 64, tex, 'down0').setScale(2).setOrigin(0.5, 1);
      const name = this.text(CARD_W / 2, 74, h.open ? h.name : h.role, { size: 8, color: h.open ? P.white : P.paperDark, origin: [0.5, 0] });
      const sub = this.text(CARD_W / 2, 86, h.open ? h.role.split(',')[0] : 'Закрыто', { size: 5, color: h.open ? P.paperDark : P.fogLight, origin: [0.5, 0] });
      const kids: Phaser.GameObjects.GameObject[] = [frame, sprite, name, sub];
      if (!h.open) {
        const lock = this.add.graphics();
        lock.fillStyle(0x4d4660, 1).fillRect(CARD_W / 2 - 4, 30, 8, 6).fillRect(CARD_W / 2 - 3, 26, 1, 4).fillRect(CARD_W / 2 + 2, 26, 1, 4).fillRect(CARD_W / 2 - 3, 26, 6, 1);
        kids.push(lock);
      }
      const box = this.add.container(x, y0, kids);
      this.add.zone(x,y0,CARD_W,CARD_H).setOrigin(0).setInteractive({useHandCursor:true}).on('pointerdown',()=>{
        if (this.leaving) return;
        this.sel = i;
        this.refresh();
        this.handle('confirm');
      });
      return { box, frame, sprite, baseY: y0 };
    });

    this.note = this.text(W / 2, 144, '', { size: 6, color: P.fogLight, origin: [0.5, 0] });
    this.text(W / 2, H - 8, '← → выбрать    ПРОБЕЛ — подтвердить', { size: 6, color: P.paperDark, origin: [0.5, 0] });
    this.refresh();
    this.onKey((a, e) => this.handle(a, e));
  }

  private refresh(): void {
    this.cards.forEach((c, i) => {
      const on = i === this.sel;
      const h = HEROES[i];
      drawPanel(c.frame, 0, 0, CARD_W, CARD_H, on ? P.ink2 : P.ink, on ? P.gold : P.ink3, 1);
      this.tweens.killTweensOf(c.box);
      this.tweens.add({ targets: c.box, y: on ? c.baseY - 4 : c.baseY, duration: 120, ease: 'Quad.easeOut' });
      if (on && h.open) c.sprite.play(h.id+'-walk-down');
      else { c.sprite.stop(); c.sprite.setFrame('down0'); }
    });
    const h = HEROES[this.sel];
    this.note.setText(h.open ? h.ability : unlock[this.sel]);
  }

  private handle(a: Action, e?: KeyboardEvent): void {
    if (a === 'left' || a === 'right') {
      this.sel = (this.sel + (a === 'left' ? -1 : 1) + HEROES.length) % HEROES.length;
      Sfx.move();
      this.refresh();
    } else if (a === 'confirm' && !e?.repeat) {
      const h = HEROES[this.sel];
      if (!h.open) {
        Sfx.deny();
        const c = this.cards[this.sel];
        this.tweens.add({ targets: c.box, x: c.box.x + 2, duration: 40, yoyo: true, repeat: 3 });
        this.note.setText(unlock[this.sel]);
        return;
      }
      Sfx.confirm();
      this.go('Detail', { heroId: h.id, sel: this.sel });
    } else if (a === 'cancel') {
      Sfx.cancel();
      this.go('Title');
    }
  }
}
