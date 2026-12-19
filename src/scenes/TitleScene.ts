import Phaser from 'phaser';
import { BaseScene, Action } from './BaseScene';
import { W, H } from '../config';
import { P } from '../art/palette';
import { GAME_TITLE, GREETING } from '../data/story';
import { Typewriter } from '../ui/Typewriter';
import { Sfx } from '../ui/sfx';
import { Session, Storage, Slots } from '../state/storage';
import { SlotMenu } from '../ui/SlotMenu';
import { ChoiceBox } from '../ui/ChoiceBox';
import { newMeta } from '../state/GameState';

/** Кадр 1: название появляется анимацией, потом приветствие и меню. */
export class TitleScene extends BaseScene {
  private stage: 'intro' | 'press' | 'menu' = 'intro';
  private menu: { label: string; act: () => void }[] = [];
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private sel = 0;
  private press?: Phaser.GameObjects.Text;
  private greetTw?: Typewriter;
  private greet?: Phaser.GameObjects.Text;
  private slots!: SlotMenu;
  private confirmReset!: ChoiceBox;
  private introObjs: { obj: Phaser.GameObjects.Text; y: number; breathe: boolean }[] = [];

  constructor() { super('Title'); }

  create(): void {
    this.setup(P.night);
    this.stage = 'intro';
    this.sel = 0;
    this.introObjs = [];
    this.nightBackdrop('title_bg', 0.92);
    this.slots = new SlotMenu(this);
    this.confirmReset = new ChoiceBox(this);
    this.fog('fog_dark', 112, 0.55, 26000);
    this.fog('fog_light', 124, 0.45, 18000);
    this.storkFlyBy();

    // название: буквы выпадают по одной
    const letters = [...GAME_TITLE];
    const size = 15;
    const probe = this.text(0, 0, 'Ж', { size });
    const cw = Math.min(probe.displayWidth, (W - 24) / letters.length);
    probe.destroy();
    const total = cw * letters.length;
    const x0 = Math.round(W / 2 - total / 2), y0 = 40;
    letters.forEach((ch, i) => {
      if (ch === ' ') return;
      const t = this.text(x0 + i * cw + cw / 2, y0 - 14, ch, { size, color: P.gold, shadow: P.hairDark, origin: [0.5, 0] });
      t.setAlpha(0);
      this.introObjs.push({ obj: t, y: y0, breathe: true });
      this.tweens.add({ targets: t, y: y0, alpha: 1, delay: 300 + i * 70, duration: 380, ease: 'Bounce.easeOut', onStart: () => Sfx.blip(1.4) });
      // лёгкое «дыхание» после появления
      this.tweens.add({ targets: t, y: y0 - 1, delay: 2000 + i * 60, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
    const sub = this.text(W / 2, y0 + 22, 'пиксельная история о памяти', { size: 6, color: P.fogLight, origin: [0.5, 0] }).setAlpha(0);
    this.introObjs.push({ obj: sub, y: y0 + 22, breathe: false });
    this.tweens.add({ targets: sub, alpha: 1, delay: 300 + letters.length * 70 + 300, duration: 600 });

    const greet = (this.greet = this.text(W / 2, 96, '', { size: 7, color: P.paper, align: 'center', wrap: 260, origin: [0.5, 0], shadow: P.ink }));
    this.greetTw = new Typewriter(this, greet, 1.2);
    this.time.delayedCall(300 + letters.length * 70 + 700, () => this.greetTw!.start(GREETING, () => this.showPress()));

    this.text(W - 4, H - 3, 'версия 1.0', { size: 5, color: P.pencil, origin: [1, 1] });
    this.input.on('pointerdown', () => {
      if (this.slots.active || this.confirmReset.active) return;
      if (this.stage === 'intro' || this.stage === 'press') this.handle('confirm');
    });
    this.onKey((a, e) => {
      if (this.confirmReset.handle(a)) return;
      // R — полный сброс (с подтверждением, чтобы не стереть прогресс случайно)
      if (e.code === 'KeyR' && this.stage === 'menu' && !this.slots.active && !e.repeat) {
        Sfx.move();
        this.confirmReset.show(['Нет, оставить', 'Да, сбросить всё'], (i) => {
          if (i !== 1) return;
          Storage.resetAll();
          Session.meta = newMeta();
          Session.save = null;
          Sfx.cancel();
          this.scene.restart();
        }, 124, 'Сбросить прогресс?', () => {});
        return;
      }
      this.handle(a);
    });
  }

  private fog(key: string, y: number, alpha: number, ms: number): void {
    const a = this.add.image(0, y, key).setOrigin(0, 0).setAlpha(alpha);
    const b = this.add.image(W, y, key).setOrigin(0, 0).setAlpha(alpha);
    this.tweens.add({ targets: [a, b], x: `-=${W}`, duration: ms, repeat: -1 });
  }

  private storkFlyBy(): void {
    const s = this.add.sprite(-20, 30, 'stork', 'fly1').setFlipX(true).play('stork-fly');
    this.tweens.add({ targets: s, x: W + 20, y: 18, duration: 9000, delay: 2500, repeat: -1, repeatDelay: 7000 });
  }

  private showPress(): void {
    if (this.stage !== 'intro') return;
    this.stage = 'press';
    this.press = this.text(W / 2, 130, 'Нажми ПРОБЕЛ', { size: 8, color: P.white, origin: [0.5, 0], shadow: P.ink });
  }

  private showMenu(): void {
    this.stage = 'menu';
    this.press?.destroy();
    const save = Storage.loadSave();
    this.menu = [];
    if (save) this.menu.push({ label: 'Продолжить', act: () => { Session.save = save; this.go('Map'); } });
    if (Slots.any()) this.menu.push({ label: 'Загрузить', act: () => this.openLoad() });
    this.menu.push({ label: 'Новая игра', act: () => { Session.save = null; this.go('Intro'); } });
    const band = this.add.graphics();
    band.fillStyle(0x0f1424, 0.75).fillRect(W / 2 - 60, 120, 120, 8 + this.menu.length * 12);
    this.menuTexts = this.menu.map((m, i) => {
      const t = this.text(W / 2, 124 + i * 12, m.label, { size: 8, origin: [0.5, 0], shadow: P.ink });
      const z = this.add.zone(W / 2 - 58, 122 + i * 12, 116, 12).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerover', () => {
        if (this.slots.active || this.confirmReset.active || this.sel === i) return;
        this.sel = i;
        Sfx.move();
        this.refreshMenu();
      });
      z.on('pointerdown', () => {
        if (this.slots.active || this.confirmReset.active) return;
        this.sel = i;
        Sfx.confirm();
        this.menu[i].act();
      });
      return t;
    });
    const hint = Session.meta.runsCompleted > 0
      ? `Пройдено раз: ${Session.meta.runsCompleted} · R — сбросить всё`
      : 'R — сбросить прогресс';
    this.text(4, H - 3, hint, { size: 5, color: P.pencil, origin: [0, 1] });
    this.refreshMenu();
  }

  private openLoad(): void {
    this.slots.open('load', (n) => {
      const sl = Slots.load(n);
      if (!sl) return;
      Session.save = sl.data;
      Storage.save(sl.data); // загруженная игра становится и автосохранением («Продолжить»)
      Sfx.magic();
      this.go('Map', undefined, 500);
    }, () => { /* просто закрыли */ });
  }

  private refreshMenu(): void {
    this.menuTexts.forEach((t, i) => {
      t.setText(i === this.sel ? `> ${this.menu[i].label} <` : this.menu[i].label);
      t.setColor(i === this.sel ? P.gold : P.paperDark);
    });
  }

  private handle(a: Action): void {
    if (this.slots.handle(a)) return;
    if (this.stage === 'intro') {
      // нетерпеливым — сразу всё
      if (a === 'confirm') { this.introObjs.forEach(({ obj, y, breathe }, i) => {
          this.tweens.killTweensOf(obj);
          obj.setAlpha(1).setY(y);
          if (breathe) this.tweens.add({ targets: obj, y: y - 1, delay: i * 60, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        });
        this.time.removeAllEvents();
        this.greetTw?.destroy();
        this.greet?.setText(GREETING);
        this.showPress();
      }
      return;
    }
    if (this.stage === 'press') {
      if (a === 'confirm') { Sfx.confirm(); this.showMenu(); }
      return;
    }
    if (a === 'up' || a === 'down') {
      this.sel = (this.sel + (a === 'up' ? -1 : 1) + this.menu.length) % this.menu.length;
      Sfx.move();
      this.refreshMenu();
    } else if (a === 'confirm') {
      Sfx.confirm();
      this.menu[this.sel].act();
    }
  }
}
