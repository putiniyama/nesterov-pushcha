import Phaser from 'phaser';
import { TYPE_SPEED } from '../config';
import { Sfx } from './sfx';

/** Печатает строку по буквам в текстовый объект. ПРОБЕЛ во время печати — допечатать сразу. */
export class Typewriter {
  private timer?: Phaser.Time.TimerEvent;
  private full = '';
  private shown = 0;
  done = true;

  constructor(private scene: Phaser.Scene, private target: Phaser.GameObjects.Text, private pitch = 1, private sound = true) {}

  start(str: string, onDone?: () => void): void {
    this.timer?.remove();
    this.full = str;
    const caption = document.getElementById('touch-caption');
    if (caption) caption.textContent = str;
    this.shown = 0;
    this.done = false;
    this.target.setText('');
    this.timer = this.scene.time.addEvent({
      delay: TYPE_SPEED,
      loop: true,
      callback: () => {
        this.shown++;
        const ch = this.full[this.shown - 1];
        this.target.setText(this.full.slice(0, this.shown));
        if (this.sound && ch && ch.trim() && this.shown % 2 === 0) Sfx.blip(this.pitch);
        if (this.shown >= this.full.length) {
          this.finish();
          onDone?.();
        } else if (ch === '.' || ch === ',' || ch === '?' || ch === '!') {
          // небольшая пауза на знаках препинания
          const paused = this.timer!;
          paused.paused = true;
          this.scene.time.delayedCall(ch === ',' ? 90 : 200, () => {
            if (this.timer === paused) paused.paused = false;
          });
        }
      },
    });
    this.onDone = onDone;
  }

  private onDone?: () => void;

  /** Допечатать мгновенно. */
  skip(): void {
    if (this.done) return;
    this.target.setText(this.full);
    this.finish();
    this.onDone?.();
  }

  private finish(): void {
    this.done = true;
    this.timer?.remove();
    this.timer = undefined;
  }

  destroy(): void {
    const caption = document.getElementById('touch-caption');
    if (caption?.textContent===this.full) caption.textContent='';
    this.timer?.remove();
    this.timer = undefined;
    this.done = true;
  }
}
