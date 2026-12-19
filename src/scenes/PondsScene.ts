import Phaser from 'phaser';
import { BaseScene, Action, PIN_DX, PIN_DY } from './BaseScene';
import { W, H } from '../config';
import { P, hex } from '../art/palette';
import { PD, PD_W, PD_H, FLOOR, Rect, SCRAPS, PD_PROPS, PD_LOOKS, inPond, pdWalls } from '../art/ponds';
import { PONDS_TEXT as T, POEM, POEM_SHORT } from '../data/ponds';
import { DialogBox, Speaker } from '../ui/DialogBox';
import { ChoiceBox } from '../ui/ChoiceBox';
import { Sfx, Music } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { SaveData, completeLocation, completeEncounter, hasFlag, setFlag, isBadRoute } from '../state/GameState';
import type { Dir } from '../art/characters';
import type { BattleData, BattleResult } from './BattleScene';

const NARR: Speaker = { name: '' };

const LOC_ID = 3;
const SPEED = 58;
/** Блёклые здесь идут на Нику быстрее, чем на Башне и Поляне. */
const CHASE_SPEED = 26;
const BAG_MAX = 8;

type FoeId = 'typo' | 'hush';
const FOES: FoeId[] = ['typo', 'hush'];

interface Pickup { id: string; x: number; y: number; img: Phaser.GameObjects.Image; glint: Phaser.GameObjects.Image }
interface Return { result: BattleResult; enemy: string; x: number; y: number }
type Seq = [Speaker, string[]][];

/**
 * Локация 4 «Чистые Пруды». Ника уже одна.
 * По саду разлетелись четыре строки стихотворения о временах года; их надо найти
 * и сложить по порядку в беседке. Тогда из почтового ящика вырывается Неотправленное письмо (Хранитель).
 * Блёклые: Опечатка у дорожки к кирхе и Тихая строка у прудов.
 */
export class PondsScene extends BaseScene {
  private s!: SaveData;
  private nika!: Phaser.GameObjects.Sprite;
  private dialog!: DialogBox;
  private choice!: ChoiceBox;
  private held = new Set<Action>();
  private dir: Dir = 'right';
  private busy = false;
  private stepT = 0;
  private solids: Rect[] = [];
  private foes: Partial<Record<FoeId, Phaser.GameObjects.Sprite>> = {};
  private letter?: Phaser.GameObjects.Sprite;
  private mailbox!: Phaser.GameObjects.Image;
  private pickups: Pickup[] = [];
  private hud!: Phaser.GameObjects.Text;
  private boxArmed = true;
  private ret?: Return;
  private chaser?: { id: FoeId; spr: Phaser.GameObjects.Sprite };

  constructor() { super('Ponds'); }

  init(data: Partial<Return>): void {
    this.ret = data?.result && data.enemy ? { result: data.result, enemy: data.enemy, x: data.x ?? PD.start.x, y: data.y ?? PD.start.y } : undefined;
  }

