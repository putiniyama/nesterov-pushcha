import {test} from 'node:test';
import assert from 'node:assert/strict';
import {difficulty,fishingZone,layout,notes,shield,shuffled} from '../src/data/memory';
import {LOCATIONS} from '../src/data/locations';
import {newGame,newMeta,setFlag,repairKeeper,completeLocation,endingFor} from '../src/state/GameState';
import {puzzle} from '../src/data/journey';
import {HEROES} from '../src/data/story';
import {ITEMS} from '../src/data/items';

test('Все листы альбома собираются попарными обменами без готовых фрагментов',()=>{
  for(const {id} of LOCATIONS){
    const {cols,rows}=layout(id),count=cols*rows;
    assert.ok(notes[id]);
    for(const value of [0,.23,.731,.99999]){
      const a=shuffled(count,()=>value);
      assert.equal(new Set(a).size,count);
      assert.ok(a.every((v,i)=>v!==i));
      for(let i=0;i<count;i++){
        const j=a.indexOf(i);
        assert.ok(j>=i);
        [a[i],a[j]]=[a[j],a[i]];
      }
      assert.ok(a.every((v,i)=>i===v));
    }
  }
});
test('Щит помнит только свою главу и переживает сохранение',()=>{
  const s=newGame('nika',newMeta());
  setFlag(s,'album_3');
  setFlag(s,'album_3');
  assert.equal(shield(JSON.parse(JSON.stringify(s)),3),true);
  assert.equal(shield(s,4),false);
  assert.equal(s.flags.length,1);
});
test('Темп и длина атак растут до последней главы даже с семью спасёнными Хранителями',()=>{
  for(let i=1;i<=8;i++){
    const a=difficulty(i-1,true), b=difficulty(i,true,i-1);
    assert.ok(b.speed>a.speed&&b.rate>a.rate&&b.duration>a.duration&&b.warning<a.warning);
    assert.ok(b.duration>difficulty(i,false).duration);
  }
});
test('Все семь зон находятся в пределах хода поплавка, прицел сужается',()=>{
  for(const tracker of [true,false])for(let i=0;i<7;i++){
    const zone=fishingZone(i,tracker);
    assert.ok(zone.center-zone.radius>=96&&zone.center+zone.radius<=224);
    if(i)assert.ok(zone.radius<fishingZone(i-1,tracker).radius&&zone.duration<fishingZone(i-1,tracker).duration);
  }
});
test('При стирании главы загадка меняется, правильная точка на карте остаётся той же',()=>{
  for(let i=1;i<8;i++){
    const a=puzzle(8,i),b=puzzle(8,i,true);
    assert.notEqual(a.clue,b.clue);
    assert.equal(b.options[b.answer],LOCATIONS[i].name);
  }
});
test('Лечение предметами уменьшено вдвое с округлением до целых ОЗ',()=>{
  assert.deepEqual(['pie','berries','feather'].map(k=>ITEMS[k].heal),[20,10,53]);
  for(const h of HEROES)assert.ok(ITEMS.feather.heal<h.stats.hp);
});
test('Мастер может исправить потерю перед финалом, пощада после фиксации пути её не отменяет',()=>{
  const s=newGame('master',newMeta());
  completeLocation(s,0,'calm');
  for(let i=1;i<8;i++)completeLocation(s,i,i===5?'erase':'spare');
  const locked=structuredClone(s);
  setFlag(locked,'locked_eraser');
  assert.equal(repairKeeper(locked),false);
  completeLocation(locked,8,'spare');
  assert.equal(repairKeeper(locked),false);
  assert.equal(endingFor(locked),'bad');
  assert.ok(repairKeeper(s));
  completeLocation(s,8,'spare');
  assert.equal(endingFor(s),'good');
});
