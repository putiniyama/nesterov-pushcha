import { inputHint } from '../ui/touch';
import { loadArt } from '../art/loadArt';
import Phaser from 'phaser';
import { BaseScene, Action } from './BaseScene';
import { W, H } from '../config';
import { P, hex } from '../art/palette';
import { HEROES, HeroInfo } from '../data/story';
import { Sfx } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { newGame } from '../state/GameState';

/** Кадр 5: описание выбранного героя. */
export class DetailScene extends BaseScene {
  private hero!: HeroInfo;
  private fromSel = 0;
  private choice = 0;
  private opts: Phaser.GameObjects.Text[] = [];

  constructor() { super('Detail'); }

  init(data: { heroId?: string; sel?: number }): void {
    this.hero = HEROES.find((h) => h.id === data?.heroId) ?? HEROES[0];
    this.fromSel = data?.sel ?? 0;
    this.choice = 0;
  }

  preload() { loadArt(this, 'night_ponds_hd'); }

  create(): void {
    this.setup(P.ink);
    this.nightBackdrop();
    const h = this.hero;
    // портрет во весь рост
    this.panel(10, 10, 92, 142, P.ink2, P.gold, 1);
    const portrait = this.add.sprite(58,138,h.id+'b','idle').setScale(2).setOrigin(.5,1).play(h.id+'b-rest');
    this.groundShadow(portrait, 54, () => 137, 0);
    portrait.setDepth(1);

    const x = 114;
    this.text(x, 10, h.name, { size: 16, color: P.gold, shadow: P.hairDark });
    this.text(x, 32, h.role, { size: 6, color: P.paperDark });
    this.text(x, 44, h.bio, { size: 6, wrap: W - x - 10, lineSpacing: 2 });
    this.text(x, 84, 'Умение', { size: 6, color: P.gold });
    this.text(x, 93, h.ability, { size: 6, wrap: W - x - 10 });

    const stats: [string, number, number][] = [
      ['Здоровье', h.stats.hp, 120], ['Атака', h.stats.atk, 12], ['Защита', h.stats.def, 12], ['Магия', h.stats.mag, 12],
    ];
    const g = this.add.graphics();
    stats.forEach(([label, v, max], i) => {
      const y = 112 + i * 9;
      this.text(x, y, label, { size: 5, color: P.paperDark });
      this.text(x + 44, y, String(v), { size: 5 });
      g.fillStyle(hex(P.ink3), 1).fillRect(x + 62, y + 2, 80, 3);
      g.fillStyle(hex(i === 0 ? P.red : P.gold), 1).fillRect(x + 62, y + 2, Math.round((80 * v) / max), 3);
    });

    this.text(258,137,'+'+Math.floor(h.stats.mag/2)+'% пощады',{size:5.5,color:P.gold});
    this.opts = ['Это я', 'Назад'].map((s, i) => this.text(x + i * 70, 156, s, { size: 8 }));
    this.text(W / 2, H - 2, inputHint('← → выбрать    ПРОБЕЛ — подтвердить','Коснись варианта'), { size: 5, color: P.pencil, origin: [0.5, 1] });
    this.opts.forEach((t,i)=>this.add.zone(t.x+22,160,63,19).setInteractive({useHandCursor:true}).on('pointerdown',()=>{
      if (this.leaving) return;
      this.choice=i;
      this.handle('confirm');
    }));
    this.refresh();
    this.onKey((a, e) => this.handle(a, e));
  }

  private refresh(): void {
    const labels = ['Это я', 'Назад'];
    this.opts.forEach((t, i) => {
      t.setText(i === this.choice ? `> ${labels[i]}` : `  ${labels[i]}`);
      t.setColor(i === this.choice ? P.gold : P.paperDark);
    });
  }

  private handle(a: Action, e?: KeyboardEvent): void {
    if (a === 'left' || a === 'right') {
      this.choice = 1 - this.choice;
      Sfx.move();
      this.refresh();
    } else if (a === 'cancel') {
      Sfx.cancel();
      this.go('Select', { sel: this.fromSel });
    } else if (a === 'confirm' && !e?.repeat) {
      if (this.choice === 1) { Sfx.cancel(); this.go('Select', { sel: this.fromSel }); return; }
      Sfx.magic();
      Session.save = newGame(this.hero.id, Session.meta);
      Storage.save(Session.save);
      Storage.saveMeta(Session.meta); // счётчик игр без гида
      this.go('Map', undefined, 700);
    }
  }
}
