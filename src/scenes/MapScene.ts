import { inputHint } from '../ui/touch';
import { loadArt } from '../art/loadArt';
import { chapterStatus, points, routeTarget } from '../data/route';
import { chapterArt } from '../art/storybook';
import { canRepairKeeper, repairKeeper } from '../state/GameState';
import Phaser from 'phaser';
import { BaseScene, Action } from './BaseScene';
import { W } from '../config';
import { P, hex } from '../art/palette';
import { composeMap, MAP_W, MAP_H } from '../art/map';
import { LOCATIONS } from '../data/locations';
import { GUIDE_LINES, GUIDE_NAME, GUIDE_HELLO_AGAIN } from '../data/story';
import { DialogBox } from '../ui/DialogBox';
import { ChoiceBox } from '../ui/ChoiceBox';
import { SlotMenu } from '../ui/SlotMenu';
import { Sfx, Music } from '../ui/sfx';
import { Session, Storage, Slots } from '../state/storage';
import { SaveData, nextGuideEvent, applyGuideEvent, completedCount, isGameFinished, GuideEvent } from '../state/GameState';
import type { Dir } from '../art/characters';

const STORK_DX = 21;
const mint = '#93e6c8';
function standing(i:number) {
  const {x,y} = points[i];
  return i===7 ? {x:x+18,y:y-2} : {x,y:y-9};
}

/** Кадр 6: карта Нестеровского района. Точки открываются по одной. */
export class MapScene extends BaseScene {
  private s!: SaveData;
  private nika!: Phaser.GameObjects.Sprite;
  private stork?: Phaser.GameObjects.Sprite;
  private nodes!: Phaser.GameObjects.Graphics;
  private pulse!: Phaser.GameObjects.Graphics;
  private postcard!: Phaser.GameObjects.Image;
  private chapter!: Phaser.GameObjects.Text;
  private task!: Phaser.GameObjects.Text;
  private album!: Phaser.GameObjects.Text;
  private labels: Phaser.GameObjects.Text[] = [];
  private numbers: Phaser.GameObjects.Text[] = [];
  private nextLabel!: Phaser.GameObjects.Text;
  private action!: Phaser.GameObjects.Text;
  private secondary!: Phaser.GameObjects.Text;
  private secondaryKey!: Phaser.GameObjects.Text;
  private title!: Phaser.GameObjects.Text;
  private status!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private dialog!: DialogBox;
  private menu!: ChoiceBox;
  private slots!: SlotMenu;
  private moving = false;
  private busy = false; // идёт сцена с гидом

  constructor() { super('Map'); }

  preload() {
    const unlocked = Session.save?.unlocked ?? 0;
    const sheets = LOCATIONS.slice(0,unlocked+1).map(l=>chapterArt(l.id)[0]);
    loadArt(this,...new Set(sheets));
  }

