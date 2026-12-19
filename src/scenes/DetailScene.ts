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

  create(): void {
    this.setup(P.ink);
    this.nightBackdrop();
    const h = this.hero;
    // портрет во весь рост
    this.panel(10, 10, 92, 142, P.ink2, P.gold, 1);
    if (this.textures.exists('party_portraits')) {
      const portraitFrame = `portrait_${h.id}`;
      const tex = this.textures.get('party_portraits');
      const useFrame = tex.has(portraitFrame) ? portraitFrame : 'portrait_nika';
      this.add.image(56, 54, 'party_portraits', useFrame).setDisplaySize(84, 84);
    }
    const sprKey = this.textures.exists(h.id) ? h.id : `locked_${h.id}`;
    const sp = this.add.sprite(56, 136, this.textures.exists(sprKey) ? sprKey : 'nika', 'down0').setScale(2).setOrigin(0.5, 1);
    this.tweens.add({ targets: sp, y: 135, duration: 700, yoyo: true, repeat: -1, ease: 'Stepped' });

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

    this.opts = ['Это я', 'Назад'].map((s, i) => {
      const t = this.text(x + i * 70, 156, s, { size: 8 });
      const z = this.add.zone(x + i * 70, 154, 62, 14).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerover', () => {
        if (this.choice === i) return;
        this.choice = i;
        Sfx.move();
        this.refresh();
      });
      z.on('pointerdown', () => {
        this.choice = i;
        this.confirm();
      });
      return t;
    });
    this.text(W / 2, H - 2, '← → выбрать    ПРОБЕЛ — подтвердить', { size: 5, color: P.pencil, origin: [0.5, 1] });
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

  private handle(a: Action, e: KeyboardEvent): void {
    if (a === 'left' || a === 'right') {
      this.choice = 1 - this.choice;
      Sfx.move();
      this.refresh();
    } else if (a === 'cancel') {
      Sfx.cancel();
      this.go('Select', { sel: this.fromSel });
    } else if (a === 'confirm' && !e.repeat) {
      this.confirm();
    }
  }

  private confirm(): void {
    if (this.choice === 1) { Sfx.cancel(); this.go('Select', { sel: this.fromSel }); return; }
    Sfx.magic();
    Session.save = newGame(this.hero.id, Session.meta);
    Storage.save(Session.save);
    Storage.saveMeta(Session.meta); // счётчик игр без гида
    this.go('Map', undefined, 700);
  }
}
