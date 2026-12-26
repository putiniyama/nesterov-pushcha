import { sketches } from '../data/drawing';
import Phaser from 'phaser';
import { BaseScene, Action, PIN_DX, PIN_DY } from './BaseScene';
import { W, H } from '../config';
import { P, hex } from '../art/palette';
import { YARD_EDGE, TW, TW_W, TW_H, FLOORS, GAPS, GapId, Rect, TW_PROPS, BRANCHES, TW_LOOKS, LANDING1, LANDING2, GALLERY } from '../art/tower';
import { TOWER } from '../data/tower';
import { GUIDE_NAME, GUIDE_LINES } from '../data/story';
import { DialogBox, Speaker } from '../ui/DialogBox';
import { Sfx, Music } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { canEnter, SaveData, completeLocation, completeEncounter, hasFlag, setFlag, nextGuideEvent, applyGuideEvent } from '../state/GameState';
import type { Dir } from '../art/characters';
import type { BattleData, BattleResult } from './BattleScene';

const TIM: Speaker = { name: GUIDE_NAME, portrait: 'portrait_stork', pitch: 0.75 };
const NARR: Speaker = { name: '' };

const LOC_ID = 1;
const SPEED = 58;
/** Как быстро Блёклые идут на Нику (медленнее её шага). */
const CHASE_SPEED = 20;
const BAG_MAX = 8;

type FoeId = 'draft' | 'pigeon';
const FOES: FoeId[] = ['draft', 'pigeon'];

interface Pickup { id: string; x: number; y: number; img: Phaser.GameObjects.Image; glint: Phaser.GameObjects.Image }

interface Return { result: BattleResult; enemy: string; x: number; y: number }

/**
 * Локация 2 «Водонапорная башня».
 * Двор → наружная лестница (стёртые ступени надо дорисовать, на площадках — Блёклые) →
 * галерея: собрать гнездо из пяти веток, помочь Флюгеру остановить Вихреклюва.
 */
export class TowerScene extends BaseScene {
  private s!: SaveData;
  private nika!: Phaser.GameObjects.Sprite;
  private stork?: Phaser.GameObjects.Sprite;
  private dialog!: DialogBox;
  private held = new Set<Action>();
  private dir: Dir = 'right';
  private busy = false;
  private trail: { x: number; y: number }[] = [];
  private stepT = 0;
  private floors: Rect[] = [];
  private solids: Rect[] = [];
  private foes: Partial<Record<FoeId, Phaser.GameObjects.Sprite>> = {};
  private vane!: Phaser.GameObjects.Sprite;
  private nest!: Phaser.GameObjects.Image;
  private pickups: Pickup[] = [];
  private compassGlint?: Phaser.GameObjects.Image;
  private branchText!: Phaser.GameObjects.Text;
  private vaneArmed = true;
  private vaneSpin?: Phaser.Time.TimerEvent;
  private ret?: Return;
  /** Блёклый, который уже идёт на Нику (красный контур). */
  private chaser?: { id: FoeId; spr: Phaser.GameObjects.Sprite };

  constructor() { super('Tower'); }

  init(data: Partial<Return>): void {
    this.ret = data?.result && data.enemy ? { result: data.result, enemy: data.enemy, x: data.x ?? TW.start.x, y: data.y ?? TW.start.y } : undefined;
  }

