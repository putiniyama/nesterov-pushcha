import Phaser from 'phaser';
import { BaseScene, Action, drawPanel } from './BaseScene';
import { W, H } from '../config';
import { P, hex } from '../art/palette';
import { ENEMIES, EnemyInfo, ActInfo, TUTORIAL, MemberId, AttackId } from '../data/battles';
import { ITEMS } from '../data/items';
import { HEROES, GUIDE_NAME } from '../data/story';
import { DialogBox } from '../ui/DialogBox';
import { Typewriter } from '../ui/Typewriter';
import { Sfx, Music } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { START_ITEMS, hasFlag, growPower } from '../state/GameState';

/**
 * Бой в духе Deltarune: двое героев слева, враг справа.
 * Ход: выбрать команды для Ники и Тимофея → они выполняются → ход врага (уворот Искрой в рамке).
 * Бой кончается пощадой (полоска ПОЩАДЫ 100%) или когда у врага кончились HP («развеян»).
 */

export interface BattleData {
  enemy: string;
  /** Тренировка: подсказки Тимофея, HP героев не падает ниже 1, вещи потом возвращаются. */
  training?: boolean;
  returnTo: string;
  returnData?: Record<string, unknown>;
}
export type BattleResult = 'spare' | 'erase';

type Cmd = 'fight' | 'act' | 'item' | 'spare' | 'defend';
const CMDS: { id: Cmd; label: string }[] = [
  { id: 'fight', label: 'УДАР' },
  { id: 'act', label: 'ДЕЙСТВИЕ' },
  { id: 'item', label: 'ВЕЩИ' },
  { id: 'spare', label: 'ПОЩАДА' },
  { id: 'defend', label: 'ЗАЩИТА' },
];

type Mode = 'busy' | 'dialog' | 'text' | 'cmd' | 'list' | 'bar' | 'dodge';

interface Plan { cmd: Cmd; act?: ActInfo; item?: string; itemTarget?: number }

interface Member {
  id: MemberId;
  name: string;
  color: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  tex: 'nikab' | 'storkb';
  spr: Phaser.GameObjects.Sprite;
  home: { x: number; y: number };
  defending: boolean;
  plan?: Plan;
}

interface ListItem { label: string; color?: string; desc?: string }

interface Bullet {
  img: Phaser.GameObjects.Image;
  vx: number; vy: number; ay: number;
  w: number; h: number;
  sway?: number; t: number;
  bounces: number; grazed: boolean;
  /** Сколько секунд снаряд ещё безвреден (полупрозрачный — предупреждение). */
  harmless: number;
  /** Вращение вокруг точки (спицы флюгера). */
  orbit?: { cx: number; cy: number; r: number; a: number; w: number };
}

interface SpawnOpts { vx?: number; vy?: number; ay?: number; w: number; h: number; sway?: number; harmless?: number; rot?: number; bounce?: boolean }

const BOX = { x: 118, y: 40, w: 84, h: 62 };
/** Полоска удара: бегунок едет справа налево; жёлтая рамка — крит. */
const BAR_SPEED = 118;
const ZONE_X = 40;
const ZONE_W = 11;
/** Скорость Искры: обычная и с зажатой C / CTRL. */
const SPARK_SPEED = 72;
const SPARK_SLOW = 30;
const ENEMY_HOME = { x: 240, y: 112 };
const TEXT_Y = 149;

export class BattleScene extends BaseScene {
  private cfg!: BattleData;
  private enemy!: EnemyInfo;
  private enemyHp = 0;
  private mercy = 0;
  private enemySpr!: Phaser.GameObjects.Sprite;
  private members: Member[] = [];
  private mode: Mode = 'busy';
  private dialog!: DialogBox;
  private boxText!: Phaser.GameObjects.Text;
  private boxTw!: Typewriter;
  private waitResolve?: () => void;

  private cardGfx!: Phaser.GameObjects.Graphics;
  private cardTexts: Phaser.GameObjects.Text[] = [];
  private cmdGfx!: Phaser.GameObjects.Graphics;
  private cmdTexts: Phaser.GameObjects.Text[] = [];
  private cmdSel = 0;
  private memberIdx = 0;
  private chooseResolve?: () => void;

  private listObjs: Phaser.GameObjects.GameObject[] = [];
  private listItems: ListItem[] = [];
  private listSel = 0;
  private listTexts: Phaser.GameObjects.Text[] = [];
  private listDesc?: Phaser.GameObjects.Text;
  private listPick?: (i: number) => void;
  private listCancel?: () => void;

  private held = new Set<Action>();
  private seen = new Set<string>();
  private actsUsed = new Set<string>();
  private turn = 0;
  private ended = false;
  private items: string[] = [];
  private itemsBackup: string[] = [];

  private grid!: Phaser.GameObjects.Graphics;
  private gridT = 0;

  // уворот
  private boxGfx!: Phaser.GameObjects.Graphics;
  private spark!: Phaser.GameObjects.Image;
  private bullets: Bullet[] = [];
  private invuln = 0;
  /** Ветер в рамке уворота: сносит Искру (пикселей в секунду, + вправо). */
  private wind = 0;
  private windTxt!: Phaser.GameObjects.Text;
  /** Метки-предупреждения текущей атаки. */
  private tele: Phaser.GameObjects.GameObject[] = [];

  // полоски удара
  private bars: { m: Member; x: number; stopped: boolean; mult: number; crit: boolean; cur: Phaser.GameObjects.Graphics }[] = [];
  private barObjs: Phaser.GameObjects.GameObject[] = [];
  private barsResolve?: () => void;

  constructor() { super('Battle'); }

  init(data: BattleData): void {
    this.cfg = data?.enemy ? data : { enemy: 'scarecrow', training: true, returnTo: 'Opushka' };
  }

