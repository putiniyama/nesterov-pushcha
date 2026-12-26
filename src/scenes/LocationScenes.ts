import { inputHint } from '../ui/touch';
import { loadArt } from '../art/loadArt';
import { chapterArt } from '../art/storybook';
import { BaseScene } from './BaseScene';
import { W, H } from '../config';
import { P } from '../art/palette';
import { LOCATIONS, LocationInfo } from '../data/locations';
import { Sfx } from '../ui/sfx';

/** Кадр 7: «вайб»-заставка локации. */
export class LocationIntroScene extends BaseScene {
  private loc!: LocationInfo;
  constructor() { super('LocationIntro'); }

  init(data: { id: number }): void {
    this.loc = LOCATIONS[data?.id ?? 0];
  }

  preload() { loadArt(this, chapterArt(this.loc.id)[0]); }

  create(): void {
    this.setup('#000000');
    const art = this.add.image(W/2,H/2,...chapterArt(this.loc.id));
    const scale = Math.max(324/art.width,184/art.height);
    art.setScale(scale);
    this.tweens.add({targets:art,scale:scale*1.045,duration:4200,ease:'Sine.easeOut'});
    this.add.image(160,90,'scrim').setDisplaySize(W,H);
    const g=this.add.graphics();
    g.fillStyle(0xf7bf63).fillRect(15,115,18,1);
    const n=this.text(37,111,'ГЛАВА  0'+(this.loc.id+1)+'   /   НЕСТЕРОВСКИЙ РАЙОН',{size:6,color:P.gold,shadow:P.ink});
    const t=this.text(14,124,this.loc.name,{size:14,color:P.white,shadow:P.ink});
    const v=this.text(15,148,this.loc.vibe,{size:8,color:P.paper,shadow:P.ink});
    [n,t,v].forEach((obj,i)=>{
      obj.setAlpha(0);
      this.tweens.add({targets:obj,alpha:1,y:'-=3',delay:100+i*150,duration:420,ease:'Quad.easeOut'});
    });
    const bars=this.add.graphics();
    for(let i=0;i<9;i++)bars.fillStyle(i<=this.loc.id?0xf6c862:0x45566b).fillRect(16+7*i,168,5,1+i*.35);
    this.text(84,166,'Сложность   '+(this.loc.id+1)+' / 9',{size:6,color:P.paperDark});
    this.text(306,170,inputHint('ПРОБЕЛ   ›','Войти   ›'),{size:5,color:P.paperDark,origin:[1,1]});
    Sfx.magic();
    const next = () => this.go(this.loc.scene, { id: this.loc.id }, 500);
    this.time.delayedCall(3200, next);
    this.tapToAdvance();
    this.onKey((a, e) => { if (a === 'confirm' && !e.repeat) next(); });
  }
}
