import { BaseScene } from './BaseScene';
import { W, H } from '../config';
import { P } from '../art/palette';
import { ENDINGS } from '../data/story';
import { Typewriter } from '../ui/Typewriter';
import { Sfx } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { finishRun } from '../state/GameState';

/** Временная концовка: показывает ветку и закрывает прохождение. */
export class EndingScene extends BaseScene {
  constructor() { super('Ending'); }

  create(): void {
    const s = Session.save;
    if (!s) { this.scene.start('Title'); return; }
    const kind = finishRun(Session.meta, s);
    Storage.saveMeta(Session.meta);
    Storage.clearSave();
    Session.save = null;

    const e = ENDINGS[kind];
    this.setup(kind === 'good' ? P.ink2 : '#000000');
    this.nightBackdrop('title_bg', kind === 'good' ? 0.52 : 0.18);
    this.text(W / 2, 20, kind === 'good' ? 'ХОРОШИЙ КОНЕЦ' : 'ПЛОХОЙ КОНЕЦ', { size: 6, color: kind === 'good' ? P.gold : P.red, origin: [0.5, 0] });
    this.text(W / 2, 32, e.title, { size: 14, color: P.white, origin: [0.5, 0] });
    const body = this.text(24, 64, '', { size: 7, wrap: W - 48, lineSpacing: 3 });
    const tw = new Typewriter(this, body, kind === 'good' ? 1.1 : 0.6);
    const press = this.text(W / 2, H - 14, 'ПРОБЕЛ — в главное меню', { size: 6, color: P.gold, origin: [0.5, 0] }).setVisible(false);
    const note = Session.meta.runsCompleted === 1 ? 'В следующем прохождении Тимофея уже не будет.' : '';
    tw.start(e.lines.join('\n'), () => {
      press.setVisible(true);
      this.blink(press);
      if (note) this.text(W / 2, H - 26, note, { size: 5, color: P.fogLight, origin: [0.5, 0] });
    });
    kind === 'good' ? Sfx.magic() : Sfx.sad();
    this.onKey((a, ev) => {
      if (a !== 'confirm' || ev.repeat) return;
      if (!tw.done) { tw.skip(); return; }
      this.go('Title', undefined, 800);
    });
  }
}