  create(): void {
    this.setup(P.ink);
    Music.stop();
    if (!Session.save) { this.scene.start('Title'); return; }
    this.s = Session.save;
    this.moving = false;
    this.busy = false;

    this.drawMap();
    if (isGameFinished(this.s)) {
      this.add.image(160,90,'map');
      const route = this.add.graphics();
      LOCATIONS.forEach(({id,x,y}) => {
        route.fillStyle(hex(P.ink)).fillCircle(x,y,5).fillStyle(hex(mint)).fillCircle(x,y,4);
        this.text(x,y-.5,String(id+1),{size:6,color:P.ink,origin:[.5,.5]});
      });
      this.text(160,6,'Весь район в цвете   ·   '+completedCount(this.s)+' / '+LOCATIONS.length,
        {size:9,color:mint,shadow:P.ink,origin:[.5,0]});
      this.text(160,167,inputHint('Пробел   К финалу','Коснись экрана, чтобы увидеть финал'),{size:7,color:P.gold,shadow:P.ink,origin:[.5,0]});
      Sfx.magic();
      this.tapToAdvance();
      this.onKey((a,e)=>{ if (a==='confirm' && !e.repeat) this.go('Ending'); });
      return;
    }
    this.add.image(89, 11, 'map').setOrigin(0).setDisplaySize(240, 152);
    for (const [y, duration] of [[32, 38000], [119, 51000]]) {
      const fog = this.add.image(0, y, 'fog_light').setOrigin(0).setAlpha(.12);
      this.tweens.add({targets: fog, x: -70, duration, repeat: -1, yoyo: true});
    }
    const frame = this.add.graphics();
    frame.fillStyle(hex(P.ink)).fillRect(0,0,W,18).fillRect(0,18,99,139).fillRect(0,157,W,23);
    frame.fillStyle(hex(P.ink3)).fillRect(0,18,W,.5).fillRect(99,18,.5,139).fillRect(0,157,W,.6).fillRect(8,133,83,.5);
    frame.fillStyle(hex(P.gold)).fillRect(8,5,1.5,8);
    this.text(14,4,'НЕСТЕРОВСКИЙ РАЙОН',{size:8});
    this.text(195,5,inputHint('J   Скетчбук','Записи Ники'),{size:7,color:P.gold,origin:[.5,0]});
    this.button(164,0,62,18,()=>this.go('Journal'));
    this.status = this.text(this.hudRight+4,5,'',{size:7.4,color:mint,origin:[1,0]});
    this.nodes = this.add.graphics();
    this.pulse = this.add.graphics();
    this.tweens.add({targets:this.pulse,alpha:.48,duration:820,repeat:-1,yoyo:true});
    this.labels = [];
    this.numbers = [];
    points.forEach(({x,y,label},i) => {
      this.numbers.push(this.text(x,y-.5,String(i+1),{size:6.8,color:P.ink,origin:[.5,.5]}));
      const dx = [1,1,0,-6,6,-6,1,3,-23][i], dy = [12,12,12,12,10,11,11,12,0][i];
      this.labels.push(this.text(x+dx,y+dy,label,{size:7,shadow:P.ink,origin:[.5,.5]}));
      this.button(x-10,y-9,20,19,() => i === this.s.current ? this.enter() : this.select(i));
    });
    this.nextLabel = this.text(0,0,'ДАЛЬШЕ',{size:6.6,color:P.gold,shadow:P.ink,origin:[.5,.5]});
    this.chapter = this.text(8,25,'',{size:7,color:P.gold});
    frame.fillStyle(hex(P.pencil)).fillRect(8,38,83,47);
    this.postcard = this.add.image(9,39,...chapterArt(this.s.current)).setOrigin(0);
    this.title = this.text(8,90,'',{size:9.3,lineSpacing:0});
    this.task = this.text(8,118,'',{size:7.5});
    this.album = this.text(8,140,'',{size:6.7,color:P.paperDark});
    this.button(8,38,83,47,() => this.go('Album'));
    this.button(8,134,83,20,() => this.go('Album'));
    this.button(8,86,83,45,() => this.s.completed[this.s.current] ? this.go('Revisit') : this.enter());
    this.action = this.shortcut(8,101,'Пробел',true,() => this.enter());
    this.secondary = this.shortcut(111,68,'B',false,() => this.secondaryAction());
    const step = (primary: Action, fallback: Action) => {
      const target = routeTarget(this.s, primary);
      this.select(target !== this.s.current ? target : routeTarget(this.s, fallback));
    };
    this.shortcut(181,80,'←↑↓→',false,() => step('right','down'), () => step('left','up')).setText('Маршрут');
    this.shortcut(264,55,'Esc',false,() => this.openMenu()).setText('Меню');
    this.toast = this.text(210,22,'',{size:7,color:P.white,shadow:P.ink,origin:[.5,0],wrap:202,align:'center'}).setDepth(50);

    const here = standing(this.s.current);
    this.nika = this.add.sprite(here.x,here.y,this.heroTexture,'down0').setOrigin(.5,1).setScale(.91).setDepth(10);
    this.stork = this.s.guide.present
      ? this.add.sprite(here.x+STORK_DX,here.y,'stork','idle').setOrigin(.5,1).setScale(.78).setDepth(9).play('stork-idle')
      : undefined;
    this.dialog = new DialogBox(this);
    this.menu = new ChoiceBox(this);
    this.slots = new SlotMenu(this);
    this.refreshLabels();
    this.onKey((a, e) => this.handle(a, e));
    this.busy = !!nextGuideEvent(this.s);
    if (this.busy) this.time.delayedCall(450, () => this.runGuide());
  }

  private button(x:number, y:number, w:number, h:number, run:()=>void) {
    this.add.zone(x,y,w,h).setOrigin(0).setInteractive({useHandCursor:true}).on('pointerdown',()=>{
      if (!this.leaving && !this.moving && !this.busy && !this.menu.active && !this.slots.active && !this.dialog.active) run();
    });
  }

