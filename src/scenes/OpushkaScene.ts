import { sketches } from '../data/drawing';
import Phaser from 'phaser';
import { BaseScene, Action } from './BaseScene';
import { P } from '../art/palette';
import { OP, OP_W, OP_H, PROPS, walls } from '../art/opushka';
import { OPUSHKA } from '../data/opushka';
import { GUIDE_NAME } from '../data/story';
import { DialogBox, Speaker } from '../ui/DialogBox';
import { ChoiceBox } from '../ui/ChoiceBox';
import { Sfx, Music } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { canEnter, SaveData, completeLocation, hasFlag, setFlag } from '../state/GameState';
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
    this.ambience('woods');
    if (!Session.save) { this.scene.start('Title'); return; }
    if (!canEnter(Session.save, 0)) { this.scene.start('Map'); return; }
    this.s = Session.save;
    this.busy = false;
    this.nearArmed = true;
    this.held.clear();
    this.trail = [];
    this.stork = undefined;
    this.solid = walls();

    // мир
    this.add.image(0, 0, 'op_ground').setOrigin(0, 0).setScale(0.5).setDepth(0);
    const garden = OP.garden;
    for (const y of [garden.y, garden.y+garden.h+1]) {
      this.add.image(garden.x,y,'garden_rail').setOrigin(0,1).setScale(1,.42).setDepth(y);
    }
    this.props = [];
    for (const p of PROPS) {
      this.sceneryProp(p.x, p.y, p.key);
      this.props.push({ key: p.key, x: p.x, y: p.y });
    }
    const sc = OP.scarecrow;
    const spared = hasFlag(this.s, 'opushka_spared');
    const erased = hasFlag(this.s, 'opushka_erased');
    this.scare = this.add.sprite(sc.x, sc.y, 'boss_scarecrow', spared ? 'happy' : 'idle').setDisplaySize(47,47).setOrigin(0.5, 1).setDepth(sc.y);
    this.groundShadow(this.scare, erased ? 22 : 12);
    if (erased) this.scare.setTexture('hay_pile').setScale(1); // от пугала осталась кучка соломы со шляпой
    else if(!spared)this.scare.play('boss_scarecrow-rest');
    this.butterflies();

    // герои
    const back = this.result !== undefined;
    const start = back ? { x: sc.x - 30, y: sc.y + 16 } : OP.start;
    this.dir = 'right';
    this.nika = this.add.sprite(start.x, start.y, this.heroTexture, 'right0').setOrigin(0.5, 1).setDepth(start.y);
    this.groundShadow(this.nika, 12);
    if (this.s.guide.present) {
      const birdY=start.x<34?start.y-12:start.y - 2;
      this.stork = this.add.sprite(Math.max(12,start.x-21),birdY,'mistStork','idle')
        .setOrigin(.5,1).setFlipX(true).setDepth(birdY).play('mistStork-idle');
      this.groundShadow(this.stork, 11);
    }

    // камера едет за Никой
    const cam = this.cameras.main;
    cam.setBounds(0, 0, OP_W, OP_H);
    cam.startFollow(this.nika, true, 0.12, 0.12);

    // интерфейс поверх
    this.dialog = new DialogBox(this, 124, true);
    this.choice = new ChoiceBox(this, true);
    this.fieldHud('1. Опушка', 0xffdc7e);

    this.onKey((a, e) => this.onDown(a, e), (a) => this.held.delete(a));
    this.game.events.on(Phaser.Core.Events.BLUR, this.clearHeld, this);
    const birds = this.time.addEvent({ delay: 3200, loop: true, callback: () => this.chirp() });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.clearHeld, this);
      birds.remove();
    });
    Music.play('meadow', 0.7);

    if (back) {
      this.busy = true;
      this.afterBattle(this.result!);
    }
    else if (this.s.guide.present && !hasFlag(this.s, 'opushka_hello')) {
      this.busy = true;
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
        this.nika.play(`${this.heroTexture}-walk-${this.dir}`, true);
        this.trail.push({ x: this.nika.x, y: this.nika.y });
        if (this.trail.length > 180) this.trail.shift();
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

  private canStand(nx: number, ny: number): boolean {
    // «ноги» Ники — небольшой прямоугольник
    const fx = nx - 4, fy = ny - 3, fw = 8, fh = 3;
    for (const [x, y, w, h] of this.solid) if (fx < x + w && fx + fw > x && fy < y + h && fy + fh > y) return false;
    return ny <= OP_H - 2;
  }

  private tryMove(dx: number, dy: number): void {
    const nx = this.nika.x + dx, ny = this.nika.y + dy;
    if (this.canStand(nx,ny)) this.nika.setPosition(nx, ny);
  }

  /** Тимофей держит дистанцию, чтобы клюв не перекрывал Нику. */
  private followStork(dt: number): void {
    const s = this.stork;
    if (!s || this.busy) return;
    let target = this.trail[0];
    let acc = 0;
    for (let i = this.trail.length - 1; i > 0; i--) {
      acc += Math.hypot(this.trail[i].x - this.trail[i - 1].x, this.trail[i].y - this.trail[i - 1].y);
      if (acc >= 21) { target = this.trail[i - 1]; break; }
    }
    if (!target || (acc < 21 && this.trail.length < 180)) return;
    const d = Math.hypot(target.x - s.x, target.y - s.y);
    if (d < 0.5) { s.play('mistStork-idle', true); return; }
    const step = Math.min(d, SPEED * 1.05 * dt);
    const vx = ((target.x - s.x) / d) * step;
    s.x += vx;
    s.y += ((target.y - s.y) / d) * step;
    s.play(this.canStand(s.x,s.y) ? 'mistStork-walk' : 'stork-fly', true);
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
        [NIKA, ['Тогда я срисую его. На случай, если опять потеряется.']],
      ], () => {
        this.clearHeld();
        const resume=()=>{this.busy=false;};
        this.pencil.start('Перо Тимофея   /   Проба карандаша',sketches.feather,()=>{
          setFlag(this.s,'feather_sketch');
          Storage.save(this.s);
          this.talk([[TIM,['И чёрный кончик на месте! Сразу видно, моё.']]],resume);
        },resume);
      });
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
      }, 133, 'Начать тренировку?');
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
      Sfx.whoosh();
      this.cameras.main.flash(140, 255, 255, 255);
      const data: BattleData = { enemy: 'scarecrow', training: true, returnTo: 'Opushka' };
      this.go('Battle', data, 360);
    });
  }

  private afterBattle(r: BattleResult): void {
    this.busy = true;
    setFlag(this.s, 'opushka_feather');
    setFlag(this.s, 'opushka_training');
    setFlag(this.s, r === 'spare' ? 'opushka_spared' : 'opushka_erased');
    Storage.save(this.s);
    if (r === 'erase') { this.tweens.killTweensOf(this.scare); this.scare.stop().setTexture('hay_pile').setScale(1); }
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
    const e = this.add.image(o.x, o.y - o.displayHeight - 4, 'exclaim').setOrigin(0.5, 1).setDepth(500).setScale(0.2);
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
