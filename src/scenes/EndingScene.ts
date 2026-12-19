import { BaseScene } from './BaseScene';
import { W, H } from '../config';
import { P } from '../art/palette';
import { ENDINGS, EPILOGUE_SLIDES } from '../data/story';
import { Typewriter } from '../ui/Typewriter';
import { Sfx } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { finishRun, isTrueRoute, SaveData } from '../state/GameState';

/** Концовка игры: 1-й экран — развязка ветки, 2-й экран — эпилог всех 9 локаций и итоги. */
export class EndingScene extends BaseScene {
  private stage: 'story' | 'epilogue' = 'story';
  private snapshot!: SaveData;
  private kind: 'good' | 'bad' = 'good';
  private trueEnd = false;
  private runs = 0;
  private storyObjs: Phaser.GameObjects.GameObject[] = [];
  private tw?: Typewriter;
  private epilogueReady = false;

  constructor() { super('Ending'); }

  create(): void {
    const s = Session.save;
    if (!s) { this.scene.start('Title'); return; }
    this.stage = 'story';
    this.epilogueReady = false;
    this.storyObjs = [];
    this.snapshot = { ...s, completed: [...s.completed] };
    this.trueEnd = isTrueRoute(s);
    this.kind = finishRun(Session.meta, s);
    this.runs = Session.meta.runsCompleted;
    Storage.saveMeta(Session.meta);
    Storage.clearSave();
    Session.save = null;

    const e = this.trueEnd ? ENDINGS.true : ENDINGS[this.kind];
    const isDark = this.kind === 'bad';
    this.setup(isDark ? '#000000' : P.ink2);
    this.nightBackdrop('title_bg', this.trueEnd ? 0.72 : this.kind === 'good' ? 0.52 : 0.18);

    const badgeText = this.trueEnd ? 'ИСТИННЫЙ КОНЕЦ' : this.kind === 'good' ? 'ХОРОШИЙ КОНЕЦ' : 'ПЛОХОЙ КОНЕЦ';
    const badgeColor = this.trueEnd ? P.mercy : this.kind === 'good' ? P.gold : P.red;
    const badge = this.text(W / 2, 18, badgeText, { size: 6, color: badgeColor, origin: [0.5, 0] });
    const title = this.text(W / 2, 30, e.title, { size: 14, color: P.white, origin: [0.5, 0] });
    const body = this.text(24, 60, '', { size: 7, wrap: W - 48, lineSpacing: 3 });
    const press = this.text(W / 2, H - 14, 'ПРОБЕЛ — эпилог района', { size: 6, color: P.gold, origin: [0.5, 0] }).setVisible(false);
    const note = this.runs === 1
      ? this.text(W / 2, H - 26, 'В следующем прохождении Тимофея уже не будет.', { size: 5, color: P.fogLight, origin: [0.5, 0] }).setVisible(false)
      : undefined;
    this.storyObjs = [badge, title, body, press, ...(note ? [note] : [])];

    const tw = (this.tw = new Typewriter(this, body, isDark ? 0.6 : 1.1));
    tw.start(e.lines.join('\n'), () => {
      press.setVisible(true);
      this.blink(press);
      note?.setVisible(true);
    });
    isDark ? Sfx.sad() : Sfx.magic();

    const advance = () => {
      if (this.stage === 'story') {
        if (!tw.done) { tw.skip(); return; }
        this.showEpilogue();
        return;
      }
      if (!this.epilogueReady) return;
      this.go('Title', undefined, 800);
    };
    this.input.on('pointerdown', advance);
    this.onKey((a, ev) => {
      if (a !== 'confirm' || ev.repeat) return;
      advance();
    });
  }

  private showEpilogue(): void {
    this.stage = 'epilogue';
    this.tw?.destroy();
    for (const o of this.storyObjs) o.destroy();
    this.storyObjs = [];

    this.panel(12, 10, W - 24, H - 22, P.ink, P.paperDark, 0.88);
    this.text(W / 2, 16, 'СУДЬБА РАЙОНА', { size: 8, color: this.trueEnd ? P.mercy : this.kind === 'good' ? P.gold : P.red, origin: [0.5, 0] });

    const s = this.snapshot;
    EPILOGUE_SLIDES.forEach((sl, i) => {
      const erased = s.completed[i] === 'erase';
      const line = erased ? sl.erase : sl.calm;
      const t = this.text(22, 32 + i * 11, `${i + 1}. ${line}`, {
        size: 6,
        color: erased ? P.pencil : this.trueEnd ? P.mercy : P.paper,
      }).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, delay: i * 120, duration: 280 });
    });

    const stats = `Память: ${s.memory}  ·  Пустота: ${s.emptiness}  ·  Сила: +${s.power}%  ·  Пройдено: ${this.runs}`;
    this.text(W / 2, H - 30, stats, { size: 5, color: P.fogLight, origin: [0.5, 0] });
    const press = this.text(W / 2, H - 19, 'ПРОБЕЛ — в главное меню', { size: 6, color: P.gold, origin: [0.5, 0] }).setVisible(false);
    this.time.delayedCall(600, () => {
      this.epilogueReady = true;
      press.setVisible(true);
      this.blink(press);
    });
  }
}