  create(): void {
    this.setup(P.fog);
    if (!Session.save) { this.scene.start('Title'); return; }
    const s = (this.s = Session.save);
    this.busy = false;
    this.held.clear();
    this.foes = {};
    this.letter = undefined;
    this.pickups = [];
    this.boxArmed = true;
    this.chaser = undefined;

    // мир
    this.add.image(0, 0, 'pd_ground').setOrigin(0, 0).setScale(0.5).setDepth(0);
    this.solids = pdWalls();
    for (const p of PD_PROPS) {
      const img = this.sceneryProp(p.x, p.y, p.key);
      if (p.key === 'pd_mailbox') this.mailbox = img;
      if (p.solid) this.solids.push([p.x - p.solid[0] / 2, p.y - p.solid[1], p.solid[0], p.solid[1]]);
    }
    // ящик иногда вздрагивает — в нём кто-то есть
    if (!this.letterState()) {
      this.time.addEvent({ delay: 2200, loop: true, callback: () => {
        if (this.busy || this.letter) return;
        this.tweens.add({ targets: this.mailbox, x: PD.mailbox.x + 1, duration: 50, yoyo: true, repeat: 3, onComplete: () => this.mailbox.setX(PD.mailbox.x) });
      } });
      // стихи уже собраны, а бой не закончен (вышли из игры) — письмо висит над ящиком
      if (this.flag('ponds_poem')) this.showLetter();
    }

    // Блёклые
    for (const id of FOES) {
      if (this.foeDone(id)) continue;
      const pos = PD[id];
      const spr = this.add.sprite(pos.x, pos.y, id, 'idle').setOrigin(0.5, 1).setDepth(pos.y);
      if (id === 'typo') this.tweens.add({ targets: spr, y: spr.y - 6, duration: 300, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
      else this.tweens.add({ targets: spr, x: spr.x + 10, alpha: 0.7, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.foes[id] = spr;
    }

    // обрывки стихотворения
    SCRAPS.forEach((p, i) => { if (!this.flag(`ponds_scrap${i}`)) this.addPickup(`scrap${i}`, p.x, p.y, 'pd_scrap'); });

    // Ника
    const start = this.ret ? { x: this.ret.x, y: this.ret.y } : PD.start;
    this.nika = this.add.sprite(start.x, start.y, 'nika', `${this.dir}0`).setOrigin(0.5, 1).setDepth(start.y);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, PD_W, PD_H);
    cam.startFollow(this.nika, true, 0.12, 0.12);

    // интерфейс
    this.dialog = new DialogBox(this, 124, true);
    this.choice = new ChoiceBox(this, true);
    const name = this.pinToScreen(this.text(4, 3, '4. Чистые Пруды', { size: 6, color: P.white, shadow: P.ink }).setDepth(90));
    const hint = this.pinToScreen(this.text(W - 4, H - 3, 'стрелки — идти · ПРОБЕЛ — осмотреть · ESC — карта', { size: 5, color: P.white, shadow: P.ink, origin: [1, 1] }).setDepth(90));
    this.tweens.add({ targets: [name, hint], alpha: 0, delay: 6000, duration: 800 });
    this.hud = this.pinToScreen(this.text(W - 4, 3, '', { size: 6, color: P.gold, shadow: P.ink, origin: [1, 0] }).setDepth(90));
    this.refreshHud();

    this.onKey((a, e) => this.onDown(a, e), (a) => this.held.delete(a));
    this.game.events.on(Phaser.Core.Events.BLUR, this.clearHeld, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.BLUR, this.clearHeld, this));
    Music.play('ponds', 0.6);

    if (this.ret) {
      this.busy = true;
      this.time.delayedCall(450, () => this.afterBattle(this.ret!));
    } else if (!this.flag('ponds_hello')) {
      this.busy = true;
      this.time.delayedCall(600, () => {
        this.say([[NARR, isBadRoute(s) ? T.helloBad : T.hello]], () => { setFlag(s, 'ponds_hello'); this.save(); this.busy = false; });
      });
    }
  }

  private clearHeld(): void { this.held.clear(); }

  // ---------- состояние ----------

  private save(): void { Storage.save(this.s); }
  private flag(f: string): boolean { return hasFlag(this.s, f); }
  private foeDone(id: string): boolean { return this.flag(`ponds_${id}_spare`) || this.flag(`ponds_${id}_erase`); }
  private letterState(): BattleResult | null {
    return this.flag('ponds_letter_spare') ? 'spare' : this.flag('ponds_letter_erase') ? 'erase' : null;
  }
  private scraps(): number { return SCRAPS.filter((_, i) => this.flag(`ponds_scrap${i}`)).length; }

  private refreshHud(): void {
    const n = this.scraps();
    this.hud.setText(n > 0 && !this.flag('ponds_poem') ? `строки: ${n}/4` : '');
  }

  // ---------- ввод ----------

  private onDown(a: Action, e: KeyboardEvent): void {
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right') this.held.add(a);
    if (this.choice.handle(a)) return;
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
      if (Math.hypot(this.nika.x - ox, this.nika.y - oy) > 0.01) {
        this.nika.play(`nika-walk-${this.dir}`, true);
        this.stepT -= dt;
        if (this.stepT <= 0) { Sfx.step(); this.stepT = 0.28; }
      } else this.standStill();
    } else this.standStill();
    this.nika.setDepth(this.nika.y);
    this.updateChaser(dt);
    if (canMove && !this.busy && !this.chaser) this.checkTriggers();
  }

  private standStill(): void {
    if (this.nika.anims.isPlaying) this.nika.stop();
    this.nika.setFrame(`${this.dir}0`);
  }

  /** «Ноги» Ники (8×3): в саду, не в пруду и не в предмете. */
  private canStand(x: number, y: number): boolean {
    const fx = x - 4, fy = y - 3;
    const [rx, ry, rw, rh] = FLOOR;
    if (fx < rx || fx + 8 > rx + rw || fy < ry || fy + 3 > ry + rh) return false;
    if (inPond(fx, fy) || inPond(fx + 8, fy) || inPond(fx, fy + 3) || inPond(fx + 8, fy + 3)) return false;
    for (const [sx, sy, sw, sh] of this.solids) if (fx < sx + sw && fx + 8 > sx && fy < sy + sh && fy + 3 > sy) return false;
    return true;
  }

  private tryMove(dx: number, dy: number): void {
    if (!dx && !dy) return;
    const x = this.nika.x, y = this.nika.y;
    if (this.canStand(x + dx, y + dy)) { this.nika.setPosition(x + dx, y + dy); return; }
    // берег пруда — круглый: подруливаем вдоль него
    const step = Math.abs(dx || dy);
    for (let k = 1; k <= 5; k++)
      for (const sg of [-1, 1]) {
        const ox = dy ? sg * k : 0, oy = dx ? sg * k : 0;
        if (!this.canStand(x + dx + ox, y + dy + oy)) continue;
        const nx = x + (dy ? sg * Math.min(k, step) : 0), ny = y + (dx ? sg * Math.min(k, step) : 0);
        if (this.canStand(nx, ny)) { this.nika.setPosition(nx, ny); return; }
      }
  }

  /** Отпихнуть Нику (с проверкой, чтобы не оказалась в пруду или в стене). */
  private pushBack(dx: number, dy: number, done: () => void): void {
    let moved = 0;
    const len = Math.hypot(dx, dy);
    this.tweens.addCounter({
      from: 0, to: len, duration: 350, ease: 'Quad.easeOut',
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        const d = v - moved;
        moved = v;
        this.tryMove((dx / len) * d, 0);
        this.tryMove(0, (dy / len) * d);
      },
      onComplete: done,
    });
  }

