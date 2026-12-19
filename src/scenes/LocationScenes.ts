import Phaser from 'phaser';
import { BaseScene, Action } from './BaseScene';
import { W, H } from '../config';
import { P } from '../art/palette';
import { LOCATIONS, LocationInfo } from '../data/locations';
import { GUIDE_LINES, GUIDE_NAME } from '../data/story';
import { DialogBox } from '../ui/DialogBox';
import { Sfx } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { completeLocation, nextGuideEvent, applyGuideEvent, isGameFinished, Choice } from '../state/GameState';

/** Кадр 7: «вайб»-заставка локации. */
export class LocationIntroScene extends BaseScene {
  private loc!: LocationInfo;
  constructor() { super('LocationIntro'); }

  init(data: { id: number }): void {
    this.loc = LOCATIONS[data?.id ?? 0];
  }

  create(): void {
    this.setup('#000000');
    const view = ['forest', 'roof', 'paddock'][this.loc.id];
    const panKeys: Record<number, string> = {
      4: 'bridge_view',
      5: 'kras_view',
      6: 'rom_view',
      7: 'lake_view',
      8: 'heights_view',
    };
    const panKey = panKeys[this.loc.id];
    if (view && this.textures.exists('battle_views')) {
      const art = this.add.image(W / 2, H / 2, 'battle_views', view);
      art.setScale(Math.max(W / art.width, H / art.height)).setAlpha(0.72);
    } else if (this.loc.id === 3 && this.textures.exists('night_ponds_hd')) {
      const art = this.add.image(W / 2, H / 2, 'night_ponds_hd');
      art.setScale(Math.max(W / art.width, H / art.height)).setAlpha(0.68);
    } else if (panKey && this.textures.exists(panKey)) {
      this.add.image(-165, 0, panKey).setOrigin(0).setAlpha(0.72);
    } else {
      this.nightBackdrop('title_bg', 0.65);
    }
    for (const [key, y, a, ms] of [['fog_dark', 40, 0.5, 9000], ['fog_light', 100, 0.4, 7000]] as const) {
      const f1 = this.add.image(0, y, key).setOrigin(0, 0).setAlpha(a);
      const f2 = this.add.image(W, y, key).setOrigin(0, 0).setAlpha(a);
      this.tweens.add({ targets: [f1, f2], x: `-=${W}`, duration: ms, repeat: -1 });
    }
    const n = this.text(W / 2, 52, `ЛОКАЦИЯ ${this.loc.id + 1}`, { size: 6, color: P.gold, origin: [0.5, 0] }).setAlpha(0);
    const t = this.text(W / 2, 66, this.loc.name, { size: 14, color: P.white, shadow: P.ink3, origin: [0.5, 0], align: 'center', wrap: W - 20 }).setAlpha(0);
    const v = this.text(W / 2, 100, `«${this.loc.vibe}»`, { size: 8, color: P.fogLight, origin: [0.5, 0] }).setAlpha(0);
    this.tweens.add({ targets: n, alpha: 1, duration: 500 });
    this.tweens.add({ targets: t, alpha: 1, y: 62, delay: 300, duration: 700, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: v, alpha: 1, delay: 1000, duration: 700 });
    Sfx.magic();
    const next = () => this.go(this.loc.scene ?? 'LocationStub', { id: this.loc.id }, 500);
    this.time.delayedCall(3200, next);
    this.input.once('pointerdown', next);
    this.onKey((a, e) => { if (a === 'confirm' && !e.repeat) next(); });
  }
}

/**
 * Заглушка вместо локации (кадры 8–9 появятся позже).
 * Здесь можно отметить, как пройден Хранитель — это двигает ветку сюжета и проверяет гида.
 */
export class LocationStubScene extends BaseScene {
  private loc!: LocationInfo;
  private sel = 0;
  private opts: { label: string; act: () => void }[] = [];
  private texts: Phaser.GameObjects.Text[] = [];
  private dialog!: DialogBox;
  private locked = false;

  constructor() { super('LocationStub'); }

  init(data: { id: number }): void {
    this.loc = LOCATIONS[data?.id ?? 0];
    this.sel = 0;
    this.locked = false;
  }

  create(): void {
    this.setup(P.ink);
    this.nightBackdrop();
    const l = this.loc;
    this.panel(8, 8, W - 16, H - 16, P.ink2, P.paperDark, 1);
    this.text(16, 14, `${l.id + 1}. ${l.name}`, { size: 9, color: P.gold });
    this.text(16, 30, 'Сама локация появится в следующей версии. Пока отметь, как ты её прошёл: от этого зависит ветка сюжета.', { size: 6, wrap: W - 34, color: P.paper, lineSpacing: 2 });
    this.text(16, 58, `Задание: ${l.task}`, { size: 6, color: P.fogLight });
    this.text(16, 68, `Хранитель: ${l.keeper}`, { size: 6, color: P.fogLight });

    this.opts = [
      { label: 'Пощадить Хранителя  (+Память)', act: () => this.finish('spare') },
      { label: 'Развеять Хранителя  (+Пустота)', act: () => this.finish('erase') },
      { label: 'Вернуться на карту', act: () => this.go('Map') },
    ];
    this.texts = this.opts.map((o, i) => this.text(24, 92 + i * 14, o.label, { size: 7 }));
    this.text(W / 2, H - 12, '↑ ↓ выбрать    ПРОБЕЛ — подтвердить', { size: 5, color: P.pencil, origin: [0.5, 1] });
    this.dialog = new DialogBox(this);
    this.refresh();
    this.onKey((a, e) => this.handle(a, e));
  }

  private refresh(): void {
    this.texts.forEach((t, i) => {
      t.setText(`${i === this.sel ? '>' : ' '} ${this.opts[i].label}`);
      t.setColor(i === this.sel ? (i === 1 ? P.red : P.gold) : P.paperDark);
    });
  }

  private handle(a: Action, e: KeyboardEvent): void {
    if (this.dialog.handle(a)) return;
    if (this.locked) return;
    if (a === 'up' || a === 'down') {
      this.sel = (this.sel + (a === 'up' ? -1 : 1) + this.opts.length) % this.opts.length;
      Sfx.move();
      this.refresh();
    } else if (a === 'confirm' && !e.repeat) {
      this.opts[this.sel].act();
    } else if (a === 'cancel') {
      Sfx.cancel();
      this.go('Map');
    }
  }

  private finish(choice: Choice): void {
    const s = Session.save!;
    this.locked = true;
    completeLocation(s, this.loc.id, choice);
    Storage.save(s);
    const back = () => this.go(isGameFinished(s) ? 'Ending' : 'Map', undefined, 600);
    if (choice === 'spare') { Sfx.magic(); this.time.delayedCall(500, back); return; }

    // Плохой путь: гид уходит сразу, прямо здесь.
    Sfx.sad();
    this.cameras.main.shake(250, 0.004);
    if (nextGuideEvent(s) === 'leave_bad') {
      this.dialog.show({ name: GUIDE_NAME, portrait: 'portrait_stork', pitch: 0.75 }, GUIDE_LINES.leave_bad, () => {
        applyGuideEvent(s, 'leave_bad');
        Storage.save(s);
        const st = this.add.sprite(W / 2, 80, 'stork', 'fly1').setFlipX(true).play('stork-fly').setAlpha(0.8);
        this.tweens.add({ targets: st, x: W + 30, y: -20, alpha: 0.2, duration: 1800, onComplete: back });
      });
    } else {
      this.time.delayedCall(700, back);
    }
  }
}
