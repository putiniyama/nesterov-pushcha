import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { BRIDGE_WIDTH, DECK, JOINTS, SPAN } from '../art/bridge';
import { P, hex } from '../art/palette';
import { Session, Storage } from '../state/storage';
import { completeEncounter, completeLocation, hasFlag, setFlag } from '../state/GameState';
import { DialogBox } from '../ui/DialogBox';
import { ChoiceBox } from '../ui/ChoiceBox';
import { Sfx, Music } from '../ui/sfx';
import type { BattleResult } from './BattleScene';

const REPAIRS = [
  { clue: 'Между двумя опорами висит рельс. Под ним видны два горизонтальных следа от балки.', part: 0 },
  { clue: 'Слева и справа торчат по два болта. Между ними на металле остался след крест-накрест.', part: 2 },
  { clue: 'Под настилом уцелели края каменной дуги. Ника ведёт пальцем по изгибу.', part: 1 },
];
const FOES = [{ id: 'nut', x: 222 }, { id: 'horn', x: 388 }, { id: 'rail', x: 598 }];
type Arrival = { enemy?: string; result?: BattleResult };

export class BridgeScene extends BaseScene {
  private hero!: Phaser.GameObjects.Sprite;
  private dialog!: DialogBox;
  private choice!: ChoiceBox;
  private hint!: Phaser.GameObjects.Text;
  private structures!: Phaser.GameObjects.Graphics;
  private held = new Set<string>();
  private busy = false;
  private lastHint = '';
  private arrival!: Arrival;
  constructor() { super('Bridge'); }
  init(data: Arrival): void { this.arrival = data ?? {}; }
  private flag(key: string): boolean { return hasFlag(Session.save!, 'bridge_' + key); }
  private repairs(): number { return JOINTS.filter((_, i) => this.flag('span' + i)).length; }

