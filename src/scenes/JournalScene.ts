import { inputHint } from '../ui/touch';
import { loadArt } from '../art/loadArt';
import { BaseScene } from './BaseScene';
import { Session } from '../state/storage';
import { hasFlag, isBadRoute } from '../state/GameState';
import { ITEMS } from '../data/items';
import { LOCATIONS } from '../data/locations';
import { chapterArt } from '../art/storybook';
import { chapterHint, chapterStatus } from '../data/route';
import { albumNote, memorySkills, shield } from '../data/memory';
import { trails, secretNotes } from '../data/trails';
import { P } from '../art/palette';
import { Sfx } from '../ui/sfx';

export class JournalScene extends BaseScene {
  constructor() { super('Journal'); }

  preload() { loadArt(this, 'night_ponds_hd'); }

  create() {
    this.setup(P.ink);
    const s = Session.save;
    if (!s) { this.scene.start('Title'); return; }
    let page = s.current;
    const ink = '#302c36', red = '#883e2c';
    this.nightBackdrop();
    this.add.rectangle(160,91,302,146,0x101220,.9);
    this.add.rectangle(160,88,300,144,0x9b583c);
    for (const x of [13,161]) {
      this.add.rectangle(x,19,146,138,0xd6bc95).setOrigin(0);
      this.add.rectangle(x,19,146,136,0xffedcd).setOrigin(0);
    }
    for (let y=29; y<152; y+=17) {
      this.add.rectangle(160,y,9,2,0x715547);
      this.add.rectangle(160,y,8,.7,0xffe7b3);
    }
    this.text(12,4,'СКЕТЧБУК НИКИ',{size:7,color:P.gold});
    const place = this.text(22,25,'',{size:7.5,color:red});
    const image = this.add.image(85,69,...chapterArt(page)).setAngle(-1);
    const note = this.text(22,110,'',{size:7,wrap:128,color:ink,lineSpacing:1});
    const status = this.text(171,25,'',{size:8,color:red});
    const detail = this.text(171,40,'',{size:6.8,wrap:126,color:ink,lineSpacing:1});
    const divider = this.add.rectangle(233,85,124,.6,0xc5a586);
    const skill = memorySkills(s);
    const seconds = skill.focus.toFixed(2).replace('.',',');
    const shields = LOCATIONS.filter(l=>shield(s,l.id)).length;
    const stats = this.text(171,90,'Память '+s.memory+'    Пустота '+s.emptiness+'    Сила +'+s.power+'%',{size:6.6,color:red});
    const skills = this.text(171,102,[
      'Щиты '+shields+'/9     Тайники '+secretNotes(s).length+'/4',
      'Замедление на C   '+seconds+' с за волну',
      skill.recover ? 'Без ран   +3 здоровья за ход' : 'Лечение откроется при 9 памяти.',
      isBadRoute(s) || hasFlag(s,'locked_eraser') ? 'Сейчас ты на пути Ластика.' : 'Ты сохраняешь память мест.',
    ].join('\n'),{size:6.5,wrap:127,lineSpacing:1,color:ink});
    const count = this.text(160,163,'',{size:7,color:P.gold,origin:[.5,0]});
    const inventory = [...new Set(s.items)].map(id=>
      (ITEMS[id]?.name ?? id)+'   × '+s.items.filter(item=>item===id).length);
    if (hasFlag(s,'gift_case')) inventory.push('Лупа   +10% пощады в начале боя');
    if (hasFlag(s,'gift_deer')) inventory.push('Рог   зов пущи в финале');
    if (hasFlag(s,'gift_catfish')) inventory.push('Чистый лист от Сома');
    const contents = this.text(22,41,inventory.join('\n') || 'Рюкзак пуст',{size:6.8,color:ink,lineSpacing:2});
    const rules = this.text(171,40,[
      'На 3 и 15 единицах памяти растёт запас замедления. Каждый тайник даёт ещё 0,25 с.',
      'После трёх встреч доля Пустоты выше 30% ведёт к пути Ластика. Развеянная тень Хранителя сразу меняет путь.',
    ].join('\n\n'),{size:6.7,wrap:126,color:ink,lineSpacing:1});
    const pages = s.unlocked+2;
    const render = () => {
      const bag = page===pages-1;
      contents.setVisible(bag);
      rules.setVisible(bag);
      for (const o of [image,note,detail,stats,skills,divider]) o.setVisible(!bag);
      count.setText((page+1)+' / '+pages);
      if (bag) {
        place.setText('Рюкзак');
        status.setText('Память и Пустота');
        return;
      }
      const loc = LOCATIONS[page];
      const info = chapterStatus(s,page);
      place.setText('0'+(page+1)+'   '+loc.name);
      image.setTexture(...chapterArt(page)).setDisplaySize(125,69);
      const secret = hasFlag(s,'secret_'+page) ? trails[page]?.note :
        page===0 && hasFlag(s,'feather_sketch') ? 'Белое перо с чёрным кончиком. Тимофей узнал его сразу.' : undefined;
      const erased=s.completed[page]==='erase';
      note.setText(shield(s,page) || erased ? albumNote(s,page) :
        secret || 'Здесь будет моя запись. Нужно собрать рисунок в альбоме.');
      status.setText(info.objective || info.status);
      const protection=shield(s,page)?'Щит примет первый удар в каждом бою.':'Собери рисунок для защиты в бою.';
      detail.setText(!s.completed[page] ? chapterHint(s,page)+'. '+protection :
        erased ? 'Краски на месте. Вместе с тенью исчезло одно воспоминание.' :
        secret || (page===8?'Маршрут восстановлен.':'Цвет вернулся. Выбери это место на карте и нажми R, чтобы заглянуть туда снова.'));

    };
    const turn = (d:number) => {
      page = (page+d+pages)%pages;
      Sfx.move();
      render();
    };
    const link = (x:number,label:string,run:()=>void) => {
      this.text(x,163,label,{size:7,color:P.paper,origin:[.5,0]});
      this.add.zone(x,168,80,21).setInteractive({useHandCursor:true}).on('pointerdown',run);
    };
    link(58,'←  Назад',()=>turn(-1));
    link(262,'Дальше  →',()=>turn(1));
    this.text(this.hudRight+6,4,inputHint('Esc   Карта','Карта'),{size:7,origin:[1,0]});
    this.add.zone(this.hudRight-13,10,48,20)
      .setInteractive({useHandCursor:true}).on('pointerdown',()=>this.go('Map'));
    render();
    this.onKey((a,e)=>{
      if (e.repeat) return;
      if (a==='left'||a==='up') turn(-1);
      if (a==='right'||a==='down'||a==='confirm') turn(1);
      if (a==='cancel'||e.code==='KeyJ') this.go('Map');
    });
  }
}
