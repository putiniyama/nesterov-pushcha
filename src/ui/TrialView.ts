import { inputHint } from './touch';
import type Phaser from 'phaser';
import type {BaseScene} from '../scenes/BaseScene';
import {Trial,mapPoint,offsets,signs,laneY,strikeTime,stopTime,trials} from '../data/combat';
import {P} from '../art/palette';

const gold=0xffce65, ice=0x84e6ec, danger=0xf57366, paper=0xfff2ce, line=0x38445a;

export class TrialView {
  private g:Phaser.GameObjects.Graphics;
  private caption:Phaser.GameObjects.Text;
  private cue:Phaser.GameObjects.Text;
  constructor(s:BaseScene,private trial:Trial,x:number,y:number,private mandatory:boolean){
    this.g=s.add.graphics().setPosition(x,y).setDepth(42);
    this.caption=s.text(160,140,'',{size:7,color:P.gold,origin:[.5,.5]}).setDepth(43);
    this.cue=s.text(x+42,y-8,'',{size:7,color:P.white,origin:[.5,.5],shadow:P.ink}).setDepth(44);
  }
  draw(spark:Phaser.GameObjects.Image){
    const t=this.trial,g=this.g.clear(),p=t.progress;
    const status=t.result===undefined?paper:t.result?ice:danger;
    const title=trials[t.kind][0];
    this.caption.setText(title+'    '+(t.index+1)+' / '+t.count+'      Верно  '+t.correct+(this.mandatory?'    Нужно  '+t.required:''));
    g.fillStyle(line).fillRect(0,66,84,2).fillStyle(gold).fillRect(0,66,84*(1-p),2);
    const marker=84*(1-strikeTime);
    if(!['glass','still'].includes(t.kind))g.fillStyle(paper).fillRect(marker,65,1,4);
    let x=t.x,y=t.y;
    this.cue.setText(t.result===undefined?'':t.result?'Точно!':'Мимо');
    switch(t.kind){
      case 'wind':
      case 'stamp':{
        const r=12+(strikeTime-p)*23;
        g.lineStyle(1,gold,.85).strokeCircle(42,31,12);
        if(t.inTime)g.lineStyle(2,gold,.38).strokeCircle(42,31,14);
        if(t.kind==='stamp'){
          g.lineStyle(1.7,status).strokeCircle(42,31,r);
          if(t.result===undefined)this.cue.setText(t.inTime?inputHint('ПРОБЕЛ','Печать'):'Смотри на круг');
        }else{
          for(const [a,b] of offsets)for(let j=6;j<30;j+=4)g.fillStyle(line).fillRect(42+a*j,31+b*j,1,1);
          const [a,b]=offsets[t.target];
          g.fillStyle(status).fillCircle(42+a*r,31+b*r,2.6);
          g.lineStyle(1.3,ice).lineBetween(42+a*(r+3),31+b*(r+3),42+a*Math.min(30,r+8),31+b*Math.min(30,r+8));
          if(t.result===undefined)this.cue.setText(signs[t.target]+(t.inTime?'   Сейчас':''));
        }
        break;
      }
      case 'jump':{
        x=17;y=49-t.height;
        g.fillStyle(line).fillRect(1,54,82,3);
        for(let i=0;i<8;i++)g.fillStyle(0x817253).fillRect((i*11+86-p*86)%88,55,4,1);
        const bx=17+(strikeTime-p)*80;
        g.fillStyle(status).fillRect(bx,40,3,14).fillRect(bx-2,42,7,3);
        g.fillStyle(gold).fillRect(33,53,15,1);
        if(t.result===undefined && bx>=33 && bx<=48)this.cue.setText('Прыгай!');
        break;
      }
      case 'tracks':{
        x=16;
        const wall=16+(strikeTime-p)*80;
        for(let i=0;i<3;i++){
          const row=laneY(i);
          g.fillStyle(line).fillRect(2,row-5,80,1).fillRect(2,row+5,80,1);
          for(let j=0;j<9;j++)g.fillRect((j*10+80-p*80)%90,row-4,1,9);
          if(i===t.target)g.lineStyle(1,ice).strokeRect(4,row-7,76,14);
          else{
            g.fillStyle(danger).fillRect(wall-3,row-6,6,12);
            g.fillStyle(paper).fillRect(wall-2,row-4,3,2).fillRect(wall-2,row+2,3,2);
          }
        }
        if(t.result===undefined)this.cue.setText('Свободен путь '+(t.target+1));
        break;
      }
      case 'still':{
        g.fillStyle(line).fillRect(3,36,78,1);
        g.fillStyle(gold,.28).fillRect(t.tx-9,25,18,12);
        g.fillStyle(gold).fillEllipse(t.tx-2,31,2,7).fillEllipse(t.tx+2,31,2,7);
        if(t.stopped)g.lineStyle(1,danger).strokeEllipse(42,12,16,8).fillStyle(danger).fillCircle(42,12,3);
        else g.fillStyle(ice).fillRect(34,12,16,1);
        this.cue.setText(t.stopped?'СТОЙ':p>stopTime-.17?'Замри!':'Иди к следу');
        g.fillStyle(danger).fillRect(0,66,84*Math.min(1-p,1-stopTime),2);
        break;
      }
      case 'tide':{
        const wall=42+38*(strikeTime-p)/strikeTime;
        for(const d of [-1,1]){
          const border=t.tideY+d*8;
          g.fillStyle(ice).fillRect(2,border,80,1);
          g.fillStyle(0x397795,.78).fillRect(wall-2,Math.min(border,d<0?1:61),4,d<0?border-1:61-border);
        }
        if(t.result===undefined)this.cue.setText('В просвет!');
        break;
      }
      case 'atlas':{
        for(let i=0;i<t.count;i++){
          const [a,b]=mapPoint(i);
          const [u,v]=mapPoint(Math.max(0,i-1));
          const color=i<t.index || (i===t.index && t.collected)?ice:i===t.index?gold:line;
          if(i)g.lineStyle(.7,color).lineBetween(u,v,a,b);
          g.fillStyle(color).fillCircle(a,b,2);
          if(i===t.index)g.lineStyle(1,color).strokeCircle(a,b,7);
        }
        this.cue.setText(t.collected?'Линия восстановлена':'Место '+(t.index+1));
        break;
      }
      case 'glass':{
        g.lineStyle(1,gold).strokeCircle(t.tx,t.ty,7);
        g.fillStyle(gold).fillTriangle(t.tx-3,t.ty+2,t.tx,t.ty-5,t.tx+3,t.ty+2)
          .fillTriangle(t.tx-3,t.ty+2,t.tx+3,t.ty+2,t.tx,t.ty+5);
        this.cue.setText(t.collected?'Собрано!':'К осколку');
        break;
      }
    }
    spark.setPosition(g.x+x,g.y+y);
  }
  destroy(){this.g.destroy();this.cue.destroy();this.caption.destroy();}
}
