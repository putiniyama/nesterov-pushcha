import Phaser from 'phaser';
import { BaseScene, Action } from './BaseScene';
import { W, H } from '../config';
import { P, hex } from '../art/palette';
import { composeMap, Reveal, MAP_W, MAP_H } from '../art/map';
import { LOCATIONS } from '../data/locations';
import { GUIDE_LINES, GUIDE_NAME, GUIDE_HELLO_AGAIN } from '../data/story';
import { DialogBox } from '../ui/DialogBox';
import { ChoiceBox } from '../ui/ChoiceBox';
import { SlotMenu } from '../ui/SlotMenu';
import { Sfx, Music } from '../ui/sfx';
import { Session, Storage, Slots } from '../state/storage';
import { SaveData, nextGuideEvent, applyGuideEvent, completedCount, isGameFinished, GuideEvent } from '../state/GameState';
import type { Dir } from '../art/characters';

const STORK_DX = 13;

/** Кадр 6: карта Нестеровского района. Точки открываются по одной. */
export class MapScene extends BaseScene {
  private s!: SaveData;
  private nika!: Phaser.GameObjects.Sprite;
  private stork?: Phaser.GameObjects.Sprite;
  private nodes!: Phaser.GameObjects.Graphics;
  private pulse!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private status!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private dialog!: DialogBox;
  private menu!: ChoiceBox;
  private slots!: SlotMenu;
  private moving = false;
  private busy = false; // идёт сцена с гидом

  constructor() { super('Map'); }

  create(): void {
    this.setup(P.ink);
    Music.stop();
    if (!Session.save) { this.scene.start('Title'); return; }
    this.s = Session.save;
    this.moving = false;
    this.busy = false;

    if (isGameFinished(this.s)) { this.scene.start('Ending'); return; }

    this.drawMap();
    this.add.image(0, 0, 'map').setOrigin(0, 0);
    this.text(312, 92, 'ЛИТВА', { size: 5, color: P.border, origin: [0.5, 0.5] }).setAngle(90);
    this.text(176, 176, 'ПОЛЬША', { size: 5, color: P.border, origin: [0.5, 1] });

    // лёгкий туман поверх карты
    for (const [key, y, a, ms] of [['fog_light', 20, 0.18, 40000], ['fog_dark', 120, 0.22, 52000]] as const) {
      const f1 = this.add.image(0, y, key).setOrigin(0, 0).setAlpha(a);
      const f2 = this.add.image(W, y, key).setOrigin(0, 0).setAlpha(a);
      this.tweens.add({ targets: [f1, f2], x: `-=${W}`, duration: ms, repeat: -1 });
    }

    this.pulse = this.add.graphics();
    this.nodes = this.add.graphics();
    this.drawNodes();
    LOCATIONS.forEach((l) => this.text(l.x, l.y - 0.5, String(l.id + 1), { size: 5, color: P.ink, origin: [0.5, 0.5] }));

    // верхняя и нижняя плашки
    const g = this.add.graphics();
    g.fillStyle(hex(P.ink), 0.85).fillRect(0, 0, W, 11).fillRect(0, H - 13, W, 13);
    g.fillStyle(hex(P.ink3), 1).fillRect(0, 11, W, 1).fillRect(0, H - 14, W, 1);
    this.text(4, 2, 'Нестеровский район', { size: 6, color: P.paper });
    this.status = this.text(W - 4, 2, '', { size: 6, color: P.gold, origin: [1, 0] });
    this.title = this.text(4, H - 11, '', { size: 7, color: P.white });
    this.text(W - 4, H - 10, '← → идти  ПРОБЕЛ войти  ESC меню', { size: 5, color: P.pencil, origin: [1, 0] });
    this.toast = this.text(W / 2, 18, '', { size: 6, color: P.paper, origin: [0.5, 0] }).setDepth(50);

    const here = LOCATIONS[this.s.current];
    this.nika = this.add.sprite(here.x, here.y + 3, 'nika', 'down0').setOrigin(0.5, 1).setDepth(10);
    // Phaser переиспользует объект сцены, поэтому поле нужно сбросить:
    // иначе во втором прохождении здесь осталась бы ссылка на уничтоженного аиста.
    this.stork = undefined;
    if (this.s.guide.present) {
      this.stork = this.add.sprite(here.x + STORK_DX, here.y + 3, 'stork', 'idle').setOrigin(0.5, 1).setDepth(9).play('stork-idle');
    }
    this.dialog = new DialogBox(this);
    this.menu = new ChoiceBox(this);
    this.slots = new SlotMenu(this);
    this.refreshLabels();
    this.onKey((a, e) => this.handle(a, e));

    this.time.delayedCall(450, () => this.runGuide());
  }