  // ---------- события ----------

  private dist(x: number, y: number): number {
    return Math.hypot(this.nika.x - x, (this.nika.y - y) * 1.3);
  }

  private checkTriggers(): void {
    if (!this.flag('ponds_teach') && SCRAPS.some((p) => this.dist(p.x, p.y) < 44)) {
      this.busy = true;
      this.standStill();
      setFlag(this.s, 'ponds_teach');
      this.save();
      this.say([[NARR, T.teach]], () => { this.busy = false; });
      return;
    }
    if (!this.chaser) {
      for (const id of FOES) {
        if (this.foeDone(id) || !this.foes[id]) continue;
        if (this.dist(PD[id].x, PD[id].y) < 48) { this.meet(id); return; }
      }
    }
    // почтовый ящик
    if (!this.letterState()) {
      const d = this.dist(PD.mailbox.x, PD.mailbox.y);
      if (d > 52) this.boxArmed = true;
      if (this.boxArmed && d < 34) {
        this.boxArmed = false;
        this.busy = true;
        this.standStill();
        if (this.flag('ponds_poem')) {
          this.showLetter();
          this.say([[NARR, T.letterAgain]], () => this.encounter('letter', this.letter));
        } else {
          this.tweens.add({ targets: this.mailbox, x: PD.mailbox.x + 2, duration: 40, yoyo: true, repeat: 5, onComplete: () => this.mailbox.setX(PD.mailbox.x) });
          Sfx.creak();
          this.say([[NARR, T.letterBlock]], () => this.pushBack(this.nika.x < PD.mailbox.x ? -16 : 16, 18, () => { this.busy = false; }));
        }
      }
    }
  }