  create(): void {
    this.setup(P.sky1);
    const save = Session.save;
    if (!save) { this.scene.start('Title'); return; }
    if (save.completed[4]) { this.scene.start('Map'); return; }
    const foe = FOES.find(f => f.id === this.arrival.enemy);
    const result = this.arrival.result;
    let gotTicket = false;
    if (foe && result && !this.flag(foe.id)) {
      setFlag(save, 'bridge_' + foe.id);
      if (foe.id === 'rail') {
        completeLocation(save, 4, result);
        if (save.items.length < 8 && !save.items.includes('ticket')) {
          save.items.push('ticket');
          gotTicket = true;
        }
      } else completeEncounter(save, result);
      Storage.save(save);
    }
    this.busy = false;
    this.lastHint = '';
    this.held.clear();
    this.add.image(0, 0, 'bridge_view').setOrigin(0);
    this.structures = this.add.graphics();
    this.drawSpans();
    for (const f of FOES) {
      if (this.flag(f.id) && !(f.id === 'rail' && result === 'spare')) continue;
      const sprite = this.add.sprite(f.x, DECK, f.id, this.flag(f.id) ? 'happy' : 'idle').setOrigin(0.5, 1);
      this.tweens.add({ targets: sprite, angle: f.id === 'nut' ? 8 : 2, yoyo: true, repeat: -1, duration: 850, ease: 'Sine.easeInOut' });
    }
    this.hero = this.add.sprite(foe ? foe.x - 26 : 20, DECK, 'nika', 'right0').setOrigin(0.5, 1);
    this.cameras.main.setBounds(0, 0, BRIDGE_WIDTH, 180).startFollow(this.hero, true, 0.18, 1);
    this.pinToScreen(this.text(6, 4, '5. Мост через Красную', { size: 7, shadow: P.ink }));
    this.hint = this.pinToScreen(this.text(160, 164, '', { size: 6, origin: [0.5, 0], shadow: P.ink }));
    this.dialog = new DialogBox(this, 124, true);
    this.choice = new ChoiceBox(this, true);
    this.game.events.on(Phaser.Core.Events.BLUR, this.release, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.release, this); Music.stop();
    });
    this.onKey((a, e) => {
      if (this.choice.handle(a) || this.dialog.handle(a) || this.busy) return;
      if (a === 'left' || a === 'right') this.held.add(a);
      if (e.repeat) return;
      if (a === 'cancel') {
        Sfx.cancel();
        Storage.save(save);
        Music.stop();
        this.go('Map');
      }
      if (a === 'confirm') this.interact();
    }, a => this.held.delete(a));
    Music.play('meadow', 0.65);
    if (foe?.id === 'rail' && result) {
      const lines = [result === 'spare' ? 'Рельс отвечает гудком. На вокзальных часах 6:47 сменяется на 6:48. Стрелка вздрагивает и отступает.' : 'Рельс осыпается ржавчиной. На другом берегу часы по-прежнему показывают 6:47.'];
      if (gotTicket) lines.push('У сигнального столба Ника подбирает билет до Краснолесья. Получен Билет.');
      this.talk(lines, () => this.go('Map'));
    } else if (!foe && !this.flag('hello')) {
      this.talk(['Внизу течёт Красная. На мосту уцелели заклёпки, но три пролёта кто-то стёр из рисунка.',
        'Ника достаёт карандаш. По следам на опорах можно понять, какой детали не хватает.'], () => {
        setFlag(save, 'bridge_hello'); Storage.save(save);
      });
    }
  }
  private release(): void { this.held.clear(); }
  private talk(lines: string[], done?: () => void): void {
    this.held.clear(); this.busy = true;
    this.hero.stop(); this.hint.setVisible(false);
    this.dialog.show({ name: '' }, lines, () => { this.busy = false; done?.(); });
  }
  private drawSpans(): void {
    const g = this.structures.clear();
    JOINTS.forEach((x, i) => {
      if (!this.flag('span' + i)) {
        g.fillStyle(hex(P.paperDark), 0.7);
        for (let j = 0; j < SPAN; j += 6) g.fillRect(x + j, DECK - 2, 3, 1);
        return;
      }
      g.fillStyle(hex(P.wood)).fillRect(x, DECK - 2, SPAN, 8);
      g.lineStyle(2, hex(P.metalLight)).lineBetween(x, DECK - 4, x + SPAN, DECK - 4);
      g.lineStyle(3, hex(P.metalDark));
      if (i === 0) g.lineBetween(x, DECK + 10, x + SPAN, DECK + 10);
      if (i === 1) g.lineBetween(x, DECK + 6, x + SPAN, DECK + 19).lineBetween(x, DECK + 19, x + SPAN, DECK + 6);
      if (i === 2) {
        g.beginPath().moveTo(x, DECK + 22);
        for (let k = 1; k <= SPAN; k++) g.lineTo(x + k, DECK + 22 - 15 * Math.sin(Math.PI * k / SPAN));
        g.strokePath();
      }
    });
  }
  private interact(): void {
    const i = this.repairs(), x = this.hero.x;
    if (i < JOINTS.length && Math.abs(x - JOINTS[i]) < 22) {
      this.talk([REPAIRS[i].clue], () => {
        this.choice.show(['Балка', 'Арка', 'Раскосы'], pick => {
          if (pick !== REPAIRS[i].part) { Sfx.deny(); this.talk(['Линии расходятся со следами креплений. Ника стирает набросок.']); return; }
          const save = Session.save!;
          setFlag(save, 'bridge_span' + i); Storage.save(save);
          this.drawSpans(); Sfx.sketch();
        }, 124, 'Что дорисовать?', () => {});
      });
    }
  }
  update(_t: number, ms: number): void {
    if (!this.hero || this.leaving || this.busy || this.choice.active || this.dialog.active) return;
    const count = this.repairs(), limit = count < JOINTS.length ? JOINTS[count] - 3 : BRIDGE_WIDTH - 8;
    const dx = Number(this.held.has('right')) - Number(this.held.has('left'));
    const next = Phaser.Math.Clamp(this.hero.x + dx * 0.065 * Math.min(ms, 50), 8, limit);
    if (next !== this.hero.x) this.hero.play(dx > 0 ? 'nika-walk-right' : 'nika-walk-left', true);
    else if (this.hero.anims.isPlaying) { this.hero.stop(); this.hero.setFrame(this.hero.frame.name.startsWith('left') ? 'left0' : 'right0'); }
    this.hero.x = next;
    const hintText = count < JOINTS.length && limit - next < 18
      ? 'Пробел — осмотреть крепления'
      : `← → идти   ·   Пролёты ${count}/3   ·   Esc — карта`;
    this.hint.setVisible(true);
    if (hintText !== this.lastHint) { this.lastHint = hintText; this.hint.setText(hintText); }
    const foe = FOES.find(f => !this.flag(f.id) && Math.abs(next - f.x) < 23);
    if (foe) {
      this.busy = true; this.held.clear(); Sfx.alert();
      this.go('Battle', { enemy: foe.id, returnTo: 'Bridge', returnData: { enemy: foe.id } }, 450);
    }
  }
}
