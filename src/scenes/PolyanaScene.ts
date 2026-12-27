import { sketches } from '../data/drawing';
import Phaser from 'phaser';
import { BaseScene, Action, PIN_DX, PIN_DY } from './BaseScene';
import { W, H } from '../config';
import { P, hex } from '../art/palette';
import { PY, PY_W, PY_H, FLOOR, Rect, PADDOCK, HORSES, TRACES, PY_PROPS, PY_LOOKS, COAT_NAMES, TRACE_COLORS, pyWalls } from '../art/polyana';
import { POLYANA } from '../data/polyana';
import { GUIDE_NAME, GUIDE_LINES } from '../data/story';
import { DialogBox, Speaker } from '../ui/DialogBox';
import { Sfx, Music } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { canEnter, SaveData, completeLocation, completeEncounter, hasFlag, setFlag, nextGuideEvent, applyGuideEvent } from '../state/GameState';
import type { Dir } from '../art/characters';
import type { BattleData, BattleResult } from './BattleScene';

const TIM: Speaker = { name: GUIDE_NAME, portrait: 'portrait_stork', pitch: 0.75 };
const NARR: Speaker = { name: '' };

const LOC_ID = 2;
const SPEED = 58;
/** Как быстро Блёклые идут на Нику (медленнее её шага). */
const CHASE_SPEED = 20;
const BAG_MAX = 8;

type FoeId = 'gadfly' | 'saddle';
const FOES: FoeId[] = ['gadfly', 'saddle'];

interface Pickup { id: string; x: number; y: number; img: Phaser.GameObjects.Image; glint: Phaser.GameObjects.Image }

interface Return { result: BattleResult; enemy: string; x: number; y: number }

type Seq = [Speaker, string[]][];

/**
 * Локация 3 «Ясная Поляна».
 * На траве — цветные следы копыт; ими Ника дорисовывает четырёх коней в загоне.
 * Табун в цвете → просыпается вожак, Серый жеребец (Хранитель). Имя для него — на табличке конюшни,
 * яблоко — под яблоней. Блёклые: Овод-клякса у поилки и Пустое седло на коновязи.
 */
export class PolyanaScene extends BaseScene {
  private s!: SaveData;
  private nika!: Phaser.GameObjects.Sprite;
  private stork?: Phaser.GameObjects.Sprite;
  private dialog!: DialogBox;
  private held = new Set<Action>();
  private dir: Dir = 'right';
  private busy = false;
  private trail: { x: number; y: number }[] = [];
  private stepT = 0;
  private solids: Rect[] = [];
  private foes: Partial<Record<FoeId, Phaser.GameObjects.Sprite>> = {};
  private horses: Phaser.GameObjects.Image[] = [];
  private stallion?: Phaser.GameObjects.Sprite;
  private pickups: Pickup[] = [];
  private herdText!: Phaser.GameObjects.Text;
  private jumpHeight = 0;
  private stallionArmed = true;
  private ret?: Return;
  /** Блёклый, который уже идёт на Нику (красный контур). */
  private chaser?: { id: FoeId; spr: Phaser.GameObjects.Sprite };

  constructor() { super('Polyana'); }

  init(data: Partial<Return>): void {
    this.ret = data?.result && data.enemy ? { result: data.result, enemy: data.enemy, x: data.x ?? PY.start.x, y: data.y ?? PY.start.y } : undefined;
  }