  create(): void {
    this.setup('#0d0b14');
    this.enemy = ENEMIES[this.cfg.enemy];
    this.enemyHp = this.enemy.hp;
    this.mercy = 0;
    this.mode = 'busy';
    this.members = [];
    this.bullets = [];
    this.bars = [];
    this.barObjs = [];
    this.listObjs = [];
    this.held.clear();
    this.seen.clear();
    this.actsUsed.clear();
    this.turn = 0;
    this.ended = false;
    this.invuln = 0;
    this.waitResolve = undefined;
    this.chooseResolve = undefined;

    const save = Session.save;
    this.items = save ? save.items : [...START_ITEMS];
    this.itemsBackup = [...this.items];

    this.drawBackground();

    // герои: Тимофей в бою, только пока он рядом (после ухода гида Ника дерётся одна)
    const nika = HEROES[0];
    this.members.push(this.makeMember('nika', nika.name, P.coat, nika.stats.hp, nika.stats.atk, nika.stats.def, 'nikab', { x: 98, y: 104 }));
    if (this.cfg.training || !save || save.guide.present) {
      this.members.push(this.makeMember('stork', 'Тимофей', P.beak, 70, 6, 3, 'storkb', { x: 60, y: 115 }));
    }

    // враг
    this.add.ellipse(ENEMY_HOME.x, ENEMY_HOME.y, 34, 6, hex(P.ink), 0.6);
    this.enemySpr = this.add.sprite(ENEMY_HOME.x, ENEMY_HOME.y, this.enemy.sprite ?? 'scarecrow', 'idle').setOrigin(0.5, 1).setAlpha(0);
    this.tweens.add({ targets: this.enemySpr, alpha: 1, duration: 500 });
    this.tweens.add({ targets: this.enemySpr, angle: { from: -1.5, to: 1.5 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // нижняя панель
    this.cardGfx = this.add.graphics().setDepth(30);
    this.cardTexts = [];
    this.members.forEach((_, i) => {
      const x = 4 + i * 158;
      this.cardTexts.push(this.text(x + 5, 121, '', { size: 6 }).setDepth(31));
      this.cardTexts.push(this.text(x + 150, 121, '', { size: 5, color: P.paper, origin: [1, 0] }).setDepth(31));
    });
    this.cmdGfx = this.add.graphics().setDepth(30);
    this.cmdTexts = CMDS.map((c, i) => this.text(4 + i * 63 + 30, 136, c.label, { size: 6, origin: [0.5, 0] }).setDepth(31));
    this.panel(4, TEXT_Y, W - 8, 29, P.ink, P.paper, 1).setDepth(30);
    this.boxText = this.text(12, TEXT_Y + 5, '', { size: 7, wrap: W - 28, lineSpacing: 1 }).setDepth(31);
    this.boxTw = new Typewriter(this, this.boxText, 1, true);

    // рамка уворота
    this.boxGfx = this.add.graphics().setDepth(40).setVisible(false);
    this.spark = this.add.image(0, 0, 'spark').setDepth(43).setVisible(false);
    this.windTxt = this.text(BOX.x + BOX.w / 2, BOX.y - 3, '', { size: 6, color: P.fogLight, origin: [0.5, 1] }).setDepth(44).setVisible(false);
    this.wind = 0;

    this.dialog = new DialogBox(this, 4);
    this.refreshCards();
    this.refreshCmds();

    this.onKey((a, e) => this.onDown(a, e), (a) => this.held.delete(a));
    this.game.events.on(Phaser.Core.Events.BLUR, this.clearHeld, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.clearHeld, this);
      Music.stop();
    });

    Music.play(this.enemy.music ?? 'battle');
    void this.run();
  }

  private clearHeld(): void { this.held.clear(); }

  private makeMember(id: MemberId, name: string, color: string, hp: number, atk: number, def: number, tex: 'nikab' | 'storkb', home: { x: number; y: number }): Member {
    this.add.ellipse(home.x, home.y, 18, 4, hex(P.ink), 0.6);
    const spr = this.add.sprite(home.x - 70, home.y, tex, 'idle0').setOrigin(0.5, 1).setDepth(home.y / 10);
    spr.play(`${tex}-idle`);
    this.tweens.add({ targets: spr, x: home.x, duration: 450, delay: id === 'nika' ? 0 : 120, ease: 'Quad.easeOut' });
    return { id, name, color, hp, maxHp: hp, atk, def, tex, spr, home, defending: false };
  }

  // ---------- фон: «тетрадный» лист с бегущей сеткой ----------

  private drawBackground(): void {
    const g = this.add.graphics();
    g.fillStyle(hex('#0d0b14'), 1).fillRect(0, 0, W, H);
    if (this.enemy.ground === 'roof') {
      // настил на верхушке башни
      g.fillStyle(hex(P.metalDark), 1).fillRect(0, 96, W, 22);
      g.fillStyle(hex(P.metalLight), 1).fillRect(0, 96, W, 1);
      for (let x = 0; x < W; x += 12) {
        g.fillStyle(hex(P.ink3), 1).fillRect(x, 97, 1, 21);
        g.fillStyle(hex(P.metal), 1).fillRect(x + 3, 99, 1, 1).fillRect(x + 3, 114, 1, 1);
      }
    } else {
      // земля
      g.fillStyle(hex(P.forest3), 1).fillRect(0, 96, W, 22);
      g.fillStyle(hex(P.meadowDark), 1).fillRect(0, 96, W, 1);
      for (let x = 0; x < W; x += 3) g.fillStyle(hex(P.forest), 1).fillRect(x, 97 + ((x * 7) % 5), 1, 1);
    }
    this.grid = this.add.graphics();
    this.drawGrid();
  }

  private drawGrid(): void {
    const g = this.grid;
    g.clear();
    const off = Math.floor(this.gridT) % 16;
    g.fillStyle(hex(P.ink3), 0.55);
    for (let x = -16 + off; x < W; x += 16) g.fillRect(x, 0, 1, 96);
    for (let y = off % 16; y < 96; y += 16) g.fillRect(0, y, W, 1);
    g.fillStyle(hex(P.red), 0.35).fillRect(22, 0, 1, 96); // поле тетради
  }

  // ---------- общий ход боя ----------

  private async run(): Promise<void> {
    await this.delay(600);
    await this.say(this.enemy.intro ?? `${this.enemy.name} преграждает путь! Ну, как преграждает — стоит.`);
    if (this.cfg.training) await this.tut('start');
    while (!this.ended) {
      await this.chooseAll();
      await this.execute();
      if (this.ended) return;
      await this.enemyTurn();
      if (this.ended) return;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((res) => this.time.delayedCall(ms, res));
  }

  private talk(lines: string[]): Promise<void> {
    return new Promise((res) => {
      const prev = this.mode;
      this.mode = 'dialog';
      this.dialog.show({ name: GUIDE_NAME, portrait: 'portrait_stork', pitch: 0.75 }, lines, () => { this.mode = prev; res(); });
    });
  }

  /** Подсказка Тимофея (только на тренировке и только один раз). */
  private async tut(key: string): Promise<void> {
    if (!this.cfg.training || this.seen.has(key)) return;
    this.seen.add(key);
    await this.talk(TUTORIAL[key]);
  }

  /** Текст в нижнем окне; ждёт ПРОБЕЛ. */
  private say(str: string): Promise<void> {
    this.clearList();
    return new Promise((res) => {
      this.mode = 'text';
      this.boxTw.start(str);
      this.waitResolve = () => { this.waitResolve = undefined; res(); };
    });
  }

  private async sayAll(lines: string[]): Promise<void> {
    for (const l of lines) await this.say(l);
  }

  // ---------- выбор команд ----------

  private alive(): Member[] { return this.members.filter((m) => m.hp > 0); }

  private chooseAll(): Promise<void> {
    this.members.forEach((m) => { m.plan = undefined; });
    this.memberIdx = this.members.findIndex((m) => m.hp > 0);
    this.cmdSel = 0;
    this.showFlavor();
    return new Promise((res) => {
      this.chooseResolve = res;
      this.mode = 'cmd';
      this.refreshCards();
      this.refreshCmds();
    });
  }

  private showFlavor(): void {
    this.clearList();
    const f = this.mercy >= 100 ? this.enemy.readyFlavor : Phaser.Utils.Array.GetRandom(this.enemy.flavor);
    this.boxTw.start(f);
  }

  private nextMember(): void {
    let i = this.memberIdx + 1;
    while (i < this.members.length && this.members[i].hp <= 0) i++;
    if (i >= this.members.length) {
      this.mode = 'busy';
      this.memberIdx = -1;
      this.refreshCards();
      this.refreshCmds();
      const r = this.chooseResolve;
      this.chooseResolve = undefined;
      r?.();
      return;
    }
    this.memberIdx = i;
    this.cmdSel = 0;
    this.mode = 'cmd';
    this.showFlavor();
    this.refreshCards();
    this.refreshCmds();
  }

  private prevMember(): void {
    let i = this.memberIdx - 1;
    while (i >= 0 && this.members[i].hp <= 0) i--;
    if (i < 0) return;
    const m = this.members[i];
    if (m.plan?.item) this.items.push(m.plan.item); // вернуть отложенную вещь
    m.plan = undefined;
    this.memberIdx = i;
    this.mode = 'cmd';
    Sfx.cancel();
    this.showFlavor();
    this.refreshCards();
    this.refreshCmds();
  }

  private plan(p: Plan): void {
    this.members[this.memberIdx].plan = p;
    Sfx.confirm();
    this.nextMember();
  }

  private async pickCommand(): Promise<void> {
    const m = this.members[this.memberIdx];
    const cmd = CMDS[this.cmdSel].id;
    const back = () => { this.mode = 'cmd'; this.showFlavor(); };
    Sfx.confirm();
    switch (cmd) {
      case 'fight':
        this.openList(this.enemyRows(), () => this.plan({ cmd: 'fight' }), back);
        break;
      case 'act': {
        this.mode = 'busy';
        await this.tut('act');
        const save = Session.save;
        const acts = this.enemy.acts.filter((a) => a.who === m.id && (!a.need || (!!save && hasFlag(save, a.need))));
        this.openList(this.enemyRows(), () => {
          this.openList(acts.map((a) => ({ label: a.name, desc: a.check ? 'Узнать о враге' : this.actsUsed.has(a.name) ? 'Уже было' : '' })),
            (i) => this.plan({ cmd: 'act', act: acts[i] }), back);
        }, back);
        break;
      }
      case 'item': {
        this.mode = 'busy';
        await this.tut('item');
        if (!this.items.length) { Sfx.deny(); this.mode = 'cmd'; this.boxTw.start('Рюкзак пуст.'); return; }
        const list = this.items.map((id) => ({ label: ITEMS[id].name, desc: ITEMS[id].desc }));
        this.openList(list, (i) => {
          const id = this.items[i];
          this.openList(this.members.map((t) => ({ label: t.name, color: t.color, desc: `HP ${t.hp}/${t.maxHp}` })), (ti) => {
            this.items.splice(this.items.indexOf(id), 1); // откладываем, чтобы второй не взял ту же вещь
            this.plan({ cmd: 'item', item: id, itemTarget: ti });
          }, back);
        }, back);
        break;
      }
      case 'spare':
        this.openList(this.enemyRows(), () => this.plan({ cmd: 'spare' }), back);
        break;
      case 'defend':
        this.mode = 'busy';
        await this.tut('defend');
        this.plan({ cmd: 'defend' });
        break;
    }
  }

  private enemyRows(): ListItem[] {
    const ready = this.mercy >= 100;
    const hpPct = Math.ceil((this.enemyHp / this.enemy.hp) * 100);
    return [{ label: this.enemy.name, color: ready ? P.mercy : P.white, desc: `HP ${hpPct}%   ПОЩАДА ${Math.min(100, this.mercy)}%` }];
  }

  // ---------- список в нижнем окне ----------

  private openList(items: ListItem[], pick: (i: number) => void, cancel: () => void): void {
    this.clearList();
    this.boxTw.start('');
    this.boxText.setText('');
    this.listItems = items;
    this.listSel = 0;
    this.listPick = pick;
    this.listCancel = cancel;
    this.listTexts = items.map((it, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      return this.text(16 + col * 100, TEXT_Y + 4 + row * 8, it.label, { size: 7, color: it.color ?? P.white }).setDepth(31);
    });
    this.listDesc = this.text(W - 12, TEXT_Y + 6, '', { size: 5, color: P.fogLight, origin: [1, 0], align: 'right', wrap: 100 }).setDepth(31);
    this.listObjs = [...this.listTexts, this.listDesc];
    this.mode = 'list';
    this.refreshList();
  }

  private refreshList(): void {
    this.listTexts.forEach((t, i) => {
      const it = this.listItems[i];
      t.setText(`${i === this.listSel ? '>' : ' '} ${it.label}`);
      t.setColor(i === this.listSel && !it.color ? P.gold : it.color ?? P.paperDark);
    });
    this.listDesc?.setText(this.listItems[this.listSel]?.desc ?? '');
  }

  private clearList(): void {
    for (const o of this.listObjs) o.destroy();
    this.listObjs = [];
    this.listTexts = [];
    this.listDesc = undefined;
  }

  // ---------- выполнение ----------

  private async execute(): Promise<void> {
    this.clearList();
    for (const m of this.members) {
      if (this.ended) return;
      if (!m.plan || m.plan.cmd === 'fight' || m.hp <= 0) continue;
      await this.doAction(m, m.plan);
    }
    if (this.ended) return;
    const fighters = this.members.filter((m) => m.plan?.cmd === 'fight' && m.hp > 0);
    if (fighters.length) {
      await this.tut('fight');
      await this.fightBars(fighters);
      for (const b of this.bars) {
        if (this.ended) break;
        await this.attack(b.m, b.mult, b.crit);
      }
      this.clearBars();
    }
    if (this.ended) return;
    if (this.enemyHp <= 0) { await this.erase(); return; }
    if (this.cfg.training && this.enemyHp < this.enemy.hp * 0.5 && this.mercy < 100) await this.tut('lowHp');
  }

  private pose(m: Member, p: string): void {
    if (p === 'idle') {
      if (m.defending) { m.spr.stop(); m.spr.setFrame('defend'); }
      else m.spr.play(`${m.tex}-idle`, true);
    } else if (p === 'act') m.spr.play(`${m.tex}-act`, true);
    else { m.spr.stop(); m.spr.setFrame(p); }
  }

  private async doAction(m: Member, p: Plan): Promise<void> {
    switch (p.cmd) {
      case 'defend': {
        m.defending = true;
        this.pose(m, 'defend');
        Sfx.defend();
        this.flash(m.spr, P.white, 2);
        await this.say(`${m.name} защищается.`);
        break;
      }
      case 'act': {
        const a = p.act!;
        this.pose(m, 'act');
        Sfx.act();
        if (a.check) {
          await this.say(this.enemy.check);
        } else {
          const again = this.actsUsed.has(a.name);
          this.actsUsed.add(a.name);
          const gain = again ? a.repeatMercy : a.mercy;
          const lines = again && a.repeatLines ? a.repeatLines : a.lines;
          if (a.happy && gain > 0) this.enemyFace('happy', 1400);
          if (gain > 0) this.addMercy(gain);
          await this.sayAll(lines);
        }
        this.pose(m, 'idle');
        if (this.mercy >= 100) await this.tut('mercyReady');
        break;
      }
      case 'item': {
        const it = ITEMS[p.item!];
        const t = this.members[p.itemTarget!];
        this.pose(m, 'item');
        const icon = this.add.image(m.spr.x + (m.id === 'nika' ? 6 : 10), m.spr.y - 20, `item_${it.icon}`).setDepth(50);
        this.tweens.add({ targets: icon, y: icon.y - 8, duration: 300, ease: 'Quad.easeOut' });
        await this.delay(450);
        icon.destroy();
        const before = t.hp;
        t.hp = Math.min(t.maxHp, t.hp + it.heal);
        Sfx.heal();
        this.sparkles(t.spr.x, t.spr.y - 12, 6, P.hp);
        this.popNumber(t.spr.x, t.spr.y - 26, `+${t.hp - before}`, P.hp);
        this.refreshCards();
        const who = t === m ? '' : ` и отдаёт ${t.id === 'stork' ? 'Тимофею' : 'Нике'}`;
        await this.say(`${m.name} достаёт: ${it.name}${who}. +${t.hp - before} HP.`);
        this.pose(m, 'idle');
        break;
      }
      case 'spare': {
        this.pose(m, 'spare');
        if (this.mercy >= 100) {
          await this.spare(m);
          return;
        }
        Sfx.deny();
        await this.say(`${m.name} ${m.id === 'nika' ? 'протягивает руку' : 'кланяется'}... ${this.enemy.notReady ?? `Но ${this.enemy.name.toLowerCase()} пока не готово.`}`);
        this.pose(m, 'idle');
        await this.tut('spareEarly');
        break;
      }
      default:
        break;
    }
  }

  private addMercy(n: number): void {
    this.mercy = Math.min(100, this.mercy + n);
    Sfx.mercy();
    this.popNumber(this.enemySpr.x, this.enemySpr.y - 60, `+${n}%`, P.mercy);
    if (this.mercy >= 100) {
      this.enemySpr.setTint(hex(P.mercy)).setTintMode(Phaser.TintModes.MULTIPLY);
      this.time.delayedCall(500, () => this.enemySpr.clearTint());
    }
  }

  private enemyFace(f: 'idle' | 'happy' | 'hurt', ms: number): void {
    this.enemySpr.setFrame(f);
    this.time.delayedCall(ms, () => { if (!this.ended) this.enemySpr.setFrame('idle'); });
  }

  // ---------- УДАР: полоски ----------

  private fightBars(fighters: Member[]): Promise<void> {
    this.clearList();
    this.boxTw.start('');
    this.boxText.setText('');
    this.bars = [];
    this.barObjs = [];
    fighters.forEach((m, i) => {
      const y = TEXT_Y + 5 + i * 11;
      const g = this.add.graphics().setDepth(31);
      g.fillStyle(hex(P.ink2), 1).fillRect(38, y, 268, 9);
      g.fillStyle(hex(P.ink3), 1).fillRect(38, y, 268, 1).fillRect(38, y + 8, 268, 1);
      g.fillStyle(hex(P.goldDark), 0.5).fillRect(ZONE_X, y, ZONE_W, 9);
      g.fillStyle(hex(P.gold), 1).fillRect(ZONE_X, y - 1, ZONE_W, 1).fillRect(ZONE_X, y + 9, ZONE_W, 1).fillRect(ZONE_X, y - 1, 1, 11).fillRect(ZONE_X + ZONE_W - 1, y - 1, 1, 11);
      const label = this.text(10, y + 1, m.name.slice(0, 7), { size: 5, color: m.color }).setDepth(31);
      const cur = this.add.graphics().setDepth(32);
      cur.fillStyle(hex(P.white), 1).fillRect(0, y - 1, 2, 11);
      const x = 306 + i * 40;
      cur.x = x;
      cur.setVisible(false);
      this.bars.push({ m, x, stopped: false, mult: 0.35, crit: false, cur });
      this.barObjs.push(g, label, cur);
    });
    this.mode = 'bar';
    return new Promise((res) => { this.barsResolve = res; });
  }

  private updateBars(dt: number): void {
    let all = true;
    for (const b of this.bars) {
      if (b.stopped) continue;
      all = false;
      b.x -= BAR_SPEED * dt;
      b.cur.x = b.x;
      b.cur.setVisible(b.x <= 304);
      // не успели нажать — всё равно слабый удар, а не промах
      if (b.x < 34) { b.stopped = true; b.mult = 0.35; b.crit = false; b.cur.setAlpha(0.3); }
    }
    if (all || this.bars.every((b) => b.stopped)) this.finishBars();
  }

  private stopBar(): void {
    const b = this.bars.find((x) => !x.stopped && x.x <= 304);
    if (!b) return;
    b.stopped = true;
    // бегунок шириной 2 px: крит, если хоть краем попал в рамку
    const left = Math.round(b.x), right = left + 1;
    const zoneR = ZONE_X + ZONE_W - 1;
    b.crit = right >= ZONE_X && left <= zoneR;
    // мимо рамки — урон тем ниже, чем дальше от неё (но не меньше 40%)
    const d = b.crit ? 0 : left > zoneR ? left - zoneR : ZONE_X - right;
    b.mult = b.crit ? 1.6 : Math.max(0.4, 1 - d / 260);
    b.cur.clear();
    b.cur.fillStyle(hex(b.crit ? P.gold : P.paper), 1).fillRect(0, TEXT_Y + 4 + this.bars.indexOf(b) * 11, 2, 11);
    Sfx.move();
    if (this.bars.every((x) => x.stopped)) this.finishBars();
  }

  private finishBars(): void {
    if (this.mode !== 'bar') return;
    this.mode = 'busy';
    const r = this.barsResolve;
    this.barsResolve = undefined;
    this.time.delayedCall(250, () => r?.());
  }

  private clearBars(): void {
    for (const o of this.barObjs) o.destroy();
    this.barObjs = [];
    this.bars = [];
  }

  private async attack(m: Member, mult: number, crit: boolean): Promise<void> {
    const s = m.spr;
    if (m.id === 'nika') {
      this.pose(m, 'attack1');
      await this.delay(140);
      this.pose(m, 'attack2');
      this.tweens.add({ targets: s, x: m.home.x + 10, duration: 70, yoyo: true, hold: 160 });
      Sfx.slash();
      this.slashFx();
      await this.delay(120);
      this.pose(m, 'attack3');
    } else {
      this.pose(m, 'attack1');
      await this.delay(160);
      this.pose(m, 'attack2');
      this.tweens.add({ targets: s, x: m.home.x + 16, duration: 80, yoyo: true, hold: 140 });
      Sfx.peck();
      this.sparkles(this.enemySpr.x - 4, this.enemySpr.y - 40, 5, P.white);
      await this.delay(120);
    }
    // Ника крепнет с каждым развеянным врагом (пока нет оружия — так)
    const bonus = m.id === 'nika' ? 1 + (Session.save?.power ?? 0) / 100 : 1;
    const dmg = Math.max(1, Math.round((m.atk * 2.2 + Phaser.Math.Between(0, 3)) * mult * bonus) - this.enemy.def);
    this.enemyHp = Math.max(0, this.enemyHp - dmg);
    Sfx.hit();
    this.enemyFace('hurt', 500);
    this.tweens.add({ targets: this.enemySpr, x: ENEMY_HOME.x + 3, duration: 40, yoyo: true, repeat: 3, onComplete: () => this.enemySpr.setX(ENEMY_HOME.x) });
    this.flash(this.enemySpr, P.white, 1);
    this.popNumber(this.enemySpr.x, this.enemySpr.y - 50, crit ? `${dmg}!` : String(dmg), crit ? P.gold : P.hurt);
    if (crit) this.popNumber(this.enemySpr.x, this.enemySpr.y - 62, 'КРИТ', P.gold);
    for (let i = 0; i < (crit ? 7 : 4); i++) this.flyDebris(this.enemySpr.x, this.enemySpr.y - 34, crit ? 0.9 : 0.6);
    await this.delay(420);
    this.pose(m, 'idle');
  }

  /** Росчерк карандаша по врагу. */
  private slashFx(): void {
    const g = this.add.graphics().setDepth(45);
    const cx = this.enemySpr.x, cy = this.enemySpr.y - 40;
    g.fillStyle(hex(P.white), 1);
    for (let k = -1; k <= 1; k++)
      for (let i = -14; i <= 14; i++) g.fillRect(cx + i + k * 5, cy - i * 0.8 + k * 3 + Math.round(Math.sin(i / 3)), 2, 1);
    g.fillStyle(hex(P.ink3), 1);
    for (let i = -10; i <= 10; i += 2) g.fillRect(cx + i, cy - i * 0.8 + 1, 1, 1);
    this.tweens.add({ targets: g, alpha: 0, duration: 380, delay: 80, onComplete: () => g.destroy() });
  }

  // ---------- ход врага: уворот ----------

  private async enemyTurn(): Promise<void> {
    this.turn++;
    // реплика над врагом
    const said = Phaser.Utils.Array.GetRandom(this.enemy.chatter);
    const bub = this.add.graphics().setDepth(50);
    const bt = this.text(ENEMY_HOME.x - 38, ENEMY_HOME.y - 72, said, { size: 6, color: P.ink, origin: [1, 0.5] }).setDepth(51);
    const bw = bt.displayWidth + 8;
    drawPanel(bub, ENEMY_HOME.x - 34 - bw, ENEMY_HOME.y - 78, bw, 12, P.white, P.white, 1);
    bub.fillStyle(hex(P.white), 1).fillRect(ENEMY_HOME.x - 34, ENEMY_HOME.y - 72, 4, 2);
    Sfx.creak();
    this.boxText.setText('');
    await this.delay(1100);
    bub.destroy();
    bt.destroy();

    // рамка открывается
    this.drawBox();
    this.boxGfx.setVisible(true).setScale(0.2).setAlpha(0);
    this.boxGfx.setPosition(BOX.x + BOX.w / 2, BOX.y + BOX.h / 2);
    this.tweens.add({ targets: this.boxGfx, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    await this.delay(240);
    this.spark.setPosition(BOX.x + BOX.w / 2, BOX.y + BOX.h / 2).setVisible(true).setAlpha(1);
    await this.tut('dodge');
    if (this.turn === 1) this.boxTw.start('Стрелки — уворачиваться. Зажми C или CTRL — Искра медленнее и точнее.');

    const kind: AttackId = this.enemy.attacks[(this.turn - 1) % this.enemy.attacks.length];
    const gentle = !!this.cfg.training && this.turn === 1;
    this.mode = 'dodge';
    this.invuln = 0;
    this.wind = 0;
    const timers = this.startPattern(kind, gentle);
    await this.delay(gentle ? 5000 : 6500);
    this.held.delete('slow');
    timers.forEach((t) => t.remove());
    this.mode = 'busy';
    this.wind = 0;
    this.windTxt.setVisible(false);
    for (const o of this.tele) if (o.active) o.destroy();
    this.tele = [];
    this.spark.setScale(1);
    for (const b of this.bullets) this.tweens.add({ targets: b.img, alpha: 0, duration: 200, onComplete: () => b.img.destroy() });
    this.bullets = [];
    this.spark.setVisible(false);
    this.tweens.add({ targets: this.boxGfx, scale: 0.2, alpha: 0, duration: 180, onComplete: () => this.boxGfx.setVisible(false) });
    await this.delay(220);

    for (const m of this.members) { m.defending = false; if (m.hp > 0) this.pose(m, 'idle'); }
    if (!this.alive().length) await this.lose();
  }

  private drawBox(): void {
    const g = this.boxGfx;
    g.clear();
    const x = -BOX.w / 2, y = -BOX.h / 2;
    g.fillStyle(hex('#000000'), 1).fillRect(x, y, BOX.w, BOX.h);
    g.fillStyle(hex(P.white), 1).fillRect(x - 1, y - 1, BOX.w + 2, 1).fillRect(x - 1, y + BOX.h, BOX.w + 2, 1)
      .fillRect(x - 1, y, 1, BOX.h).fillRect(x + BOX.w, y, 1, BOX.h);
  }

  /**
   * Атаки врагов. Все снаряды появляются ЗА рамкой и влетают в неё — их видно заранее.
   * Прицельные атаки сначала показывают метку (букву, «v»), потом стреляют.
   */
  private startPattern(kind: AttackId, gentle: boolean): Phaser.Time.TimerEvent[] {
    const T: Phaser.Time.TimerEvent[] = [];
    const L = BOX.x, R = BOX.x + BOX.w, TOP = BOX.y, BOT = BOX.y + BOX.h;
    const CX = L + BOX.w / 2, CY = TOP + BOX.h / 2;
    const every = (ms: number, fn: () => void, now = false) => { if (now) fn(); T.push(this.time.addEvent({ delay: ms, loop: true, callback: fn })); };
    const later = (ms: number, fn: () => void) => T.push(this.time.delayedCall(ms, fn));
    const rx = () => Phaser.Math.Between(L + 5, R - 5);
    const ry = () => Phaser.Math.Between(TOP + 6, BOT - 6);
    /** Мигающая метка-предупреждение. */
    const mark = (x: number, y: number, str: string, ms: number, color: string = P.hurt) => {
      const t = this.text(x, y, str, { size: 6, color, origin: [0.5, 0.5], shadow: P.ink }).setDepth(44);
      this.tele.push(t);
      this.tweens.add({ targets: t, alpha: 0.25, duration: 110, yoyo: true, repeat: -1 });
      later(ms, () => t.destroy());
    };

    switch (kind) {
      // ---------- Пугало (тренировка) ----------
      case 'straw':
        every(gentle ? 460 : 320, () => this.spawn('b_straw', rx(), TOP - 14, { vy: gentle ? 42 : Phaser.Math.Between(50, 64), w: 3, h: 7, sway: 1.2 }));
        break;
      case 'seeds':
        every(600, () => this.spawn('b_seed', R + 14, Phaser.Math.Between(TOP + 10, BOT - 10), { vx: -Phaser.Math.Between(50, 68), vy: -Phaser.Math.Between(20, 45), ay: 110, w: 4, h: 5, bounce: true }));
        every(1100, () => this.spawn('b_seed', L - 14, Phaser.Math.Between(TOP + 10, BOT - 20), { vx: Phaser.Math.Between(45, 58), vy: -30, ay: 110, w: 4, h: 5, bounce: true }));
        break;
      case 'hat': {
        let top = true;
        every(1400, () => {
          this.spawn('b_hat', R + 30, top ? TOP + 12 : BOT - 12, { vx: -58, w: 24, h: 6 });
          top = !top;
        }, true);
        every(850, () => this.spawn('b_straw', rx(), TOP - 14, { vy: 40, w: 3, h: 7, sway: 0.8 }));
        break;
      }

      // ---------- Сквозняк: самый мягкий ----------
      case 'puffs': { // столбики облачков плывут слева; две полосы из четырёх всегда свободны
        const lanes = [TOP + 9, TOP + 24, TOP + 39, TOP + 54];
        every(1500, () => {
          const busy = Phaser.Utils.Array.Shuffle([0, 1, 2, 3]).slice(0, 2);
          for (const i of busy) this.spawn('b_puff', L - 24, lanes[i], { vx: 36, w: 7, h: 5 });
        }, true);
        break;
      }
      case 'flakes': // редкие снежинки медленно кружатся сверху
        every(560, () => this.spawn('b_flake', rx(), TOP - 14, { vy: Phaser.Math.Between(22, 28), w: 5, h: 5, sway: 0.9 }));
        break;
      case 'breath': { // сквозняк дует то вправо, то влево — Искру слегка сносит
        let dir = Math.random() < 0.5 ? 1 : -1;
        const turn = () => {
          this.wind = dir * 16;
          this.windTxt.setText(dir > 0 ? 'дует >>' : '<< дует').setVisible(true);
          dir = -dir;
          Sfx.wind();
        };
        every(2200, turn, true);
        every(1000, () => {
          const d = Math.sign(this.wind) || 1;
          this.spawn('b_puff', d > 0 ? L - 24 : R + 24, ry(), { vx: d * 40, w: 7, h: 5 });
        });
        break;
      }

      // ---------- Голубь: чуть сложнее ----------
      case 'crumbs': // крошки летят дугой справа и подпрыгивают
        every(720, () => this.spawn('b_crumb', R + 14, BOT - 4, { vx: -Phaser.Math.Between(38, 58), vy: -Phaser.Math.Between(70, 88), ay: 120, w: 3, h: 3, bounce: true }), true);
        break;
      case 'peck': // над Искрой появляется «v», через миг сверху клюёт голубь
        every(1000, () => {
          const x = Phaser.Math.Clamp(Math.round(this.spark.x), L + 4, R - 4);
          mark(x, TOP - 7, 'v', 650);
          later(650, () => this.spawn('b_beak', x, TOP - 16, { vy: 105, w: 5, h: 7 }));
        }, true);
        break;
      case 'flock': { // стайка клином: остриё впереди, за ним «карман» между крыльями
        const V = [[0, 0], [10, -8], [10, 8], [20, -16], [20, 16]];
        every(1900, () => {
          const y0 = Phaser.Math.Between(TOP + 16, BOT - 16);
          for (const [dx, dy] of V) this.spawn('b_bird', R + 18 + dx, y0 + dy, { vx: -52, w: 7, h: 5 });
        }, true);
        break;
      }

      // ---------- Ржавый флюгер: сложно, но без урона пройти можно ----------
      case 'compass': { // буква стороны света мигает у края — потом оттуда летит стрелка
        const sides = [
          { ch: 'С', mark: (p: number) => [p, TOP - 8], from: (p: number) => [p, TOP - 18], v: [0, 100], rot: Math.PI / 2, w: 3, h: 9 },
          { ch: 'Ю', mark: (p: number) => [p, BOT + 7], from: (p: number) => [p, BOT + 18], v: [0, -100], rot: -Math.PI / 2, w: 3, h: 9 },
          { ch: 'З', mark: (p: number) => [L - 8, p], from: (p: number) => [L - 18, p], v: [100, 0], rot: 0, w: 9, h: 3 },
          { ch: 'В', mark: (p: number) => [R + 8, p], from: (p: number) => [R + 18, p], v: [-100, 0], rot: Math.PI, w: 9, h: 3 },
        ];
        every(780, () => {
          const s = Phaser.Utils.Array.GetRandom(sides);
          const p = s.ch === 'С' || s.ch === 'Ю' ? rx() : ry();
          const [mx, my] = s.mark(p);
          mark(mx, my, s.ch, 700, P.gold);
          later(700, () => {
            const [fx, fy] = s.from(p);
            this.spawn('b_arrow', fx, fy, { vx: s.v[0], vy: s.v[1], w: s.w, h: s.h, rot: s.rot });
            Sfx.peck();
          });
        }, true);
        break;
      }
      case 'spin': { // две ржавые спицы вращаются вокруг центра; середина НЕ безопасна — надо кружить
        const a0 = Math.random() * Math.PI;
        for (const arm of [0, Math.PI])
          for (let r = 3; r <= 45; r += 6) {
            const b = this.spawn('b_rust', CX, CY, { w: 4, h: 4, harmless: 0.9 });
            b.orbit = { cx: CX, cy: CY, r, a: a0 + arm, w: 1.1 };
          }
        later(3200, () => {
          mark(CX, TOP - 8, 'обратно!', 500, P.gold);
          for (const b of this.bullets) if (b.orbit) b.orbit.w = -b.orbit.w;
        });
        break;
      }
      case 'rustfall': { // ржавчина падает столбами; два соседних столбца свободны, свободное место сдвигается
        const cols = 7, cw = BOX.w / cols;
        let safe = Phaser.Math.Between(0, cols - 2);
        every(1400, () => {
          safe = Phaser.Math.Clamp(safe + Phaser.Math.Between(-1, 1), 0, cols - 2);
          for (let i = 0; i < cols; i++) {
            if (i === safe || i === safe + 1) continue;
            const x = L + cw * i + cw / 2;
            mark(x, TOP - 7, 'v', 600, P.rustLight);
            later(600, () => {
              this.spawn('b_rust', x, TOP - 12, { vy: 70, w: 4, h: 4 });
              this.spawn('b_rust', x, TOP - 22, { vy: 70, w: 4, h: 4 });
            });
          }
        }, true);
        break;
      }
    }
    return T;
  }

  private spawn(key: string, x: number, y: number, o: SpawnOpts): Bullet {
    const img = this.add.image(x, y, key).setDepth(42);
    if (o.rot) img.setRotation(o.rot);
    const b: Bullet = {
      img, vx: o.vx ?? 0, vy: o.vy ?? 0, ay: o.ay ?? 0, w: o.w, h: o.h, sway: o.sway ?? 0,
      t: Math.random() * 6, bounces: o.bounce ? 0 : 1, grazed: false, harmless: o.harmless ?? 0,
    };
    if (b.harmless > 0) img.setAlpha(0.35);
    this.bullets.push(b);
    return b;
  }

  private updateDodge(dt: number): void {
    // Искра: C / CTRL — медленно и точно
    const slow = this.held.has('slow');
    let dx = 0, dy = 0;
    if (this.held.has('left')) dx -= 1;
    if (this.held.has('right')) dx += 1;
    if (this.held.has('up')) dy -= 1;
    if (this.held.has('down')) dy += 1;
    const sp = slow ? SPARK_SLOW : SPARK_SPEED;
    const L = BOX.x, R = BOX.x + BOX.w, TOP = BOX.y, BOT = BOX.y + BOX.h;
    const nx = Phaser.Math.Clamp(this.spark.x + (dx * sp + this.wind) * dt, L + 4, R - 4);
    const ny = Phaser.Math.Clamp(this.spark.y + dy * sp * dt, TOP + 4, BOT - 4);
    this.spark.setPosition(nx, ny).setScale(slow ? 0.7 : 1);
    if (this.invuln > 0) {
      this.invuln -= dt * 1000;
      this.spark.setAlpha(Math.floor(this.invuln / 80) % 2 ? 0.3 : 1);
      if (this.invuln <= 0) this.spark.setAlpha(1);
    }
    // снаряды
    for (const b of this.bullets) {
      b.t += dt;
      if (b.harmless > 0) { b.harmless -= dt; if (b.harmless <= 0) b.img.setAlpha(1); }
      const o = b.orbit;
      if (o) {
        o.a += o.w * dt;
        b.img.setPosition(o.cx + Math.cos(o.a) * o.r, o.cy + Math.sin(o.a) * o.r);
      } else {
        b.vy += b.ay * dt;
        b.img.x += (b.vx + (b.sway ? Math.sin(b.t * 4) * 18 * b.sway : 0)) * dt;
        b.img.y += b.vy * dt;
        if (b.ay && b.img.y > BOT - 3 && b.vy > 0 && b.bounces < 1) { b.vy = -Math.abs(b.vy) * 0.65; b.bounces++; }
      }
      const inBox = b.img.x > L - 2 && b.img.x < R + 2 && b.img.y > TOP - 2 && b.img.y < BOT + 2;
      if (o) b.img.setVisible(inBox); // спицы видно только в рамке
      if (b.harmless <= 0 && inBox) {
        const ox = Math.abs(b.img.x - nx), oy = Math.abs(b.img.y - ny);
        if (ox < b.w / 2 + 1 && oy < b.h / 2 + 1) this.hitSpark();
        else if (!b.grazed && ox < b.w / 2 + 6 && oy < b.h / 2 + 6) { b.grazed = true; Sfx.graze(); }
      }
      // улетающие от рамки — убрать сразу (снаряды «на подлёте» не трогаем)
      if (!o) {
        const { x, y } = b.img;
        const away = (x < L - 26 && b.vx <= 0) || (x > R + 26 && b.vx >= 0) || (y > BOT + 6 && b.vy >= 0) || (y < TOP - 40 && b.vy <= 0);
        if (away) b.img.setData('dead', true);
      }
    }
    this.bullets = this.bullets.filter((b) => { if (b.img.getData('dead')) { b.img.destroy(); return false; } return true; });
  }

  private hitSpark(): void {
    if (this.invuln > 0) return;
    this.invuln = 1000;
    const alive = this.alive();
    if (!alive.length) return;
    const t = Phaser.Utils.Array.GetRandom(alive);
    let dmg = Math.max(1, this.enemy.atk + Phaser.Math.Between(0, 2) - t.def);
    if (t.defending) dmg = Math.ceil(dmg / 2);
    t.hp = this.cfg.training ? Math.max(1, t.hp - dmg) : Math.max(0, t.hp - dmg);
    Sfx.hurt();
    this.cameras.main.shake(120, 0.004);
    this.pose(t, 'hurt');
    this.flash(t.spr, P.hurt, 2);
    this.tweens.add({ targets: t.spr, x: t.home.x - 4, duration: 60, yoyo: true });
    this.popNumber(t.spr.x, t.spr.y - 28, String(dmg), P.hurt);
    this.time.delayedCall(400, () => {
      if (t.hp <= 0) { t.spr.stop(); t.spr.setFrame('hurt'); t.spr.setAlpha(0.5); }
      else if (!this.ended) this.pose(t, 'idle');
    });
    this.refreshCards();
  }

  // ---------- концовки боя ----------

  private async spare(m: Member): Promise<void> {
    this.ended = true;
    this.mode = 'busy';
    Music.stop();
    Sfx.spare();
    this.tweens.killTweensOf(this.enemySpr);
    this.enemySpr.setAngle(0).setFrame('happy');
    this.flash(this.enemySpr, P.white, 3);
    this.sparkles(this.enemySpr.x, this.enemySpr.y - 36, 14, P.mercy);
    this.tweens.add({ targets: this.enemySpr, y: ENEMY_HOME.y - 3, duration: 300, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
    await this.say(`${m.name} отпускает ${this.enemy.acc ?? this.enemy.name.toLowerCase()} с миром. Пощажено!`);
    await this.finish('spare');
  }

  private async erase(): Promise<void> {
    this.ended = true;
    this.mode = 'busy';
    Music.stop();
    Sfx.scatter();
    this.tweens.killTweensOf(this.enemySpr);
    this.enemySpr.setFrame('hurt');
    for (let i = 0; i < 26; i++) this.flyDebris(this.enemySpr.x, this.enemySpr.y - 30, 1.4);
    this.enemySpr.setTint(hex(P.fog));
    this.tweens.add({ targets: this.enemySpr, alpha: 0, y: ENEMY_HOME.y + 6, duration: 1400, ease: 'Quad.easeIn' });
    // что остаётся на месте врага (пугало — кучка соломы со шляпой)
    if (this.enemy.remains) {
      const r = this.add.image(ENEMY_HOME.x, ENEMY_HOME.y + 2, this.enemy.remains).setOrigin(0.5, 1).setAlpha(0).setScale(1, 0.4);
      this.tweens.add({ targets: r, alpha: 1, scaleY: 1, delay: 700, duration: 500, ease: 'Back.easeOut' });
    }
    await this.delay(800);
    await this.say(this.enemy.eraseText ?? `${this.enemy.name} рассыпалось соломой. Развеяно.`);
    // Ника становится сильнее (пока нет оружия — так)
    const save = Session.save;
    if (save) {
      const add = growPower(save);
      Storage.save(save);
      await this.say(`Ника стала сильнее: урон +${add}% (всего +${save.power}%).`);
    }
    await this.finish('erase');
  }

  private async lose(): Promise<void> {
    this.ended = true;
    Music.stop();
    Sfx.sad();
    // поражение без штрафа: бой с начала, вещи — как до боя
    this.items.splice(0, this.items.length, ...this.itemsBackup);
    await this.say(this.members.length > 1 ? 'Ника и Тимофей выбились из сил... Попробуем ещё раз.' : 'Ника выбилась из сил... Попробуем ещё раз.');
    this.go('Battle', this.cfg, 600);
  }

  private async finish(result: BattleResult): Promise<void> {
    for (const m of this.alive()) {
      m.defending = false;
      if (m.id === 'nika') this.pose(m, result === 'spare' ? 'cheer' : 'idle');
      else this.pose(m, result === 'spare' ? 'act' : 'idle');
    }
    if (this.cfg.training) {
      // тренировка: съеденное возвращается в рюкзак
      this.items.splice(0, this.items.length, ...this.itemsBackup);
      await this.talk(result === 'spare' ? TUTORIAL.endSpare : TUTORIAL.endErase);
    }
    this.go(this.cfg.returnTo, { ...(this.cfg.returnData ?? {}), result }, 600);
  }

  // ---------- эффекты ----------

  private flash(spr: Phaser.GameObjects.Sprite, color: string, times: number): void {
    let n = 0;
    const tick = () => {
      if (n % 2 === 0) spr.setTint(hex(color)).setTintMode(Phaser.TintModes.FILL);
      else spr.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      n++;
      if (n < times * 2) this.time.delayedCall(60, tick);
    };
    tick();
  }

  private popNumber(x: number, y: number, str: string, color: string): void {
    const t = this.text(x, y, str, { size: 8, color, origin: [0.5, 1], shadow: P.ink }).setDepth(60);
    this.tweens.add({ targets: t, y: y - 10, duration: 260, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 700, duration: 300, onComplete: () => t.destroy() });
  }

  private sparkles(x: number, y: number, n: number, tint: string): void {
    for (let i = 0; i < n; i++) {
      const s = this.add.image(x, y, 'fx_sparkle').setDepth(55).setTint(hex(tint));
      const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 16;
      this.tweens.add({
        targets: s, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r - 6, alpha: 0, scale: 0.4,
        duration: 500 + Math.random() * 300, ease: 'Quad.easeOut', onComplete: () => s.destroy(),
      });
    }
  }

  /** Ошмётки от удара: солома, ржавчина, перья — смотря кто враг. */
  private flyDebris(x: number, y: number, power: number): void {
    const s = this.add.image(x + Phaser.Math.Between(-8, 8), y + Phaser.Math.Between(-10, 10), this.enemy.debris ?? 'b_straw').setDepth(55);
    s.setAngle(Phaser.Math.Between(0, 360));
    this.tweens.add({
      targets: s,
      x: s.x + Phaser.Math.Between(-30, 30) * power,
      y: s.y + Phaser.Math.Between(-10, 30) * power,
      angle: s.angle + Phaser.Math.Between(-180, 180),
      alpha: 0,
      duration: 700 + Math.random() * 500,
      ease: 'Quad.easeOut',
      onComplete: () => s.destroy(),
    });
  }

  // ---------- панель ----------

  private refreshCards(): void {
    const g = this.cardGfx;
    g.clear();
    this.members.forEach((m, i) => {
      const x = 4 + i * 158, y = 119;
      const active = i === this.memberIdx && (this.mode === 'cmd' || this.mode === 'list' || this.mode === 'busy') && this.chooseResolve;
      drawPanel(g, x, y, 154, 14, active ? P.ink2 : P.ink, active ? m.color : P.ink3, 1, false);
      // HP
      const bx = x + 62, bw = 56;
      g.fillStyle(hex(P.redDark), 1).fillRect(bx, y + 5, bw, 4);
      g.fillStyle(hex(m.hp / m.maxHp < 0.3 ? P.hurt : P.hp), 1).fillRect(bx, y + 5, Math.round((bw * m.hp) / m.maxHp), 4);
      g.fillStyle(hex(P.hpDark), 1).fillRect(bx, y + 8, Math.round((bw * m.hp) / m.maxHp), 1);
      const [nameT, hpT] = [this.cardTexts[i * 2], this.cardTexts[i * 2 + 1]];
      nameT.setText(m.name.toUpperCase()).setColor(m.hp > 0 ? m.color : P.pencil);
      hpT.setText(`${m.hp}/${m.maxHp}`);
      if (m.plan) {
        // значок выбранной команды
        g.fillStyle(hex(P.gold), 1).fillRect(x + 54, y + 5, 3, 3);
      }
    });
  }

  private refreshCmds(): void {
    const g = this.cmdGfx;
    g.clear();
    const show = this.mode === 'cmd' || this.mode === 'list';
    this.cmdTexts.forEach((t, i) => {
      const x = 4 + i * 63, y = 134;
      const sel = show && i === this.cmdSel;
      t.setVisible(show);
      if (!show) return;
      const m = this.members[this.memberIdx];
      drawPanel(g, x, y, 60, 13, sel ? P.ink2 : P.ink, sel ? (m?.color ?? P.gold) : P.ink3, 1, false);
      t.setColor(sel ? P.gold : P.paperDark);
      t.setY(sel ? 136 : 137);
    });
  }

  // ---------- ввод ----------

  private onDown(a: Action, e: KeyboardEvent): void {
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right' || a === 'slow') this.held.add(a);
    switch (this.mode) {
      case 'dialog':
        this.dialog.handle(a);
        return;
      case 'text':
        if (a !== 'confirm' || e.repeat) return;
        if (!this.boxTw.done) this.boxTw.skip();
        else this.waitResolve?.();
        return;
      case 'cmd':
        if (a === 'left' || a === 'right') {
          this.cmdSel = (this.cmdSel + (a === 'left' ? -1 : 1) + CMDS.length) % CMDS.length;
          Sfx.move();
          this.refreshCmds();
        } else if (a === 'confirm' && !e.repeat) {
          void this.pickCommand().then(() => { this.refreshCards(); this.refreshCmds(); });
          this.refreshCmds();
        } else if (a === 'cancel') this.prevMember();
        return;
      case 'list': {
        const n = this.listItems.length;
        if (a === 'up' || a === 'down') {
          const next = this.listSel + (a === 'up' ? -2 : 2);
          if (next >= 0 && next < n) { this.listSel = next; Sfx.move(); this.refreshList(); }
        }
        else if (a === 'left' || a === 'right') { if (n > 1) { this.listSel = (this.listSel + (a === 'left' ? -1 : 1) + n) % n; Sfx.move(); this.refreshList(); } }
        else if (a === 'confirm' && !e.repeat) { const pick = this.listPick; const i = this.listSel; this.clearList(); pick?.(i); this.refreshCmds(); }
        else if (a === 'cancel') { Sfx.cancel(); const c = this.listCancel; this.clearList(); c?.(); this.refreshCmds(); }
        return;
      }
      case 'bar':
        if (a === 'confirm' && !e.repeat) this.stopBar();
        return;
      default:
        return;
    }
  }

  update(_t: number, dms: number): void {
    const dt = Math.min(dms, 50) / 1000;
    this.gridT += dt * 6;
    this.drawGrid();
    if (this.mode === 'bar') this.updateBars(dt);
    if (this.mode === 'dodge') this.updateDodge(dt);
  }
}