  // ---------- карта ----------

  private drawMap(): void {
    const tex = (this.textures.exists('map')
      ? this.textures.get('map')
      : this.textures.createCanvas('map', MAP_W, MAP_H)) as Phaser.Textures.CanvasTexture;
    const reveals: Reveal[] = [];
    this.s.completed.forEach((c, i) => {
      if (c) reveals.push({ x: LOCATIONS[i].x, y: LOCATIONS[i].y, r: c === 'erase' ? 26 : 36, kind: c === 'erase' ? 'bad' : 'good' });
    });
    const color = this.textures.get('map_color').getSourceImage() as HTMLCanvasElement;
    composeMap(tex.getContext(), color, reveals);
    tex.refresh();
  }

  private drawNodes(): void {
    const g = this.nodes;
    g.clear();
    this.pulse.clear();
    this.tweens.killTweensOf(this.pulse);
    LOCATIONS.forEach((l, i) => {
      const done = this.s.completed[i];
      const open = i <= this.s.unlocked;
      const fillC = done === 'spare' || done === 'calm' ? P.gold : done === 'erase' ? P.ink3 : open ? P.paper : P.fog;
      const edge = done === 'erase' ? P.red : open ? P.ink : P.ink3;
      disc(g, l.x, l.y, 5, edge);
      disc(g, l.x, l.y, 4, fillC);
      if (done === 'erase') { // трещина
        g.fillStyle(hex(P.red), 1).fillRect(l.x - 3, l.y - 1, 2, 1).fillRect(l.x - 1, l.y, 2, 1).fillRect(l.x + 1, l.y + 1, 2, 1);
      }
      if (open && !done) {
        // пульсирующее кольцо вокруг доступной точки
        ring(this.pulse, l.x, l.y, 7, P.gold);
      }
    });
    this.pulse.setAlpha(1);
    this.tweens.add({ targets: this.pulse, alpha: 0.2, duration: 600, yoyo: true, repeat: -1, ease: 'Stepped' });
  }

  private refreshLabels(): void {
    const l = LOCATIONS[this.s.current];
    const done = this.s.completed[this.s.current];
    const mark = done === 'spare' || done === 'calm' ? '  (цвет вернулся)' : done === 'erase' ? '  (стёрто)' : '';
    this.title.setText(`${l.id + 1}. ${l.name}${mark}`);
    this.status.setText(`Спасено: ${this.s.completed.filter((c) => c === 'spare' || c === 'calm').length} / ${LOCATIONS.length}`);
  }

