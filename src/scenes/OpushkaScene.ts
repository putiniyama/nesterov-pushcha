import Phaser from 'phaser';
import { BaseScene, Action, PIN_DX, PIN_DY } from './BaseScene';
import { W, H } from '../config';
import { P, hex } from '../art/palette';
import { OP, OP_W, OP_H, PROPS, walls } from '../art/opushka';
import { OPUSHKA } from '../data/opushka';
import { GUIDE_NAME } from '../data/story';
import { DialogBox, Speaker } from '../ui/DialogBox';
import { ChoiceBox } from '../ui/ChoiceBox';
import { Sfx, Music } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { SaveData, completeLocation, hasFlag, setFlag } from '../state/GameState';
import type { Dir } from '../art/characters';
import type { BattleData, BattleResult } from './BattleScene';

const TIM: Speaker = { name: GUIDE_NAME, portrait: 'portrait_stork', pitch: 0.75 };
const NIKA: Speaker = { name: 'Ника', portrait: 'portrait_nika_surprised', pitch: 1.2 };

const SPEED = 58; // пикселей в секунду
const FEATHER_DIST = 50; // «пара метров» до пугала: Тимофей замечает перо
const NEAR_DIST = 24; // подошли вплотную: предложение потренироваться

/** Локация 1 «Опушка»: спокойная поляна без врагов, пугало для тренировки, тропинка дальше. */
export class OpushkaScene extends BaseScene {
  private s!: SaveData;
  private nika!: Phaser.GameObjects.Sprite;
  private stork?: Phaser.GameObjects.Sprite;
  private scare!: Phaser.GameObjects.Sprite;
  private dialog!: DialogBox;
  private choice!: ChoiceBox;
  private held = new Set<Action>();
  private dir: Dir = 'right';
  private solid: [number, number, number, number][] = [];
  private props: { key: string; x: number; y: number }[] = [];
  private busy = false;
  private nearArmed = true;
  private trail: { x: number; y: number }[] = [];
  private stepT = 0;
  private result?: BattleResult;

  constructor() { super('Opushka'); }

  init(data: { result?: BattleResult }): void {
    this.result = data?.result;
  }

  create(): void {
    this.setup(P.meadow);
    if (!Session.save) { this.scene.start('Title'); return; }
    this.s = Session.save;
    this.busy = false;
    this.nearArmed = true;
    this.held.clear();
    this.trail = [];
    this.stork = undefined;
    this.solid = walls();

    // мир
    this.add.image(0, 0, 'op_ground').setOrigin(0, 0).setDepth(0);
    this.props = [];
    for (const p of PROPS) {
      this.add.image(p.x, p.y, p.key).setOrigin(0.5, 1).setDepth(p.y);
      this.props.push({ key: p.key, x: p.x, y: p.y });
    }
    const sc = OP.scarecrow;
    this.add.ellipse(sc.x, sc.y, 20, 4, hex(P.dirtDark), 0.7).setDepth(1);
    const spared = hasFlag(this.s, 'opushka_spared');
    const erased = hasFlag(this.s, 'opushka_erased');
    this.scare = this.add.sprite(sc.x, sc.y, 'scarecrow', spared ? 'happy' : 'idle').setOrigin(0.5, 1).setDepth(sc.y);
    if (erased) this.scare.setTexture('hay_pile'); // от пугала осталась кучка соломы со шляпой
    else this.tweens.add({ targets: this.scare, angle: this.scare.angle + 1.2, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.butterflies();

    // герои
    const back = this.result !== undefined;
    const start = back ? { x: sc.x - 30, y: sc.y + 10 } : OP.start;
    this.dir = 'right';
    this.nika = this.add.sprite(start.x, start.y, 'nika', 'right0').setOrigin(0.5, 1).setDepth(start.y);
    if (this.s.guide.present) {
      this.stork = this.add.sprite(start.x - 16, start.y - 2, 'stork', 'idle').setOrigin(0.5, 1).setFlipX(true).setDepth(start.y - 2).play('stork-idle');
    }

    // камера едет за Никой
    const cam = this.cameras.main;
    cam.setBounds(0, 0, OP_W, OP_H);
    cam.startFollow(this.nika, true, 0.12, 0.12);

    // интерфейс поверх
    this.dialog = new DialogBox(this, 124, true);
    this.choice = new ChoiceBox(this, true);
    const name = this.pinToScreen(this.text(4, 3, '1. Опушка', { size: 6, color: P.white, shadow: P.ink }).setDepth(90));
    const hint = this.pinToScreen(this.text(W - 4, H - 3, 'стрелки — идти · ПРОБЕЛ — осмотреть · ESC — карта', { size: 5, color: P.white, shadow: P.ink, origin: [1, 1] }).setDepth(90));
    this.tweens.add({ targets: [name, hint], alpha: 0, delay: 6000, duration: 800 });

    this.onKey((a, e) => this.onDown(a, e), (a) => this.held.delete(a));
    this.game.events.on(Phaser.Core.Events.BLUR, this.clearHeld, this);
    const birds = this.time.addEvent({ delay: 3200, loop: true, callback: () => this.chirp() });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.clearHeld, this);
      birds.remove();
    });
    Music.play('meadow', 0.7);