  private meet(id: FoeId): void {
    this.busy = true;
    this.standStill();
    const spr = this.foes[id];
    if (spr) this.popExclaim(spr);
    this.time.delayedCall(400, () => this.say([[NARR, id === 'typo' ? T.typoMeet : T.hushMeet]], () => {
      if (!spr) { this.encounter(id); return; }
      this.tweens.killTweensOf(spr);
      spr.setTexture(`${id}_red`, 'idle').setAlpha(1);
      Sfx.creak();
      this.chaser = { id, spr };
      this.busy = false;
    }));
  }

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

  // ---------- осмотр ----------

  private interact(): void {
    const { x, y } = this.nika;
    const fx = x + (this.dir === 'left' ? -8 : this.dir === 'right' ? 8 : 0);
    const fy = y - 2 + (this.dir === 'up' ? -10 : this.dir === 'down' ? 6 : 0);
    const near = (px: number, py: number, r: number) => Math.hypot(fx - px, (fy - py) * 1.5) < r;

    const p = this.pickups.find((it) => near(it.x, it.y, 14));
    if (p) { this.collect(p); return; }
    if (near(PD.gazebo.x, PD.gazebo.y + 4, 22)) { this.desk(); return; }
    if (near(PD.mailbox.x, PD.mailbox.y, 16)) { this.look(T.look.mailbox); return; }
    for (const l of PD_LOOKS) if (near(l.x, l.y, l.r) && T.look[l.key]) { this.look(T.look[l.key]); return; }
  }

  private collect(p: Pickup): void {
    this.busy = true;
    this.standStill();
    this.pickups = this.pickups.filter((it) => it !== p);
    this.tweens.add({ targets: p.img, y: p.img.y - 8, alpha: 0, duration: 300, onComplete: () => p.img.destroy() });
    p.glint.destroy();
    Sfx.pickup();
    setFlag(this.s, `ponds_${p.id}`);
    this.save();
    this.refreshHud();
    const i = Number(p.id.slice(5));
    const n = this.scraps();
    const seq: Seq = [[NARR, [T.scrap.replace('{line}', `«${POEM[i]}»`), n >= 4 ? T.scrapAll : T.scrapCount.replace('{have}', String(n))]]];
    this.say(seq, () => { this.busy = false; });
  }

  /** Беседка: сложить строки по порядку. */
  private desk(): void {
    if (this.flag('ponds_poem')) { this.look([...T.deskAgain, `${POEM[0]}\n${POEM[1]}`, `${POEM[2]}\n${POEM[3]}`]); return; }
    const have = this.scraps();
    if (have < 4) { this.look(T.desk.map((l) => l.replace('{have}', String(have)))); return; }
    this.busy = true;
    this.standStill();
    const order: number[] = [];
    // строки лежат на столе вперемешку
    const pile = Phaser.Utils.Array.Shuffle([0, 1, 2, 3]);
    const next = () => {
      const left = pile.filter((i) => !order.includes(i));
      if (left.length === 1) { order.push(left[0]); this.checkPoem(order); return; }
      this.say([[NARR, order.length ? T.deskNext : T.deskStart]], () => {
        this.choice.show(left.map((i) => POEM_SHORT[i]), (k) => { order.push(left[k]); Sfx.sketch(); next(); }, 112, '', () => { this.busy = false; });
      });
    };
    next();
  }