  private say(msg: string): void {
    this.toast.setText(msg).setAlpha(1);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1600, duration: 400 });
  }

  // ---------- ввод и ходьба ----------

  private handle(a: Action, e: KeyboardEvent): void {
    if (this.dialog.handle(a)) return;
    if (this.slots.handle(a)) return;
    if (this.menu.active) { if (a === 'cancel') { Sfx.cancel(); this.menu.close(); } else this.menu.handle(a); return; }
    if (this.busy || this.moving) return;
    if (a === 'cancel') {
      Sfx.confirm();
      this.openMenu();
      return;
    }
    if (a === 'confirm') {
      if (e.repeat) return;
      if (this.s.completed[this.s.current]) { Sfx.deny(); this.say('Здесь уже побывали. Иди дальше по тропе.'); return; }
      Sfx.confirm();
      Storage.save(this.s);
      this.go('LocationIntro', { id: this.s.current }, 500);
      return;
    }
    const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[a as 'up'];
    if (!v) return;
    // идём к соседней точке (предыдущей или следующей), которая лучше совпадает с направлением
    const cur = LOCATIONS[this.s.current];
    let best = -1, bestDot = 0.25;
    for (const n of [this.s.current - 1, this.s.current + 1]) {
      if (n < 0 || n >= LOCATIONS.length) continue;
      const t = LOCATIONS[n];
      const dx = t.x - cur.x, dy = t.y - cur.y, len = Math.hypot(dx, dy);
      const dot = (dx * v[0] + dy * v[1]) / len;
      if (dot > bestDot) { bestDot = dot; best = n; }
    }
    if (best < 0) return;
    if (best > this.s.unlocked) { Sfx.deny(); this.say('Туман не пускает. Сначала верни цвет этому месту.'); return; }
    this.walkTo(best);
  }

  private walkTo(n: number): void {
    const from = LOCATIONS[this.s.current], to = LOCATIONS[n];
    const dx = to.x - from.x, dy = to.y - from.y;
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    const ms = Math.hypot(dx, dy) * 28;
    this.moving = true;
    this.nika.play(`nika-walk-${dir}`);
    const steps = this.time.addEvent({ delay: 250, loop: true, callback: () => Sfx.step() });
    this.tweens.add({
      targets: this.nika, x: to.x, y: to.y + 3, duration: ms, ease: 'Linear',
      onComplete: () => {
        steps.remove();
        this.nika.stop();
        this.nika.setFrame(`${dir === 'up' ? 'up' : 'down'}0`);
        this.s.current = n;
        this.moving = false;
        Storage.save(this.s);
        this.refreshLabels();
      },
    });
    if (this.stork) {
      this.stork.setFlipX(dx > 0);
      this.tweens.add({ targets: this.stork, x: to.x + (dx > 0 ? -STORK_DX : STORK_DX), y: to.y + 3, duration: ms, ease: 'Sine.easeInOut', onStart: () => this.stork?.play('stork-walk'), onComplete: () => this.stork?.play('stork-idle') });
    }
  }

  // ---------- меню: сохранения ----------

  private openMenu(): void {
    this.menu.show(['Сохранить', 'Главное меню', 'Назад'], (i) => {
      if (i === 0) {
        this.slots.open('save', (n) => {
          Slots.save(n, this.s);
          Storage.save(this.s);
          Sfx.magic();
          this.say(`Сохранено в слот ${n}`);
        }, () => this.openMenu());
      } else if (i === 1) {
        Storage.save(this.s);
        this.go('Title');
      }
    });
  }

  // ---------- гид ----------

  private runGuide(): void {
    const e = nextGuideEvent(this.s);
    if (!e || !this.stork) return;
    this.busy = true;
    const talk = () => this.guideTalk(e, () => {
      applyGuideEvent(this.s, e);
      Storage.save(this.s);
      if (e === 'farewell' || e === 'leave_bad') this.storkLeaves(e, () => { this.busy = false; });
      else { this.busy = false; this.runGuide(); }
    });
    if (e === 'hello') this.storkArrives(talk);
    else talk();
  }

  private guideTalk(e: GuideEvent, done: () => void): void {
    const lines = e === 'hello' && Session.meta.runsCompleted > 0 ? GUIDE_HELLO_AGAIN : GUIDE_LINES[e];
    this.dialog.show({ name: GUIDE_NAME, portrait: 'portrait_stork', pitch: 0.75 }, lines, done);
  }

  private storkArrives(done: () => void): void {
    const s = this.stork!;
    const tx = s.x, ty = s.y;
    s.setPosition(W + 20, -10).setFlipX(false).play('stork-fly');
    this.tweens.add({
      targets: s, x: tx, y: ty, duration: 1500, ease: 'Sine.easeOut',
      onComplete: () => { s.play('stork-idle'); Sfx.blip(0.6); done(); },
    });
  }

  private storkLeaves(e: GuideEvent, done: () => void): void {
    const s = this.stork!;
    if (e === 'leave_bad') Sfx.sad(); else Sfx.magic();
    s.setFlipX(true).play('stork-fly');
    this.tweens.add({
      targets: s, x: s.x + 140, y: -30, alpha: e === 'leave_bad' ? 0.3 : 1,
      duration: e === 'leave_bad' ? 2600 : 2000, ease: 'Sine.easeIn',
      onComplete: () => {
        s.destroy();
        this.stork = undefined;
        this.say(e === 'leave_bad' ? 'Тимофей улетел.' : `Дальше — сам. Пройдено мест: ${completedCount(this.s)}`);
        done();
      },
    });
  }
}

// пиксельные круги для точек
function disc(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, c: string): void {
  g.fillStyle(hex(c), 1);
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r + r * 0.6 - y * y));
    g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
  }
}

function ring(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, c: string): void {
  g.fillStyle(hex(c), 1);
  for (let a = 0; a < 360; a += 6) {
    const rad = (a * Math.PI) / 180;
    g.fillRect(Math.round(cx + Math.cos(rad) * r), Math.round(cy + Math.sin(rad) * r), 1, 1);
  }
}
