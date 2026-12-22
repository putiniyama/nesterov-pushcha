import { BaseScene } from './BaseScene';
import { Session } from '../state/storage';
import { LOCATIONS } from '../data/locations';
import { chapterArt } from '../art/storybook';
import { Music, Sfx } from '../ui/sfx';
import { P } from '../art/palette';

const echoes = [
  ['Кто-то опять положил записку в шляпу пугала. На ней нарисована скамейка.', 'Ветер перебирает солому. Теперь я узнаю этот шорох.'],
  ['В гнезде торчит мой карандаш. Тимофей всё-таки унёс его наверх!', 'Под башней на асфальте две длинные тени. Моя и аиста.'],
  ['Сокол бежит к ограде. Даже ключи доставать не пришлось.', 'На рукаве остался золотой волосок. Вклею его в альбом.'],
  ['Между строк проступила крошечная лодка. Бабушка всегда рисовала их на полях.', 'Я прочла стихотворение вслух. В пруду дрогнули облака.'],
  ['На той стороне машет проводница. Я тоже помахала.', 'Пять арок над рекой. И ещё пять под водой. Всё как говорила бабушка.'],
  ['Под снимком появилась подпись. Я узнала почерк раньше, чем прочла имя.', 'Теперь у каждой фотографии есть дом. Даже у той, где только валун.'],
  ['Два узких следа уходят к воде. Я постояла тихо, и в чаще мелькнули рога.', 'Олень оглянулся. В этот раз я не пошла за ним.'],
  ['На воде блестит зелёная волна, совсем как на бабушкином рисунке.', 'Отражение башни качается. Гнездо на самой макушке.'],
];
const lost = [
  '', 'Флюгер скрипит. Забыла, куда он показывал в то утро.', 'Сокол хрустит яблоком. На какой звук он бежал к ограде?',
  'Вместо последней строки остался сгиб бумаги.', 'Стук колёс обрывается посреди моста.',
  'Под стеклом белый прямоугольник. Я уже не помню, кто был на снимке.',
  'Следы обрываются у камня. Дальше только мокрый мох.', 'Я бросила камень в озеро. Кругов не осталось.',
];

// Отдельная сцена не запускает повторно события, награды и бои главы.
export class RevisitScene extends BaseScene {
  constructor() { super('Revisit'); }
  create() {
    this.setup(P.ink);
    const s = Session.save;
    if (!s || !s.completed[s.current] || !echoes[s.current]) { this.scene.start('Map'); return; }
    const i = s.current, faded = s.completed[i]==='erase';
    const art = this.add.image(160,90,...chapterArt(i)).setDisplaySize(348,194);
    this.tweens.add({targets:art,x:149,yoyo:true,duration:10500,repeat:-1,ease:'Sine.easeInOut'});
    for (let j=0;j<(faded?3:2);j++) {
      const band = this.add.image(160,35+j*33,'fog_light').setScale(1.4).setAlpha(faded?.14:.055);
      this.tweens.add({targets:band,x:215,duration:7500+j*970,repeat:-1,yoyo:true});
    }
    Music.play(faded?'mist':['meadow','tower','polyana','ponds','meadow','ponds','polyana','ponds'][i],faded?.28:.65);
    this.events.once('shutdown',()=>Music.stop());
    this.add.image(160,90,'scrim').setDisplaySize(320,180);
    this.text(12,111,LOCATIONS[i].name,{size:9,color:faded?'#ffafa5':P.gold,shadow:P.ink});
    const lines = faded ? [lost[i],'На пальцах серая крошка. Я закрыла альбом.']
      : i===0 && s.flags.includes('opushka_erased')
        ? ['В соломе под старой шляпой белеет записка. На ней нарисована скамейка.',echoes[0][1]]
      : i===1 && !s.guide.gone && !s.guide.present
        ? ['Из гнезда торчит красный карандаш. Как он туда попал?', 'Над самой башней кружит аист.']
      : echoes[i];
    const line = this.text(12,127,lines[0],{size:8,wrap:295,lineSpacing:1});
    const hint = this.text(308,166,'Пробел   Дальше    ·    Esc   Карта',{size:6.5,color:P.paper,origin:[1,0]});
    let last = false;
    const next = () => {
      if (last) { this.go('Map'); return; }
      last = true;
      line.setText(lines[1]);
      hint.setText('Пробел   На карту');
      Sfx.move();
    };
    this.add.zone(160,90,320,180).setInteractive({useHandCursor:true}).on('pointerdown',next);
    this.onKey((a,e)=>{ if (a==='cancel') this.go('Map'); else if (a==='confirm'&&!e.repeat) next(); });
  }
}