  create(): void {
    this.setup(P.fog);
    this.ambience('wind');
    if (!Session.save) { this.scene.start('Title'); return; }
    if (!canEnter(Session.save, 1)) { this.scene.start('Map'); return; }
    const s = (this.s = Session.save);
    this.busy = false;
    this.held.clear();
    this.trail = [];
    this.stork = undefined;
    this.foes = {};
    this.pickups = [];
    this.compassGlint = undefined;
    this.vaneArmed = true;
    this.vaneSpin = undefined;
    this.chaser = undefined;

    // мир
    this.add.image(0, 0, 'tw_ground').setOrigin(0, 0).setScale(0.5).setDepth(0);
    for (const g of Object.keys(GAPS) as GapId[]) if (hasFlag(s, `tower_${g}`)) this.addSteps(g, false);
    this.rebuildFloors();
    this.add.image(0, YARD_EDGE + 1, 'yard_fence').setOrigin(0, .5).setDepth(YARD_EDGE + 1);
    this.solids = [];
    for (const p of TW_PROPS) {
      this.sceneryProp(p.x, p.y, p.key);
      if (p.solid) this.solids.push([p.x - p.solid[0] / 2, p.y - p.solid[1], p.solid[0], p.solid[1]]);
    }

    // гнездо и флюгер
    this.nest = this.sceneryProp(TW.nest.x,TW.nest.y,this.nestKey());
    this.solids.push([TW.nest.x - 14, TW.nest.y - 5, 28, 5]);
    this.vane = this.add.sprite(TW.vane.x, TW.vane.y, 'keeper_vane', 'idle').setDisplaySize(38,38).setOrigin(0.5, 1).setDepth(TW.vane.y);
    this.groundShadow(this.vane, 16);
    this.solids.push([TW.vane.x - 8, TW.vane.y - 5, 16, 5]);
    const vs = this.vaneState();
    if (vs) this.vane.setFrame('happy').setFlipX(true); // петушок смотрит на восток
    else { this.vane.play('keeper_vane-rest'); this.spinVane(900); }

    // Блёклые на площадках
    for (const id of FOES) {
      if (this.foeDone(id)) continue;
      const spr = this.add.sprite(TW[id].x, TW[id].y, 'boss_'+id, 'idle').setOrigin(0.5, 1).setDepth(TW[id].y);
      spr.setScale(.5).play('boss_'+id+'-rest');
      if (id === 'draft') spr.setAlpha(0.85);
      this.foes[id] = spr;
      this.groundShadow(spr, 21);
    }

    // что можно подобрать
    BRANCHES.forEach((b, i) => { if (!hasFlag(s, `tower_branch${i}`)) this.addPickup(`branch${i}`, b.x, b.y, 'tw_branch'); });
    if (!hasFlag(s, 'tower_oil')) this.addPickup('oil', TW.oil.x, TW.oil.y, 'tw_oil');
    if (!hasFlag(s, 'tower_compass')) this.compassGlint = this.glint(TW.toolbox.x + 2, TW.toolbox.y - 12);

    // герои
    const start = this.ret ? { x: this.ret.x, y: this.ret.y } : TW.start;
    this.dir = this.ret ? 'up' : 'right';
    this.nika = this.add.sprite(start.x, start.y, this.heroTexture, `${this.dir}0`).setOrigin(0.5, 1).setDepth(start.y);
    this.groundShadow(this.nika, 12);
    if (s.guide.present) {
      const birdY=start.x<34?start.y-12:start.y + 2;
      this.stork = this.add.sprite(Math.max(12,start.x-21),birdY,'stork','idle')
        .setOrigin(.5,1).setFlipX(true).setDepth(birdY).play('stork-idle');
      this.groundShadow(this.stork, 11);
    }

    const cam = this.cameras.main;
    cam.setBounds(0, 0, TW_W, TW_H);
    cam.startFollow(this.nika, true, 0.12, 0.12);

    // интерфейс
    this.dialog = new DialogBox(this, 124, true);
    this.fieldHud('02   /   Башня у станции', 0xffae73);
    this.branchText = this.pinToScreen(this.text(W - 25, 6, '', { size: 6, color: P.gold, shadow: P.ink, origin: [1, 0] }).setDepth(90));
    this.refreshBranches();

    this.onKey((a, e) => this.onDown(a, e), (a) => this.held.delete(a));
    this.game.events.on(Phaser.Core.Events.BLUR, this.clearHeld, this);
    const gusts = this.time.addEvent({ delay: 2800, loop: true, callback: () => { if (this.nika.y < 300 && Math.random() < 0.5) Sfx.wind(); } });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.clearHeld, this);
      gusts.remove();
    });
    Music.play('tower', 0.6);

    if (this.ret) {
      this.busy = true;
      this.afterBattle(this.ret);
    } else if (!hasFlag(s, 'tower_hello')) {
      this.busy = true;
      this.time.delayedCall(600, () => {
        this.say(this.pick(TOWER.hello), () => { setFlag(s, 'tower_hello'); this.save(); this.busy = false; });
      });
    }
  }

  private clearHeld(): void { this.held.clear(); }

  // ---------- состояние ----------

  private save(): void { Storage.save(this.s); }
  private flag(f: string): boolean { return hasFlag(this.s, f); }
  private foeDone(id: string): boolean { return this.flag(`tower_${id}_spare`) || this.flag(`tower_${id}_erase`); }
  private vaneState(): BattleResult | null {
    return this.flag('tower_vane_spare') ? 'spare' : this.flag('tower_vane_erase') ? 'erase' : null;
  }
  private branches(): number { return BRANCHES.filter((_, i) => this.flag(`tower_branch${i}`)).length; }
  private replaceNest(key:string) {
    this.nest.destroy();
    this.nest=this.sceneryProp(TW.nest.x,TW.nest.y,key);
  }

  private nestKey(): string {
    if (!this.flag('tower_nest')) return 'tw_nest_broken';
    return this.vaneState() ? 'tw_nest' : 'tw_nest_sketch';
  }
  private guide(): boolean { return !!this.stork && this.s.guide.present; }
  /** Реплика Тимофея, если он рядом, иначе — текст без гида. */
  private pick(t: { tim: string[]; solo: string[] }): [Speaker, string[]][] {
    return this.guide() ? [[TIM, t.tim]] : [[NARR, t.solo]];
  }

  private refreshBranches(): void {
    const n = this.branches();
    this.branchText.setText(n > 0 && !this.flag('tower_nest') ? `ветки: ${n}/5` : '');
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
      this.tryMove(dx * SPEED * k * dt, 0, !dy);
      this.tryMove(0, dy * SPEED * k * dt, !dx);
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

  private rebuildFloors(): void {
    this.floors = [...FLOORS];
    for (const g of Object.keys(GAPS) as GapId[]) if (this.flag(`tower_${g}`)) this.floors.push(GAPS[g]);
  }

  /** «Ноги» Ники (8×3) целиком на полу и не задевают предметы. */
  private canStand(x: number, y: number): boolean {
    const fx = x - 4, fy = y - 3;
    const onFloor = (cx: number, cy: number) => this.floors.some(([rx, ry, rw, rh]) => cx >= rx && cx <= rx + rw && cy >= ry && cy <= ry + rh);
    if (!onFloor(fx, fy) || !onFloor(fx + 8, fy) || !onFloor(fx, fy + 3) || !onFloor(fx + 8, fy + 3)) return false;
    for (const [rx, ry, rw, rh] of this.solids) if (fx < rx + rw && fx + 8 > rx && fy < ry + rh && fy + 3 > ry) return false;
    return true;
  }

  /**
   * Шаг с «подруливанием»: если упёрлись (например, в узкий пролёт лестницы),
   * Ника сама сдвигается поперёк на несколько пикселей, чтобы попасть в проход.
   */
  private tryMove(dx: number, dy: number, nudge: boolean): void {
    if (!dx && !dy) return;
    const x = this.nika.x, y = this.nika.y;
    if (this.canStand(x + dx, y + dy)) { this.nika.setPosition(x + dx, y + dy); return; }
    if (!nudge) return;
    const step = Math.abs(dx || dy);
    for (let k = 1; k <= 7; k++)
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

  private inRect(r: Rect, pad = 0): boolean {
    const { x, y } = this.nika;
    return x >= r[0] - pad && x <= r[0] + r[2] + pad && y >= r[1] - pad && y <= r[1] + r[3] + pad;
  }

  private undrawnGapNear(pad: number): GapId | null {
    for (const g of Object.keys(GAPS) as GapId[]) if (!this.flag(`tower_${g}`) && this.inRect(GAPS[g], pad)) return g;
    return null;
  }

  private checkTriggers(): void {
    const x = this.nika.x;
    // впервые у стёртых ступеней — подсказка
    if (!this.flag('tower_gap_teach') && this.undrawnGapNear(14)) {
      this.busy = true;
      this.standStill();
      setFlag(this.s, 'tower_gap_teach');
      this.say(this.pick(TOWER.gapTeach), () => { this.busy = false; });
      return;
    }
    // Блёклые преграждают площадки
    if (!this.chaser && !this.foeDone('draft') && this.inRect(LANDING1) && x < TW.draft.x + 56) { this.meet('draft'); return; }
    if (!this.chaser && !this.foeDone('pigeon') && this.inRect(LANDING2) && x > TW.pigeon.x - 56) { this.meet('pigeon'); return; }
    // наверху
    if (this.inRect(GALLERY)) {
      if (!this.flag('tower_top')) {
        this.busy = true;
        this.standStill();
        setFlag(this.s, 'tower_top');
        this.save();
        this.say(this.pick(TOWER.topArrive), () => { this.busy = false; });
        return;
      }
      const dv = Math.hypot(x - TW.vane.x, (this.nika.y - TW.vane.y) * 1.4);
      if (dv > 44) this.vaneArmed = true;
      if (!this.vaneState() && this.vaneArmed && dv < 32) {
        this.vaneArmed = false;
        if (this.flag('tower_nest')) {
          this.busy = true;
          this.say([[NARR, TOWER.vaneAgain]], () => this.encounter('vane', this.vane));
        } else this.vaneBlock();
      }
    }
  }

  private meet(id: FoeId): void {
    this.busy = true;
    this.standStill();
    const spr = this.foes[id];
    if (spr) this.popExclaim(spr);
    if (id === 'draft') Sfx.wind();
    const lines = id === 'draft' ? TOWER.draftMeet : TOWER.pigeonMeet;
    this.time.delayedCall(400, () => this.say(this.pick(lines), () => {
      if (!spr) { this.encounter(id); return; }
      // после слов — Блёклый краснеет по контуру и медленно идёт на Нику
      this.tweens.killTweensOf(spr);
      spr.stop().setFrame('alert').setAlpha(1);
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

  private vaneBlock(): void {
    this.busy = true;
    this.standStill();
    Sfx.wind();
    this.cameras.main.shake(200, 0.003);
    this.say(this.pick(TOWER.vaneBlock), () => {
      let moved = 0;
      this.tweens.addCounter({
        from: 0, to: 22, duration: 350, ease: 'Quad.easeOut',
        onUpdate: tween => {
          const offset = Math.floor(tween.getValue() ?? 0);
          while (moved < offset) { this.tryMove(-1, 0, false); moved++; }
        },
        onComplete: () => { this.busy = false; },
      });
    });
  }

  // ---------- осмотр и действия ----------

  private interact(): void {
    const { x, y } = this.nika;
    const fx = x + (this.dir === 'left' ? -8 : this.dir === 'right' ? 8 : 0);
    const fy = y - 2 + (this.dir === 'up' ? -10 : this.dir === 'down' ? 6 : 0);
    const near = (px: number, py: number, r: number) => Math.hypot(fx - px, (fy - py) * 1.5) < r;

    const gap = this.undrawnGapNear(16);
    if (gap) { this.drawGap(gap); return; }

    const p = this.pickups.find((it) => near(it.x, it.y, 14));
    if (p) { this.collect(p); return; }

    if (near(TW.nest.x, TW.nest.y - 4, 26)) { this.nestInteract(); return; }
    if (near(TW.vane.x, TW.vane.y - 4, 22) && this.vaneState()) {
      this.look(TOWER.look[this.vaneState() === 'spare' ? 'vaneSpared' : 'vaneErased']);
      return;
    }
    if (near(TW.toolbox.x, TW.toolbox.y, 16)) { this.openToolbox(); return; }

    for (const l of TW_LOOKS) if (near(l.x, l.y, l.r) && TOWER.look[l.key]) { this.look(TOWER.look[l.key]); return; }
  }

  private drawGap(g: GapId): void {
    this.busy = true;
    this.standStill();
    this.held.clear();
    this.pencil.start('Башня   /   Ступени',sketches.steps,()=>this.restoreSteps(g),()=>{this.busy=false;});
  }

  private restoreSteps(g:GapId){
    setFlag(this.s, `tower_${g}`);
    this.save();
    Sfx.sketch();
    const r = GAPS[g];
    this.addSteps(g, true);
    this.sparkles(r[0] + r[2] / 2, r[1] + r[3] / 2, 10, P.gold);
    this.time.delayedCall(1000, () => {
      this.rebuildFloors();
      const seq: [Speaker, string[]][] = [[NARR, TOWER.gapDraw]];
      if (this.guide() && g === 'gap1') seq.push([TIM, TOWER.gapTim]);
      this.say(seq, () => { this.busy = false; });
    });
  }

  private addSteps(g: GapId, animate: boolean): void {
    const [x, y, w, h] = GAPS[g];
    const img = this.add.image(x, y, `tw_${g}`).setOrigin(0, 0).setDepth(1);
    if (!animate) return;
    img.setCrop(0, h, w, 0);
    this.tweens.addCounter({
      from: 0, to: h, duration: 900, ease: 'Quad.easeOut',
      onUpdate: (tw) => { const v = Math.round(tw.getValue() ?? 0); img.setCrop(0, h - v, w, v); },
    });
  }

  private collect(p: Pickup): void {
    this.busy = true;
    this.standStill();
    this.pickups = this.pickups.filter((it) => it !== p);
    this.tweens.add({ targets: p.img, y: p.img.y - 8, alpha: 0, duration: 300, onComplete: () => p.img.destroy() });
    p.glint.destroy();
    Sfx.pickup();
    setFlag(this.s, `tower_${p.id}`);
    this.save();
    const done = () => { this.busy = false; };

    if (p.id === 'oil') {
      const seq: [Speaker, string[]][] = [[NARR, TOWER.oil]];
      if (this.guide()) seq.push([TIM, TOWER.oilTim]);
      this.say(seq, done);
      return;
    }
    // ветка
    const n = this.branches();
    this.refreshBranches();
    const line = n >= 5 ? TOWER.branchAll : TOWER.branch.replace('{have}', String(n));
    if (!this.flag('tower_branch_first')) {
      setFlag(this.s, 'tower_branch_first');
      this.save();
      this.say([[NARR, [line]], ...this.pick(TOWER.branchFirst)], done);
    } else this.say([[NARR, [line]]], done);
  }

  private openToolbox(): void {
    if (this.flag('tower_compass')) { this.look(TOWER.toolboxEmpty); return; }
    this.busy = true;
    this.standStill();
    setFlag(this.s, 'tower_compass');
    this.save();
    this.compassGlint?.destroy();
    this.compassGlint = undefined;
    Sfx.pickup();
    const seq: [Speaker, string[]][] = [[NARR, TOWER.compass]];
    if (this.guide()) seq.push([TIM, TOWER.compassTim]);
    this.say(seq, () => { this.busy = false; });
  }

  private nestInteract(): void {
    if (this.flag('tower_nest')) {
      this.look(TOWER.look[this.vaneState() ? 'nestDone' : 'nestSketch']);
      return;
    }
    const have = this.branches();
    if (have < 5) { this.look(TOWER.nestNeed.map((l) => l.replace('{have}', String(have)))); return; }
    this.buildNest();
  }

  /** Гнездо из пяти веток → флюгер просыпается → бой с тенью. */
  private buildNest(): void {
    this.busy = true;
    this.standStill();
    this.say([[NARR, TOWER.nestBuild]], () => {
      setFlag(this.s, 'tower_nest');
      this.save();
      this.refreshBranches();
      Sfx.sketch();
      this.replaceNest('tw_nest_sketch');
      this.sparkles(TW.nest.x, TW.nest.y - 8, 12, P.white);
      this.time.delayedCall(700, () => {
        const after = () => {
          // флюгер просыпается — камера показывает и гнездо, и флюгер
          this.showTop();
          Sfx.wind();
          Sfx.creak();
          this.cameras.main.shake(400, 0.005);
          this.spinVane(140);
          this.tweens.add({ targets: this.nest, x: TW.nest.x + 2, duration: 60, yoyo: true, repeat: 5 });
          const seq: [Speaker, string[]][] = [[NARR, TOWER.vaneWakes]];
          if (this.guide()) seq.push([TIM, TOWER.vaneWakesTim]);
          this.time.delayedCall(500, () => this.say(seq, () => this.encounter('vane', this.vane)));
        };
        if (this.guide()) this.say([[TIM, TOWER.nestTim]], after);
        else after();
      });
    });
  }

  /** Камера отпускает Нику и встаёт так, чтобы были видны гнездо и флюгер. */
  private showTop(): void {
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.pan((TW.nest.x + TW.vane.x) / 2, 70, 600, 'Sine.easeInOut');
  }

  /** Флюгер мечется: петушок поворачивается туда-сюда. */
  private spinVane(ms: number): void {
    this.vaneSpin?.remove();
    this.vaneSpin = this.time.addEvent({
      delay: ms, loop: true,
      callback: () => {
        if (Math.random() < 0.6) this.vane.setFlipX(!this.vane.flipX);
        if (ms > 300 && Math.random() < 0.25 && Math.hypot(this.nika.x - TW.vane.x, this.nika.y - TW.vane.y) < 140) Sfx.creak();
      },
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
          const data: BattleData = { enemy, returnTo: 'Tower', returnData: { enemy, x: this.nika.x, y: this.nika.y } };
          this.scene.start('Battle', data);
        },
      });
    });
  }

  private afterBattle(r: Return): void {
    if (r.enemy === 'vane') this.afterVane(r.result);
    else this.afterFoe(r.enemy as FoeId, r.result);
  }

  private afterFoe(id: FoeId, result: BattleResult): void {
    if (!this.foeDone(id)) {
      setFlag(this.s, `tower_${id}_${result}`);
      completeEncounter(this.s, result);
      this.save();
    }
    const spr = this.foes[id];
    delete this.foes[id];
    if (spr) {
      this.tweens.killTweensOf(spr);
      spr.setPosition(this.nika.x + 18, this.nika.y).setDepth(this.nika.y);
      if (result === 'spare') {
        spr.stop().setFrame('happy');
        Sfx.magic();
        this.sparkles(spr.x, spr.y - 14, 8, P.mercy);
        this.tweens.add({ targets: spr, y: spr.y - 60, x: spr.x + (id === 'pigeon' ? 70 : -10), alpha: 0, duration: 1600, delay: 300, ease: 'Sine.easeIn', onComplete: () => spr.destroy() });
      } else {
        spr.stop().setFrame('hurt').setTint(hex(P.fog));
        Sfx.scatter();
        this.tweens.add({ targets: spr, alpha: 0, y: spr.y + 4, duration: 1200, ease: 'Quad.easeIn', onComplete: () => spr.destroy() });
      }
    }
    const lines = id === 'draft'
      ? (result === 'spare' ? TOWER.draftSpared : TOWER.draftErased)
      : (result === 'spare' ? TOWER.pigeonSpared : TOWER.pigeonErased);
    this.time.delayedCall(900, () => this.say(this.pick(lines), () => this.checkGuideLeave(false, () => { this.busy = false; })));
  }

  private afterVane(result: BattleResult): void {
    const s = this.s;
    let gotFeather = false;
    if (!this.vaneState()) {
      setFlag(s, `tower_vane_${result}`);
      completeLocation(s, LOC_ID, result);
      if (result === 'spare' && s.items.length < BAG_MAX) { s.items.push('feather'); gotFeather = true; }
      this.save();
    }
    this.vaneSpin?.remove();
    this.vaneSpin = undefined;

    this.showTop();
    if (result === 'spare') {
      // петушок замедляется и смотрит на восток
      let n = 0;
      const turn = () => {
        this.vane.setFlipX(!this.vane.flipX);
        Sfx.creak();
        if (++n < 5) this.time.delayedCall(180 + n * 120, turn);
        else {
          this.vane.stop().setFlipX(true).setFrame('happy');
          Sfx.spare();
          this.replaceNest('tw_nest');
          this.sparkles(TW.nest.x, TW.nest.y - 8, 14, P.gold);
          this.sparkles(TW.vane.x, TW.vane.y - 50, 10, P.mercy);
          const seq: [Speaker, string[]][] = [[NARR, TOWER.vaneSpared]];
          if (this.guide()) seq.push([TIM, TOWER.vaneSparedTim]);
          else seq.push([NARR, TOWER.vaneSparedSolo]);
          if (gotFeather) seq.push([NARR, [TOWER.gotFeather]]);
          this.time.delayedCall(600, () => this.say(seq, () => this.checkGuideLeave(false, () => this.finish(TOWER.outro))));
        }
      };
      turn();
    } else {
      this.vane.stop().setFrame('happy').setFlipX(true);
      this.replaceNest('tw_nest');
      this.sparkles(TW.nest.x, TW.nest.y - 8, 14, P.gold);
      Sfx.scatter();
      for (let i = 0; i < 18; i++) this.rustFlake(TW.vane.x, TW.vane.y - 50);
      this.time.delayedCall(900, () => this.say([[NARR, TOWER.vaneErased]], () => this.checkGuideLeave(true, () => this.finish(TOWER.outroErased))));
    }
  }

  /** Если путь стал плохим — Тимофей улетает прямо здесь. */
  private checkGuideLeave(keeperErased: boolean, done: () => void): void {
    if (!this.stork || nextGuideEvent(this.s) !== 'leave_bad') { done(); return; }
    this.say([[TIM, keeperErased ? GUIDE_LINES.leave_bad : TOWER.leaveSoft]], () => {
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

  private say(seq: [Speaker, string[]][], done: () => void): void {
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

  private rustFlake(x: number, y: number): void {
    const s = this.add.image(x + Phaser.Math.Between(-10, 10), y + Phaser.Math.Between(-20, 20), 'b_rust').setDepth(2000);
    this.tweens.add({
      targets: s, x: s.x + Phaser.Math.Between(-30, 30), y: s.y + Phaser.Math.Between(20, 60), alpha: 0,
      duration: 900 + Math.random() * 600, ease: 'Quad.easeIn', onComplete: () => s.destroy(),
    });
  }
}
