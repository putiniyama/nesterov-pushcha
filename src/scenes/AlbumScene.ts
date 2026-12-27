import { inputHint } from '../ui/touch';
import { loadArt } from '../art/loadArt';
import {BaseScene} from './BaseScene';
import {Session,Storage} from '../state/storage';
import {setFlag} from '../state/GameState';
import {layout,albumNote,shield,shuffled} from '../data/memory';
import {LOCATIONS} from '../data/locations';
import {chapterArt} from '../art/storybook';
import {P,hex} from '../art/palette';
import {Sfx} from '../ui/sfx';

export class AlbumScene extends BaseScene {
  constructor(){super('Album');}

  preload() { loadArt(this, chapterArt(Session.save?.current ?? 0)[0]); }

  create(){
    this.setup(P.ink);
    const s=Session.save;
    if(!s){this.scene.start('Title');return;}
    const id=s.current, loc=LOCATIONS[id], completed=s.completed[id];
    const {cols,rows}=layout(id);
    const n=cols*rows;
    const tiles=shuffled(n);
    let cursor=0,selected=-1,done=shield(s,id);
    if(done) tiles.sort((a,b)=>a-b);
    const [key,frame]=chapterArt(id);
    const tex=this.textures.get(key), f=tex.get(frame);
    this.add.image(160,90,key,frame).setDisplaySize(324,184).setAlpha(.18);
    this.panel(7,9,306,160,P.ink,P.gold,.94);
    this.text(15,16,'АЛЬБОМ   /   0'+(id+1)+'     '+loc.name,{size:8,color:P.gold});
    this.text(this.hudRight+6,17,inputHint('ESC   КАРТА','КАРТА'),{size:6,color:P.paperDark,origin:[1,0]});
    this.add.zone(this.hudRight-13,20,48,20)
      .setInteractive({useHandCursor:true}).on('pointerdown',()=>this.go('Map'));
    const w=184/cols,h=108/rows;
    const tw=Math.floor(f.cutWidth/cols), th=Math.floor(f.cutHeight/rows);
    const border=this.add.graphics().setDepth(2);
    const counter=this.text(211,95,'',{size:7,color:P.gold});
    const caption=this.text(211,108,'',{size:6,wrap:91,lineSpacing:1});
    const hint=this.text(15,151,'',{size:7,color:P.paper});
    this.add.image(257,60,key,frame).setDisplaySize(91,53);
    const exit=()=>this.go('Map');
    const choose=(i:number)=>{
      if(this.leaving)return;
      if(done){exit();return;}
      cursor=i;
      if(selected<0){selected=i;Sfx.move();}
      else {
        [tiles[i],tiles[selected]]=[tiles[selected],tiles[i]];
        selected=-1;
        done=tiles.every((t,j)=>t===j);
        if(done){
          setFlag(s,'album_'+id);
          Storage.save(s);
          Sfx.magic();
          this.cameras.main.flash(250,255,224,155);
        }else Sfx.sketch();
      }
      draw();
    };
    const images=tiles.map((_,i)=>{
      const name='piece_'+id+'_'+i;
      if(!tex.has(name)) tex.add(name,0,f.cutX+i%cols*tw,f.cutY+Math.floor(i/cols)*th,tw,th);
      return this.add.image(15+i%cols*w,33+Math.floor(i/cols)*h,key,name).setOrigin(0)
        .setDisplaySize(w,h).setInteractive({useHandCursor:true}).on('pointerdown',()=>choose(i));
    });
    const draw=()=>{
      border.clear();
      let right=0;
      images.forEach((img,i)=>{
        img.setFrame('piece_'+id+'_'+tiles[i]);
        if(tiles[i]===i)right++;
        if(done)return;
        border.lineStyle(i===cursor?2:1,hex(selected===i?P.gold:i===cursor?P.white:P.ink))
          .strokeRect(img.x+1,img.y+1,w-2,h-2);
        if(tiles[i]===i)border.fillStyle(0x89ffc0).fillRect(img.x+3,img.y+3,3,3);
        if(selected===i)border.fillStyle(hex(P.gold),.24).fillRect(img.x,img.y,w,h);
      });
      counter.setText(done?'Запись Ники':'На месте   '+right+' / '+n);
      caption.setText(done?albumNote(s,id):'Собери рисунок по образцу. Зелёная точка отмечает верный фрагмент.');
      hint.setText(done?completed?inputHint('Страница восстановлена.   ПРОБЕЛ  ›','Страница восстановлена. Коснись рисунка, чтобы вернуться.'):inputHint('Щит памяти защитит от первого удара в каждом бою главы.   ПРОБЕЛ  ›','Щит защитит от первого удара. Коснись рисунка, чтобы вернуться.'):inputHint('Стрелки — выбрать    Пробел — отметить две части для обмена','Коснись двух фрагментов, чтобы поменять их местами'));
    };
    draw();
    this.onKey((a,e)=>{
      if(e.repeat)return;
      if(a==='cancel'){exit();return;}
      if(a==='confirm'){choose(cursor);return;}
      if(done)return;
      if(a==='left'||a==='right') cursor+=((cursor%cols+(a==='left'?cols-1:1))%cols)-cursor%cols;
      if(a==='up'||a==='down') cursor=(cursor+n+(a==='up'?-cols:cols))%n;
      draw();
    });
  }
}
