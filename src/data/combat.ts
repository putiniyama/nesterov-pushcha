import {LOCATIONS} from './locations';
import type { AttackId } from './battles';

export const trials = {
  atlas: ['Последняя карта','Пройди стрелками восемь мест по порядку. Доберись до золотой точки, пока не погасла полоса.'],
  wind: ['Роза ветров','Нажми стрелку со стороны порыва, когда он войдёт в золотое кольцо.'],
  jump: ['Скачка','Пробел — прыгнуть. Перепрыгивай изгороди, когда они приблизятся.'],
  stamp: ['Печать','Нажми пробел, когда белый круг совпадёт с золотым кольцом.'],
  tracks: ['Перевод стрелок','Вверх и вниз — смени путь. Выбери свободную колею до подхода поезда.'],
  glass: ['Осколки','Стрелками веди Искру к золотому осколку. Успей до конца отсчёта.'],
  still: ['Осторожный шаг','Влево и вправо — дойди до следа. Когда глаз откроется, отпусти стрелки.'],
  tide: ['Против течения','Держи Искру между волнами стрелками вверх и вниз. Проверка у белой черты.'],
} as const;
export type TrialKind=keyof typeof trials;
export type Key='left'|'right'|'up'|'down'|'confirm';
export const compass:Key[]=['up','right','down','left'];
export const signs=['↑','→','↓','←'];
export const offsets=[[0,-1],[1,0],[0,1],[-1,0]];

// Первая волна знакомит с противником. Вторая меняет само управление.
const challenges:Record<string,TrialKind>={
  draft:'wind',pigeon:'glass',vane:'wind',
  gadfly:'stamp',saddle:'tracks',stallion:'jump',
  typo:'glass',hush:'still',letter:'stamp',
  nut:'jump',horn:'stamp',rail:'tracks',
  moth:'wind',photo:'stamp',case:'glass',
  wolf:'jump',lost:'wind',deer:'still',
  wave:'tide',reed:'still',catfish:'tide',surveyor:'atlas',
};

export function challengeFor(enemy:string,turn:number):TrialKind|undefined {
  if(enemy==='surveyor')return turn===3?challenges.surveyor:undefined;
  return turn%3===2 ? challenges[enemy] : undefined;
}

export function requiredWaves(chapter:number,guardian:boolean){
  if(chapter===0)return 0;
  return guardian ? chapter>=4?3:2 : chapter>=2?2:1;
}

export function battleStats(chapter:number,guardian:boolean){
  const level=Math.max(0,Math.min(8,chapter));
  return {
    damage:Math.max(0,Math.floor((level-2)/2))+(guardian && level>=4?1:0),
    immunity:1000-level*35,
    minimum:requiredWaves(level,guardian),
    barSpeed:118+level*6+(guardian?7:0),
    window:11-Math.floor(level/3),
  };
}

export function critical(x:number,width:number){
  const left=Math.round(x);
  return left+1>=40 && left<40+width;
}

// Поздние главы могут повторять знакомую атаку, но не подряд.
export const finalAttacks:AttackId[]=['strike','rustfall','compass','herd','letters','sleepers','stamps','leap','drift','spin'];

// Столкновение двух движущихся объектов за весь кадр, включая быстрые пересечения.
export function crosses(x:number,y:number,endX:number,endY:number,w:number,h:number){
  let enter=0,exit=1;
  for(const [start,d,limit] of [[x,endX-x,w],[y,endY-y,h]]){
    if(d===0){if(Math.abs(start)>=limit)return false;continue;}
    const a=(-limit-start)/d,b=(limit-start)/d;
    enter=Math.max(enter,Math.min(a,b));
    exit=Math.min(exit,Math.max(a,b));
  }
  return enter<exit;
}

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export function mapPoint(i:number){
  const {x,y}=LOCATIONS[i];
  return [8+(x-74)*.36,10+(y-44)*.39];
}
export const laneY=(lane:number)=>14+lane*17;
export const strikeTime=.78;
export const stopTime=.72;
export const jumpHeight=(age:number)=>Math.max(0,132*age-199*age*age);

export class Trial {
  readonly count:number;
  readonly period:number;
  readonly tolerance:number;
  readonly targets:number[]=[];
  index=0;
  elapsed=0;
  x=42;
  y=31;
  lane=1;
  correct=0;
  result?:boolean;
  private jumpAt=-1;
  private moved=false;
  private caught=false;

