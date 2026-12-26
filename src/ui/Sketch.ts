import { inputHint } from './touch';
import Phaser from 'phaser';
import {direction,samples,trace,type Point} from '../data/drawing';
import type {Action,BaseScene} from '../scenes/BaseScene';
import {P,hex} from '../art/palette';
import {Sfx} from './sfx';

const arrows={left:'←',right:'→',up:'↑',down:'↓'};

export class Sketch {
  active=false;
  private points:Point[]=[];
  private index=0;
  private drawing=false;
  private previous:Point=[0,0];
  private keys=new Set<Action>();
  private ink!:Phaser.GameObjects.Graphics;
  private group!:Phaser.GameObjects.Container;
  private label!:Phaser.GameObjects.Text;
  private done?:()=>void;
  private cancel?:()=>void;
  private elapsed=0;
  private color=0xffbf52;

  constructor(private scene:BaseScene){
    const input=scene.input;
    input.on('pointerdown',this.begin,this);
    input.on('pointermove',this.move,this);
    input.on('pointerup',this.release,this);
    scene.events.on('update',this.tick,this);
    scene.game.events.on('blur',this.release,this);
    scene.events.once('shutdown',()=>{
      input.off('pointerdown',this.begin,this);
      input.off('pointermove',this.move,this);
      input.off('pointerup',this.release,this);
      scene.events.off('update',this.tick,this);
      scene.game.events.off('blur',this.release,this);
    });
  }
  start(title:string,path:Point[],done:()=>void,cancel?:()=>void,overlay=true,color?:string){
    this.color=color?hex(color):0xffbf52;
    const s=this.scene;
    this.points=samples(path);
    this.active=true;
    this.index=this.elapsed=0;
    this.release();
    this.done=done;
    this.cancel=cancel;
    this.ink=s.add.graphics();
    this.label=s.text(160,158,'',{size:7,origin:[.5,.5],color:P.gold});
    this.group=s.pinToScreen(s.add.container(0,0,[
      s.add.rectangle(160,90,322,182,0x081125,overlay?.79:.37),
      s.add.rectangle(160,15,322,32,0x101b2e,.98),
      s.text(160,16,title,{size:8,color:P.gold,origin:[.5,.5]}),
      s.add.rectangle(160,164,322,32,0x0c1628,.97),
      this.ink,this.label,
      s.text(160,170,inputHint('Веди мышью от пера или зажми указанную стрелку   ·   Esc  Отмена','Веди пальцем от пера или отклоняй джойстик по стрелке'),{size:6,origin:[.5,.5]}),
    ]).setDepth(320));
    this.paint();
  }
  down(a:Action){
    if(a==='cancel'){this.finish(false);return;}
    this.keys.add(a);
  }
  up(a:Action){this.keys.delete(a);}
  private release(){this.drawing=false;this.keys.clear();}
  private tick(_t:number,ms:number){
    if(!this.active)return;
    this.elapsed+=Math.min(60,ms);
    while(this.active && this.elapsed>=23){
      this.elapsed-=23;
      if(this.keys.has(direction(this.points,this.index)))this.advance(this.index+1);
    }
  }
  private position(p:Phaser.Input.Pointer){
    return {x:p.x*320/this.scene.scale.width,y:p.y*180/this.scene.scale.height};
  }
  private begin(p:Phaser.Input.Pointer){
    if(!this.active)return;
    const {x,y}=this.position(p),[a,b]=this.points[this.index];
    this.previous=[x,y];
    this.drawing=Math.hypot(x-a,y-b)<11;
  }
  private move(p:Phaser.Input.Pointer){
    if(!this.active || !this.drawing || !p.isDown)return;
    const {x,y}=this.position(p);
    let i=this.index;
    const [a,b]=this.previous;
    const n=Math.ceil(Math.hypot(x-a,y-b)/2);
    for(let j=1;j<=n;j++)i=trace(this.points,i,a+(x-a)*j/n,b+(y-b)*j/n);
    this.previous=[x,y];
    if(i>this.index)this.advance(i);
  }
  private advance(i:number){
    this.index=i;
    if(i>=this.points.length-1){this.finish(true);return;}
    this.paint();
  }
  private finish(ok:boolean){
    this.active=false;
    this.release();
    this.group.destroy();
    if(ok){Sfx.sketch();this.done?.();}
    else {Sfx.cancel();this.cancel?.();}
  }
  private paint(){
    const g=this.ink.clear(), n=this.index;
    this.points.forEach(([x,y],i)=>{
      if(i>n && i%3)return;
      g.fillStyle(i<=n?0xfff0cb:0x0c1630,.8).fillCircle(x,y,1.8);
      g.fillStyle(i<=n?this.color:0xfff9db).fillCircle(x,y,1.1);
    });
    const [x,y]=this.points[n];
    g.lineStyle(.8,0xffffde).strokeCircle(x,y,5);
    g.lineStyle(3,0x261c2e).lineBetween(x+1,y-1,x+11,y-11);
    g.lineStyle(1.8,this.color).lineBetween(x+3,y-3,x+10,y-10);
    g.fillStyle(0xffffff).fillCircle(x,y,1.6);
    const pct=Math.floor(100*n/(this.points.length-1));
    this.label.setText('Карандаш     '+arrows[direction(this.points,n)]+'      '+pct+'%');
    g.fillStyle(0xfcca6b).fillRect(0,148,3.2*pct,1);
  }
}