  private shortcut(x:number,w:number,key:string,primary:boolean,run:()=>void,previous?:()=>void) {
    const keyText = this.text(x+3,168,inputHint(key,previous?'← →':primary?'✓':'›'),{size:7,color:primary?P.ink:P.white,origin:[0,.5]});
    if (key === 'B') this.secondaryKey = keyText;
    const width = keyText.displayWidth + 7;
    this.add.rectangle(x,162,width,13,hex(primary?P.gold:P.ink3)).setOrigin(0);
    this.children.bringToTop(keyText);
    if (previous) {
      this.button(x,158,width/2,22,previous);
      this.button(x+width/2,158,w-width/2,22,run);
    } else this.button(x,158,w,22,run);
    return this.text(x+width+4,168,'',{size:7.4,color:primary?P.gold:P.white,origin:[0,.5]});
  }

  private drawMap(): void {
    const tex = (this.textures.exists('map')
      ? this.textures.get('map')
      : this.textures.createCanvas('map', MAP_W, MAP_H)) as Phaser.Textures.CanvasTexture;
    const color = this.textures.get('map_color').getSourceImage() as HTMLCanvasElement;
    composeMap(tex.getContext(), color, this.s.completed);
    tex.refresh();
  }

  private drawNodes(): void {
    const g = this.nodes.clear();
    this.pulse.clear();
    const {current, unlocked, completed} = this.s;
    const next = points[unlocked];
    this.nextLabel.setVisible(current !== unlocked).setPosition(next.x, next.y-14);
    if (current !== unlocked) this.pulse.fillStyle(hex(P.gold)).fillTriangle(next.x-2,next.y-10,next.x+2,next.y-10,next.x,next.y-7);
    for (let i=1; i<=unlocked; i++) {
      const {x,y} = points[i], a = points[i-1];
      if (i === unlocked) {
        for (let j=1; j<12; j++) g.fillStyle(hex(P.gold)).fillCircle(a.x+(x-a.x)*j/12,a.y+(y-a.y)*j/12,.8);
      } else {
        g.lineStyle(2,hex(P.ink),.7).lineBetween(a.x,a.y,x,y);
        g.lineStyle(.85,hex(mint)).lineBetween(a.x,a.y,x,y);
      }
    }
    points.forEach(({x,y},i) => {
      const tone = i>unlocked ? P.pencil : completed[i] ? mint : P.gold;
      if (i===current) this.pulse.lineStyle(.85,hex(P.gold)).strokeCircle(x,y,8.6);
      g.fillStyle(hex(P.ink)).fillCircle(x,y,6).fillStyle(hex(tone)).fillCircle(x,y,4.8);
      this.numbers[i].setColor(i>unlocked ? P.ink2 : P.ink);
      this.labels[i].setVisible(i<=unlocked).setColor(i===current || i===unlocked ? P.gold : P.white);
    });
  }

  protected get controls(){
    if(!this.s || isGameFinished(this.s))return 'Ending';
    return this.s.completed[this.s.current]?'visited':'Map';
  }

  private refreshLabels(): void {
    const i = this.s.current, done = this.s.completed[i];
    const info = chapterStatus(this.s,i);
    this.chapter.setText('ГЛАВА   0'+(i+1));
    this.title.setText(LOCATIONS[i].name.replace(' ','\n')).setScale(this.title.scaleY);
    if (this.title.displayWidth > 84) this.title.displayWidth = 84;
    this.task.setText(info.objective || info.status).setColor(done?mint:P.gold);
    this.task.setScale(this.task.scaleY);
    if (this.task.displayWidth > 84) this.task.displayWidth = 84;
    this.album.setText(info.album);
    this.action.setText(info.action);
    this.secondaryKey.setText(inputHint(done ? 'R' : 'B','›'));
    this.secondary.setText(done ? 'Вернуться' : 'Альбом');
    this.postcard.setTexture(...chapterArt(i)).setDisplaySize(81,45);
    this.status.setText('В цвете   '+completedCount(this.s)+' / '+LOCATIONS.length);
    this.drawNodes();
  }

  private enter() {
    if (this.s.completed[this.s.current]) { this.go('Album'); return; }
    Sfx.confirm();
    Storage.save(this.s);
    this.go('LocationIntro', {id:this.s.current}, 500);
  }

