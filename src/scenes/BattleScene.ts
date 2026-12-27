import { inputHint } from '../ui/touch';
import { trailTextures } from '../art/trailView';
import { ensureSketch, revealSpan } from '../art/bridge';
import { arena, cornerArena, towerLevel } from '../art/arenas';
import { chapters, progress } from '../data/journey';
import { restored } from '../data/bridge';
import { loadArt } from '../art/loadArt';
import { beakTip } from '../art/stork';
import { edge, type Frame } from '../art/spriteInk';
import {mercyGain, Trial, trials, challengeFor, battleStats, crosses, critical, finalAttacks, type Key} from '../data/combat';
import {TrialView} from '../ui/TrialView';
import {difficulty, shield, memorySkills, phaseHints} from '../data/memory';
import { isShadow, shadows } from '../data/shadows';
import { LOCATIONS } from '../data/locations';
import { beginChapter, restartChapter, newGame, newMeta, isBadRoute, setFlag } from '../state/GameState';
import Phaser from 'phaser';
import { BaseScene, Action, drawPanel } from './BaseScene';
import { W } from '../config';
import { P, hex } from '../art/palette';
import { ENEMIES, EnemyInfo, ActInfo, TUTORIAL, MemberId, AttackId, CALL_STORK, battleEraseText } from '../data/battles';
import { ITEMS } from '../data/items';
import { attackCycle } from '../data/attackCycle';
import { HEROES, GUIDE_NAME } from '../data/story';
import { DialogBox, type Speaker } from '../ui/DialogBox';
import { Typewriter } from '../ui/Typewriter';
import { Sfx, Music } from '../ui/sfx';
import { Session, Storage } from '../state/storage';
import { START_ITEMS, hasFlag, growPower } from '../state/GameState';
import { alreadyCounted } from '../state/legacyChapter';

/**
 * Бой в духе Deltarune: двое героев слева, враг справа.
 * Ход: выбрать команды для Ники и Тимофея → они выполняются → ход врага (уворот Искрой в рамке).
 * Бой кончается пощадой (полоска ПОЩАДЫ 100%) или когда у врага кончились HP («развеян»).
 */

export interface BattleData {
  enemy: string;
  /** Тренировка с подсказками Тимофея. Потраченные вещи возвращаются. */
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

type Mode = 'busy' | 'dialog' | 'text' | 'cmd' | 'list' | 'bar' | 'dodge' | 'trial';

interface Plan { cmd: Cmd; act?: ActInfo; item?: string; itemTarget?: number; spent?: boolean; slot?: number }

interface Member {
  id: MemberId;
  name: string;
  color: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  tex: string;
  spr: Phaser.GameObjects.Sprite;
  defending: boolean;
  plan?: Plan;
  recover?: Phaser.Time.TimerEvent;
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
  /** Ускорение по X (конверты-бумеранги). */
  ax: number;
  /** Сколько секунд живёт (потом тает); age — сколько уже прожил. */
  life?: number;
  age: number;
  /** Падает и остаётся лежать на дне рамки (буквы опечатки складываются в слово). */
  land?: boolean;
  /** Плывёт за Искрой с этой скоростью. */
  home?: number;
}

interface SpawnOpts { vx?: number; vy?: number; ay?: number; ax?: number; w: number; h: number; sway?: number; harmless?: number; rot?: number; bounce?: boolean; life?: number; land?: boolean; home?: number }

const BOX = { x: 118, y: 40, w: 84, h: 62 };
/** Полоска удара: бегунок едет справа налево; жёлтая рамка — крит. */
const ZONE_X = 40;
/** Скорость Искры: обычная и с зажатой C / CTRL. */
const SPARK_SPEED = 72;
const SPARK_SLOW = 30;
const ENEMY_HOME = { x: 240, y: 112 };
const TEXT_Y = 149;

export class BattleScene extends BaseScene {
  private cfg!: BattleData;
  private enemy!: EnemyInfo;
  private enemyHp = 0;
  private get striking(): boolean {
    return this.members.some(m => m.plan?.cmd === 'fight');
  }
  private mercy = 0;
  private foeGauge!: Phaser.GameObjects.Graphics;
  private magic = 0;
  private intent!: Phaser.GameObjects.Text;
  private intentBar!: Phaser.GameObjects.Rectangle;
  private foeLabel!: Phaser.GameObjects.Text;
  private faceTimer?: Phaser.Time.TimerEvent;
  private enemySpr!: Phaser.GameObjects.Sprite;
  private members: Member[] = [];
  private mode: Mode = 'busy';
  private dialog!: DialogBox;
  private boxText!: Phaser.GameObjects.Text;
  private advanceHint!: Phaser.GameObjects.Text;
  private boxTw!: Typewriter;
  private waitResolve?: () => void;
  private beatInput?: () => void;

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
  private attackDeck: AttackId[] = [];
  private lastAttack?: AttackId;
  private ended = false;
  private items: string[] = [];
  private itemsBackup: string[] = [];
  /** Особые вещи, использованные в бою: после боя возвращаются в рюкзак. */
  private keptUsed: string[] = [];
  /** «Пробежаться рядом» выбрано — следующий ход врага будет пробежкой. */
  private runAlong?: ActInfo;
  /** Сколько раз задели Искру за текущий ход врага. */
  private turnHits = 0;
  /** Сложность врага: множители скорости снарядов и частоты атак (растут от локации к локации). */
  private pace = difficulty(0,false);
  private stats=battleStats(0,false);
  private guardian=false;
  private trial?:Trial;
  private trialView?:TrialView;
  private trialResolve?:()=>void;
  private protectedByAlbum = false;
  private skills=memorySkills();
  private focus=0;
  private focusBar?:Phaser.GameObjects.Rectangle;
  private rescued=false;
  private spd = 1;
  private rate = 1;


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

  preload() {
    if(this.chapterId===4) loadArt(this,'viaduct');
    if(this.chapterId>=5) loadArt(this,'wilds');
  }

  create(): void {
    this.setup('#0d0b14');
    this.enemy = ENEMIES[this.cfg.enemy];
    this.enemyHp = this.enemy.hp;
    const state = Session.save;
    const id = this.chapterId;
    if (state) beginChapter(state,id);
    const guardian = isShadow(this.enemy.id);
    this.guardian=guardian;
    this.stats=battleStats(id,guardian);
    this.trial=undefined;
    this.trialView=undefined;
    this.trialResolve=undefined;
    this.tele=[];
    this.pace = difficulty(id,guardian,state?.completed.filter(c=>c==='spare').length);
    this.spd = this.pace.speed;
    this.rate = this.pace.rate;
    this.skills=memorySkills(state??undefined);
    this.rescued=false;
    this.focusBar=undefined;
    this.protectedByAlbum = !!state && shield(state,id);
    this.mercy = state && hasFlag(state,'gift_case') ? 10 : 0;
    if (this.enemy.id === 'surveyor' && state && isBadRoute(state) && !hasFlag(state,'locked_eraser')) {
      setFlag(state,'locked_eraser');
      Storage.save(state);
    }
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
    this.attackDeck = [];
    this.lastAttack = undefined;
    this.ended = false;
    this.invuln = 0;
    this.waitResolve = undefined;
    this.beatInput = undefined;
    this.chooseResolve = undefined;

    const save = Session.save;
    this.items = save ? save.items : [...START_ITEMS];
    this.itemsBackup = [...this.items];
    this.keptUsed = [];
    this.runAlong = undefined;
    this.turnHits = 0;

    this.drawBackground();
    const art='boss_'+this.enemy.id;
    this.faceTimer=undefined;
    // герои: Тимофей в бою, только пока он рядом (после ухода гида Ника дерётся одна)
    const nika = HEROES.find(h=>h.id===save?.heroId) ?? HEROES[0];
    this.magic = this.cfg.training ? 0 : nika.stats.mag;
    this.members.push(this.makeMember('nika', nika.name, P.coat, nika.stats.hp, nika.stats.atk, nika.stats.def, nika.id+'b', { x: 98, y: 104 }));
    this.members[0].hp = Math.min(save?.hp ?? nika.stats.hp,nika.stats.hp);
    if (this.cfg.training || !save || save.guide.present) {
      this.members.push(this.makeMember('stork', 'Тимофей', P.beak, 70, 6, 3, id<2?'mistStorkb':'storkb', { x: 40, y: 115 }));
    }

    const width=['deer','stallion','wolf','catfish','rail'].includes(this.enemy.id)?54:38;
    this.enemySpr=this.add.sprite(ENEMY_HOME.x,ENEMY_HOME.y,art,'idle').setOrigin(.5,1).setDepth(9);
    this.groundShadow(this.enemySpr, width, () => ENEMY_HOME.y, 7);
    this.enemyPose('idle');

    this.foeGauge=this.add.graphics().setDepth(22);
    this.foeLabel=this.text(9,5,'',{size:6.6,color:P.paper,shadow:P.ink}).setDepth(23);
    this.intentBar=this.add.rectangle(this.hudRight+5,3,1,21,0x091423,.92).setOrigin(1,0).setDepth(22);
    this.intent=this.text(this.hudRight,5,'',{size:6.4,color:P.paper,align:'right',origin:[1,0],lineSpacing:1}).setDepth(23);
    this.drawFoeGauge();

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
    CMDS.forEach((_,i)=>{
      this.add.zone(4+i*63,134,60,13).setOrigin(0).setDepth(32)
        .setInteractive({useHandCursor:true}).on('pointerdown',()=>{
          if (this.leaving || this.mode!=='cmd') return;
          this.cmdSel = i;
          this.onDown('confirm',{repeat:false});
        });
    });
    this.add.zone(4,TEXT_Y,W-8,29).setOrigin(0).setDepth(30).setInteractive()
      .on('pointerdown',()=>{
        if (!this.leaving && (this.mode==='text' || this.mode==='bar' || this.beatInput)) {
          this.onDown('confirm',{repeat:false});
        }
      });
    this.panel(4, TEXT_Y, W - 8, 29, P.ink, P.paper, 1).setDepth(30);
    this.boxText = this.text(12, TEXT_Y + 5, '', { size: 7, wrap: W - 28, lineSpacing: 1 }).setDepth(31);
    this.boxTw = new Typewriter(this, this.boxText, 1, true);
    this.advanceHint = this.text(W - 8, TEXT_Y - 9, inputHint('Пробел / Enter  ›','Дальше  ›'), {
      size: 6, color: P.gold, origin: [1, 0],
    }).setDepth(31).setVisible(false);

    // рамка уворота
    this.boxGfx = this.add.graphics().setDepth(40).setVisible(false);
    this.spark = this.add.image(0, 0, 'spark').setDepth(43).setVisible(false);
    this.windTxt = this.text(BOX.x + BOX.w / 2, BOX.y - 3, '', { size: 6, color: P.fogLight, origin: [0.5, 1] }).setDepth(44).setVisible(false);
    this.wind = 0;

    this.dialog = new DialogBox(this, 122);
    this.refreshCards();
    this.refreshCmds();

    this.onKey((a, e) => {
      if(this.editorChoice){
        if(!e.repeat)this.editorChoice(a,e.code);
        return;
      }
      this.onDown(a,e);
    }, (a) => this.held.delete(a));
    this.game.events.on(Phaser.Core.Events.BLUR, this.clearHeld, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.clearHeld, this);
      Music.stop();
    });

