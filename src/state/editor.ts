import { STOPS } from '../data/bridge';
import { chapters, keepers } from '../data/journey';
import { completeEncounter, completeLocation, newGame, newMeta } from './GameState';

export const opponents = [
  ['scarecrow'], ['draft','pigeon','vane'], ['gadfly','saddle','stallion'],
  ['typo','hush','letter'], STOPS.map(stop=>stop.enemy),
  ...chapters.map((chapter,i)=>[...chapter.foes,keepers[i]]),
];

// Каждый запуск независим. Предыдущие главы пройдены мирно, текущая открыта для игры.
export function chapterState(id:number, hero:string, enemy?:string) {
  const s=newGame(hero,newMeta());
  s.current=id;
  for(let i=0;i<id;i++){
    completeLocation(s,i,i===0?'calm':'spare');
    if(i>0){completeEncounter(s,'spare');completeEncounter(s,'spare');}
  }
  if(id>=3) s.guide={present:false,gone:'farewell',seen:['hello','after1','after2','farewell']};
  if(id>=5)s.items.push('ticket');
  if(id>=6)s.flags.push('gift_case');
  if(id>=7)s.flags.push('gift_deer');
  if(enemy){
    if(id===1)s.flags.push('tower_compass','tower_oil');
    if(id===2)s.flags.push('polyana_name','polyana_apple');
    if(id===3)s.flags.push('ponds_poem');
    if(id===4)s.flags.push('bridge_span0','bridge_span1','bridge_span2');
    if(id>=5)for(let i=0;i<chapters[id-5].count;i++)s.flags.push('page_'+id+'_'+i);
    if(id>=2)s.items.push('feather');
    if(id>=3)s.items.push('horseshoe');
    if(id>=4)s.items.push('stamp');
  }
  return s;
}