  private secondaryAction() {
    this.go(this.s.completed[this.s.current] ? 'Revisit' : 'Album');
  }

  private select(i:number) {
    if (i<0 || i>=points.length || i===this.s.current) return;
    if (i>this.s.unlocked) { Sfx.deny(); this.say('Сначала заверши главу '+(this.s.unlocked+1)+'.'); return; }
    this.walkTo(i);
  }

  private say(msg: string): void {
    this.toast.setText(msg).setAlpha(1);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1600, duration: 400 });
  }

  // ---------- ввод и ходьба ----------

  private handle(a: Action, e: KeyboardEvent): void {
    if (e.repeat && (a==='confirm' || a==='cancel')) return;
    if (this.dialog.handle(a)) return;
    if (this.slots.handle(a)) return;
    if (this.menu.active) { if (a === 'cancel') { Sfx.cancel(); this.menu.close(); } else this.menu.handle(a); return; }
    if (this.busy || this.moving) return;
    if(e.code==='KeyB'){this.go('Album');return;}
    if (a === 'cancel') {
      Sfx.confirm();
      this.openMenu();
      return;
    }
    if (e.code==='KeyR' && this.s.completed[this.s.current]) { this.secondaryAction(); return; }
    if (e.code==='KeyJ') { this.go('Journal'); return; }
    if (a==='confirm') { this.enter(); return; }
    this.select(routeTarget(this.s,a));
  }

  private walkTo(destination: number): void {
    const n = this.s.current + Math.sign(destination-this.s.current);
    const from = standing(this.s.current), to = standing(n);
    const dx = to.x - from.x, dy = to.y - from.y;
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    const ms = Math.min(1050,Math.hypot(dx, dy) * (destination===n?10:4));
    this.moving = true;
    this.nika.play(`${this.heroTexture}-walk-${dir}`);
    const steps = this.time.addEvent({ delay: 250, loop: true, callback: () => Sfx.step() });
    this.tweens.add({
      targets: this.nika, x: to.x, y: to.y, duration: ms, ease: 'Linear',
      onComplete: () => {
        steps.remove();
        this.nika.stop();
        this.nika.setFrame(`${dir === 'up' ? 'up' : 'down'}0`);
        this.s.current = n;
        if (n !== destination) { this.walkTo(destination); return; }
        this.moving = false;
        Storage.save(this.s);
        this.refreshLabels();
      },
    });
    if (this.stork) {
      this.stork.setFlipX(dx > 0);
      this.tweens.add({ targets: this.stork, x: to.x + (dx > 0 ? -STORK_DX : STORK_DX), y: to.y, duration: ms, ease: 'Sine.easeInOut', onStart: () => this.stork?.play('stork-walk'), onComplete: () => this.stork?.play('stork-idle') });
    }
  }

  // ---------- меню: сохранения ----------

  private openMenu(): void {
    const options = ['Сохранить', 'Главное меню', 'Скетчбук', 'Альбом'];
    if(canRepairKeeper(this.s)) options.push('Вернуть память');
    options.push('Назад');
    this.menu.show(options, (i) => {
      if (i === 0) {
        this.slots.open('save', (n) => {
          if (!Slots.save(n, this.s)) {
            Sfx.deny();
            this.say('Не удалось сохранить игру в слот ' + n + '. Проверь место в браузере.');
            return;
          }
          Storage.save(this.s);
          Sfx.magic();
          this.say(`Сохранено в слот ${n}`);
        }, () => this.openMenu());
      } else if (i === 1) {
        if (Storage.save(this.s)) this.go('Title');
        else this.menu.show(['Остаться', 'Выйти без сохранения'], pick => {
          if (pick === 1) this.go('Title');
        }, 190, 'Запись не удалась. Выйти без сохранения?');
      } else if(i===2) { this.go('Journal');
      } else if(i===3){ this.go('Album');
      } else if(options[i]==='Вернуть память' && repairKeeper(this.s)) {
        Storage.save(this.s);
        this.refreshLabels(); Sfx.magic();
        this.say('Воспоминание восстановлено.');
      }
    }, 136, 'Меню карты');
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
        this.say(e === 'leave_bad' ? 'Тимофей улетел.' : `Дальше — сама. Пройдено мест: ${completedCount(this.s)}`);
        done();
      },
    });
  }
}
