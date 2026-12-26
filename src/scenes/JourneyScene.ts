import { inputHint } from '../ui/touch';
import { trailTextures } from '../art/trailView';
import { loadArt } from '../art/loadArt';
import { sketches, type Point } from '../data/drawing';
import { trails,canWalk,routeTo } from '../data/trails';
import { fishingZone } from '../data/memory';
import { LOCATIONS } from '../data/locations';
import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { P } from '../art/palette';
import { chapters, encounter, keepers, lateEnemies, memories, progress, puzzle, resolve } from '../data/journey';
import { Session, Storage } from '../state/storage';
import { canEnter, canRepairKeeper, isBadRoute, hasFlag, setFlag, type SaveData } from '../state/GameState';
import { DialogBox } from '../ui/DialogBox';
import { ChoiceBox } from '../ui/ChoiceBox';
import { Music, Sfx } from '../ui/sfx';
import type { BattleResult } from './BattleScene';

type Spot={x:number;y:number;index:number;label:string};
type Arrival = {id:number; pos?:Point; enemy?:string; result?:BattleResult};

export class JourneyScene extends BaseScene {
  constructor() { super('Journey'); }
  private arrival!: Arrival;
  private s!: SaveData;
  private hero!: Phaser.GameObjects.Sprite;
  private dialog!: DialogBox;
  private menu!: ChoiceBox;
  private hint!: Phaser.GameObjects.Text;
  private counter!: Phaser.GameObjects.Text;
  private route?: Phaser.GameObjects.Graphics;
  private markers!: Phaser.GameObjects.Container;
  private fog!: Phaser.GameObjects.Image;
  private south!: Phaser.GameObjects.Text;
  private spots:Spot[]=[];
  private path:Point[]=[];
  private destination?:Spot;
  private warned=false;
  private selected=0;
  private held = new Set<string>();
  private fishing?: Phaser.GameObjects.Container;
  private float?: Phaser.GameObjects.Rectangle;
  private get id() { return this.arrival.id; }
  private get chapter() { return chapters[this.id-5]; }
  private get zone(){return fishingZone(this.step,this.s.heroId==='tracker');}
  private get step() { return progress(this.s,this.id); }
  init(data:Arrival) { this.arrival = data; }

  preload() { loadArt(this, 'wilds'); }