  create(): void {
    this.setup(P.fog);
    this.ambience('woods');
    if (!Session.save) { this.scene.start('Title'); return; }
    if (!canEnter(Session.save, 2)) { this.scene.start('Map'); return; }
    const s = (this.s = Session.save);
    this.busy = false;
    this.held.clear();
    this.trail = [];
    this.stork = undefined;
    this.foes = {};
    this.horses = [];
    this.stallion = undefined;
    this.pickups = [];
    this.stallionArmed = true;
    this.jumpHeight = 0;
    this.chaser = undefined;

    // мир
    this.add.image(0, 0, 'py_ground').setOrigin(0, 0).setScale(0.5).setDepth(0);
    this.add.image(PADDOCK.x, PADDOCK.y, 'py_fence').setOrigin(0, 1).setDepth(PADDOCK.y);
    this.add.image(PADDOCK.x, PADDOCK.y + PADDOCK.h, 'py_fence').setOrigin(0, 1).setDepth(PADDOCK.y + PADDOCK.h);
    const {x,y,w,h,gateTop} = PADDOCK;
    this.add.image(x+w-4,y+h,'py_side').setOrigin(0,1).setDepth(y+h);
    this.add.image(x,gateTop,'py_upper').setOrigin(0,1).setDepth(gateTop);
    this.add.image(x,y+h,'py_lower').setOrigin(0,1).setDepth(y+h);
    this.add.image(x-18,gateTop+10,'py_gate').setOrigin(0,1).setDepth(gateTop+10);
    this.solids = pyWalls();
    for (const p of PY_PROPS) {
      this.sceneryProp(p.x, p.y, p.key);
      if (p.solid) this.solids.push([p.x - p.solid[0] / 2, p.y - p.solid[1], p.solid[0], p.solid[1]]);
    }

    // табун
    HORSES.forEach((h, i) => {
      const img = this.add.image(h.x, h.y, this.flag(`polyana_horse${i}`) ? `py_horse${i}` : 'py_horse_sketch').setOrigin(0.5, 1).setDepth(h.y);
      if (i % 2) img.setFlipX(true);
      this.horses.push(img);
      this.groundShadow(img, 24, () => img.depth);
      this.solids.push([h.x - 11, h.y - 4, 22, 4]);
      // кони переминаются с ноги на ногу
      this.time.addEvent({ delay: 1800 + i * 430, loop: true, callback: () => { if (Math.random() < 0.35) this.tweens.add({ targets: img, y: '-=1', duration: 140, yoyo: true }); } });
    });

    // вожак на холме
    const st = this.stallionState();
    const spr = this.add.sprite(PY.stallion.x, PY.stallion.y, 'keeper_stallion', st ? 'happy' : 'idle').setDisplaySize(55,55).setOrigin(0.5, 1).setDepth(PY.stallion.y);
    if(!st)spr.play('keeper_stallion-rest');
    this.stallion = spr;
    this.groundShadow(spr, 34, () => spr.y + this.jumpHeight);
    this.solids.push([PY.stallion.x - 14, PY.stallion.y - 4, 28, 4]);
    if (!st) this.time.addEvent({ delay: 2600, loop: true, callback: () => { if (!this.busy && Math.random() < 0.5) this.paw(); } });

    // Блёклые
    for (const id of FOES) {
      if (id === 'saddle' && this.flag('polyana_saddle_spare')) {
        this.add.sprite(PY.saddle.x, PY.saddle.y - 4, 'boss_saddle', 'happy').setScale(.5).setOrigin(0.5, 1).setDepth(PY.saddle.y + 3);
        continue;
      }
      if (this.foeDone(id)) continue;
      const pos = PY[id];
      const spr = this.add.sprite(pos.x, pos.y - (id === 'saddle' ? 4 : 0), 'boss_'+id, 'idle').setOrigin(0.5, 1).setDepth(pos.y + 3);
      spr.setScale(.5).play('boss_'+id+'-rest');
      this.foes[id] = spr;
      if (id !== 'saddle') this.groundShadow(spr, 21);
    }

    // что можно подобрать
    TRACES.forEach((t, i) => { if (!this.flag(`polyana_trace${i}`)) this.addPickup(`trace${i}`, t.x, t.y, `py_trace${i}`); });
    if (!this.flag('polyana_apple')) this.addPickup('apple', PY.apple.x, PY.apple.y, 'py_apple');

    // герои
    const start = this.ret ? { x: this.ret.x, y: this.ret.y } : PY.start;
    this.dir = 'right';
    this.nika = this.add.sprite(start.x, start.y, this.heroTexture, `${this.dir}0`).setOrigin(0.5, 1).setDepth(start.y);
    this.groundShadow(this.nika, 12);
    if (s.guide.present) {
      const birdY=start.x<34?start.y-12:start.y + 2;
      this.stork = this.add.sprite(Math.max(12,start.x-21),birdY,'stork','idle')
        .setOrigin(.5,1).setFlipX(true).setDepth(birdY).play('stork-idle');
      this.groundShadow(this.stork, 11);
    }

    const cam = this.cameras.main;
    cam.setBounds(0, 0, PY_W, PY_H);
    cam.startFollow(this.nika, true, 0.12, 0.12);

    // интерфейс
    this.dialog = new DialogBox(this, 124, true);
    this.fieldHud('3. Ясная Поляна', 0xf9de92);
    this.herdText = this.pinToScreen(this.text(this.hudRight, 6, '', { size: 6, color: P.gold, shadow: P.ink, origin: [1, 0] }).setDepth(90));
    this.refreshHerd();

    this.onKey((a, e) => this.onDown(a, e), (a) => this.held.delete(a));
    this.game.events.on(Phaser.Core.Events.BLUR, this.clearHeld, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.BLUR, this.clearHeld, this));
    Music.play('polyana', 0.6);

