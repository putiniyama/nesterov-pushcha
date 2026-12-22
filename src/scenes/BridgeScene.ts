import { loadArt } from '../art/loadArt';
import { arch } from '../data/drawing';
import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { ARCH_STEP, BANK, FIRST_ARCH } from '../art/bridge';
import { P, hex } from '../art/palette';
import { STOPS, opening, ending, restored, resolveBridgeFight } from '../data/bridge';
import { Session, Storage } from '../state/storage';
import { canEnter, hasFlag, setFlag } from '../state/GameState';
import { DialogBox } from '../ui/DialogBox';
import { ChoiceBox } from '../ui/ChoiceBox';
import { Sfx, Music } from '../ui/sfx';
import type { BattleResult } from './BattleScene';

type Arrival = { enemy?: string; result?: BattleResult };

export class BridgeScene extends BaseScene {
  private hero!: Phaser.GameObjects.Sprite;
  private dialog!: DialogBox;
  private choice!: ChoiceBox;
  private hint!: Phaser.GameObjects.Text;
  private train?: Phaser.GameObjects.Image;
  private marker!: Phaser.GameObjects.Text;
  private held = new Set<string>();
  private busy = false;
  private arrival!: Arrival;
  constructor() { super('Bridge'); }
  init(data: Arrival): void { this.arrival = data ?? {}; }
  private flag(key: string): boolean { return hasFlag(Session.save!, 'bridge_' + key); }

