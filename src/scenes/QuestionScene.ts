import { inputHint } from '../ui/touch';
import { loadArt } from '../art/loadArt';
import { BaseScene } from './BaseScene';
import { W, H } from '../config';
import { P } from '../art/palette';
import { QUESTION } from '../data/story';
import { Typewriter } from '../ui/Typewriter';
import { Sfx } from '../ui/sfx';

/** Кадр 3: вопрос на чёрном экране — пауза перед выбором героя. */
export class QuestionScene extends BaseScene {
  constructor() { super('Question'); }

  preload() { loadArt(this, 'night_ponds_hd'); }

  create(): void {
    this.setup('#000000');
    this.nightBackdrop('title_bg', 0.58);
    const t = this.text(W / 2, H / 2 - 8, '', { size: 12, color: P.paper, origin: [0.5, 0.5] });
    const tw = new Typewriter(this, t, 0.7);
    let ready = false;
    const press = this.text(W / 2, H / 2 + 20, inputHint('ПРОБЕЛ','Дальше  ›'), { size: 6, color: P.gold, origin: [0.5, 0.5] }).setVisible(false);
    this.time.delayedCall(500, () =>
      tw.start(QUESTION, () => {
        ready = true;
        press.setVisible(true);
        this.blink(press);
      }),
    );
    this.tapToAdvance();
    this.onKey((a, e) => {
      if (a !== 'confirm' || e.repeat) return;
      if (!tw.done) { tw.skip(); return; }
      if (ready) { Sfx.confirm(); this.go('Select'); }
    });
  }
}