    Music.play(this.enemy.music ?? 'battle');
    this.editorChoice=undefined;
    if(Session.editor)this.editorMenu();
    else void this.run();
  }

  private editorChoice?: (a:Action,code:string)=>void;

  // Пока открыт выбор исхода, обычный цикл боя ещё не запущен.
  private editorMenu(){
    const panel=this.add.container(0,0).setDepth(60);
    panel.add(this.add.rectangle(160,149,320,62,hex(P.ink)));
    panel.add(this.text(160,128,'РЕДАКТОР    /    '+this.enemy.name+'    ·    '+this.enemy.hp+' ОЗ',
      {size:7,color:P.paper,origin:[.5,.5]}));
    let selected=0;
    const choose=(i:number)=>{
      if(!this.editorChoice||this.leaving)return;
      this.editorChoice=undefined;
      panel.destroy();
      if(i===0){void this.run();return;}
      this.ended=true;
      const result=i===1?'spare':'erase';
      if(result==='spare'){
        this.mercy=100;
        this.enemyPose('happy');
        Sfx.spare();
      }else{
        this.enemyHp=0;
        if(!this.cfg.training && Session.save && !alreadyCounted(Session.save,this.enemy.id))growPower(Session.save);
        this.enemyPose('hurt');
        Sfx.scatter();
      }
      this.drawFoeGauge();
      this.keepHealth();
      this.go(this.cfg.returnTo,{...this.cfg.returnData,result},380);
    };
    const buttons=['Обычный бой','Пощадить','Развеять'].map((label,i)=>{
      const x=58+i*102;
      const bg=this.add.rectangle(x,149,97,21,hex(P.ink3)).setInteractive({useHandCursor:true})
        .on('pointerdown',()=>choose(i));
      panel.add([bg,this.text(x,149,label,{size:8,origin:[.5,.5]})]);
      return bg;
    });
    panel.add(this.text(160,169,inputHint('1   Бой      2   Пощада      3   Развеять      Esc   Редактор','Коснись кнопки для выбора исхода'),
      {size:6,color:P.paperDark,origin:[.5,.5]}));
    const highlight=()=>buttons.forEach((b,i)=>b.setStrokeStyle(1,hex(i===selected?P.gold:P.ink3)));
    highlight();
    this.editorChoice=(a,code)=>{
      if(a==='cancel'){this.go('Editor',{});return;}
      if(/^Digit[123]$/.test(code)){choose(Number(code.at(-1))-1);return;}
      if(a==='confirm'){choose(selected);return;}
      if(a==='left'||a==='right'){
        selected=(selected+(a==='left'?2:1))%3;
        highlight();
      }
    };
  }

  private clearHeld(): void { this.held.clear(); }

  private makeMember(id: MemberId, name: string, color: string, hp: number, atk: number, def: number, tex: string, home: { x: number; y: number }): Member {
    const spr=this.add.sprite(home.x,home.y,tex,'idle').setOrigin(.5,1).setDepth(home.y/10).play(tex+'-rest');
    this.groundShadow(spr, id==='nika'?28:22, () => home.y, 7);
    return { id, name, color, hp, maxHp: hp, atk, def, tex, spr, defending: false };
  }

  protected get controls(){
    if(this.editorChoice)return 'editorBattle';
    if(this.beatInput)return 'rhythm';
    if(this.mode==='text')return 'dialog';
    if(this.mode==='cmd' && !this.memberIdx)return 'firstCmd';
    if(this.mode==='trial' && this.trial && ['wind','stamp','jump'].includes(this.trial.kind))return this.trial.kind;
    return this.mode;
  }

  private get chapterId(){
    if(this.cfg.training)return 0;
    const scene=['Opushka','Tower','Polyana','Ponds','Bridge'].indexOf(this.cfg.returnTo);
    if(scene>=0)return scene;
    const id=this.cfg.returnData?.id;
    return typeof id==='number' && id>=5 && id<=8?id:Session.save?.current??0;
  }

  private drawBackground(): void {
    const id=this.chapterId;
    // Берём те же текстуры, что и на прогулке. Нижние 20 пикселей
    // под ногами бойцов должны приходиться на берег, пол или настил.
    const state=Session.save;
    if(id===0){
      arena(this,'garden');
      this.add.image(176,84,'garden_rail').setOrigin(0,1).setDisplaySize(144,12).setDepth(1);
      for(const [x,y] of [[174,100],[194,102],[282,102],[302,100]])this.sceneryProp(x,y,'garden_pumpkin').setDepth(3);
      this.add.image(136,117,'garden_rail').setOrigin(0,1).setDisplaySize(184,13).setDepth(12);
    }else if(id===1){
      const {x,y}=this.cfg.returnData??{};
      const level=typeof x==='number' && typeof y==='number'
        ? towerLevel(x,y) : this.enemy.id==='vane'?'gallery':'stairs';
      arena(this,level);
    }else if(id===2 || id===3){
      const {x,y}=this.cfg.returnData??{};
      cornerArena(this,id,typeof x==='number'?x:0,typeof y==='number'?y:0);
    }else if(id===4){
      ensureSketch(this.textures);
      const frame=(o:Phaser.GameObjects.Image)=>o.setPosition(0,-19).setOrigin(0).setDisplaySize(320,141);
      frame(this.add.image(0,0,'bridge_sketch'));
      for(let i=0;i<(state?restored(state):0);i++)frame(revealSpan(this,i));
    }else{
      const {ground,fog}=trailTextures(this.textures,id);
      const solved=state?progress(state,id):0;
      // На высоте подзорная труба должна быть видна между бойцами.
      const view=id===8 ? [-190,-55,510,298] as const : [0,-13,320,198] as const;
      const [x,y,w,h]=view;
      this.add.image(x,y,ground).setOrigin(0).setDisplaySize(w,h);
      this.add.image(x,y,fog).setOrigin(0).setDisplaySize(w,h)
        .setAlpha(.75*(1-solved/chapters[id-5].count));
    }
    this.add.rectangle(160,59,320,118,0x091528,.27);
    this.add.rectangle(160,149,320,62,0x0b1423);
    for(let i=0;i<22;i++){
      const mote=this.add.rectangle((i*71)%320,35+i*37%81,1,1,i%3?0xffdc92:0xffffff,.74);
      this.tweens.add({targets:mote,x:mote.x+8,y:mote.y-15,alpha:0,duration:1400+i*119,yoyo:true,repeat:-1});
    }
  }

  private async run(): Promise<void> {
    await this.delay(600);
    const { id } = this.enemy;
    if (isShadow(id)) {
      await this.talk([shadows[id].request], {
        name: LOCATIONS[this.chapterId].keeper, portrait: 'keeper_'+id, frame: 'idle',
      });
    }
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

  private talk(lines: string[], speaker: Speaker = { name: GUIDE_NAME, portrait: 'portrait_stork', pitch: 0.75 }): Promise<void> {
    return new Promise((res) => {
      const prev = this.mode;
      this.mode = 'dialog';
      this.boxTw.destroy();
      this.boxText.setText('');
      this.advanceHint.setVisible(false);
      // Во время диалога команды недоступны. Оставляем обоих героев и шкалу пощады на виду.
      const cover=this.add.rectangle(0,118,W,62,hex(P.ink)).setOrigin(0).setDepth(99);
      this.dialog.show(speaker, lines, () => {
        cover.destroy();
        this.mode = prev;
        res();
      });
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
      this.boxTw.start(str, () => this.advanceHint.setVisible(true));
      this.waitResolve = () => {
        this.advanceHint.setVisible(false);
        this.waitResolve = undefined;
        this.mode = 'busy';
        res();
      };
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
    if (m.plan?.item) this.items.splice(m.plan.slot??this.items.length,0,m.plan.item); // вернуть отложенную вещь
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
        if(m.id==='nika' && save?.heroId==='musician') acts.push({
          name:'Сыграть мелодию',who:'nika',mercy:40,repeatMercy:25,rhythm:true,lines:['Карандаш попадает в такт. Противник прислушивается.'],
        });
        if (m.id === 'nika' && !this.cfg.training && save && !save.guide.present && save.guide.gone === 'farewell') acts.push(CALL_STORK);
        if(!acts.length){back();this.boxTw.start('У Тимофея здесь нет особого действия. Выбери другую команду.');return;}
        this.openList(this.enemyRows(), () => {
          this.openList(acts.map((a) => ({ label: a.name, desc: this.actionHint(a) })),
            (i) => this.plan({ cmd: 'act', act: acts[i] }), back);
        }, back);
        break;
      }
      case 'item': {
        this.mode = 'busy';
        await this.tut('item');
        if (!this.items.length) { Sfx.deny(); this.mode = 'cmd'; this.boxTw.start('Рюкзак пуст.'); return; }
        const list = this.items.map(id => ({
          label: ITEMS[id].name,
          desc: this.striking && ITEMS[id].mercy ? 'При ударе пощада не растёт' : ITEMS[id].desc,
        }));
        this.openList(list, (i) => {
          const id = this.items[i];
          if (id === 'ticket') {
            if (this.cfg.training || this.guardian || this.enemy.id==='scarecrow') {
              back(); this.boxTw.start('Билет действует только в бою с Блёклым.');
            } else {
              this.items.splice(i, 1);
              for (const member of this.members) if (member.plan?.item) this.items.push(member.plan.item);
              this.items.push(...this.keptUsed);
              this.keepHealth();
              if (Session.save) Storage.save(Session.save);
              this.ended = true; this.mode = 'busy';
              this.go('Map');
            }
            return;
          }
          if (ITEMS[id].mercy) {
            this.items.splice(i, 1);
            this.plan({ cmd: 'item', item: id, slot:i, itemTarget: this.memberIdx });
            return;
          }
          this.openList(this.members.map((t) => ({ label: t.name, color: t.color, desc: `HP ${t.hp}/${t.maxHp}` })), (ti) => {
            this.items.splice(i, 1); // откладываем, чтобы второй не взял ту же вещь
            this.plan({ cmd: 'item', item: id, slot:i, itemTarget: ti });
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

  private actionHint(a:ActInfo): string {
    if (a.check) return 'Узнать о враге';
    if (this.striking && a.mercy) return 'При ударе пощада не растёт';
    if (a.run) return 'Беги рядом с жеребёнком';
    const again = this.actsUsed.has(a.name);
    if (a.callStork) return again ? 'Уже прилетал' : 'Лечение +'+a.callStork+'   Пощада +'+a.mercy+'%';
    const gain = mercyGain(a,again,this.magic);
    const prefix = a.rhythm ? 'В такт' : again ? 'Повтор' : 'Пощада';
    return prefix+' +'+gain+'%'+(gain>a.mercy ? ' (магия +'+(gain-a.mercy)+')' : '');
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
      const col = i % 2, row = Math.floor(i % 6 / 2);
      const entry = this.text(16 + col * 100, TEXT_Y + 4 + row * 8, it.label, { size: 7, color: it.color ?? P.white }).setDepth(31);
      entry.setInteractive({useHandCursor:true}).on('pointerdown',()=>{
        if (this.leaving || this.mode!=='list' || !entry.visible) return;
        this.listSel=i;
        this.onDown('confirm',{repeat:false});
      }).on('pointerover',()=>{
        if (this.mode!=='list' || !entry.visible) return;
        this.listSel=i;
        this.refreshList();
      });
      return entry;
    });
    this.listDesc = this.text(W - 12, TEXT_Y + 6, '', { size: 5, color: P.fogLight, origin: [1, 0], align: 'right', wrap: 100 }).setDepth(31);
    this.listObjs = [...this.listTexts, this.listDesc];
    this.mode = 'list';
    this.refreshList();
  }

  private refreshList(): void {
    this.listTexts.forEach((t, i) => {
      const it = this.listItems[i];
      t.setVisible(Math.floor(i/6)===Math.floor(this.listSel/6));
      t.setText(`${i === this.listSel ? '>' : ' '} ${it.label}`);
      t.setColor(i === this.listSel && !it.color ? P.gold : it.color ?? P.paperDark);
    });
    const pages=Math.ceil(this.listItems.length/6);
    const page=pages>1?'←  '+(1+Math.floor(this.listSel/6))+' / '+pages+'  →\n':'';
    this.listDesc?.setText(page+(this.listItems[this.listSel]?.desc??''));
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
        if (this.ended || this.enemyHp<=0) break;
        await this.attack(b.m, b.mult, b.crit);
      }
      this.clearBars();
    }
    if (this.ended) return;
    if (this.enemyHp <= 0) {
      if(await this.surviveFinalWaves())await this.erase();
      return;
    }
    if (this.cfg.training && this.enemyHp < this.enemy.hp * 0.5 && this.mercy < 100) await this.tut('lowHp');
  }

  private pose(m: Member, p: Frame): void {
    m.recover?.remove();
    m.recover=undefined;
    const spr=m.spr;
    const state=p==='idle'&&m.defending?'defend':p;
    if(state==='idle')spr.play(m.tex+'-rest',true);
    else if(state==='act'&&m.id==='nika')spr.play(m.tex+'-write');
    else spr.stop().setFrame(state);
    if(state==='act'||state==='spare'||state==='cheer'){
      this.sparkles(spr.x+9,spr.y-26,6,state==='spare'?P.mercy:P.gold);
    }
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
        if (a.rhythm && !await this.catchBeat()) {
          await this.say('Ритм сбился. Можно попробовать ещё раз.');
        } else if (a.check) {
          await this.say(this.enemy.check.replace(/АТК \d+, ЗАЩ \d+/,'АТК '+(this.enemy.atk+this.stats.damage)+', ЗАЩ '+this.enemy.def));
        } else if (a.callStork) {
          await this.callStork(m, a);
        } else if (a.run) {
          // пощада — после пробежки, по тому, как Ника справилась
          this.actsUsed.add(a.name);
          this.runAlong = a;
          await this.sayAll(a.lines);
        } else {
          const again = this.actsUsed.has(a.name);
          this.actsUsed.add(a.name);
          const gain = mercyGain(a,again,this.magic);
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
        p.spent=true;
        const it = ITEMS[p.item!];
        const t = this.members[p.itemTarget!];
        this.pose(m, 'item');
        const icon = this.add.image(m.spr.x + (m.id === 'nika' ? 12 : 26), m.spr.y - (m.id==='nika'?47:58), `item_${it.icon}`).setDepth(50);
        this.tweens.add({ targets: icon, y: icon.y - 8, duration: 300, ease: 'Quad.easeOut' });
        await this.delay(450);
        icon.destroy();
        if (it.keep) this.keptUsed.push(it.id);
        const who = t === m ? '' : ` и отдаёт ${t.id === 'stork' ? 'Тимофею' : 'Нике'}`;
        if (it.mercy) {
          Sfx.act();
          this.enemyFace('happy', 1400);
          this.addMercy(it.mercy);
          await this.say(this.striking ? 'Из-за удара марка не прибавила пощады.' : `${m.name} приклеивает марку. Пощада +${it.mercy}%.`);
        } else if (it.def) {
          t.def += it.def;
          Sfx.defend();
          this.sparkles(t.spr.x, t.spr.y - 12, 6, P.metalLight);
          this.popNumber(t.spr.x, t.spr.y - 26, `+${it.def} ЗАЩ`, P.metalLight);
          await this.say(`${m.name} достаёт: ${it.name}${who}. +${it.def} ЗАЩ до конца боя.`);
        } else {
          const before = t.hp;
          t.hp = Math.min(t.maxHp, t.hp + it.heal);
          if(before===0 && t.hp>0){t.spr.setAlpha(1);this.pose(t,'idle');}
          Sfx.heal();
          this.sparkles(t.spr.x, t.spr.y - 12, 6, P.hp);
          this.popNumber(t.spr.x, t.spr.y - 26, `+${t.hp - before}`, P.hp);
          this.refreshCards();
          await this.say(`${m.name} достаёт: ${it.name}${who}. +${t.hp - before} HP.`);
        }
        this.pose(m, 'idle');
        break;
      }
      case 'spare': {
        this.pose(m, 'spare');
        if (this.mercy >= 100) {
          if(await this.surviveFinalWaves())await this.spare(m.hp>0?m:this.alive()[0]);
          return;
        }
        Sfx.deny();
        await this.say(`${m.name} ${m.id === 'nika' ? 'протягивает руку' : 'кланяется'}... ${this.enemy.notReady ?? `Ответа пока нет.`}`);
        this.pose(m, 'idle');
        await this.tut('spareEarly');
        break;
      }
      default:
        break;
    }
  }

  /** Тимофей прилетает на зов: пролетает над полем боя, лечит Нику. Раз за бой. */
  private async callStork(m: Member, a: ActInfo): Promise<void> {
    if (this.actsUsed.has(a.name)) { await this.sayAll(a.repeatLines ?? []); return; }
    this.actsUsed.add(a.name);
    const bird = this.add.sprite(-20, 24, 'stork', 'fly1').setDepth(60).play('stork-fly').setFlipX(true);
    this.tweens.add({ targets: bird, x: W + 30, y: 14, duration: 1800, ease: 'Sine.easeInOut', onComplete: () => bird.destroy() });
    Sfx.magic();
    await this.say(a.lines[0] ?? '');
    const heal = a.callStork ?? 0;
    const before = m.hp;
    m.hp = Math.min(m.maxHp, m.hp + heal);
    Sfx.heal();
    this.sparkles(m.spr.x, m.spr.y - 12, 8, P.white);
    this.popNumber(m.spr.x, m.spr.y - 26, `+${m.hp - before}`, P.hp);
    this.refreshCards();
    if (a.mercy) { this.enemyFace('happy', 1400); this.addMercy(a.mercy); }
    await this.sayAll(a.lines.slice(1));
  }

  private addMercy(n: number): void {
    if (this.striking) return;
    n=Math.min(100-this.mercy,n);
    if(n<=0)return;
    this.mercy += n;
    this.drawFoeGauge();
    Sfx.mercy();
    this.popNumber(this.enemySpr.x, this.enemySpr.y - 60, `+${n}%`, P.mercy);
    if (this.mercy >= 100) {
      this.enemySpr.setTint(hex(P.mercy)).setTintMode(Phaser.TintModes.MULTIPLY);
      this.time.delayedCall(500, () => this.enemySpr.clearTint());
    }
  }

  private enemyPose(frame:Frame){
    this.faceTimer?.remove();
    this.faceTimer=undefined;
    if(frame==='idle')this.enemySpr.play(this.enemySpr.texture.key+'-rest',true);
    else this.enemySpr.stop().setFrame(frame);
  }

  private enemyFace(frame:Frame,ms:number){
    this.enemyPose(frame);
    this.faceTimer=this.time.delayedCall(ms,()=>{
      if(!this.ended)this.enemyPose('idle');
    });
  }

  private async catchBeat(): Promise<boolean> {
    await this.say(inputHint('Послушай три удара. Нажми ПРОБЕЛ на четвёртый.','Послушай три удара. Нажми «В такт» на четвёртый.'));
    this.mode = 'busy';
    const beat = 520-this.chapterId*12;
    const start = this.time.now;
    const pulse = (i: number) => {
      Sfx.step();
      this.boxText.setText(['●  ·  ·  ·', '·  ●  ·  ·', '·  ·  ●  ·', '·  ·  ·  ●'][i]);
    };
    pulse(0);
    for (let i = 1; i < 4; i++) this.time.delayedCall(i * beat, () => pulse(i));
    let hit = false;
    this.beatInput = () => {
      hit = Math.abs(this.time.now - start - beat * 3) <= 210-this.chapterId*9;
      this.beatInput = undefined;
    };
    await this.delay(beat * 3 + 240);
    this.beatInput = undefined;
    return hit;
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
      g.fillStyle(hex(P.goldDark), 0.5).fillRect(ZONE_X, y, this.stats.window, 9);
      g.fillStyle(hex(P.gold), 1).fillRect(ZONE_X, y - 1, this.stats.window, 1).fillRect(ZONE_X, y + 9, this.stats.window, 1).fillRect(ZONE_X, y - 1, 1, 11).fillRect(ZONE_X + this.stats.window - 1, y - 1, 1, 11);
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
      b.x -= this.stats.barSpeed * dt;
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
    const zoneR = ZONE_X + this.stats.window - 1;
    b.crit = critical(b.x,this.stats.window);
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
    const pencil=m.id==='nika';
    this.pose(m,'step');
    await this.delay(80);
    this.pose(m,'ready');
    await this.delay(pencil?160:130);
    this.pose(m,'swing');
    await this.delay(90);
    this.pose(m,'strike');
    if(pencil)Sfx.slash();
    else Sfx.peck();
    const tx=this.enemySpr.x-7,ty=this.enemySpr.y-(this.guardian||this.enemy.id==='scarecrow'?33:23);
    const sx=m.spr.x+(pencil?32:beakTip.x-edge/2),sy=m.spr.y+(pencil?-33:beakTip.y-edge);
    this.stroke(sx,sy,tx,ty,pencil?0xffae35:0x68e8fc,pencil?16:-28);
    await this.delay(185);
    this.impact(tx,ty,crit);
    // Ника крепнет с каждым развеянным врагом (пока нет оружия — так)
    const bonus = m.id === 'nika' ? 1 + (Session.save?.power ?? 0) / 100 : 1;
    const dmg = Math.max(1, Math.round((m.atk * 2.2 + Phaser.Math.Between(0, 3)) * mult * bonus) - this.enemy.def);
    this.enemyHp = Math.max(0, this.enemyHp - dmg);
    this.drawFoeGauge();
    Sfx.hit();
    this.enemyFace('hurt', 500);
    this.flash(this.enemySpr, P.white, 1);
    this.popNumber(this.enemySpr.x, this.enemySpr.y - 50, crit ? `${dmg}!` : String(dmg), crit ? P.gold : P.hurt);
    if (crit) this.popNumber(this.enemySpr.x, this.enemySpr.y - 62, 'КРИТ', P.gold);
    for (let i = 0; i < (crit ? 7 : 4); i++) this.flyDebris(this.enemySpr.x, this.enemySpr.y - 34, crit ? 0.9 : 0.6);
    await this.delay(75);
    this.pose(m,'recover');
    await this.delay(235);
    this.pose(m,'idle');
  }

  // Росчерк на той же сетке, что и спрайт. Вместе с боем останавливается на паузе.
  private stroke(x:number,y:number,tx:number,ty:number,color:number,bend:number){
    // Низкий след крыла проходит за сапогами Ники.
    const g=this.add.graphics().setDepth(bend<0?9.5:41);
    for(let i=0;i<=12;i++)this.time.delayedCall(i*15,()=>{
      g.clear();
      const head=i*10;
      for(let j=Math.max(0,head-41);j<=head;j++){
        const t=j/120,dx=Math.round(x+t*(tx-x)),dy=Math.round(y+t*(ty-y)-bend*4*t*(1-t));
        const w=head-j;
        g.fillStyle(color,w>25?.5:1).fillRect(dx,dy-1,2,w<15?4:2);
        if(w<26)g.fillStyle(0xfffbe1).fillRect(dx,dy,2,1);
        if(bend<0&&w>5&&w<28&&w%5===0){
          g.fillStyle(0xa1f5ff).fillRect(dx-2,dy-4,3,2).fillRect(dx-2,dy+3,3,2);
        }
        if(j%13===0)g.fillStyle(color).fillRect(dx,dy+4+(j%5),2,1);
        if(!w)g.fillStyle(0xfffbea).fillRect(dx,dy-3,1,7).fillRect(dx-3,dy,7,1);
      }
    });
    this.time.delayedCall(195,()=>g.destroy());
  }

  private impact(x:number,y:number,crit:boolean){
    const g=this.add.graphics().setDepth(39);
    for(let i=0;i<6;i++)this.time.delayedCall(i*32,()=>{
      g.clear();
      for(let j=0;j<8;j++){
        const angle=j*Math.PI/4-.35;
        const reach=(j%2?14:9)+(crit?6:0);
        for(let d=3*i;d<reach+i*2;d++){
          const w=d<reach/2?3:2;
          g.fillStyle(d<reach*.65?0xfffdf4:crit?0xffb639:0xffde84,1-i*.13)
            .fillRect(Math.round(x+d*Math.cos(angle)),Math.round(y+d*Math.sin(angle)),w,w);
        }
      }
    });
    this.time.delayedCall(195,()=>g.destroy());
  }

  // ---------- ход врага: уворот ----------

  private async surviveFinalWaves(){
    const remaining=this.stats.minimum-this.turn;
    if(remaining>0){
      await this.say(remaining===1?'Последняя волна! Выдержи её, и бой закончится.':'Осталось выдержать ещё '+remaining+' волны. После них бой закончится.');
      while(this.turn<this.stats.minimum && !this.ended)await this.enemyTurn();
    }
    return !this.ended;
  }

  private async enemyTurn(): Promise<void> {
    this.turn++;
    this.mode='busy';
    this.refreshCmds();
    this.clearList();
    // Реплика над врагом. Позиция рассчитывается от реальных границ спрайта:
    // у боссов разная высота, поэтому фиксированный ENEMY_HOME.y давал «плавающее» облако.
    this.drawFoeGauge();
    const run=this.runAlong;
    this.runAlong=undefined;
    const variant=this.cfg.training?undefined:challengeFor(this.enemy.id,this.turn);
    const hint=this.turn>=2?phaseHints[this.enemy.id]:undefined;
    const said = this.enemy.id === 'surveyor' && this.turn<=3
      ? ['I. Линейка','II. Ластик','III. Карта'][Math.min(2,this.turn-1)]
      : variant?trials[variant][0]:hint?'Смотри за метками!':Phaser.Utils.Array.GetRandom(this.enemy.chatter);
    this.boxTw.destroy();
    const { bub, bt } = this.enemyBubble(said);
    Sfx.creak();
    this.boxText.setText(variant?inputHint(trials[variant][1],variant==='jump'?'Нажми «Прыжок» перед изгородью.':
      variant==='stamp'?'Нажми «Печать», когда круги совпадут.':trials[variant][1]):this.turn===1 && !this.cfg.training
      ? 'Не стой на месте. Уходи из красного круга, пока он сужается.':'');
    await this.delay(variant?1380:680);
    this.enemyPose('ready');
    await this.delay(420);
    bub.destroy();
    bt.destroy();

    this.enemyPose('cast');
    this.stroke(this.enemySpr.x-15,this.enemySpr.y-29,BOX.x+BOX.w/2,BOX.y+BOX.h/2,0xff7459,12);
    // рамка открывается
    this.drawBox();
    this.boxGfx.setVisible(true).setScale(0.2).setAlpha(0);
    this.boxGfx.setPosition(BOX.x + BOX.w / 2, BOX.y + BOX.h / 2);
    this.tweens.add({ targets: this.boxGfx, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    await this.delay(240);
    this.enemyFace('recover',260);
    this.spark.setPosition(BOX.x + BOX.w / 2, BOX.y + BOX.h / 2).setVisible(true).setAlpha(1);
    await this.tut('dodge');
    this.invuln=0;
    this.wind=0;
    this.turnHits=0;
    const mandatory=this.guardian && this.turn<=this.stats.minimum;
    let failed='';
    if(variant){
      this.trial=new Trial(variant,this.chapterId,this.guardian);
      this.trialView=new TrialView(this,this.trial,BOX.x,BOX.y,mandatory);
      this.mode='trial';
      this.trialView.draw(this.spark);
      await new Promise<void>(done=>{this.trialResolve=done;});
      if(this.ended)return;
      if(mandatory && !this.trial.passed){
        failed='Верно '+this.trial.correct+' из '+this.trial.count+'. Нужно хотя бы '+this.trial.required+'. Повтори испытание, чтобы завершить бой.';
      }
      this.trialView.destroy();
      this.trialView=undefined;
      this.trial=undefined;
      this.trialResolve=undefined;
    }else{
      this.focus=this.skills.focus;
      if(this.focus){
        this.focusBar=this.add.rectangle(BOX.x,BOX.y+BOX.h+7,BOX.w,1.5,0x74e5fa).setOrigin(0).setDepth(46);
      }
      if(hint)this.boxText.setText(this.enemy.id==='surveyor' && this.turn===2?'Ластик осыпается. Ищи промежуток между крошками.':hint);
      else if(this.turn===1)this.boxText.setText(this.focus
        ? inputHint('Зажми C — снаряды замедлятся, пока горит голубая полоса.','Удерживай «Точно», чтобы замедлить снаряды, пока горит голубая полоса.')+(this.skills.recover?' Без ран — +3 здоровья.':'')
        : inputHint('Стрелки — уворот. C — точный шаг. После тренировки за ход без ран и ударов +5% пощады.','Уклоняйся джойстиком. Для точного шага удерживай «Точно».'));
      if(run)this.boxText.setText('Беги рядом! Проскакивай в просветы изгороди за жеребёнком.');
      const kind=run?'gallop':this.nextAttack();
      this.mode='dodge';
      const timers=this.startPattern(kind,!!this.cfg.training && this.turn===1);
      const meter=this.add.rectangle(BOX.x,BOX.y+BOX.h+4,BOX.w,1.5,hex(P.gold)).setOrigin(0,0).setDepth(46);
      this.tweens.add({targets:meter,scaleX:0,duration:this.pace.duration});
      await this.delay(this.pace.duration);
      timers.forEach(t=>t.remove());
      if(this.ended)return;
      meter.destroy();
      this.focusBar?.destroy();
      this.focusBar=undefined;
    }
    if(!this.cfg.training && !this.turnHits){
      const nika=this.members[0];
      if(this.skills.recover && nika.hp>0 && nika.hp<nika.maxHp){
        const heal=Math.min(nika.maxHp-nika.hp,this.skills.recover);
        nika.hp+=heal;
        this.popNumber(nika.spr.x,nika.spr.y-36,'+'+heal,P.hp);
        this.refreshCards();
      }
      this.popNumber(160,38,'Без ран',P.gold);
      this.addMercy(5);
    }
    this.mode = 'busy';
    this.wind = 0;
    this.windTxt.setVisible(false);
    for (const o of this.tele) if (o.active) { this.tweens.killTweensOf(o); o.destroy(); }
    this.tele = [];
    this.spark.setScale(1);
    for (const b of this.bullets) this.tweens.add({ targets: b.img, alpha: 0, duration: 200, onComplete: () => b.img.destroy() });
    this.bullets = [];
    this.spark.setVisible(false);
    this.tweens.add({ targets: this.boxGfx, scale: 0.2, alpha: 0, duration: 180, onComplete: () => this.boxGfx.setVisible(false) });
    await this.delay(220);

    for (const m of this.members) { m.defending = false; if (m.hp > 0) this.pose(m, 'idle'); }
    if (!this.alive().length) { await this.lose(); return; }
    if(failed){
      this.turn--;
      this.drawFoeGauge();
      await this.say(failed);
      return;
    }
    if (run) {
      // пробежка: задели не больше раза — полная пощада, иначе поменьше
      const good = this.turnHits <= 1;
      this.enemyFace('happy', 1400);
      this.addMercy(good ? run.mercy : run.repeatMercy);
      await this.sayAll((good ? run.runGood : run.runBad) ?? []);
    }
  }

  /** Универсальное облако: держится над головой любого врага и не выходит за экран. */
  private enemyBubble(said: string): { bub: Phaser.GameObjects.Graphics; bt: Phaser.GameObjects.Text } {
    const speaker = this.enemySpr;
    const bounds = speaker.getBounds();
    const [u, v] = this.enemy.voice ?? [0.5, 0.3];
    const mouth = speaker.getWorldTransformMatrix().transformPoint(
      ((speaker.flipX ? 1 - u : u) - speaker.originX) * speaker.width,
      (v - speaker.originY) * speaker.height,
    );
    const pad = 4;
    const bt = this.text(0, 0, said, {
      size: 6,
      color: P.ink,
      wrap: 96,
      lineSpacing: 0,
    }).setDepth(51);
    const bw = Math.min(112, Math.max(42, bt.displayWidth + pad * 2));
    const bh = Math.max(12, bt.displayHeight + pad * 2);
    const left = bounds.left > W - bounds.right;
    const x = Phaser.Math.Clamp(left ? bounds.left - 7 - bw : bounds.right + 7, 4, W - bw - 4);
    const y = Phaser.Math.Clamp(mouth.y - bh / 2, 4, 116 - bh);
    bt.setPosition(x + (bw - bt.displayWidth) / 2, y + pad);
    const bub = this.add.graphics().setDepth(50);
    drawPanel(bub, x, y, bw, bh, P.white, P.white, 1);
    const edge = left ? x + bw - 1 : x + 1;
    const tailY = Phaser.Math.Clamp(mouth.y, y + 4, y + bh - 4);
    bub.fillStyle(hex(P.white)).fillTriangle(edge, tailY - 3, edge, tailY + 3,
      left ? bounds.left : bounds.right, mouth.y);
    return { bub, bt };
  }

  private drawBox(): void {
    const g = this.boxGfx;
    g.clear();
    const x = -BOX.w / 2, y = -BOX.h / 2;
    g.fillStyle(hex(P.ink), 1).fillRect(x, y, BOX.w, BOX.h);
    g.fillStyle(hex(P.moon), 1).fillRect(x - 1, y - 1, BOX.w + 2, 1).fillRect(x - 1, y + BOX.h, BOX.w + 2, 1)
      .fillRect(x - 1, y, 1, BOX.h).fillRect(x + BOX.w, y, 1, BOX.h);
  }

  private nextAttack(): AttackId {
    const attacks = this.enemy.attacks;
    if(this.enemy.id==='surveyor'){
      const i=this.turn<=2?this.turn-1:this.turn-2;
      return finalAttacks[i%finalAttacks.length];
    }
    if (this.cfg.training) return attacks[(this.turn - 1) % attacks.length];
    if (!this.attackDeck.length) {
      this.attackDeck = attackCycle(attacks, this.lastAttack, Phaser.Utils.Array.Shuffle);
    }
    this.lastAttack = this.attackDeck.shift()!;
    return this.lastAttack;
  }

  /**
   * Атаки врагов. Все снаряды появляются ЗА рамкой и влетают в неё — их видно заранее.
   * Прицельные атаки сначала показывают метку (букву, «v»), потом стреляют.
   */
  private startPattern(kind: AttackId, gentle: boolean): Phaser.Time.TimerEvent[] {
    const T: Phaser.Time.TimerEvent[] = [];
    const L = BOX.x, R = BOX.x + BOX.w, TOP = BOX.y, BOT = BOX.y + BOX.h;
    const CX = L + BOX.w / 2, CY = TOP + BOX.h / 2;
    const every = (ms: number, fn: () => void, now = false) => { if (now) fn(); T.push(this.time.addEvent({ delay: ms / this.rate, loop: true, callback: fn })); };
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

    // Туман замечает остановившуюся Искру. Круг остаётся на старой позиции.
    if(!this.cfg.training && kind!=='gallop'){
      let anchorX=CX,anchorY=CY,rest=0;
      every(210,()=>{
        if(Math.hypot(this.spark.x-anchorX,this.spark.y-anchorY)>6){
          anchorX=this.spark.x;anchorY=this.spark.y;rest=0;
          return;
        }
        if(++rest<6)return;
        rest=-6;
        const x=this.spark.x,y=this.spark.y,ms=this.pace.warning;
        const warning=this.add.graphics().setPosition(x,y).setDepth(41);
        warning.lineStyle(1,hex(P.hurt)).strokeCircle(0,0,6);
        this.tele.push(warning);
        this.tweens.add({targets:warning,scale:{from:2,to:1},duration:ms});
        later(ms,()=>{
          warning.destroy();
          this.spawn('b_puff',x,y,{w:9,h:9,life:.26}).img.setTint(hex(P.hurt)).setDisplaySize(11,10);
        });
      });
    }
    // На второй фазе босс добавляет собственный приём с предупреждением.
    if(phaseHints[this.enemy.id] && this.turn>=2 && kind!=='gallop'){
      const warn=this.pace.warning;
      const special=()=>{
        const x=this.spark.x, y=this.spark.y;
        const left=this.turn%2===0;
        const side=left?L:R, dir=left?1:-1;
        switch(this.enemy.id){
          case 'vane':
            mark(side,CY,left?'>>>':'<<<',warn,P.gold);
            later(warn,()=>{this.wind=dir*24;Sfx.wind();});
            later(warn+1100,()=>{this.wind=0;});
            break;
          case 'stallion':
          case 'case':{
            const fall=this.enemy.id==='case';
            for(const col of [x-15,x,x+15].filter(v=>v>L+2 && v<R-2)){
              mark(col,fall?TOP:BOT,fall?'v':'^',warn,P.gold);
              later(warn,()=>this.spawn(fall?'b_rust':'b_hoof',col,fall?TOP-6:BOT+6,{vy:fall?52:-57,w:5,h:5}));
            }
            break;
          }
          case 'letter':
            mark(side,y,left?'>':'<',warn,P.gold);
            later(warn,()=>this.spawn('b_envelope',side-dir*6,y,{vx:dir*112,ax:-dir*103,w:8,h:6}));
            break;
          case 'rail':{
            const gap=Phaser.Math.Clamp(Math.floor((y-TOP)/15),0,3);
            for(let j=0;j<4;j++)if(j!==gap){
              const row=TOP+8+15*j;
              mark(L,row,'>',warn,P.gold);
              later(warn,()=>this.spawn('b_sleeper',L-6,row,{vx:55,w:4,h:11}));
            }
            break;
          }
          case 'deer':
            for(const d of [-1,1]){
              const edge=d===1?L:R;
              mark(edge,y,d===1?'>':'<',warn,P.gold);
              later(warn,()=>this.spawn('b_herd',edge-d*8,y,{vx:d*61,w:9,h:6}));
            }
            break;
          case 'catfish':
            mark(x,BOT,'^',warn,P.gold);
            for(const vx of [-18,0,18])later(warn,()=>this.spawn('b_puff',x,BOT+6,{vx,vy:-42,w:6,h:5,sway:.7}));
            break;
          case 'surveyor':
            if(this.turn===2)break;
            mark(x,TOP,'v',warn,P.gold);
            mark(side,y,left?'>':'<',warn,P.gold);
            later(warn,()=>{
              this.spawn('b_strikev',x,TOP-6,{vy:60,w:2,h:6});
              this.spawn('b_strike',side-dir*6,y,{vx:dir*60,w:6,h:2});
            });
        }
      };
      later(1500,special);
      if(this.turn>=3 && this.chapterId>=5)later(3900,special);
    }
    // Поздние противники простреливают отмеченную строку дважды за ход.
    if (!phaseHints[this.enemy.id] && !this.cfg.training && this.enemy.ground !== 'bridge' && (this.enemy.tier ?? 0) >= 2 && this.turn >= 3 && kind !== 'gallop') {
      const crossShot = (fromLeft: boolean) => {
        const y = Math.round(this.spark.y);
        const edge = fromLeft ? L : R;
        mark(edge, y, fromLeft ? '>' : '<', this.pace.warning, P.white);
        const lane = this.add.graphics().setDepth(41).fillStyle(hex(P.fogLight), 0.55);
        for (let x = L + 3; x < R - 2; x += 6) lane.fillRect(x, y, 2, 1);
        this.tele.push(lane);
        later(this.pace.warning, () => {
          lane.destroy();
          const garden = this.enemy.ground === 'garden';
          this.spawn(garden ? 'b_strike' : 'b_straw', edge + (fromLeft ? -8 : 8), y,
            { vx: fromLeft ? 65 : -65, w: garden ? 6 : 3, h: garden ? 2 : 7 });
        });
      };
      later(1500, () => crossShot(true));
      later(4000, () => crossShot(false));
    }
    switch (kind) {
      case 'rollingNut':
        every(920, () => {
          const right = Math.random() < 0.5;
          this.spawn('b_nut', right ? R + 5 : L - 5, TOP + 10, { vx: right ? -43 : 43, vy: 12, ay: 90, bounce: true, w: 6, h: 6 });
        }, true);
        break;
      case 'hornWave':
        every(1350, () => {
          const y = ry(), x = R + 9;
          mark(R, y, '♪', 500, P.fogLight);
          later(500, () => {
            for (let i = -3; i <= 3; i++) {
              const a = i * 0.18;
              this.spawn('b_puff', x, y, { vx: -51 * Math.cos(a), vy: 51 * Math.sin(a), w: 5, h: 4 });
            }
          });
        }, true);
        break;
      case 'sleepers':{
        let gap=Phaser.Math.Between(0,3);
        every(1150, () => {
          gap=(gap+Phaser.Math.Between(1,3))%4;
          for (let lane = 0; lane < 4; lane++) if (lane !== gap) {
            this.spawn('b_sleeper', R + 8, TOP + 8 + lane * 15, { vx: -47, w: 4, h: 12 });
          }
        }, true);
        break;
      }
      case 'wheelSparks':
        every(780, () => {
          const x = rx(); mark(x, BOT - 2, '^', 400, P.gold);
          later(400, () => {
            for (const vx of [-23, 0, 23]) this.spawn('fx_sparkle', x, BOT + 3, { vx, vy: -80, ay: 89, w: 3, h: 3 });
          });
        }, true);
        break;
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

      // ---------- Вихреклюв: сложно, но без урона пройти можно ----------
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
            b.orbit = { cx: CX, cy: CY, r, a: a0 + arm, w: 1.1 * this.spd };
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

      // ---------- Овод-клякса: мелкие и быстрые ----------
      case 'buzz': // капли вылетают из-за любого края и летят туда, где Искра сейчас
        every(520, () => {
          const side = Phaser.Math.Between(0, 3);
          const [x, y] = side === 0 ? [rx(), TOP - 12] : side === 1 ? [rx(), BOT + 12] : side === 2 ? [L - 12, ry()] : [R + 12, ry()];
          const dx = this.spark.x - x, dy = this.spark.y - y, d = Math.hypot(dx, dy) || 1;
          this.spawn('b_blot', x, y, { vx: (dx / d) * 78, vy: (dy / d) * 78, w: 4, h: 4 });
        }, true);
        break;
      case 'drip': // чернила капают сверху и отскакивают от дна
        every(420, () => this.spawn('b_drop', rx(), TOP - 10, { vy: 30, ay: 90, w: 3, h: 5, bounce: true }), true);
        break;

      // ---------- Пустое седло ----------
      case 'reins': { // повод натянут поперёк и опускается; в нём — одна прореха
        every(1500, () => {
          const gap = Phaser.Math.Between(L + 4, R - 24);
          for (let x = L + 3; x < R; x += 6) if (x + 3 < gap || x - 3 > gap + 20) this.spawn('b_rein', x, TOP - 8, { vy: 34, w: 6, h: 2 });
        }, true);
        break;
      }
      case 'stirrups': // стремена падают, раскачиваясь
        every(640, () => this.spawn('b_stirrup', rx(), TOP - 12, { vy: 38, w: 6, h: 7, sway: 1.6 }), true);
        break;

      // ---------- Ночной ловчий ----------
      case 'stomp': { // топот: волна копыт снизу, два соседних столбца свободны
        const cols = 7, cw = BOX.w / cols;
        let safe = Phaser.Math.Between(0, cols - 2);
        every(1500, () => {
          safe = Phaser.Math.Clamp(safe + Phaser.Math.Between(-2, 2), 0, cols - 2);
          for (let i = 0; i < cols; i++) {
            if (i === safe || i === safe + 1) continue;
            const x = L + cw * i + cw / 2;
            mark(x, BOT + 7, '^', 600, P.fogLight);
            later(600, () => {
              this.spawn('b_hoof', x, BOT + 10, { vy: -62, w: 5, h: 5 });
              this.spawn('b_hoof', x, BOT + 22, { vy: -62, w: 5, h: 5 });
            });
          }
          later(600, () => Sfx.hit());
        }, true);
        break;
      }
      case 'leap': { // жеребец перепрыгивает рамку по дуге — то справа, то слева
        let fromRight = true;
        every(1700, () => {
          const right = fromRight;
          const dir = right ? -1 : 1;
          const y0 = Phaser.Math.Between(BOT - 14, BOT - 4);
          const vy = -Phaser.Math.Between(62, 92);
          mark(fromRight ? R + 8 : L - 8, y0, '!', 550, P.gold);
          later(550, () => {
            const b = this.spawn('b_leap', right ? R + 18 : L - 18, y0, { vx: dir * 64, vy, ay: 110, w: 14, h: 8 });
            b.img.setFlipX(!right);
            Sfx.whoosh();
          });
          fromRight = !fromRight;
        }, true);
        break;
      }
      case 'herd': { // табун несётся по дорожкам; две из пяти свободны
        const lanes = [0, 1, 2, 3, 4].map((i) => TOP + 7 + i * 12);
        every(1300, () => {
          const free = Phaser.Utils.Array.Shuffle([0, 1, 2, 3, 4]).slice(0, 2);
          lanes.forEach((y, i) => {
            if (free.includes(i)) return;
            mark(R - 2, y, '‹', 400, P.fogLight);
            later(400, () => {
              this.spawn('b_herd', R + 8, y - 2, { vx: -76, w: 9, h: 6 });
              this.spawn('b_herd', R + 21, y + 2, { vx: -76, w: 9, h: 6 });
            });
          });
        }, true);
        break;
      }
      case 'gallop': { // «Пробежаться рядом»: изгородь с просветом, жеребёнок показывает, куда прыгать
        const colt = this.add.image(L + 10, CY, 'b_colt').setDepth(43);
        this.tele.push(colt);
        this.tweens.add({ targets: colt, scaleY: 0.85, duration: 120, yoyo: true, repeat: -1 });
        let gy = CY;
        every(1250, () => {
          gy = Phaser.Math.Clamp(gy + Phaser.Math.Between(-22, 22), TOP + 12, BOT - 12);
          const y = gy;
          for (let fy = TOP + 3; fy < BOT; fy += 6) if (Math.abs(fy - y) > 11) this.spawn('b_fence', R + 8, fy, { vx: -55, w: 4, h: 6 });
          // жеребёнок встаёт к просвету, когда изгородь подходит к нему
          later(1000, () => { if (colt.active) this.tweens.add({ targets: colt, y, duration: 380, ease: 'Sine.easeInOut' }); });
          Sfx.step();
        }, true);
        break;
      }

      // ---------- Опечатка: буквы падают и остаются лежать на дне ----------
      case 'letters': {
        const abc = 'АБВГДЕЖЗИКЛМНОПРСТУФЫЭЮЯ';
        every(520, () => {
          const ch = abc[Phaser.Math.Between(0, abc.length - 1)];
          this.spawnText(ch, rx(), TOP - 10, { vy: 42, ay: 30, w: 5, h: 6, land: true }, P.paper);
        }, true);
        break;
      }
      case 'misprint': { // слово летит столбиком, в нём не хватает буквы — туда и проскакивать
        const word = 'ОПЕЧАТКА';
        let fromRight = true;
        every(1400, () => {
          const miss = Phaser.Math.Between(1, word.length - 2);
          const step = (BOX.h - 6) / word.length;
          const x = fromRight ? R + 10 : L - 10;
          for (let i = 0; i < word.length; i++) {
            if (i === miss || i === miss + 1) continue; // дырка в две буквы
            this.spawnText(word[i], x, TOP + 4 + i * step + step / 2, { vx: fromRight ? -58 : 58, w: 5, h: step - 1 }, P.hurt);
          }
          fromRight = !fromRight;
        }, true);
        break;
      }

      // ---------- Тихая строка ----------
      case 'drift': // буквы шёпота всплывают снизу и качаются
        every(380, () => this.spawnText(Phaser.Utils.Array.GetRandom(['т', 'с', 'ш', 'х', '.']), rx(), BOT + 10, { vy: -30, w: 4, h: 5, sway: 1.4 }, P.fogLight), true);
        break;
      case 'ellipsis': // многоточия ползут за Искрой и через пару секунд тают
        every(1500, () => {
          const corner = Phaser.Math.Between(0, 3);
          const x = corner % 2 ? R - 6 : L + 6, y = corner < 2 ? TOP + 6 : BOT - 6;
          this.spawnText('...', x, y, { w: 9, h: 3, home: 30, life: 3.4, harmless: 0.6 }, P.paper);
        }, true);
        every(700, () => this.spawnText('.', rx(), TOP - 10, { vy: 34, w: 2, h: 2 }, P.fogLight));
        break;

      // ---------- Чернильная пасть ----------
      case 'envelopes': { // конверты-бумеранги: влетают, разворачиваются и улетают обратно
        let fromRight = true;
        every(820, () => {
          const y = ry();
          const d = fromRight ? -1 : 1;
          this.spawn('b_envelope', fromRight ? R + 12 : L - 12, y, { vx: d * 118, ax: -d * 100, w: 8, h: 6 });
          fromRight = !fromRight;
        }, true);
        break;
      }
      case 'strike': { // строка перечёркивает рамку: сначала бледная (предупреждение), потом бьёт и уплывает
        every(1200, () => {
          if (Math.random() < 0.5) {
            const y = ry();
            for (let x = L + 3; x < R; x += 6) this.spawn('b_strike', x, y, { vy: 22, w: 6, h: 2, harmless: 0.75 });
          } else {
            const x = rx();
            const vx = x < CX ? 20 : -20;
            for (let y = TOP + 3; y < BOT; y += 6) this.spawn('b_strikev', x, y, { vx, w: 2, h: 6, harmless: 0.75 });
          }
          Sfx.slash();
        }, true);
        break;
      }
      case 'stamps': { // почтовый штемпель: метка над Искрой — и печать опускается
        every(900, () => {
          const x = Phaser.Math.Clamp(Math.round(this.spark.x), L + 8, R - 8);
          const y = Phaser.Math.Clamp(Math.round(this.spark.y), TOP + 8, BOT - 8);
          const target = this.add.graphics().setPosition(x, y).setDepth(41);
          target.lineStyle(1, hex(P.hurt)).strokeRect(-5.5, -5.5, 11, 11);
          this.tele.push(target);
          this.tweens.add({ targets: target, scale: { from: 1.6, to: 1 }, duration: 520 });
          later(520, () => {
            target.destroy();
            this.spawn('b_stamp', x, y, { w: 11, h: 11, life: 0.45 });
            Sfx.hit();
          });
        }, true);
        every(1100, () => this.spawn('b_envelope', rx(), TOP - 12, { vy: 46, w: 8, h: 6, sway: 1 }));
        break;
      }
    }
    return T;
  }

  private spawn(key: string, x: number, y: number, o: SpawnOpts): Bullet {
    return this.addBullet(this.add.image(x, y, key).setDepth(42), o);
  }

  /** Снаряд-буква (или слово): обычный текст, летит как картинка. */
  private spawnText(str: string, x: number, y: number, o: SpawnOpts, color: string = P.paper): Bullet {
    const t = this.text(x, y, str, { size: 7, color, origin: [0.5, 0.5] }).setDepth(42);
    return this.addBullet(t as unknown as Phaser.GameObjects.Image, o);
  }

  private addBullet(img: Phaser.GameObjects.Image, o: SpawnOpts): Bullet {
    if (o.rot) img.setRotation(o.rot);
    // сложность: снаряды быстрее, траектории те же (ускорения — в квадрате)
    const k = this.spd;
    const b: Bullet = {
      img, vx: (o.vx ?? 0) * k, vy: (o.vy ?? 0) * k, ay: (o.ay ?? 0) * k * k, ax: (o.ax ?? 0) * k * k, w: o.w, h: o.h, sway: o.sway ?? 0,
      t: Math.random() * 6, age: 0, bounces: o.bounce ? 0 : 1, grazed: false, harmless: o.harmless ?? 0,
      life: o.life, land: o.land, home: o.home !== undefined ? o.home * k : undefined,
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
    const sp = (slow ? SPARK_SLOW : SPARK_SPEED) / (Math.hypot(dx, dy) || 1);
    const L = BOX.x, R = BOX.x + BOX.w, TOP = BOX.y, BOT = BOX.y + BOX.h;
    const nx = Phaser.Math.Clamp(this.spark.x + (dx * sp + this.wind) * dt, L + 4, R - 4);
    const ny = Phaser.Math.Clamp(this.spark.y + dy * sp * dt, TOP + 4, BOT - 4);
    const oldX=this.spark.x,oldY=this.spark.y;
    this.spark.setPosition(nx, ny).setScale(slow ? 0.7 : 1);
    if (this.invuln > 0) {
      this.invuln -= dt * 1000;
      this.spark.setAlpha(Math.floor(this.invuln / 80) % 2 ? 0.3 : 1);
      if (this.invuln <= 0) this.spark.setAlpha(1);
    }
    if(slow && this.focus>0){
      const use=Math.min(dt,this.focus);
      this.focus-=use;
      this.focusBar?.setScale(this.focus/this.skills.focus,1);
      dt-=use*.48;
    }
    // снаряды
    for (const b of this.bullets) {
      const px=b.img.x,py=b.img.y,wasSafe=b.harmless>0;
      b.t += dt;
      b.age += dt;
      if (b.harmless > 0) { b.harmless -= dt; if (b.harmless <= 0) b.img.setAlpha(1); }
      if (b.life !== undefined && b.age > b.life) {
        // срок вышел — тает и больше не ранит
        b.harmless = 99;
        b.img.setAlpha(Math.max(0, 1 - (b.age - b.life) * 4));
        if (b.age > b.life + 0.25) b.img.setData('dead', true);
      }
      if (b.home && b.harmless <= 0) {
        const hx = nx - b.img.x, hy = ny - b.img.y, hd = Math.hypot(hx, hy) || 1;
        b.vx = (hx / hd) * b.home;
        b.vy = (hy / hd) * b.home;
      }
      const o = b.orbit;
      if (o) {
        o.a += o.w * dt;
        b.img.setPosition(o.cx + Math.cos(o.a) * o.r, o.cy + Math.sin(o.a) * o.r);
      } else {
        b.vy += b.ay * dt;
        b.vx += b.ax * dt;
        b.img.x += (b.vx + (b.sway ? Math.sin(b.t * 4) * 18 * b.sway : 0)) * dt;
        b.img.y += b.vy * dt;
        if (b.ay && b.img.y > BOT - 3 && b.vy > 0 && b.bounces < 1) { b.vy = -Math.abs(b.vy) * 0.65; b.bounces++; }
        if (b.land && b.img.y >= BOT - 4 && b.vy > 0) { b.img.y = BOT - 4; b.vx = 0; b.vy = 0; b.ay = 0; b.sway = 0; b.land = false; }
      }
      const inBox = b.img.x > L - 2 && b.img.x < R + 2 && b.img.y > TOP - 2 && b.img.y < BOT + 2;
      if (o) b.img.setVisible(inBox); // спицы видно только в рамке
      if (b.harmless<=0 && (inBox || (px>L && px<R && py>TOP && py<BOT))) {
        const ox = Math.abs(b.img.x - nx), oy = Math.abs(b.img.y - ny);
        if (crosses(wasSafe?b.img.x-nx:px-oldX,wasSafe?b.img.y-ny:py-oldY,b.img.x-nx,b.img.y-ny,b.w/2+1,b.h/2+1)) this.hitSpark();
        else if (!b.grazed && ox < b.w / 2 + 6 && oy < b.h / 2 + 6) { b.grazed = true; Sfx.graze(); }
      }
      // улетающие от рамки — убрать сразу (снаряды «на подлёте» не трогаем)
      if (!o) {
        const { x, y } = b.img;
        const away = (x < L - 26 && b.vx <= 0 && b.ax <= 0) || (x > R + 26 && b.vx >= 0 && b.ax >= 0) || (y > BOT + 6 && b.vy >= 0) || (y < TOP - 40 && b.vy <= 0);
        if (away) b.img.setData('dead', true);
      }
    }
    this.bullets = this.bullets.filter((b) => { if (b.img.getData('dead')) { b.img.destroy(); return false; } return true; });
  }

  private hitSpark(): void {
    if (this.ended || this.invuln > 0) return;
    this.invuln = this.stats.immunity;
    if(this.protectedByAlbum){
      this.protectedByAlbum=false;
      this.drawFoeGauge();
      this.popNumber(160,36,'Щит памяти',P.gold);
      Sfx.magic();
      return;
    }
    const alive = this.alive();
    if (!alive.length) return;
    const t = Phaser.Utils.Array.GetRandom(alive);
    let dmg = Math.max(1, this.enemy.atk + this.stats.damage + Phaser.Math.Between(0, 2) - t.def);
    if (t.defending) dmg = Math.ceil(dmg / 2);
    dmg = Math.min(2*dmg, t.hp);
    const guide=Session.save?.guide;
    if(!this.cfg.training && !this.rescued && t.id==='nika' && t.hp-dmg<=t.maxHp*.25 &&
      (guide?.gone==='farewell' || (guide?.present && alive.some(m=>m.id==='stork')))){
      this.rescued=true;
      const bird=this.add.sprite(40,30,'stork','fly1').play('stork-fly').setDepth(60).setFlipX(true);
      this.tweens.add({targets:bird,x:327,y:12,duration:1300,onComplete:()=>bird.destroy()});
      this.popNumber(160,31,guide.present?'Я прикрою!':'Перо Тимофея',P.paper);
      this.sparkles(t.spr.x,t.spr.y-14,10,P.white);
      Sfx.defend();
      return;
    }
    this.turnHits++;
    t.hp -= dmg;
    if (t.id==='nika' && t.hp===0) { this.refreshCards(); void this.lose(); return; }
    Sfx.hurt();
    this.cameras.main.shake(120, 0.004);
    this.pose(t, 'hurt');
    this.flash(t.spr, P.hurt, 2);
    this.popNumber(t.spr.x, t.spr.y - 48, String(dmg), P.hurt);
    t.recover=this.time.delayedCall(320, () => {
      if (t.hp <= 0) { this.pose(t,'down'); t.spr.setAlpha(.72); }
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
    this.enemyPose('happy');
    this.flash(this.enemySpr, P.white, 3);
    this.sparkles(this.enemySpr.x, this.enemySpr.y - 36, 14, P.mercy);
    await this.say(`${m.name} отпускает ${this.enemy.acc ?? this.enemy.name.toLowerCase()} с миром. Пощажено!`);
    await this.finish('spare');
  }

  private async erase(): Promise<void> {
    this.ended = true;
    this.mode = 'busy';
    Music.stop();
    Sfx.scatter();
    this.tweens.killTweensOf(this.enemySpr);
    this.enemyPose('hurt');
    for (let i = 0; i < 26; i++) this.flyDebris(this.enemySpr.x, this.enemySpr.y - 30, 1.4);
    this.enemySpr.setTint(hex(P.fog));
    this.tweens.add({ targets: this.enemySpr, alpha: 0, duration: 1400, ease: 'Quad.easeIn' });
    // что остаётся на месте врага (пугало — кучка соломы со шляпой)
    if (this.enemy.remains) {
      const r = this.add.image(ENEMY_HOME.x, ENEMY_HOME.y + 2, this.enemy.remains).setOrigin(0.5, 1).setAlpha(0).setScale(1, 0.4);
      this.groundShadow(r, 29, () => r.y, 0);
      r.setDepth(8);
      this.tweens.add({ targets: r, alpha: 1, scaleY: 1, delay: 700, duration: 500, ease: 'Back.easeOut' });
    }
    await this.delay(800);
    const line = battleEraseText(this.enemy, this.cfg.returnTo);
    if (line) await this.say(line);
    // Ника становится сильнее (пока нет оружия — так)
    const save = Session.save;
    if (save && !this.cfg.training && !alreadyCounted(save, this.enemy.id)) {
      const add = growPower(save);
      await this.say(`Ника стала сильнее: урон +${add}% (всего +${save.power}%).`);
    }
    await this.finish('erase');
  }

  private keepHealth(): void {
    if (Session.save) Session.save.hp = this.members[0].hp;
  }

  private async lose(): Promise<void> {
    if (this.ended) return;
    this.ended = this.leaving = true;
    this.mode = 'busy';
    this.trialResolve?.();
    Music.stop();
    const id = this.chapterId;
    const fresh = restartChapter(Session.save ?? newGame('nika',newMeta()));
    Session.save = fresh;
    Storage.save(fresh);
    // Закрываем и поля экрана, и мобильные кнопки, включая повёрнутый режим.
    const veil = document.createElement('div');
    veil.style.cssText = 'position:fixed;inset:0;background:white;z-index:2147483647';
    document.body.append(veil);
    await veil.animate([{opacity:0},{opacity:1}],500).finished;
    Sfx.ring();
    await new Promise(resolve => setTimeout(resolve,5000));
    const key = LOCATIONS[id].scene;
    this.scene.get(key).events.once(Phaser.Scenes.Events.CREATE, () => {
      veil.animate([{opacity:1},{opacity:0}],500).finished.then(() => veil.remove());
    });
    this.scene.start(key,{id});
  }

  private async finish(result: BattleResult): Promise<void> {
    this.keepHealth();
    for (const m of this.alive()) {
      m.defending = false;
      if (m.id === 'nika') this.pose(m, result === 'spare' ? 'cheer' : 'idle');
      else this.pose(m, result === 'spare' ? 'act' : 'idle');
    }
    if (this.cfg.training) {
      // тренировка: съеденное возвращается в рюкзак
      this.items.splice(0, this.items.length, ...this.itemsBackup);
      await this.talk(result === 'spare' ? TUTORIAL.endSpare : TUTORIAL.endErase);
    } else {
      // особые вещи (подкова) не тратятся
      for(const {plan} of this.members){
        if(plan?.item && !plan.spent)this.items.splice(plan.slot??this.items.length,0,plan.item);
      }
      this.items.push(...this.keptUsed);
      this.keptUsed = [];
    }
    if(this.enemy.id==='surveyor' && Session.save && hasFlag(Session.save,'locked_eraser') && result==='spare'){
      await this.say('«Я больше ничего не сотру. А кто вернёт то, что ты уже забыла?»');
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

  private drawFoeGauge(): void {
    const g=this.foeGauge.clear();
    g.fillStyle(0x091423,.92).fillRect(4,3,145,18);
    g.fillStyle(0x445062).fillRect(9,15,65,2).fillRect(79,15,65,2);
    g.fillStyle(hex(P.red)).fillRect(9,15,65*this.enemyHp/this.enemy.hp,2);
    g.fillStyle(hex(P.gold)).fillRect(79,15,.65*this.mercy,2);
    if(this.stats.minimum){
      for(let i=0;i<this.stats.minimum;i++){
        g.fillStyle(i<this.turn?0x88dfdf:0x445062).fillRect(5+i*12,22,10,2);
      }
    }
    this.foeLabel.setText(this.enemy.name+'   ·   Пощада '+this.mercy+'%');
    this.foeLabel.setColor(this.mercy>=100 ? P.gold : P.paper);
  }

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
    this.intent.setVisible(show);
    this.intentBar.setVisible(show);
    if (show) {
      const next = this.turn + 1;
      const trial = challengeFor(this.enemy.id,next);
      const wave = trial ? trials[trial][0] : 'Уворот';
      const ready = this.mercy >= 100;
      const forecast = (ready || this.enemyHp<=0) && next>this.stats.minimum
        ? 'Можно завершить бой' : 'Волна '+next+'   ·   '+wave;
      const defense = this.protectedByAlbum ? 'Щит активен' : (Session.save && shield(Session.save,this.chapterId)) ? 'Щит разбит' : 'Без щита';
      this.intent.setText(forecast+'\n'+defense+(ready?'   ·   Можно пощадить':''));
      this.intent.setColor(ready ? P.gold : this.protectedByAlbum ? '#93e6c8' : P.paper);
      this.intentBar.setDisplaySize(this.intent.displayWidth+10,21);
    }
    this.cmdTexts.forEach((t, i) => {
      const x = 4 + i * 63, y = 134;
      const sel = show && i === this.cmdSel;
      t.setVisible(show);
      if (!show) return;
      const m = this.members[this.memberIdx];
      drawPanel(g, x, y, 60, 13, sel ? P.ink2 : P.ink, sel ? (m?.color ?? P.gold) : P.ink3, 1, false);
      if(sel) g.fillStyle(hex(P.gold)).fillRect(x+3,y+10,54,1);
      const ready = CMDS[i].id==='spare' && this.mercy>=100;
      t.setText(ready ? 'ПОЩАДА  ✓' : CMDS[i].label);
      t.setColor(sel ? P.gold : ready ? '#93e6c8' : P.paperDark);
      t.setY(sel ? 136 : 137);
    });
  }

  // ---------- ввод ----------

  private onDown(a: Action, e: Pick<KeyboardEvent,'repeat'>): void {
    if (a === 'confirm' && !e.repeat && this.beatInput) { this.beatInput(); return; }
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right' || a === 'slow') this.held.add(a);
    switch (this.mode) {
      case 'trial':
        if(!e.repeat && ['left','right','up','down','confirm'].includes(a))this.trial?.press(a as Key);
        return;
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
    if(this.mode==='trial' && this.trial && this.trialView){
      const dx=Number(this.held.has('right'))-Number(this.held.has('left'));
      const dy=Number(this.held.has('down'))-Number(this.held.has('up'));
      const ok=this.trial.tick(dt,dx,dy);
      if(ok===false){this.invuln=0;this.hitSpark();}
      if(ok===true)Sfx.pickup();
      if(this.trial.done){
        this.mode='busy';
        this.trialResolve?.();
      }else this.trialView.draw(this.spark);
    }
    if (this.mode === 'bar') this.updateBars(dt);
    if (this.mode === 'dodge') this.updateDodge(dt);
  }
}