  private prepareBridge() {
    if (this.textures.exists('bridge_sketch')) return;
    const party=this.textures.get('companions');
    const unit=party.getSourceImage().width/500;
    party.add('train',0,0,Math.round(310*unit),Math.round(500*unit),Math.round(112*unit));
    const source=this.textures.get('viaduct').getSourceImage() as HTMLImageElement;
    const grey=this.textures.createCanvas('bridge_sketch',source.width,source.height)!;
    const ctx=grey.getContext();
    ctx.drawImage(source,0,0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(source.width*.234,source.height*.248,source.width*.535,source.height*.45);
    ctx.clip();
    ctx.filter='grayscale(1) contrast(.58) brightness(1.5)';
    ctx.drawImage(source,0,0);
    ctx.filter='none';
    ctx.fillStyle='#18294155';
    ctx.rotate(-Math.PI/4);
    for(let x=-source.height;x<source.width;x+=9)ctx.fillRect(x,0,1,source.height*3);
    ctx.restore();
    grey.refresh();
  }

  preload() { loadArt(this, 'companions','viaduct'); }

  create(): void {
    this.prepareBridge();
    this.setup(P.sky1);
    this.ambience('bridge');
    const save = Session.save;
    if (!save) { this.scene.start('Title'); return; }
    if (!canEnter(save, 4)) { this.scene.start('Map'); return; }
    const foe = STOPS.find(f => f.enemy === this.arrival.enemy);
    const result = this.arrival.result;
    if (foe && result) {
      resolveBridgeFight(save, foe.enemy, result);
      Storage.save(save);
    }
    this.busy = false;
    this.train = undefined;
    this.held.clear();
    this.add.image(0, 0, 'bridge_sketch').setOrigin(0).setDisplaySize(320,180);
    STOPS.forEach((f, i) => {
      if (this.flag('span' + i)) this.reveal(i);
      if (this.flag(f.enemy) && f.enemy !== 'rail') return;
      const key=f.enemy==='rail'?'keeper_rail':'boss_'+f.enemy, size=f.enemy==='rail'?40:36;
      this.add.ellipse(f.foeX,BANK-1,21,4,0x081123,.55).setDepth(2);
      const sprite=this.add.sprite(f.foeX,BANK,key,this.flag(f.enemy)?'happy':'idle')
        .setDisplaySize(size,size).setOrigin(.5,1).setDepth(3);
      if(!this.flag(f.enemy))sprite.play(key+'-rest');
    });
    for (let i = 0; i < 10; i++) {
      const glint = this.add.rectangle(144 + i * 7 % 35, 101 + i * 9 % 29, 2 + i % 5, 1, 0xffdfa7, .65).setDepth(2);
      this.tweens.add({ targets: glint, x: glint.x + 5, alpha: 0, duration: 710 + i * 103, yoyo: true, repeat: -1 });
    }
    this.hero = this.add.sprite(foe ? foe.foeX - 23 : 18, BANK, this.heroTexture, 'right0').setOrigin(.5, 1).setDepth(4);
    this.panel(5,4,168,16,P.ink,P.gold,.86);
    this.text(11, 8, '05   /   Токаревка  ·  Мост через Красную', { size: 7, color:P.paper, shadow: P.ink });
    this.add.rectangle(0, 164, 320, 16, hex(P.ink), .93).setOrigin(0);
    this.hint = this.text(160, 172, '', { size: 6, origin: [.5, .5] });
    this.marker = this.text(0, 120, '▼', { size: 8, color: P.gold, origin: [.5, 1], shadow: P.ink }).setDepth(5);
    this.tweens.add({ targets: this.marker, y: 124, yoyo: true, repeat: -1, duration: 550 });
    this.dialog = new DialogBox(this);
    this.choice = new ChoiceBox(this);
    this.game.events.on(Phaser.Core.Events.BLUR, this.release, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.release, this); Music.stop();
    });
    this.onKey((a, e) => {
      if (this.choice.handle(a) || this.dialog.handle(a) || this.busy) return;
      if (a === 'left' || a === 'right') this.held.add(a);
      if (e.repeat) return;
      if (a === 'cancel') this.go('Map');
      if (a === 'confirm') this.interact();
    }, a => this.held.delete(a));
    Music.play('meadow', .65);
    if (foe?.enemy === 'rail' && result) {
      this.finishTrain(result);
      this.talk(ending(result === 'spare'), () => this.go('Map'));
    } else if (!foe && !this.flag('hello')) {
      this.talk(opening(save), () => {
        setFlag(save, 'bridge_hello'); Storage.save(save);
      });
    }
  }

  private finishTrain(result: BattleResult): void {
    if (!this.train) return;
    const spare = result === 'spare';
    if(spare) Sfx.train();
    this.tweens.add({ targets: this.train, x: spare ? 331 : this.train.x, alpha: spare ? 1 : 0,
      delay: 350, duration: spare ? 3300 : 950, ease: 'Quad.easeIn' });
  }

  private release(): void { this.held.clear(); }

  private talk(lines: string[], done?: () => void): void {
    this.release();
    this.busy = true;
    this.hero.stop();
    this.marker.setVisible(false);
    this.hint.setVisible(false);
    this.dialog.show({ name: '' }, lines, () => { this.busy = false; done?.(); });
  }

  private reveal(i: number, animate = false): void {
    const center = FIRST_ARCH + (i + 1) * ARCH_STEP;
    if (i === 2) {
      this.train = this.add.image(90, 26, 'companions','train').setDisplaySize(117,26).setOrigin(0).setDepth(1).setAlpha(.83);
      if (animate) {
        this.train.x = -120;
        Sfx.train();
        this.tweens.add({ targets: this.train, x: 90, duration: 1900, ease: 'Sine.easeOut' });
      }
    }
    const section = this.add.image(0, 0, 'viaduct').setOrigin(0).setDisplaySize(320,180);
    const k=section.width/320;
    section.setCrop(Math.floor((center-ARCH_STEP/2)*k)-1,0,Math.ceil(ARCH_STEP*k)+3,section.height);
    if (animate) {
      section.setAlpha(0);
      this.tweens.add({ targets: section, alpha: 1, duration: 700 });

    }
  }

  private interact(): void {
    const save = Session.save!;
    const i = restored(save), stop = STOPS[i];
    if (!stop || Math.abs(this.hero.x - stop.x) > 14) return;
    this.talk([stop.clue], () => {
      const paper = this.panel(6, 124, 308, 51, P.paper, P.ink, 1).setDepth(108);
      const label = this.text(14, 129, 'ЖЕЛЕЗНАЯ ДОРОГА    /    БИЛЕТ № 0647', { size: 6, color: P.rustDark }).setDepth(109);
      const clue = this.text(14, 140, stop.clue, { size: 7, color: P.ink, wrap: 288 }).setDepth(109);
      this.choice.show(stop.options, pick => {
        paper.destroy(); label.destroy(); clue.destroy();
        if (pick !== stop.answer) { Sfx.deny(); this.talk([stop.retry]); return; }
        this.busy=true;
        this.pencil.start('Токаревка   /   Свод '+(i+1)+' из 3',arch(FIRST_ARCH+(i+1)*ARCH_STEP),()=>{
          setFlag(save,'bridge_span'+i);
          Storage.save(save);
          this.reveal(i,true);
          this.time.delayedCall(i===2?1950:620,()=>this.talk([stop.reveal]));
        },()=>{this.busy=false;},false);
      }, 128, 'Что запомнила Ника?');
    });
  }

  update(_t: number, ms: number): void {
    if (!this.hero || this.leaving || this.busy || this.choice.active || this.dialog.active) return;
    const count = restored(Session.save!), stop = STOPS[count];
    const dx = Number(this.held.has('right')) - Number(this.held.has('left'));
    const next = Phaser.Math.Clamp(this.hero.x + dx * .052 * Math.min(ms, 50), 8, stop?.x ?? 312);
    if (next !== this.hero.x) this.hero.play(dx > 0 ? this.heroTexture+'-walk-right' : this.heroTexture+'-walk-left', true);
    else if (this.hero.anims.isPlaying) { this.hero.stop(); this.hero.setFrame(this.hero.frame.name.startsWith('left') ? 'left0' : 'right0'); }
    this.hero.x = next;
    const foe = STOPS.find(f => !this.flag(f.enemy));
    const sketchNext = stop && (!foe || stop.x < foe.foeX);
    this.marker.setVisible(!!sketchNext).setX(stop?.x ?? 0);
    this.hint.setVisible(true).setText(sketchNext && stop.x - next <= 14
      ? 'Пробел — открыть скетчбук'
      : `← →  По берегу     ·     Арки в цвете  ${count + 2}/5     ·     Esc  Карта`);
    if (foe && Math.abs(next - foe.foeX) < 18) {
      this.busy = true; this.release(); Sfx.alert();
      this.go('Battle', { enemy: foe.enemy, returnTo: 'Bridge', returnData: { enemy: foe.enemy } }, 450);
    }
  }
}
