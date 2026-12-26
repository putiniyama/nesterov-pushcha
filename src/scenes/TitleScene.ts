import { inputHint } from '../ui/touch';
import { loadArt } from '../art/loadArt';
import Phaser from 'phaser';
import { BaseScene, Action } from './BaseScene';
import { H } from '../config';
import { P } from '../art/palette';
import { GAME_TITLE, GREETING } from '../data/story';
import { ChoiceBox } from '../ui/ChoiceBox';
import { Sfx } from '../ui/sfx';
import { Session, Storage, Slots } from '../state/storage';
import { SlotMenu } from '../ui/SlotMenu';
import { newMeta } from '../state/GameState';

/** Кадр 1: название появляется анимацией, потом приветствие и меню. */
export class TitleScene extends BaseScene {
  private menu: { label: string; act: () => void }[] = [];
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private sel = 0;
  private confirm!: ChoiceBox;
  private slots!: SlotMenu;

  constructor() { super('Title'); }

  preload() { loadArt(this, 'frontispiece'); }

  create(): void {
    if(Session.editor){
      Session.editor=undefined;
      Session.meta=Storage.loadMeta();
      Session.save=Storage.loadSave();
    }
    this.setup(P.night);
    this.sel=0;
    this.slots=new SlotMenu(this);
    this.confirm=new ChoiceBox(this);
    const cover=this.add.image(160,90,'frontispiece');
    const scale=Math.max(322/cover.width,182/cover.height);
    cover.setScale(scale*1.035);
    this.tweens.add({targets:cover,scale,duration:12000,ease:'Sine.easeOut'});
    const shade=this.add.graphics();
    for(let x=0;x<215;x++)shade.fillStyle(0x040f20,.74*(1-x/215)).fillRect(x,0,1,180);
    for(let i=0;i<32;i++){
      const mote=this.add.rectangle(4+(i*73)%312,58+(i*23)%120,i%3?.65:1,1,0xffce75,.6);
      this.tweens.add({targets:mote,y:mote.y-18,x:mote.x+7,alpha:0,duration:1900+i*131,repeat:-1,yoyo:true});
    }
    this.text(19,24,GREETING.toUpperCase(),{size:7,color:P.gold,shadow:P.ink});
    const words=GAME_TITLE.split(' ');
    words.forEach((word,i)=>{
      const t=this.text(17,36+i*22,word,{size:i?38:25,color:i?P.gold:P.white,shadow:P.ink});
      t.setLetterSpacing(1);
      if(t.displayWidth>163)t.displayWidth=163;
      this.tweens.add({targets:t,x:19,alpha:{from:0,to:1},duration:650,delay:i*130});
    });
    shade.fillStyle(0xf2c14e).fillRect(19,99,28,1);
    this.text(52,96,'НЕСТЕРОВ    /    6:47',{size:6,color:P.paper,shadow:P.ink});
    this.onKey((a,e)=>{
      if (e.repeat) return;
      if (this.confirm.active && a === 'cancel') { this.confirm.close(); Sfx.cancel(); return; }
      if (this.confirm.handle(a)) return;
      if(e.code==='KeyR'&&!this.slots.active && !e.ctrlKey && !e.metaKey){
        this.confirm.show(['Отмена','Сбросить'],i=>{
          if(!i)return;
          Storage.resetAll();
          Session.meta=newMeta();
          Session.save=null;
          this.scene.restart();
        },157,'Сбросить прогресс? Слоты останутся.');
        return;
      }
      this.handle(a);
    });
    const save = Storage.loadSave();
    this.menu = [];
    if (save) this.menu.push({ label: 'Продолжить', act: () => { Session.save = save; this.begin('Map'); } });
    if (Slots.any()) this.menu.push({ label: 'Загрузить', act: () => this.openLoad() });
    this.menu.push({ label: 'Новая игра', act: () => {
      const begin = () => { Session.save = null; this.begin('Intro'); };
      if (!save) { begin(); return; }
      this.confirm.show(['Отмена', 'Начать заново'], i => { if (i) begin(); }, 203,
        '«Это я» заменит запись. Редактор её сохранит.');
    } });
    this.menuTexts=this.menu.map((m,i)=>{
      const t=this.text(19,112+i*14,m.label,{size:10,shadow:P.ink});
      t.setInteractive({useHandCursor:true}).on('pointerdown',()=>{
        if(this.leaving||this.slots.active||this.confirm.active)return;
        this.sel=i;
        this.handle('confirm');
      });
      return t;
    });
    this.text(19,H-13,save || Slots.any() ? inputHint('Стрелки   Выбрать     Пробел   Начать     R   Сброс','Коснись нужной строки') : inputHint('Пробел   Начать игру','Коснись «Новая игра»'),{size:7,color:P.paper,shadow:P.ink});
    this.refreshMenu();
  }

  private begin(next: 'Map'|'Intro') {
    if (this.textures.exists('map_color')) this.go(next);
    else this.go('Boot',{next});
  }

  private openLoad(): void {
    this.slots.open('load', (n) => {
      const sl = Slots.load(n);
      if (!sl) return;
      Session.save = sl.data;
      Storage.save(sl.data); // загруженная игра становится и автосохранением («Продолжить»)
      Sfx.magic();
      this.begin('Map');
    }, () => { /* просто закрыли */ });
  }

  private refreshMenu(): void {
    this.menuTexts.forEach((t, i) => {
      t.setText(i === this.sel ? `›  ${this.menu[i].label}` : this.menu[i].label);
      t.setColor(i === this.sel ? P.gold : P.paper);
    });
  }

  private handle(a: Action): void {
    if (this.slots.handle(a)) return;
    if (a === 'up' || a === 'down') {
      this.sel = (this.sel + (a === 'up' ? -1 : 1) + this.menu.length) % this.menu.length;
      Sfx.move();
      this.refreshMenu();
    } else if (a === 'confirm') {
      Sfx.confirm();
      this.menu[this.sel].act();
    }
  }
}