    if (this.ret) {
      this.busy = true;
      this.afterBattle(this.ret);
    } else if (!this.flag('polyana_hello')) {
      this.busy = true;
      this.time.delayedCall(600, () => {
        this.say(this.pick(POLYANA.hello), () => { setFlag(s, 'polyana_hello'); this.save(); this.busy = false; });
      });
    }
  }

  private clearHeld(): void { this.held.clear(); }

  // ---------- состояние ----------

  private save(): void { Storage.save(this.s); }
  private flag(f: string): boolean { return hasFlag(this.s, f); }
  private foeDone(id: string): boolean { return this.flag(`polyana_${id}_spare`) || this.flag(`polyana_${id}_erase`); }
  private stallionState(): BattleResult | null {
    return this.flag('polyana_stallion_spare') ? 'spare' : this.flag('polyana_stallion_erase') ? 'erase' : null;
  }
  private painted(): number { return HORSES.filter((_, i) => this.flag(`polyana_horse${i}`)).length; }
  private herdDone(): boolean { return this.painted() >= HORSES.length; }
  private guide(): boolean { return !!this.stork && this.s.guide.present; }
  /** Реплика Тимофея, если он рядом, иначе — текст без гида. */
  private pick(t: { tim: string[]; solo: string[] }): Seq {
    return this.guide() ? [[TIM, t.tim]] : [[NARR, t.solo]];
  }

  private refreshHerd(): void {
    const n = this.painted();
    const colors = TRACES.map((_, i) => (this.flag(`polyana_trace${i}`) && !this.flag(`polyana_horse${i}`) ? 1 : 0) as number).reduce((a, b) => a + b, 0);
    this.herdText.setText(n < HORSES.length && (n > 0 || colors > 0) ? `кони в цвете: ${n}/4${colors ? `  · следов: ${colors}` : ''}` : '');
  }

  // ---------- ввод ----------

  private onDown(a: Action, e: KeyboardEvent): void {
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right') this.held.add(a);
    if (this.dialog.handle(a)) return;
    if (this.busy) return;
    if (a === 'confirm' && !e.repeat) this.interact();
    else if (a === 'cancel') {
      Sfx.cancel();
      this.save();
      this.leave('Map');
    }
  }

  private leave(key: string, data?: object, ms = 500): void {
    Music.stop();
    this.go(key, data, ms);
  }

  // ---------- ходьба ----------

  update(_t: number, dms: number): void {
    if (!this.s || this.leaving) return;
    const dt = Math.min(dms, 50) / 1000;
    const canMove = !this.busy && !this.dialog.active;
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
      if (Math.hypot(this.nika.x - ox, this.nika.y - oy) > 0.01) {
        this.nika.play(`${this.heroTexture}-walk-${this.dir}`, true);
        this.trail.push({ x: this.nika.x, y: this.nika.y });
        if (this.trail.length > 180) this.trail.shift();
        this.stepT -= dt;
        if (this.stepT <= 0) { Sfx.step(); this.stepT = 0.28; }
      } else this.standStill();
    } else this.standStill();
    this.nika.setDepth(this.nika.y);
    this.followStork(dt);
    this.updateChaser(dt);
    if (canMove && !this.busy && !this.chaser) this.checkTriggers();
  }

  private standStill(): void {
    if (this.nika.anims.isPlaying) this.nika.stop();
    this.nika.setFrame(`${this.dir}0`);
  }

  /** «Ноги» Ники (8×3) на поляне и не задевают изгородь и предметы. */
  private canStand(x: number, y: number): boolean {
    const fx = x - 4, fy = y - 3;
    const [rx, ry, rw, rh] = FLOOR;
    if (fx < rx || fx + 8 > rx + rw || fy < ry || fy + 3 > ry + rh) return false;
    for (const [sx, sy, sw, sh] of this.solids) if (fx < sx + sw && fx + 8 > sx && fy < sy + sh && fy + 3 > sy) return false;
    return true;
  }

  private tryMove(dx: number, dy: number): void {
    if (!dx && !dy) return;
    const x = this.nika.x, y = this.nika.y;
    if (this.canStand(x + dx, y + dy)) { this.nika.setPosition(x + dx, y + dy); return; }
    // упёрлись в угол (например, у калитки) — чуть подруливаем поперёк
    const step = Math.abs(dx || dy);
    for (let k = 1; k <= 5; k++)
      for (const sg of [-1, 1]) {
        const ox = dy ? sg * k : 0, oy = dx ? sg * k : 0;
        if (!this.canStand(x + dx + ox, y + dy + oy)) continue;
        const nx = x + (dy ? sg * Math.min(k, step) : 0), ny = y + (dx ? sg * Math.min(k, step) : 0);
        if (this.canStand(nx, ny)) { this.nika.setPosition(nx, ny); return; }
      }
  }

  /** Тимофей идёт следом по следам Ники. */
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
    if (d < 0.5) { s.play('stork-idle', true); return; }
    const step = Math.min(d, SPEED * 1.05 * dt);
    const vx = ((target.x - s.x) / d) * step;
    s.x += vx;
    s.y += ((target.y - s.y) / d) * step;
    s.play(this.canStand(s.x,s.y) ? 'stork-walk' : 'stork-fly', true);
    if (Math.abs(vx) > 0.05) s.setFlipX(vx > 0);
    s.setDepth(s.y - 1);
  }

  // ---------- события ----------

  private dist(x: number, y: number): number {
    return Math.hypot(this.nika.x - x, (this.nika.y - y) * 1.3);
  }

  private checkTriggers(): void {
    // впервые у загона или у следа — объяснение задания
    if (!this.flag('polyana_teach') && (this.nika.x > 200 || TRACES.some((t) => this.dist(t.x, t.y) < 40))) {
      this.busy = true;
      this.standStill();
      setFlag(this.s, 'polyana_teach');
      this.save();
      this.say(this.pick(POLYANA.herdTeach), () => { this.busy = false; });
      return;
    }
    // Блёклые
    if (!this.chaser) {
      for (const id of FOES) {
        if (this.foeDone(id) || !this.foes[id]) continue;
        if (this.dist(PY[id].x, PY[id].y) < 46) { this.meet(id); return; }
      }
    }
    // вожак
    if (this.stallion && !this.stallionState()) {
      const d = this.dist(PY.stallion.x, PY.stallion.y);
      if (d > 60) this.stallionArmed = true;
      if (this.stallionArmed && d < 44) {
        this.stallionArmed = false;
        if (this.herdDone()) {
          this.busy = true;
          this.standStill();
          this.paw();
          this.say([[NARR, POLYANA.stallionAgain]], () => this.hunterAppears());
        } else this.stallionBlock();
      }
    }
  }

  private meet(id: FoeId): void {
    this.busy = true;
    this.standStill();
    const spr = this.foes[id];
    if (spr) this.popExclaim(spr);
    const lines = id === 'gadfly' ? POLYANA.gadflyMeet : POLYANA.saddleMeet;
    this.time.delayedCall(400, () => this.say(this.pick(lines), () => {
      if (!spr) { this.encounter(id); return; }
      // после слов — Блёклый краснеет по контуру и медленно идёт на Нику
      this.tweens.killTweensOf(spr);
      spr.stop().setFrame('alert').setAngle(0);
      Sfx.creak();
      this.chaser = { id, spr };
      this.busy = false;
    }));
  }

  /** Блёклый подбирается к Нике; коснулся — бой. */
  private updateChaser(dt: number): void {
    const c = this.chaser;
    if (!c || this.busy || this.dialog.active) return;
    const dx = this.nika.x - c.spr.x, dy = this.nika.y - c.spr.y;
    const d = Math.hypot(dx, dy);
    if (d < 12) { this.chaser = undefined; this.encounter(c.id, c.spr); return; }
    const step = Math.min(d, CHASE_SPEED * dt);
    c.spr.x += (dx / d) * step;
    c.spr.y += (dy / d) * step;
    c.spr.setFlipX(dx > 0).setDepth(c.spr.y);
  }

  /** Вожак бьёт копытом и встаёт на дыбы. */
  private paw(): void {
    const st = this.stallion;
    if (!st) return;
    st.stop().setFrame('ready');
    this.time.delayedCall(330,()=>{
      if(st.active&&st.frame.name==='ready')st.play('keeper_stallion-rest');
    });
    if (this.dist(st.x, st.y) < 200) Sfx.hoof();
  }

  private stallionBlock(): void {
    this.busy = true;
    this.standStill();
    this.paw();
    Sfx.neigh();
    this.cameras.main.shake(200, 0.003);
    this.say(this.pick(POLYANA.stallionBlock), () => this.pushBack(this.nika.x < PY.stallion.x ? -24 : 24, () => { this.busy = false; }));
  }

  // ---------- осмотр и действия ----------

  private interact(): void {
    const { x, y } = this.nika;
    const fx = x + (this.dir === 'left' ? -8 : this.dir === 'right' ? 8 : 0);
    const fy = y - 2 + (this.dir === 'up' ? -10 : this.dir === 'down' ? 6 : 0);
    const near = (px: number, py: number, r: number) => Math.hypot(fx - px, (fy - py) * 1.5) < r;

    const p = this.pickups.find((it) => near(it.x, it.y, 14));
    if (p) { this.collect(p); return; }

    const hi = HORSES.findIndex((h) => near(h.x, h.y - 4, 22));
    if (hi >= 0) { this.horseInteract(hi); return; }

    if (this.stallion && this.stallionState() && near(PY.stallion.x, PY.stallion.y - 6, 26)) { this.look(POLYANA.look.stallionSpared); return; }
    if (this.flag('polyana_saddle_spare') && near(PY.saddle.x, PY.saddle.y, 18)) { this.look(POLYANA.look.saddleSpared); return; }
    if (near(PY.plate.x, PY.plate.y, 16)) { this.readPlate(); return; }

    for (const l of PY_LOOKS) {
      if (!near(l.x, l.y, l.r)) continue;
      const key = l.key === 'sign' && !this.flag('polyana_apple') ? 'signNoApple' : l.key;
      if (POLYANA.look[key]) { this.look(POLYANA.look[key]); return; }
    }
  }

  private collect(p: Pickup): void {
    this.busy = true;
    this.standStill();
    this.pickups = this.pickups.filter((it) => it !== p);
    this.tweens.add({ targets: p.img, y: p.img.y - 8, alpha: 0, duration: 300, onComplete: () => p.img.destroy() });
    p.glint.destroy();
    Sfx.pickup();
    setFlag(this.s, `polyana_${p.id}`);
    this.save();
    const done = () => { this.busy = false; };

    if (p.id === 'apple') {
      const seq: Seq = [[NARR, POLYANA.apple]];
      if (this.guide()) seq.push([TIM, POLYANA.appleTim]);
      this.say(seq, done);
      return;
    }
    // цветной след
    const i = Number(p.id.slice(5));
    Sfx.sketch();
    this.sparkles(p.x, p.y - 4, 8, TRACE_COLORS[i]);
    this.refreshHerd();
    const seq: Seq = [[NARR, [POLYANA.trace.replace('{coat}', COAT_NAMES[i][0].toUpperCase()+COAT_NAMES[i].slice(1))]]];
    if (!this.flag('polyana_trace_first')) {
      setFlag(this.s, 'polyana_trace_first');
      this.save();
      seq.push(...this.pick(POLYANA.traceFirst));
    }
    this.say(seq, done);
  }

  private readPlate(): void {
    if (this.flag('polyana_name')) { this.look(POLYANA.plateAgain); return; }
    this.busy = true;
    this.standStill();
    setFlag(this.s, 'polyana_name');
    this.save();
    Sfx.sketch();
    this.sparkles(PY.plate.x, 74, 8, P.white);
    const seq: Seq = [[NARR, POLYANA.plate]];
    if (this.guide()) seq.push([TIM, POLYANA.plateTim]);
    this.say(seq, () => { this.busy = false; });
  }

  private horseInteract(i: number): void {
    const coat = COAT_NAMES[i];
    const fill = (lines: string[]) => lines.map((l) => l.replace('{coat}', coat));
    if (this.flag(`polyana_horse${i}`)) { this.look(fill(POLYANA.horseDone)); return; }
    if (!this.flag(`polyana_trace${i}`)) {
      this.look(fill(POLYANA.horseNeed));
      return;
    }
    this.busy=true;
    this.standStill();
    this.held.clear();
    this.pencil.start('Подкова   /   '+coat,sketches.hoof,()=>this.paintHorse(i),()=>{this.busy=false;},true,TRACE_COLORS[i]);
  }

  /** Ника дорисовывает коня его мастью. Последний конь — просыпается вожак. */
  private paintHorse(i: number): void {
    this.busy = true;
    this.standStill();
    setFlag(this.s, `polyana_horse${i}`);
    this.save();
    this.refreshHerd();
    const img = this.horses[i];
    const h = HORSES[i];
    Sfx.sketch();
    this.tweens.add({ targets: img, alpha: 0.3, duration: 250, yoyo: true,
      onYoyo: () => img.setTexture(`py_horse${i}`) });
    this.sparkles(h.x, h.y - 14, 10, TRACE_COLORS[i]);
    this.time.delayedCall(1000, () => {
      Sfx.neigh();
      this.tweens.add({ targets: img, y: h.y - 4, duration: 140, yoyo: true, repeat: 1 });
      const coat = COAT_NAMES[i];
      const seq: Seq = [[NARR, POLYANA.horsePaint.map((l) => l.replace('{coat}', coat))]];
      if (this.guide()) seq.push([TIM, POLYANA.horseTim[i]]);
      if (!this.herdDone()) seq.push([NARR, [POLYANA.herdCount.replace('{have}', String(this.painted()))]]);
      this.say(seq, () => { if (this.herdDone()) this.wakeStallion(); else this.busy = false; });
    });
  }

  /** Внутри ли загона точка. */
  private inPaddock(x: number, y: number): boolean {
    const pd = PADDOCK;
    return x > pd.x && x < pd.x + pd.w && y > pd.y && y < pd.y + pd.h;
  }

  /**
   * Свободное место рядом с Никой, где может встать вожак: не в изгороди, не на коне,
   * не на предмете и по ту же сторону изгороди, что и Ника.
   */
  private stallionSpot(): { x: number; y: number } {
    const { x: nx, y: ny } = this.nika;
    const inside = this.inPaddock(nx, ny);
    const pd = PADDOCK;
    if (inside) {
      // в загоне — справа от Ники (со стороны холма); кони потом расступятся (makeRoom)
      return {
        x: Phaser.Math.Clamp(nx + 34, pd.x + 24, pd.x + pd.w - 30),
        y: Phaser.Math.Clamp(ny, pd.y + 16, pd.y + pd.h - 16),
      };
    }
    // сначала — со стороны холма (справа), чтобы вожак не перелетал через Нику
    const offs = [[30, 0], [28, -14], [28, 14], [46, 0], [40, -20], [40, 20], [0, -24], [0, 24], [-30, 0], [-28, -14], [-28, 14], [-46, 0]];
    // собственное «пятно» вожака на холме не мешает ему встать рядом
    const isHill = (s: Rect) => s[0] === PY.stallion.x - 14 && s[1] === PY.stallion.y - 4;
    const hits = (x: number, y: number) => this.solids.some((s) => !isHill(s) && x - 14 < s[0] + s[2] && x + 14 > s[0] && y - 4 < s[1] + s[3] && y > s[1]);
    for (const [dx, dy] of offs) {
      const x = nx + dx, y = ny + dy;
      if (inside !== this.inPaddock(x, y)) continue;
      if (inside && (x < pd.x + 18 || x > pd.x + pd.w - 18 || y < pd.y + 16 || y > pd.y + pd.h - 16)) continue;
      const [rx, ry, rw, rh] = FLOOR;
      if (x - 14 < rx || x + 14 > rx + rw || y - 4 < ry || y > ry + rh) continue;
      if (hits(x, y)) continue;
      if (this.horses.some((h) => Math.hypot(h.x - x, (h.y - y) * 1.4) < 28)) continue;
      return { x, y };
    }
    return { x: nx + 30, y: ny };
  }

  /** Кони, которые стоят на месте вожака, расступаются вверх или вниз. */
  private makeRoom(spot: { x: number; y: number }, animate: boolean): void {
    const pd = PADDOCK;
    const top = pd.y + 18, bot = pd.y + pd.h - 16;
    this.horses.forEach((img) => {
      if (Math.abs(img.x - spot.x) >= 44 || Math.abs(img.y - spot.y) >= 24) return;
      // вперёд (вниз) хватает и полшага; назад — на рост вожака, иначе он загородит коня
      let ty = spot.y + 30;
      if (ty > bot) ty = spot.y - 54;
      ty = Phaser.Math.Clamp(ty, top, bot);
      if (!animate) { img.setY(ty).setDepth(ty); return; }
      this.tweens.killTweensOf(img);
      this.tweens.add({ targets: img, y: ty, duration: 380, ease: 'Sine.easeOut', onUpdate: () => img.setDepth(img.y) });
    });
  }

  private hunterAppears(): void {
    const st=this.stallion;
    if(!st){ this.busy=false; return; }
    this.busy=true;
    const cam=this.cameras.main;
    this.tweens.killTweensOf(st);
    st.stop().setFrame('idle').setAngle(0).setFlipX(false);
    const rider=this.add.sprite(st.x,st.y-21,'night_rider','idle')
      .setOrigin(.5,1).setDisplaySize(39,39).setDepth(st.depth+1);
    const size=rider.frame.width;
    rider.setCrop(0,size, size,0);
    cam.stopFollow();
    cam.pan(PY.stallion.x,PY.stallion.y-26,350,'Sine.easeInOut');
    Sfx.wind();
    this.tweens.addCounter({
      from:0,to:size,duration:390,
      onUpdate:tw=>{
        const h=Math.round(tw.getValue()??0);
        rider.setCrop(0,size-h,size,h);
      },
      onComplete:()=>{
        rider.setCrop();
        cam.startFollow(st,true,.32,.32,0,26);
        const mounted=()=>rider.setPosition(st.x+2,st.y-21).setDepth(st.depth+1);
        this.events.on('postupdate',mounted);
        this.stallionRun(()=>{
          this.events.off('postupdate',mounted);
          mounted();
          cam.stopFollow();
          cam.pan(st.x,st.y-26,260,'Sine.easeOut');
          const side=this.nika.x<st.x?1:-1;
          rider.setDepth(st.y+10);
          this.tweens.addCounter({
            from:0,to:1,duration:420,
            onUpdate:tw=>{
              const t=tw.getValue()??0;
              rider.setPosition(st.x+2+side*35*t,st.y-21+29*t-18*Math.sin(t*Math.PI));
            },
            onComplete:()=>{
              Sfx.step();
              this.time.delayedCall(280,()=>this.encounter('stallion'));
            },
          });
        });
      },
    });
  }

  private stallionRun(done: () => void): void {
    const st = this.stallion!;
    const pd = PADDOCK;
    const spot={x:pd.x+pd.w/2,y:pd.y+pd.h/2};
    const ex = pd.x + pd.w + 18;
    const midY = spot.y;
    st.play('keeper_stallion-trot-idle');
    Sfx.hoof();
    this.tweens.add({
      targets: st, x: ex, y: midY, duration: 650, ease: 'Sine.easeIn',
      onUpdate: () => st.setDepth(st.y),
      onComplete: () => {
        // прыжок через изгородь: по дуге и поверх неё; кони расступаются
        this.makeRoom(spot, true);
        Sfx.whoosh();
        const x0 = st.x, y0 = st.y;
        st.setDepth(PADDOCK.y + PADDOCK.h + 5);
        this.tweens.addCounter({
          from: 0, to: 1, duration: 520, ease: 'Linear',
          onUpdate: (tw) => {
            const t = tw.getValue() ?? 0;
            this.jumpHeight = Math.sin(t * Math.PI) * 22;
            st.setPosition(x0 + (spot.x - x0) * t, y0 + (spot.y - y0) * t - this.jumpHeight);
            st.stop().setFrame(t<.4?'ready':'cast');
          },
          onComplete: () => {
            this.jumpHeight=0;
            st.stop().setFrame('idle').setPosition(spot.x,spot.y).setDepth(spot.y);
            Sfx.hoof();
            done();
          },
        });
      },
    });
  }

  /** После пощады Сокол возвращается на свой холм (обратно через изгородь, если надо). */
  private stallionHome(done: () => void): void {
    const st = this.stallion;
    if (!st) { done(); return; }
    const pd = PADDOCK;
    const ex = pd.x + pd.w + 18;
    const goHill = () => {
      st.setFlipX(true).play('keeper_stallion-trot-happy');
      this.tweens.add({
        targets: st, x: PY.stallion.x, y: PY.stallion.y, duration: 800, ease: 'Sine.easeInOut',
        onUpdate: () => st.setDepth(st.y),
        onComplete: () => { st.stop().setFrame('happy').setFlipX(false); done(); },
      });
    };
    if (!this.inPaddock(st.x, st.y)) { goHill(); return; }
    st.setFlipX(true);
    const x0 = st.x, y0 = st.y, ty = Phaser.Math.Clamp(y0, pd.y + 14, pd.y + pd.h - 16);
    Sfx.whoosh();
    st.setDepth(PADDOCK.y + PADDOCK.h + 5);
    this.tweens.addCounter({
      from: 0, to: 1, duration: 620, ease: 'Linear',
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        this.jumpHeight = Math.sin(t * Math.PI) * 22;
        st.setPosition(x0 + (ex - x0) * t, y0 + (ty - y0) * t - this.jumpHeight);
      },
      onComplete: () => { Sfx.hoof(); goHill(); },
    });
  }

  /** Когда весь табун в цвете, появляется Ловчий. */
  private wakeStallion(): void {
    this.herdCheer();
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.pan(PY.stallion.x - 60, PY.stallion.y - 30, 900, 'Sine.easeInOut');
    this.time.delayedCall(1000, () => {
      Sfx.neigh();
      this.paw();
      cam.shake(400, 0.004);
      const seq: Seq = [[NARR, POLYANA.herdDone]];
      if (this.guide()) seq.push([TIM, POLYANA.herdDoneTim]);
      this.say(seq, () => this.hunterAppears());
    });
  }

  /** Кони радуются на своих местах: подпрыгивают и разворачиваются (сквозь Нику не бегают). */
  private herdCheer(): void {
    this.horses.forEach((img, i) => {
      this.time.delayedCall(i * 160, () => {
        const base = img.depth; // конь мог расступиться — прыгает там, где стоит
        img.setFlipX(!img.flipX);
        this.tweens.add({ targets: img, y: base - 5, duration: 160, yoyo: true, repeat: 2, ease: 'Quad.easeOut', onComplete: () => img.setY(base) });
      });
    });
  }

  /** Отпихнуть Нику на dx пикселей — с проверкой, чтобы не застряла в изгороди или предмете. */
  private pushBack(dx: number, done: () => void): void {
    let moved = 0;
    this.tweens.addCounter({
      from: 0, to: Math.abs(dx), duration: 350, ease: 'Quad.easeOut',
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        const step = (v - moved) * Math.sign(dx);
        moved = v;
        this.tryMove(step, 0);
      },
      onComplete: done,
    });
  }

  // ---------- бой ----------

  /** «!» над головами, вспышка и шторки — начало боя (как на Опушке). */
  private encounter(enemy: string, foe?: Phaser.GameObjects.Sprite): void {
    this.busy = true;
    this.held.clear();
    Music.stop();
    Sfx.alert();
    this.standStill();
    this.popExclaim(this.nika);
    if (this.stork) this.popExclaim(this.stork);
    if (foe) this.tweens.add({ targets: foe, scale: 1.1, duration: 120, yoyo: true });
    this.time.delayedCall(650, () => {
      this.leaving = true;
      Sfx.whoosh();
      this.cameras.main.flash(140, 255, 255, 255);
      const g = this.add.graphics().setDepth(3000).setScrollFactor(0);
      g.setPosition(PIN_DX, PIN_DY);
      const bars = 12, bh = Math.ceil(H / bars);
      this.tweens.addCounter({
        from: 0, to: 1, duration: 420, delay: 120, ease: 'Quad.easeIn',
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 0;
          g.clear();
          for (let i = 0; i < bars; i++) {
            const w = Math.ceil(W * Math.min(1, t * 1.3 - (i % 3) * 0.1));
            if (w <= 0) continue;
            g.fillStyle(0x000000, 1);
            if (i % 2) g.fillRect(W - w, i * bh, w, bh);
            else g.fillRect(0, i * bh, w, bh);
            if (w < W) { g.fillStyle(hex(P.paper), 1); g.fillRect(i % 2 ? W - w : w - 1, i * bh, 1, bh); }
          }
        },
        onComplete: () => {
          const data: BattleData = { enemy, returnTo: 'Polyana', returnData: { enemy, x: this.nika.x, y: this.nika.y } };
          this.scene.start('Battle', data);
        },
      });
    });
  }

  private afterBattle(r: Return): void {
    if (r.enemy === 'stallion') this.afterStallion(r.result);
    else this.afterFoe(r.enemy as FoeId, r.result);
  }

  private afterFoe(id: FoeId, result: BattleResult): void {
    if (!this.foeDone(id)) {
      setFlag(this.s, `polyana_${id}_${result}`);
      completeEncounter(this.s, result);
      this.save();
    }
    const spr = this.foes[id];
    delete this.foes[id];
    if (spr) {
      this.tweens.killTweensOf(spr);
      spr.setPosition(this.nika.x + 18, this.nika.y).setDepth(this.nika.y).setAngle(0);
      if (result === 'spare') {
        spr.stop().setFrame('happy');
        Sfx.magic();
        this.sparkles(spr.x, spr.y - 12, 8, P.mercy);
        if (id === 'gadfly') {
          this.tweens.add({ targets: spr, y: spr.y - 80, x: spr.x + 60, alpha: 0, duration: 1600, delay: 300, ease: 'Sine.easeIn', onComplete: () => spr.destroy() });
        } else {
          // седло возвращается на коновязь
          spr.setFlipX(false);
          this.tweens.add({ targets: spr, x: PY.saddle.x, y: PY.saddle.y - 4, duration: 900, delay: 300, ease: 'Sine.easeInOut', onUpdate: () => spr.setDepth(spr.y + 3) });
        }
      } else {
        spr.stop().setFrame('hurt').setTint(hex(P.fog));
        Sfx.scatter();
        this.tweens.add({ targets: spr, alpha: 0, y: spr.y + 4, duration: 1200, ease: 'Quad.easeIn', onComplete: () => spr.destroy() });
      }
    }
    const lines = id === 'gadfly'
      ? (result === 'spare' ? POLYANA.gadflySpared : POLYANA.gadflyErased)
      : (result === 'spare' ? POLYANA.saddleSpared : POLYANA.saddleErased);
    this.time.delayedCall(900, () => this.say(this.pick(lines), () => this.checkGuideLeave(false, () => { this.busy = false; })));
  }

  private afterStallion(result: BattleResult): void {
    const s = this.s;
    let gotShoe = false;
    if (!this.stallionState()) {
      setFlag(s, `polyana_stallion_${result}`);
      completeLocation(s, LOC_ID, result);
      if (result === 'spare' && s.items.length < BAG_MAX && !s.items.includes('horseshoe')) { s.items.push('horseshoe'); gotShoe = true; }
      this.save();
    }
    // вожак стоит рядом с Никой (бой начался после его спуска с холма) — на свободном месте
    const st = this.stallion;
    if (st) {
      const spot = this.stallionSpot();
      if (this.inPaddock(spot.x, spot.y)) this.makeRoom(spot, false);
      st.setPosition(spot.x, spot.y).setDepth(spot.y).setFlipX(spot.x < this.nika.x);
      this.tweens.killTweensOf(st);
      st.stop().setAngle(0);
    }
    if (st) {
      st.setFrame('happy');
      Sfx.spare();
      this.tweens.add({ targets: st, alpha: 0.4, duration: 450, yoyo: true,
        onYoyo: () => st.setFrame('happy').setTint(0xffd272) });
      this.sparkles(st.x, st.y - 26, 14, P.gold);
    }
    this.herdCheer();
    const erased = result === 'erase';
    const seq: Seq = [[NARR, erased ? POLYANA.stallionErased : POLYANA.stallionSpared]];
    if (!erased) {
      if (this.guide()) seq.push([TIM, POLYANA.stallionSparedTim]);
      else seq.push([NARR, POLYANA.stallionSparedSolo]);
      if (gotShoe) seq.push([NARR, [POLYANA.gotHorseshoe]]);
    }
    this.time.delayedCall(1600, () => {
      Sfx.neigh();
      const outro = erased ? POLYANA.outroErased : POLYANA.outro;
      this.say(seq, () => this.stallionHome(() => this.checkGuideLeave(erased, () => this.finish(outro))));
    });
  }

  /** Если путь стал плохим — Тимофей улетает прямо здесь. */
  private checkGuideLeave(keeperErased: boolean, done: () => void): void {
    if (!this.stork || nextGuideEvent(this.s) !== 'leave_bad') { done(); return; }
    this.say([[TIM, keeperErased ? GUIDE_LINES.leave_bad : POLYANA.leaveSoft]], () => {
      applyGuideEvent(this.s, 'leave_bad');
      this.save();
      Sfx.sad();
      const st = this.stork!;
      this.stork = undefined;
      st.setFlipX(true).play('stork-fly');
      this.tweens.add({ targets: st, x: st.x + 140, y: st.y - 160, alpha: 0.2, duration: 2400, ease: 'Sine.easeIn', onComplete: () => { st.destroy(); done(); } });
    });
  }

  private finish(lines: string[]): void {
    this.say([[NARR, lines]], () => {
      Sfx.magic();
      this.leave('Map', undefined, 900);
    });
  }

  // ---------- мелочи ----------

  private say(seq: Seq, done: () => void): void {
    const [first, ...rest] = seq;
    if (!first) { done(); return; }
    if (!first[0].name) Sfx.blip(1);
    this.dialog.show(first[0], first[1], () => this.say(rest, done));
  }

  private look(lines: string[]): void {
    this.busy = true;
    this.standStill();
    this.say([[NARR, lines]], () => { this.busy = false; });
  }

  private addPickup(id: string, x: number, y: number, key: string): void {
    const img = this.sceneryProp(x,y,key).setDepth(y-1);
    this.pickups.push({ id, x, y, img, glint: this.glint(x + 3, y - 8) });
  }

  private glint(x: number, y: number): Phaser.GameObjects.Image {
    const g = this.add.image(x, y, 'fx_sparkle').setDepth(y + 20).setScale(0.6);
    this.tweens.add({ targets: g, alpha: 0.1, scale: 0.3, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 600 });
    return g;
  }

  private popExclaim(o: Phaser.GameObjects.Sprite): void {
    const e = this.add.image(o.x, o.y - o.displayHeight - 4, 'exclaim').setOrigin(0.5, 1).setDepth(2000).setScale(0.2);
    this.tweens.add({ targets: e, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: e, alpha: 0, delay: 900, duration: 200, onComplete: () => e.destroy() });
  }

  private sparkles(x: number, y: number, n: number, tint: string): void {
    for (let i = 0; i < n; i++) {
      const s = this.add.image(x, y, 'fx_sparkle').setDepth(2000).setTint(hex(tint));
      const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 16;
      this.tweens.add({
        targets: s, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r - 6, alpha: 0, scale: 0.4,
        duration: 500 + Math.random() * 300, ease: 'Quad.easeOut', onComplete: () => s.destroy(),
      });
    }
  }
}