  create() {
    this.setup(P.ink);
    this.ambience(['museum','woods','lake','wind'][this.id-5]);
    if (!Session.save) { this.scene.start('Title'); return; }
    this.s = Session.save;
    if (!this.chapter || !canEnter(this.s, this.id)) { this.scene.start('Map'); return; }
    this.held.clear();
    this.warned = false;
    this.fishing = undefined;
    this.float = undefined;
    const {enemy,result} = this.arrival;
    if (enemy && result) {
      resolve(this.s,this.id,enemy,result);
      Storage.save(this.s);
    }
    const ch = this.chapter;
    this.terrain();
    for(let i=0;i<24;i++){
      const mote = this.add.rectangle(8+i*43%304,40+i*73%100,1,1,0xffdf89,.75);
      this.tweens.add({targets:mote,y:'-=12',alpha:0,yoyo:true,repeat:-1,duration:1200+i*83});
    }
    this.pinToScreen(this.panel(4,4,166,27,P.ink,P.gold,.86));
    this.pinToScreen(this.text(10,7,'0'+(this.id+1)+'   /   '+ch.place,{size:7,color:P.gold}));
    this.counter=this.pinToScreen(this.text(10,18,'',{size:6,color:P.paper}));
    this.pinToScreen(this.add.rectangle(160,172,320,16,0x101729,.94));
    this.hint=this.pinToScreen(this.text(160,172,'',{size:6,origin:[.5,.5]}));
    this.route=undefined;
    this.south=this.pinToScreen(this.text(307,119,'▼',{size:10,color:P.gold,shadow:P.ink,origin:[.5,.5]}).setDepth(7)).setInteractive({useHandCursor:true});
    this.south.on('pointerdown',()=>{
      const next=this.spots.find(p=>p.y>this.hero.y+18);
      if(next)this.moveTo(next);
    });
    this.markers=this.add.container().setDepth(140);
    this.input.on('pointerdown',this.catchFish,this);
    const pos=this.arrival.pos;
    const [x,y]=pos && canWalk(this.id,...pos)?pos:[12,148];
    this.hero=this.add.sprite(x,y,this.heroTexture,'right0').setOrigin(.5,1).setDepth(y);
    this.groundShadow(this.hero, 12);
    this.cameras.main.centerOn(160,90+Math.max(0,y-147));
    this.dialog=new DialogBox(this,124,true);
    this.menu=new ChoiceBox(this,true);
    this.refresh();
    this.onKey((a,e)=>{
      if(e.repeat || this.menu.handle(a) || this.dialog.handle(a)) return;
      if(a==='cancel'){ if(this.fishing) this.stopFishing(); else this.go('Map'); return; }
      if(this.fishing){
        if(a==='confirm')this.catchFish();
        return;
      }
      this.destination=undefined;
      this.path=[];
      if(['left','right','up','down'].includes(a)) this.held.add(a);
      if(a==='confirm')this.interact();
    },a=>this.held.delete(a));
    const release=()=>{this.held.clear();this.path=[];this.destination=undefined;};
    this.game.events.on(Phaser.Core.Events.BLUR,release);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      this.game.events.off(Phaser.Core.Events.BLUR,release);
      this.input.off('pointerdown',this.catchFish,this);
      Music.stop();
    });
    Music.play('meadow',.55);
    if(result && this.s.completed[this.id]){
      const outcome=result==='erase'?ch.erase:hasFlag(this.s,'locked_eraser')
        ? 'Землемер кладёт карандаш. Вдвоём они пытаются вернуть стёртые линии, но бумага рвётся.'
        : ch.spare;
      this.say([outcome],()=>this.go('Map'));
    } else if(!hasFlag(this.s,'intro_'+this.id)){
      this.say([...ch.intro,inputHint('Иди стрелками или щёлкни по метке. Можно спуститься ниже. Голубой огонёк указывает на тайник.','Иди с помощью джойстика или коснись метки. Ниже тоже есть тропа. Голубой огонёк указывает на тайник.')],()=>{setFlag(this.s,'intro_'+this.id);Storage.save(this.s);});
    }
  }

  private say(lines:string[],done?:()=>void){
    this.held.clear();
    this.hero.stop();
    this.dialog.show({name:''},lines,done);
  }

  private terrain(){
    const {ground,fog}=trailTextures(this.textures,this.id);
    this.add.image(160,140,ground).setDisplaySize(320,280);
    this.fog=this.add.image(160,140,fog).setDisplaySize(320,280).setAlpha(this.haze).setDepth(.2);
    for(const [x,y,key] of this.trail.obstacles){
      if(key!=='desk'){ this.sceneryProp(x,y,key);continue; }
      const desk=this.add.graphics().setDepth(y);
      desk.fillStyle(0x241321,.55).fillEllipse(x,y,56,8);
      for(const dx of [-20,16]){
        desk.fillStyle(0x3e2023).fillRect(x+dx,y-16,4,16);
        desk.fillStyle(0xb97342).fillRect(x+dx,y-12,1,10);
      }
      desk.fillStyle(0x3d2120).fillRect(x-24,y-25,48,15);
      desk.fillStyle(0x96532d).fillRect(x-23,y-24,46,10);
      desk.fillStyle(0xe3a657).fillRect(x-22,y-14,44,1);
      desk.fillStyle(0xf1ce95).fillRect(x-15,y-23,14,7).fillRect(x,y-22,14,7);
      desk.fillStyle(0x976b51).fillRect(x-12,y-21,8,1).fillRect(x-12,y-19,9,1).fillRect(x+4,y-20,7,3);
    }
    if(this.id!==5){
      for(let x=0;x<334;x+=29)this.sceneryProp(x,273+(x%8),x%3?'op_bush':'op_rock');
    }
  }

  protected get controls(){return this.fishing?'fishing':'field';}
  private get trail(){return trails[this.id];}
  private get haze(){return .75*(1-this.step/this.chapter.count);}
  private get blocked(){return this.leaving || this.pencil.active || this.dialog.active || this.menu.active || !!this.fishing;}
  private near(){
    return this.spots.find(s=>Math.hypot(s.x-this.hero.x,s.y-this.hero.y)<(s.index===-1?31:17));
  }
  private moveTo(spot:Spot){
    if(this.blocked)return;
    this.held.clear();
    this.path=routeTo(this.id,[this.hero.x,this.hero.y],[spot.x,spot.y]);
    this.destination=this.path.length?spot:undefined;
  }

  private refresh(){
    this.path=[];
    this.destination=undefined;
    this.spots=[];
    this.markers.setDepth(encounter(this.s,this.id)?this.trail.encounter[1]:140);
    this.markers.list.forEach(o=>this.tweens.killTweensOf(o));
    this.markers.removeAll(true);
    const i=this.step, ch=this.chapter;
    this.south.setVisible(false);
    const enemy=encounter(this.s,this.id);
    this.tweens.killTweensOf(this.fog);
    this.tweens.add({targets:this.fog,alpha:this.haze,duration:950});
    const label = enemy && keepers.includes(enemy) ? LOCATIONS[this.id].keeper : enemy && lateEnemies[enemy].name;
    this.counter.setText(this.s.completed[this.id] ? 'Цвет вернулся' : label || ch.goal+'   '+i+' / '+ch.count);
    // У озера Ника подходит к берегу, а противник остаётся в воде.
    const inLake=this.id===7;
    const waterY=108;
    if(this.s.completed[this.id]){
      // После обеих побед Хранитель остаётся на месте, пока Ника читает развязку.
      const [x,y]=this.trail.encounter;
      this.markers.setDepth(y-1);
      const keeper=this.add.image(x,inLake?waterY:y,'keeper_'+keepers[this.id-5],'happy')
        .setOrigin(.5,1).setDisplaySize(58,58);
      this.markers.add(keeper);
      if(inLake)this.waterRing(x,waterY,36);
      else this.groundShadow(keeper,36);
      return;
    }
    const place=([x,y]:Point,index:number,label:string)=>{
      const spot={x,y,index,label};
      this.spots.push(spot);
      const boss=index===-1 && enemy && keepers.includes(enemy);
      const size=boss?58:index===-1?37:16;
      const base=index===-1 && inLake?waterY:y;
      const zone=this.add.zone(x,(base-size+y)/2,size+5,y-base+size+6).setInteractive({useHandCursor:true});
      zone.on('pointerdown',()=>this.moveTo(spot));
      this.markers.add(zone);
      if(index===-1 && enemy){
        const key=(boss?'keeper_':'boss_')+enemy;
        const sprite=this.add.sprite(x,base,key,'idle').setOrigin(.5,1);
        sprite.setDisplaySize(size,size);
        this.markers.add(sprite);
        if(inLake){
          this.waterRing(x,base,size*.62);
          this.markers.add(this.text(x,y-8,'▼',{size:9,color:P.gold,shadow:P.ink,origin:[.5,.5]}));
        }else this.groundShadow(sprite, size*.62);
        sprite.play(key+'-rest');
        return;
      }
      if(index===-2){
        const spark=this.add.image(x,y-5,'fx_sparkle').setTint(0x90faff).setScale(1.5);
        this.markers.add(spark);
        this.tweens.add({targets:spark,alpha:.12,angle:90,duration:900,yoyo:true,repeat:-1});
        return;
      }
      const icon=this.add.graphics();
      icon.fillStyle(0x112037,.93).fillCircle(x,y-10,7);
      icon.lineStyle(.65,0xffd680).strokeCircle(x,y-10,7);
      icon.fillStyle(0xffd680).fillTriangle(x-2,y-2,x+2,y-2,x,y);
      if(this.id===5){
        icon.fillStyle(0xffe7b2).fillRect(x-3,y-14,6,8);
        icon.fillStyle(0x79523a).fillRect(x-2,y-13,4,4);
      }else if(this.id===6){
        icon.fillStyle(0xf3ce8d).fillEllipse(x-2,y-10,2.6,7).fillEllipse(x+2,y-10,2.6,7);
      }else if(this.id===7){
        icon.fillStyle(0xfce7af).fillRect(x-.5,y-15,1,8).fillRect(x-4,y-7,8,1);
        icon.fillStyle(0xf8714b).fillCircle(x,y-10,2.3);
        this.addRipple(x);
      }else{
        this.markers.add(this.text(x,y-10,String(index+1),{size:7,origin:[.5,.5],color:P.gold}));
      }
      this.markers.addAt(icon,0);
      if(this.id!==8)this.tweens.add({targets:icon,y:-2,duration:900+index*45,yoyo:true,repeat:-1});
    };
    if(label)place(this.trail.encounter,-1,label);
    else this.trail.pages.forEach((xy,index)=>{
      if(hasFlag(this.s,'page_'+this.id+'_'+index) || (this.id===8 && index!==i))return;
      place(xy,index,['Осмотреть снимок','Изучить следы','Забросить удочку','Открыть карту'][this.id-5]);
    });
    if(!hasFlag(this.s,'secret_'+this.id))place(this.trail.secret,-2,'Поднять листок');
    if(this.id===8){
      if(!this.route){
        this.pinToScreen(this.add.rectangle(222,30,92,53,0x101729,.9));
        this.pinToScreen(this.add.image(222,30,'map_color').setDisplaySize(88,49));
        this.route=this.pinToScreen(this.add.graphics().setDepth(1));
      }
      const route=this.route.clear();
      for(let j=0;j<i;j++){
        const l=LOCATIONS[j], prev=LOCATIONS[Math.max(0,j-1)];
        route.lineStyle(1,0xffe2a0).lineBetween(178+prev.x*.275,5+prev.y*.275,178+l.x*.275,5+l.y*.275);
        route.fillStyle(0xffcd51).fillCircle(178+l.x*.275,5+l.y*.275,2);
      }
    }
  }

  private waterRing(x:number,y:number,width:number){
    this.markers.addAt(this.add.ellipse(x,y-1,width,4,0x142134,.46).setStrokeStyle(.7,0xffe6a7),0);
  }

  private addRipple(x:number){
    const ring=this.add.ellipse(98+x*.42,83+(x*7)%26,13,3).setStrokeStyle(.7,0xffe6a7);
    this.markers.add(ring);
    this.tweens.add({targets:ring,scale:1.65,alpha:0,repeat:-1,duration:1300+x});
  }

  private interact(){
    const spot=this.near();
    if(!spot || this.blocked)return;
    this.selected=spot.index;
    if(spot.index===-2){
      this.held.clear();
      this.hero.stop();
      this.pencil.start(this.trail.title,sketches[this.trail.shape],()=>{
        setFlag(this.s,'secret_'+this.id);
        Storage.save(this.s);
        this.refresh();
        this.say([this.trail.note,'На полях скетчбука зажглась искра. Запас замедления в каждой волне вырос на четверть секунды.']);
      });
      return;
    }
    this.held.clear();
    this.hero.stop();
    const enemy=encounter(this.s,this.id);
    if(enemy){
      if(enemy==='surveyor' && isBadRoute(this.s) && !hasFlag(this.s,'locked_eraser') && !this.warned){
        this.warned=true;
        this.say(['Начав бой, ты закрепишь Путь Ластика. Даже пощада уже не изменит финал.',
          canRepairKeeper(this.s)
            ? inputHint('Нажми Esc и открой меню карты. Мастер ещё может вернуть одно воспоминание.','Нажми «Карта», затем «Меню». Мастер ещё может вернуть одно воспоминание.')
            : inputHint('Пробел у Землемера — принять последствия и начать последний бой. Esc — вернуться на карту.','Нажми «Осмотр» у Землемера, чтобы начать последний бой, или вернись на карту.')]);
        return;
      }
      this.go('Battle',{enemy,returnTo:'Journey',returnData:{id:this.id,enemy,pos:[this.hero.x,this.hero.y]}});
      return;
    }
    const i=this.selected;
    if(this.id===7){
      const bar=this.add.rectangle(160,94,142,15,0x111a31,.96);
      const zone=this.add.rectangle(this.zone.center,94,this.zone.radius*2,9,0xf3ac42);
      this.float=this.add.rectangle(96,94,3,13,0xffffff);
      this.fishing=this.pinToScreen(this.add.container(0,0,[bar,zone,this.float]).setDepth(75));
      this.tweens.add({targets:this.float,x:224,duration:this.zone.duration,yoyo:true,repeat:-1});
      this.hint.setText(inputHint('Пробел или щелчок — подсечь     ·     Esc — убрать удочку','Коснись экрана, когда поплавок будет в золотой полосе'));
      return;
    }
    if(this.id===6){
      const correct=[1,0,2,1,2][i];
      const tracks=this.pinToScreen(this.add.graphics().setDepth(75));
      tracks.fillStyle(0x101729,.9).fillRect(12,44,148,43);
      ['Лево','Прямо','Право'].forEach((_,j)=>{
        const x=38+j*47;
        tracks.fillStyle(j===correct && this.s.heroId==='tracker'?0x69ffa4:0xeed9a9);
        if(j===correct) for(const d of [-4,4]) tracks.fillEllipse(x+d,65,5,14);
        else {
          tracks.fillCircle(x,68,5);
          for(const d of [-6,0,6]) tracks.fillCircle(x+d,60,2);
        }
      });
      this.menu.show(['Налево','Прямо','Направо'],j=>{
        tracks.destroy();
        if(j===correct) this.advance();
        else this.say(['На камне знакомая зарубка. Круг замкнулся. Ищи раздвоенное копыто.']);
      },130,'Куда ушёл Олень?');
      return;
    }
    const q=puzzle(this.id,i,this.s.completed[this.id===5?i+1:i]==='erase');
    this.say([q.clue],()=>this.menu.show(q.options,pick=>{
      if(pick===q.answer){
        if(this.id===8 && i===7){
          const map=this.pinToScreen(this.add.image(160,86,'map_color').setDisplaySize(256,144).setDepth(300));
          const line:Point[]=LOCATIONS.slice(0,8).map(l=>[32+l.x*.8,14+l.y*.8]);
          this.pencil.start('Соедини восемь мест',line,()=>{map.destroy();this.advance();},()=>map.destroy(),false);
        }else this.advance();
      }
      else this.say(['Линия расплылась. Ника сверяется с записями. Попробуй ещё раз.']);
    },175,this.id===5?'Подпись под снимком':'Место на карте'));
  }
  private catchFish(){
    if(!this.fishing || this.leaving)return;
    const hit=Math.abs(this.float!.x-this.zone.center)<=this.zone.radius;
    this.stopFishing();
    if(hit)this.advance();
    else this.say(['Круги разошлись. Подсекай, когда поплавок в золотой полосе.']);
  }
  private stopFishing(){
    this.tweens.killTweensOf(this.float!);
    this.fishing?.destroy();
    this.fishing=undefined;
  }
  private advance(){
    const i=this.selected;
    setFlag(this.s,'page_'+this.id+'_'+i);
    Storage.save(this.s);
    Sfx.magic();
    this.refresh();
    if(this.id===7){
      const lines=[this.s.completed[i]==='erase'?'На рисунке все краски целы. А что здесь было, Ника не помнит.':'Из воды проступает рисунок. '+memories[i]+'.'];
      if(this.step===7)lines.push('С карты Землемера осыпалась серая крошка. Коснулась воды — и над озером поднялся туман.');
      this.say(lines);
    }
  }
  update(_t:number,ms:number){
    if(!this.hero || this.blocked) return;
    this.south.setVisible(this.spots.some(p=>p.y>this.hero.y+18));
    const h=this.hero;
    let dx=Number(this.held.has('right'))-Number(this.held.has('left'));
    let dy=Number(this.held.has('down'))-Number(this.held.has('up'));
    let speed=Math.min(ms,50)*.086;
    const target=this.path[0];
    if(target){
      dx=target[0]-h.x;
      dy=target[1]-h.y;
      if(Math.hypot(dx,dy)<=speed){
        speed=Math.hypot(dx,dy);
        this.path.shift();
      }
    }
    if(dx||dy){
      const dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';
      h.play(this.heroTexture+'-walk-'+dir,true);
      const ratio=speed/Math.hypot(dx,dy);
      const x=h.x+dx*ratio,y=h.y+dy*ratio;
      if(target && canWalk(this.id,x,y))h.setPosition(x,y);
      else{
        if(canWalk(this.id,x,h.y))h.x=x;
        if(canWalk(this.id,h.x,y))h.y=y;
      }
      h.setDepth(h.y);
      this.cameras.main.centerOn(160,90+Math.max(0,h.y-147));
    }else if(h.anims.isPlaying)h.stop();
    const spot=this.near();
    if(this.destination?.index===-1 && spot===this.destination) this.path=[];
    if(this.destination && !this.path.length){
      const dest=this.destination;
      this.destination=undefined;
      if(spot===dest){this.interact();return;}
    }
    const below=this.spots.some(p=>p.y>h.y+18 && p.index!==-2);
    this.hint.setText(inputHint((spot?'Пробел  ·  '+spot.label:below?'Ещё метки ниже  ↓    ·    Стрелки или щелчок':'Стрелки  ·  идти     Щелчок по метке  ·  осмотреть')+'     ·     Esc  Карта',
      spot?'Осмотр  ·  '+spot.label:below?'Коснись метки   ·   Ещё метки ниже  ↓':'Веди джойстик или коснись метки'));
  }
}