  constructor(readonly kind:TrialKind,level:number,guardian:boolean,random=Math.random){
    this.count=kind==='atlas'?8:3+Math.floor(level/3)+(guardian?1:0);
    this.period=1.58-level*.053-(guardian?.06:0);
    this.tolerance=.21-level*.009;
    const choices=kind==='tracks'?3:kind==='still'?2:4;
    let previous=kind==='tracks'?1:-1;
    for(let i=0;i<this.count;i++){
      if(kind==='atlas'){this.targets.push(i);continue;}
      let n=Math.floor(random()*(choices-(previous<0?0:1)));
      if(previous>=0 && n>=previous)n++;
      this.targets.push(n);
      previous=n;
    }
  }
  get required(){return Math.ceil(this.count/2);}
  get passed(){return this.correct>=this.required;}
  get collected(){return this.caught;}
  get done(){return this.index>=this.count;}
  get progress(){return this.elapsed/this.period;}
  get target(){return this.targets[this.index];}
  get tx(){return this.kind==='atlas'?mapPoint(this.target)[0]:this.kind==='still'?this.target?62:22:42+offsets[this.target][0]*24;}
  get ty(){return this.kind==='atlas'?mapPoint(this.target)[1]:31+offsets[this.target][1]*18;}
  get gate(){return laneY(this.target);}
  get inTime(){return Math.abs(this.elapsed-strikeTime*this.period)<=this.tolerance;}
  get tideY(){return 31+[-18,10,-10,18][this.target];}
  get height(){return jumpHeight(this.elapsed-this.jumpAt);}
  get stopped(){return this.kind==='still' && this.progress>=stopTime;}

  press(key:Key){
    if(this.done || this.result!==undefined)return;
    if(this.kind==='jump' && (key==='confirm'||key==='up') && !this.height)this.jumpAt=this.elapsed;
    if(this.kind==='tracks'){
      this.lane=clamp(this.lane+Number(key==='down')-Number(key==='up'),0,2);
      this.y=laneY(this.lane);
    }
    if(this.kind==='stamp' && key==='confirm')this.result=this.inTime;
    if(this.kind==='wind' && key!=='confirm')this.result=this.inTime && key===compass[this.target];
    if(this.stopped && (key==='left'||key==='right'))this.moved=true;
  }

  // Один итог на такт. Скорость браузера не меняет длину прыжка или окно попадания.
  tick(dt:number,dx:number,dy:number):boolean|undefined {
    if(this.done)return;
    this.elapsed+=dt;
    const k=this.kind;
    if(k==='still' && dx && this.stopped)this.moved=true;
    if(k==='glass'||k==='atlas'||k==='still'||k==='tide'){
      const speed=89*dt/(Math.hypot(dx,dy)||1);
      if(k!=='tide')this.x=clamp(this.x+dx*speed,4,80);
      if(k!=='still')this.y=clamp(this.y+dy*speed,4,58);
      if((k==='glass'||k==='atlas') && Math.hypot(this.x-this.tx,this.y-this.ty)<=7)this.caught=true;
    }
    if(this.progress>=strikeTime && this.result===undefined){
      if(k==='tracks')this.result=this.lane===this.target;
      if(k==='jump')this.result=jumpHeight(strikeTime*this.period-this.jumpAt)>8;
      if(k==='tide')this.result=Math.abs(this.y-this.tideY)<=8;
    }
    if(this.progress<1)return;
    let ok=this.result??false;
    if(k==='glass'||k==='atlas')ok=this.caught;
    if(k==='still')ok=!this.moved && Math.abs(this.x-this.tx)<=9;
    if(ok)this.correct++;
    this.index++;
    this.elapsed-=this.period;
    this.result=undefined;
    this.jumpAt=-1;
    this.caught=this.moved=false;
    return ok;
  }
}

// Магия помогает при первом удачном обычном действии. У ритма и пробежки своя проверка.
export function mercyGain(act: import('./battles').ActInfo, repeated: boolean, magic: number) {
  if (repeated) return act.repeatMercy;
  if (!act.mercy || act.who !== 'nika' || act.check || act.run || act.rhythm || act.callStork) return act.mercy;
  return act.mercy + Math.floor(magic/2);
}
