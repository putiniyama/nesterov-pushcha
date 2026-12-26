import Phaser from 'phaser';
import { P, hex } from '../art/palette';
import { LOCATIONS } from '../data/locations';
import { HEROES } from '../data/story';
import { ENEMIES } from '../data/battles';
import { chapterState, opponents } from '../state/editor';
import { Session, Storage } from '../state/storage';
import { Music, Sfx } from '../ui/sfx';
import { inputHint } from '../ui/touch';
import { BaseScene, type Action } from './BaseScene';
import type { BattleResult } from './BattleScene';

const levels = [
  {label:'Двор',x:240,y:380}, {label:'Лестница',x:240,y:294}, {label:'Галерея',x:247,y:92},
];

type Button = { bg:Phaser.GameObjects.Rectangle; text:Phaser.GameObjects.Text; run:()=>void };

export class EditorScene extends BaseScene {
  constructor(){ super('Editor'); }
  private get settings(){ return Session.editor!; }
  private buttons:Button[]=[];
  private focus=0;
  private info!:Phaser.GameObjects.Text;
  private status!:Phaser.GameObjects.Text;

  create(data:{enemy?:string;result?:BattleResult}) {
    if(!Session.editor){ this.scene.start('Select'); return; }
    this.setup(P.ink);
    Music.stop();
    this.nightBackdrop('title_bg',.34);
    this.buttons=[];
    this.focus=this.settings.id;
    this.text(8,5,'Режим редактора',{size:10,color:P.gold});
    this.text(137,8,'Без записи прогресса',{size:6,color:P.paperDark});
    this.button(208,4,48,'Выйти',()=>this.exit(),15);
    this.panel(6,22,142,138,P.ink,P.ink3);
    this.panel(152,22,162,138,P.ink,P.ink3);
    LOCATIONS.forEach(({name,id})=>{
      this.button(9,25+id*14.7,136,'0'+(id+1)+'   '+name,()=>{
        this.settings.id=id;
        this.focus=9;
        this.refresh();
      },id);
    });
    this.button(156,25,154,'Войти в локацию',()=>this.start(),9);
    this.button(156,42,154,'',()=>{
      this.settings.role=(this.settings.role+1)%HEROES.length;
      this.refresh();
    },10);
    this.info=this.text(159,59,'',{size:6,color:P.paperDark});
    this.button(156,69,154,'',()=>{
      this.settings.level=(this.settings.level+1)%levels.length;
      this.refresh();
    },11);
    this.text(159,86,'ВЫБРАТЬ БОЙ',{size:6,color:P.gold});
    for(let n=0;n<3;n++)this.button(156,96+n*15,154,'',()=>this.start(opponents[this.settings.id][n]),12+n);
    this.status=this.text(159,144,'',{size:6,color:P.paperDark});
    this.refresh();
    if(data?.enemy && data.result){
      this.status.setText(ENEMIES[data.enemy].name+'   ·   '+(data.result==='spare'?'Пощада':'Развеяно'));
      if(this.status.displayWidth>149)this.status.displayWidth=149;
    }
    this.text(160,169,inputHint('↑ ↓   выбор      ← →   раздел      Пробел   открыть      F2   вернуться из игры',
      'Выбери главу, затем локацию или бой. В игре нажми «Редактор».'),
      {size:6,origin:[.5,.5],color:P.paper});
    this.onKey((a,e)=>{if(!e.repeat)this.handle(a);});
  }

  private button(x:number,y:number,w:number,label:string,run:()=>void,index:number){
    const bg=this.add.rectangle(x,y,w,13,hex(P.ink2)).setOrigin(0).setInteractive({useHandCursor:true});
    const text=this.text(x+4,y+6.5,label,{size:7,origin:[0,.5]});
    this.buttons[index]={bg,text,run};
    bg.on('pointerdown',()=>{
      if(this.leaving || !bg.visible)return;
      this.focus=index;
      run();
    });
  }

  private refresh(){
    const {id,role,level}=this.settings;
    const hero=HEROES[role], {hp,atk,def,mag}=hero.stats;
    this.buttons[10].text.setText('Роль    '+hero.role.split(',')[0]+'    ›');
    this.info.setText('ОЗ '+hp+'    Атака '+atk+'    Защита '+def+'    Магия '+mag);
    this.buttons[11].text.setText('Ярус боя    '+levels[level].label+'    ›');
    const foes=opponents[id];
    this.buttons.forEach(({bg,text},i)=>{
      const visible=i===11?id===1:i<12||i===15||!!foes[i-12];
      bg.setVisible(visible);
      text.setVisible(visible);
      if(!visible)return;
      if(i>=12 && i<=14){
        const enemy=ENEMIES[foes[i-12]];
        text.setText(enemy.name+'    ·    '+enemy.hp+' ОЗ');
      }
      text.setScale(Math.min(1/this.cameras.main.zoom,(bg.width-8)/text.width));
      const active=i===this.focus;
      bg.setFillStyle(hex(active?P.gold:i===id||i===9?P.ink3:P.ink2));
      text.setColor(active?P.ink:i===id||i===9?P.gold:P.white);
    });
    this.status.setText('Каждый запуск с начала главы');
  }

  private handle(a:Action){
    if(a==='cancel'){ this.exit(); return; }
    if(a==='confirm'){ this.buttons[this.focus].run(); return; }
    if(a==='right')this.focus=9;
    else if(a==='left')this.focus=this.settings.id;
    else if(a==='up'||a==='down'){
      const choices=this.focus<9?[0,1,2,3,4,5,6,7,8]:[9,10,11,12,13,14,15].filter(i=>this.buttons[i].bg.visible);
      this.focus=choices[(choices.indexOf(this.focus)+(a==='up'?-1:1)+choices.length)%choices.length];
    }else return;
    if(this.focus<9)this.settings.id=this.focus;
    Sfx.move();
    this.refresh();
  }

  private start(enemy?:string){
    const {id,role,level}=this.settings;
    Session.save=chapterState(id,HEROES[role].id,enemy);
    if(!enemy){this.go(LOCATIONS[id].scene,{id});return;}
    const {x,y}=levels[level];
    this.go('Battle',{enemy,training:id===0,returnTo:'Editor',returnData:{id,enemy,x,y}});
  }

  private exit(){
    const sel=this.settings.role;
    Session.editor=undefined;
    Session.save=Storage.loadSave();
    this.go('Select',{sel});
  }
}
