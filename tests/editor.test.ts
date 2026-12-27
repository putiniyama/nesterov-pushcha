import {test} from 'node:test';
import assert from 'node:assert/strict';
import {corner,towerLevel} from '../src/art/arenas';
import {GALLERY, LANDING1, LANDING2, YARD} from '../src/art/tower';
import {chapterState, opponents} from '../src/state/editor';
import {canEnter} from '../src/state/GameState';
import {ENEMIES} from '../src/data/battles';
import {LOCATIONS} from '../src/data/locations';
import {HEROES} from '../src/data/story';

test('Место встречи на башне определяется по ногам игрока, включая стыки лестниц',()=>{
  for(const [x,y,w,h] of [LANDING1, LANDING2])
    assert.equal(towerLevel(x+w/2,y+h/2),'stairs');
  assert.equal(towerLevel(300, YARD[1]), 'yard');
  assert.equal(towerLevel(300, YARD[1]-1), 'stairs');
  assert.equal(towerLevel(298, GALLERY[1]+GALLERY[3]), 'gallery');
  assert.equal(towerLevel(298, GALLERY[1]+GALLERY[3]+1), 'stairs');
});

test('Редактор открывает каждую главу для любой роли, не меняя прохождение других глав',()=>{
  assert.equal(opponents.length,LOCATIONS.length);
  assert.deepEqual(opponents.flat().sort(), Object.keys(ENEMIES).sort());
  for(const {id} of LOCATIONS)for(const hero of HEROES){
    const save=chapterState(id,hero.id);
    assert.equal(save.heroId,hero.id);
    assert.equal(save.current,id);
    assert.ok(canEnter(save,id));
    assert.equal(save.completed.filter(Boolean).length,id);
    save.flags.push('test');
    for(const enemy of opponents[id]){
      const battle=chapterState(id,hero.id,enemy);
      assert.ok(canEnter(battle,id));
      assert.ok(!battle.flags.includes('test'));
    }
  }
});

test('Фон соответствует ближайшему углу доступной площади, включая линии раздела',()=>{
  for(const [id,mx,my] of [[2,320,191],[3,280,194.5]] as const){
    for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
      assert.deepEqual(corner(id,mx+dx,my+dy),{right:dx>=0,bottom:dy>=0});
    }
  }
});