  private checkPoem(order: number[]): void {
    const right = order.every((v, i) => v === i);
    if (!right) { this.say([[NARR, T.deskWrong]], () => { this.busy = false; }); return; }
    setFlag(this.s, 'ponds_poem');
    this.save();
    this.refreshHud();
    Sfx.magic();
    this.sparkles(PD.gazebo.x, PD.gazebo.y - 16, 14, P.gold);
    this.cameras.main.flash(300, 255, 250, 220);
    this.say([[NARR, [...T.deskRight, `${POEM[0]}\n${POEM[1]}`, `${POEM[2]}\n${POEM[3]}`, ...T.deskDone]]], () => this.wakeLetter());
  }

  /** Письмо показывается над почтовым ящиком. */
  private showLetter(): void {
    if (this.letter) return;
    const l = this.add.sprite(PD.mailbox.x, PD.mailbox.y - 20, 'letter', 'idle').setOrigin(0.5, 1).setDepth(PD.mailbox.y + 1);
    this.tweens.add({ targets: l, y: l.y - 4, angle: { from: -4, to: 4 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.letter = l;
  }

  /** Стихи собраны → из ящика вырывается письмо и летит к Нике. */
  private wakeLetter(): void {
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.pan(PD.mailbox.x, PD.mailbox.y - 20, 800, 'Sine.easeInOut');
    this.time.delayedCall(900, () => {
      Sfx.creak();
      this.tweens.add({ targets: this.mailbox, x: PD.mailbox.x + 2, duration: 40, yoyo: true, repeat: 7, onComplete: () => this.mailbox.setX(PD.mailbox.x) });
      this.showLetter();
      const l = this.letter!;
      l.setScale(0.2);
      this.tweens.add({ targets: l, scale: 1, duration: 400, ease: 'Back.easeOut' });
      Sfx.whoosh();
      this.say([[NARR, T.letterWakes]], () => {
        cam.startFollow(this.nika, true, 0.12, 0.12);
        this.tweens.killTweensOf(l);
        l.setAngle(0);
        // письмо летит над садом к Нике (летит — ему пруды не помеха)
        this.tweens.add({
          targets: l, x: this.nika.x + 30, y: this.nika.y, duration: 1100, ease: 'Sine.easeInOut',
          onUpdate: () => l.setDepth(l.y),
          onComplete: () => this.encounter('letter', l),
        });
      });
    });
  }

  // ---------- бой ----------

  private encounter(enemy: string, foe?: Phaser.GameObjects.Sprite): void {
    this.busy = true;
    this.held.clear();
    Music.stop();
    Sfx.alert();
    this.standStill();
    this.popExclaim(this.nika);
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
          const data: BattleData = { enemy, returnTo: 'Ponds', returnData: { enemy, x: this.nika.x, y: this.nika.y } };
          this.scene.start('Battle', data);
        },
      });
    });
  }

  private afterBattle(r: Return): void {
    if (r.enemy === 'letter') this.afterLetter(r.result);
    else this.afterFoe(r.enemy as FoeId, r.result);
  }

  private afterFoe(id: FoeId, result: BattleResult): void {
    if (!this.foeDone(id)) {
      setFlag(this.s, `ponds_${id}_${result}`);
      completeEncounter(this.s, result);
      this.save();
    }
    const spr = this.foes[id];
    delete this.foes[id];
    if (spr) {
      this.tweens.killTweensOf(spr);
      spr.setPosition(this.nika.x + 18, this.nika.y).setAlpha(1);
      if (result === 'spare') {
        spr.setTexture(id, 'happy');
        Sfx.magic();
        this.sparkles(spr.x, spr.y - 12, 8, P.mercy);
        this.tweens.add({ targets: spr, y: spr.y - 80, x: spr.x + 50, alpha: 0, duration: 1600, delay: 300, ease: 'Sine.easeIn', onComplete: () => spr.destroy() });
      } else {
        spr.setTexture(id, 'hurt').setTint(hex(P.fog));
        Sfx.scatter();
        this.tweens.add({ targets: spr, alpha: 0, y: spr.y + 4, duration: 1200, ease: 'Quad.easeIn', onComplete: () => spr.destroy() });
      }
    }
    const lines = id === 'typo' ? (result === 'spare' ? T.typoSpared : T.typoErased) : (result === 'spare' ? T.hushSpared : T.hushErased);
    this.time.delayedCall(900, () => this.say([[NARR, lines]], () => { this.busy = false; }));
  }

  private afterLetter(result: BattleResult): void {
    const s = this.s;
    let gotStamp = false;
    if (!this.letterState()) {
      setFlag(s, `ponds_letter_${result}`);
      completeLocation(s, LOC_ID, result);
      if (result === 'spare' && s.items.length < BAG_MAX && !s.items.includes('stamp')) { s.items.push('stamp'); gotStamp = true; }
      this.save();
    }
    const l = this.add.sprite(this.nika.x + 30, this.nika.y, 'letter', result === 'spare' ? 'happy' : 'hurt').setOrigin(0.5, 1).setDepth(this.nika.y);
    if (result === 'spare') {
      Sfx.spare();
      this.sparkles(l.x, l.y - 20, 14, P.mercy);
      this.time.delayedCall(800, () => this.say([[NARR, T.letterSpared]], () => {
        // бумажная птица улетает на восток
        Sfx.whoosh();
        this.tweens.add({ targets: l, x: l.x + 260, y: l.y - 140, scale: 0.4, angle: 20, duration: 2200, ease: 'Sine.easeIn', onComplete: () => l.destroy() });
        this.time.delayedCall(1400, () => this.say([[NARR, gotStamp ? [T.gotStamp, ...T.outro] : T.outro]], () => this.finish()));
      }));
    } else {
      l.setTint(hex(P.fog));
      Sfx.scatter();
      for (let i = 0; i < 16; i++) {
        const b = this.add.image(l.x + Phaser.Math.Between(-12, 12), l.y - Phaser.Math.Between(4, 30), 'b_paper').setDepth(2000);
        this.tweens.add({ targets: b, x: b.x + Phaser.Math.Between(-40, 40), y: b.y + Phaser.Math.Between(10, 50), alpha: 0, angle: 180, duration: 1200 + Math.random() * 600, onComplete: () => b.destroy() });
      }
      this.tweens.add({ targets: l, alpha: 0, duration: 900, onComplete: () => l.destroy() });
      this.time.delayedCall(1100, () => this.say([[NARR, [...T.letterErased, ...T.outroErased]]], () => this.finish()));
    }
  }

  private finish(): void {
    Sfx.magic();
    this.leave('Map', undefined, 900);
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
    const img = this.add.image(x, y, key).setOrigin(0.5, 1).setDepth(y - 1);
    // обрывки шевелит ветер
    this.tweens.add({ targets: img, angle: { from: -8, to: 8 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.pickups.push({ id, x, y, img, glint: this.glint(x + 3, y - 8) });
  }

  private glint(x: number, y: number): Phaser.GameObjects.Image {
    const g = this.add.image(x, y, 'fx_sparkle').setDepth(y + 20).setScale(0.6);
    this.tweens.add({ targets: g, alpha: 0.1, scale: 0.3, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 600 });
    return g;
  }

  private popExclaim(o: Phaser.GameObjects.Sprite): void {
    const e = this.add.image(o.x, o.y - o.height - 4, 'exclaim').setOrigin(0.5, 1).setDepth(2000).setScale(0.2);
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
