import {hasFlag, type SaveData} from '../state/GameState';

export const notes = [
  'Я прятала в шляпе пугала записки. А однажды нашла там белое перо.',
  'Снизу гнездо казалось крошечным. Бабушка уверяла, что мы обе там поместимся.',
  'Сокол всегда бежал к ограде на звук бабушкиных ключей.',
  'Первую строчку придумала бабушка. А последнюю мы так и не смогли поделить.',
  'Мы считали арки вслух. Бабушка насчитала десять. Она считала и отражения.',
  'На обороте каждого снимка бабушка писала имена. Даже если в кадре была только кошка.',
  'Бабушка учила меня читать следы. «Гляди, куда он шёл. И откуда вернулся».',
  'На этом берегу мы рисовали одну и ту же волну. У бабушки она получилась зелёной.',
  'С высоты дома похожи на точки. Но я знаю, в каком окне меня ждут.',
];

const lost = [
  'Записка в шляпе промокла. Чернила расплылись.', 'Флюгер скрипит. Забыла, куда он показывал в то утро.', 'Жеребец повернулся на звон ключей. Как же его зовут?',
  'Вместо последней строки остался сгиб бумаги.', 'Стук колёс обрывается посреди моста.',
  'Под стеклом белый прямоугольник. Я уже не помню, кто был на снимке.',
  'Следы обрываются у камня. Дальше только мокрый мох.', 'Я бросила камень в озеро. Кругов не осталось.',
  'С высоты видны все окна. В каком из них меня ждут?',
];

export function albumNote(s: SaveData, id: number) {
  return s.completed[id]==='erase' ? lost[id] : notes[id];
}

export function layout(id:number) {
  return { cols:id<2 ? 2 : id<5 ? 3 : 4, rows:id<3 ? 2 : id<7 ? 3 : 4 };
}

// Одна перестановка по циклу — ни один кусочек не стоит на своём месте.
export function shuffled(count:number, random=Math.random) {
  const tiles=Array.from({length:count},(_,i)=>i);
  for(let i=count-1;i>0;i--){
    const j=Math.floor(random()*i);
    [tiles[i],tiles[j]]=[tiles[j],tiles[i]];
  }
  return tiles;
}

export function shield(s:SaveData,id:number) {
  return hasFlag(s,'album_'+id);
}

export function difficulty(id:number, guardian:boolean, saved=0) {
  const level=Math.min(8,Math.max(0,id));
  const bonus=guardian ? .055 : 0;
  // Даже при семи пощажённых тенях последнее испытание сложнее восьмого.
  const relief=level===8 ? Math.min(saved,7)*.006 : 0;
  return {
    speed:.88+level*.071+bonus-relief,
    rate:.88+level*.052+bonus-relief,
    duration:4100+level*260+(guardian?550:0),
    warning:1000-level*40,
  };
}

export function fishingZone(i:number, tracker:boolean) {
  return {center:160+[0,18,-20,26,-28,9,-13][i], radius:22-i*1.5+(tracker?9:0), duration:1500-i*95};
}

export function memorySkills(s?:SaveData){
  const secrets=[5,6,7,8].filter(i=>s && hasFlag(s,'secret_'+i)).length;
  const memory=s?.memory??0;
  return {
    focus:(memory>=15?1.6:memory>=3?.95:0)+.25*secrets,
    recover:memory>=9?3:0,
  };
}

export const phaseHints:Record<string,string>={
  vane:'Ветер меняется. Следи за стрелкой.',
  stallion:'Удар копыт снизу. Уйди от меток.',
  letter:'Письмо вернётся. Уступи ему дорогу дважды.',
  rail:'Встречный поезд. Ищи просвет между шпалами.',
  case:'Стекло трескается. Не стой под осколками.',
  deer:'Два прыжка навстречу. Уйди с линии следов.',
  catfish:'Водоворот. Пропусти пузыри между волнами.',
  surveyor:'С карты исчезают линии. Следи за метками по краям.',
};
