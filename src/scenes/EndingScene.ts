import { inputHint } from '../ui/touch';
import { loadArt } from '../art/loadArt';
import { BaseScene } from './BaseScene';
import { W, H } from '../config';
import { P } from '../art/palette';
import { ENDINGS } from '../data/story';
import { Typewriter } from '../ui/Typewriter';
import { Sfx } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { finishRun, isGameFinished } from '../state/GameState';

/** Концовка: показывает ветку и закрывает прохождение. */
export class EndingScene extends BaseScene {
  constructor() { super('Ending'); }

  preload() { loadArt(this, 'homecoming'); }

  create(): void {
    const s = Session.save;
    if (!s || !isGameFinished(s)) { this.scene.start('Title'); return; }
    // При сбое записи «Продолжить» повторит финал без двойного увеличения счётчика.
    const meta = { ...Session.meta, endingsSeen: [...Session.meta.endingsSeen] };
    const kind = finishRun(meta, s);
    if (Storage.saveMeta(meta)) {
      Session.meta = meta;
      Storage.clearSave();
    }
    Session.save = null;

    const e = ENDINGS[kind];
    this.setup(kind !== 'bad' ? P.ink2 : '#000000');
    this.add.image(160,90,'homecoming',kind).setDisplaySize(324,183);
    this.add.image(160,90,'scrim').setDisplaySize(W,H);
    this.panel(7, 104, 306, 58, P.ink, kind==='bad'?P.red:P.gold, .9);
    this.text(16, 108, e.title, { size: 10, color: P.gold });
    if (kind==='blank') this.text(303, 111, 'ВСЕ 22 ВСТРЕЧИ БЕЗ ПОТЕРЬ', { size: 6, color: P.gold, origin: [1,0] });
    const body = this.text(16, 122, '', { size: 8, wrap: W - 32, lineSpacing: 2 });
    const tw = new Typewriter(this, body, kind !== 'bad' ? 1.1 : 0.6);
    const press = this.text(W / 2, H - 14, inputHint('ПРОБЕЛ — в главное меню','Дальше  ·  Главное меню'), { size: 6, color: P.gold, origin: [0.5, 0] }).setVisible(false);
    tw.start(e.lines.join('\n'), () => {
      press.setVisible(true);
      this.blink(press);
    });
    kind !== 'bad' ? Sfx.magic() : Sfx.sad();
    this.tapToAdvance();
    this.onKey((a, ev) => {
      if (a !== 'confirm' || ev.repeat) return;
      if (!tw.done) { tw.skip(); return; }
      this.go('Title', undefined, 800);
    });
  }
}