    if (back) this.time.delayedCall(450, () => this.afterBattle(this.result!));
    else if (this.s.guide.present && !hasFlag(this.s, 'opushka_hello')) {
      this.time.delayedCall(600, () => {
        this.busy = true;
        this.talk([[TIM, OPUSHKA.hello]], () => { setFlag(this.s, 'opushka_hello'); Storage.save(this.s); this.busy = false; });
      });
    }
  }

  private clearHeld(): void { this.held.clear(); }

  // ---------- ввод ----------

  private onDown(a: Action, e: KeyboardEvent): void {
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right') this.held.add(a);
    if (this.choice.handle(a)) return;
    if (this.dialog.handle(a)) return;
    if (this.busy) return;
    if (a === 'confirm' && !e.repeat) this.interact();
    else if (a === 'cancel') {
      Sfx.cancel();
      Storage.save(this.s);
      this.leave('Map');
    }
  }

  private leave(key: string, data?: object): void {
    Music.stop();
    this.go(key, data, 500);
  }

  // ---------- ходьба ----------

  update(_t: number, dms: number): void {
    if (!this.s || this.leaving) return;
    const dt = Math.min(dms, 50) / 1000;
    const canMove = !this.busy && !this.dialog.active && !this.choice.active;
    let dx = 0, dy = 0;
    if (canMove) {
      if (this.held.has('left')) dx -= 1;
      if (this.held.has('right')) dx += 1;
      if (this.held.has('up')) dy -= 1;
      if (this.held.has('down')) dy += 1;
    }
    if (dx || dy) {
      const k = dx && dy ? Math.SQRT1_2 : 1;
      this.dir = dx ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      const ox = this.nika.x, oy = this.nika.y;
      this.tryMove(dx * SPEED * k * dt, 0);
      this.tryMove(0, dy * SPEED * k * dt);
      const moved = Math.hypot(this.nika.x - ox, this.nika.y - oy) > 0.01;
      if (moved) {
        this.nika.play(`nika-walk-${this.dir}`, true);
        this.trail.push({ x: this.nika.x, y: this.nika.y });
        if (this.trail.length > 60) this.trail.shift();
        this.stepT -= dt;
        if (this.stepT <= 0) { Sfx.step(); this.stepT = 0.28; }
      } else this.standStill();
    } else this.standStill();
    this.nika.setDepth(this.nika.y);
    this.followStork(dt);
    if (canMove) this.checkTriggers();
  }

  private standStill(): void {
    if (this.nika.anims.isPlaying) this.nika.stop();
    this.nika.setFrame(`${this.dir}0`);
  }

  private tryMove(dx: number, dy: number): void {
    if (!dx && !dy) return;
    const nx = this.nika.x + dx, ny = this.nika.y + dy;
    // «ноги» Ники — небольшой прямоугольник
    const fx = nx - 4, fy = ny - 3, fw = 8, fh = 3;
    for (const [x, y, w, h] of this.solid) if (fx < x + w && fx + fw > x && fy < y + h && fy + fh > y) return;
    if (ny > OP_H - 2) return;
    this.nika.setPosition(nx, ny);
  }

  /** Тимофей идёт следом по следам Ники, держась шагах в шестнадцати. */
  private followStork(dt: number): void {
    const s = this.stork;
    if (!s || this.busy) return;
    let target = this.trail[0];
    let acc = 0;
    for (let i = this.trail.length - 1; i > 0; i--) {
      acc += Math.hypot(this.trail[i].x - this.trail[i - 1].x, this.trail[i].y - this.trail[i - 1].y);
      if (acc >= 18) { target = this.trail[i - 1]; break; }
    }
    if (!target) return;
    const d = Math.hypot(target.x - s.x, target.y - s.y);
    if (d < 0.5) return;
    const step = Math.min(d, SPEED * 1.05 * dt);
    const vx = ((target.x - s.x) / d) * step;
    s.x += vx;
    s.y += ((target.y - s.y) / d) * step;
    if (Math.abs(vx) > 0.05) s.setFlipX(vx > 0);
    s.setDepth(s.y - 1);
  }

  // ---------- события ----------

  private distToScare(): number {
    return Math.hypot(this.nika.x - OP.scarecrow.x, (this.nika.y - OP.scarecrow.y) * 1.4);
  }

  private checkTriggers(): void {
    const s = this.s;
    const guide = s.guide.present && !!this.stork;
    const d = this.distToScare();
    if (d > NEAR_DIST + 16) this.nearArmed = true;

    // невидимый триггер «перо»: за пару метров до пугала
    if (guide && !hasFlag(s, 'opushka_feather') && d < FEATHER_DIST) {
      this.featherScene();
      return;
    }
    // вплотную — предложение потренироваться
    if (guide && hasFlag(s, 'opushka_feather') && !hasFlag(s, 'opushka_training') && this.nearArmed && d < NEAR_DIST) {
      this.offerTraining();
      return;
    }
    // конец локации — тропинка
    if (this.nika.x > OP.exitX) {
      if (guide && !hasFlag(s, 'opushka_training')) {
        this.busy = true;
        this.talk([[TIM, OPUSHKA.notYet]], () => {
          this.tweens.add({ targets: this.nika, x: OP.exitX - 26, duration: 400, onComplete: () => { this.busy = false; } });
        });
        return;
      }
      this.finishLocation();
    }
  }

  private featherScene(): void {
    this.busy = true;
    this.standStill();
    setFlag(this.s, 'opushka_feather');
    Storage.save(this.s);
    const num = Phaser.Math.Between(1000, 9999);
    this.popExclaim(this.stork!);
    Sfx.blip(0.6);
    // Тимофей выходит чуть вперёд и смотрит на шляпу
    const st = this.stork!;
    st.setFlipX(st.x < OP.scarecrow.x);
    this.time.delayedCall(500, () => {
      this.talk([
        [TIM, OPUSHKA.feather.map((l) => l.replace('{num}', String(num)))],
        [NIKA, OPUSHKA.featherNika],
        [TIM, OPUSHKA.featherReply],
      ], () => { this.busy = false; });
    });
  }

  private offerTraining(): void {
    this.busy = true;
    this.nearArmed = false;
    this.standStill();
    this.dialog.show(TIM, OPUSHKA.offer, () => {
      this.choice.show([OPUSHKA.offerYes, OPUSHKA.offerNo], (i) => {
        if (i === 0) this.encounter();
        else this.talk([[TIM, OPUSHKA.declined]], () => { this.busy = false; });
      });
    });
  }

  /** «!» над головами, звук, вспышка и шторки — начало боя. */
  private encounter(): void {
    this.busy = true;
    this.held.clear();
    Music.stop();
    Sfx.alert();
    this.standStill();
    this.popExclaim(this.nika);
    if (this.stork) this.popExclaim(this.stork);
    for (const o of [this.nika, this.stork]) if (o) this.tweens.add({ targets: o, y: o.y - 3, duration: 90, yoyo: true });
    this.time.delayedCall(650, () => {
      this.leaving = true;
      Sfx.whoosh();
      this.cameras.main.flash(140, 255, 255, 255);
      const g = this.add.graphics().setDepth(300).setScrollFactor(0);
      g.setPosition(PIN_DX, PIN_DY);
      const bars = 12, bh = Math.ceil(H / bars);
      this.tweens.addCounter({
        from: 0, to: 1, duration: 420, delay: 120, ease: 'Quad.easeIn',
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 0;
          g.clear();
          g.fillStyle(0x000000, 1);
          for (let i = 0; i < bars; i++) {
            const w = Math.ceil(W * Math.min(1, t * 1.3 - (i % 3) * 0.1));
            if (w <= 0) continue;
            if (i % 2) g.fillRect(W - w, i * bh, w, bh);
            else g.fillRect(0, i * bh, w, bh);
          }
          // карандашная кромка
          g.fillStyle(hex(P.paper), 1);
          for (let i = 0; i < bars; i++) {
            const w = Math.ceil(W * Math.min(1, t * 1.3 - (i % 3) * 0.1));
            if (w > 0 && w < W) g.fillRect(i % 2 ? W - w : w - 1, i * bh, 1, bh);
          }
        },
        onComplete: () => {
          const data: BattleData = { enemy: 'scarecrow', training: true, returnTo: 'Opushka' };
          this.scene.start('Battle', data);
        },
      });
    });
  }

  private afterBattle(r: BattleResult): void {
    this.busy = true;
    setFlag(this.s, 'opushka_feather');
    setFlag(this.s, 'opushka_training');
    setFlag(this.s, r === 'spare' ? 'opushka_spared' : 'opushka_erased');
    Storage.save(this.s);
    if (r === 'erase') { this.tweens.killTweensOf(this.scare); this.scare.setAngle(0).setTexture('hay_pile'); }
    if (!this.stork) { this.busy = false; return; }
    this.talk([[TIM, r === 'spare' ? OPUSHKA.afterSpare : OPUSHKA.afterErase]], () => { this.busy = false; });
  }

  private finishLocation(): void {
    this.busy = true;
    if (!this.s.completed[0]) completeLocation(this.s, 0, 'calm');
    this.s.current = Math.max(this.s.current, 0);
    Storage.save(this.s);
    Sfx.magic();
    this.tweens.add({ targets: this.nika, x: this.nika.x + 24, duration: 600 });
    this.leave('Map');
  }

  // ---------- осмотр ----------

  private interact(): void {
    const fx = this.nika.x + (this.dir === 'left' ? -8 : this.dir === 'right' ? 8 : 0);
    const fy = this.nika.y - 2 + (this.dir === 'up' ? -8 : this.dir === 'down' ? 6 : 0);
    // пугало
    if (Math.hypot(fx - OP.scarecrow.x, fy - OP.scarecrow.y) < 22) {
      if (this.s.guide.present && this.stork && !hasFlag(this.s, 'opushka_training')) {
        if (!hasFlag(this.s, 'opushka_feather')) { this.featherScene(); return; }
        this.offerTraining();
        return;
      }
      const lines = hasFlag(this.s, 'opushka_spared') ? OPUSHKA.scarecrowSpared : hasFlag(this.s, 'opushka_erased') ? OPUSHKA.scarecrowErased : OPUSHKA.scarecrow;
      this.look(lines);
      return;
    }
    let best: { key: string; d: number } | null = null;
    for (const p of this.props) {
      const d = Math.hypot(fx - p.x, (fy - p.y) * 1.5);
      const reach = p.key === 'op_tree' || p.key === 'op_pine' || p.key === 'op_log' ? 16 : 12;
      if (d < reach && (!best || d < best.d)) best = { key: p.key, d };
    }
    if (best && OPUSHKA.look[best.key]) this.look(OPUSHKA.look[best.key]);
  }

  private look(lines: string[]): void {
    this.busy = true;
    this.standStill();
    Sfx.blip(1);
    this.dialog.show({ name: '' }, lines, () => { this.busy = false; });
  }

  // ---------- мелочи ----------

  /** Разговор из нескольких реплик разных героев подряд. */
  private talk(seq: [Speaker, string[]][], done: () => void): void {
    const [first, ...rest] = seq;
    if (!first) { done(); return; }
    this.dialog.show(first[0], first[1], () => this.talk(rest, done));
  }

  private popExclaim(o: Phaser.GameObjects.Sprite): void {
    const e = this.add.image(o.x, o.y - o.height - 4, 'exclaim').setOrigin(0.5, 1).setDepth(500).setScale(0.2);
    this.tweens.add({ targets: e, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: e, alpha: 0, delay: 900, duration: 200, onComplete: () => e.destroy() });
  }

  private butterflies(): void {
    for (let i = 0; i < 6; i++) {
      const b = this.add.sprite(Phaser.Math.Between(40, OP_W - 80), Phaser.Math.Between(60, 150), 'butterfly', 'bf0').setDepth(400).play('butterfly');
      const wander = () => {
        this.tweens.add({
          targets: b,
          x: Phaser.Math.Clamp(b.x + Phaser.Math.Between(-40, 40), 10, OP_W - 10),
          y: Phaser.Math.Clamp(b.y + Phaser.Math.Between(-24, 24), 50, 160),
          duration: Phaser.Math.Between(1800, 3200),
          ease: 'Sine.easeInOut',
          onComplete: wander,
        });
      };
      wander();
    }
  }

  private chirp(): void {
    if (Math.random() < 0.45) return;
    Sfx.blip(3.4);
    this.time.delayedCall(90, () => Sfx.blip(3.0));
    if (Math.random() < 0.5) this.time.delayedCall(220, () => Sfx.blip(3.5));
  }
}
