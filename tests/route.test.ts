import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapterStatus, points, routeTarget } from '../src/data/route';
import { completeLocation, newGame, newMeta, repairKeeper, setFlag } from '../src/state/GameState';
import { Slots, Storage } from '../src/state/storage';
import { mercyGain } from '../src/data/combat';
import { CALL_STORK, type ActInfo } from '../src/data/battles';

test('Весь маршрут можно пролистать в обе стороны, у озера стрелка вверх ведёт на высоту',()=>{
  const s = newGame('nika',newMeta());
  points.forEach(({x,y,label},i)=>{
    s.current = i;
    assert.ok(label && x>108 && x<310 && y>30 && y<145);
    if (i>0) assert.equal(routeTarget(s,'left'),i-1);
    if (i<8) assert.equal(routeTarget(s,'right'),i+1);
    if (i===7) assert.equal(routeTarget(s,'up'),8);
    if (i===8) assert.equal(routeTarget(s,'down'),7);
  });
});

test('Подсказка карты учитывает завершение, альбом и восстановление места',()=>{
  const s = newGame('master',newMeta());
  assert.equal(chapterStatus(s,1).action,'Войти в главу');
  completeLocation(s,1,'erase');
  assert.equal(chapterStatus(s,1).action,'Открыть альбом');
  assert.equal(chapterStatus(s,1).status,'Место стёрто');
  setFlag(s,'album_1');
  assert.equal(chapterStatus(s,1).album,'Рисунок собран');
  assert.ok(repairKeeper(s));
  assert.equal(chapterStatus(s,1).status,'Цвет вернулся');
});

test('Бонус магии получает только первое обычное мирное действие Ники',()=>{
  const act:ActInfo = {name:'Поговорить', who:'nika', mercy:30, repeatMercy:10, lines:[]};
  assert.equal(mercyGain(act,false,6),33);
  assert.equal(mercyGain(act,true,6),10);
  assert.equal(mercyGain({...act,who:'stork'},false,6),30);
  assert.equal(mercyGain({...act,rhythm:true},false,10),30);
  assert.equal(mercyGain({...act,run:true},false,6),30);
  assert.equal(mercyGain({...act,mercy:0},false,6),0);
  assert.equal(mercyGain(CALL_STORK,false,6),CALL_STORK.mercy);
});

test('Сбой записи возвращает ошибку и оставляет предыдущие сохранения на месте',()=>{
  const old = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const values = new Map<string,string>();
  let full = false;
  const storage = {
    getItem:(key:string)=>values.get(key) ?? null,
    setItem(key:string,value:string) {
      if (full) throw Error('quota');
      values.set(key,value);
    },
  };
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true});
  try {
    const s = newGame('nika',newMeta());
    assert.equal(Slots.save(1,s),true);
    assert.equal(Storage.save(s),true);
    s.memory = 7;
    full = true;
    assert.equal(Slots.save(1,s),false);
    assert.equal(Storage.save(s),false);
    assert.equal(Storage.saveMeta(newMeta()),false);
    assert.equal(Slots.load(1)?.data.memory,0);
    assert.equal(Storage.loadSave()?.memory,0);
    full = false;
    assert.equal(Slots.save(1,s),true);
    assert.equal(Slots.load(1)?.data.memory,7);
  } finally {
    if (old) Object.defineProperty(globalThis,'localStorage',old);
    else Reflect.deleteProperty(globalThis,'localStorage');
  }
});

test('Скетчбук считает находки без служебных флагов и подсказывает следующую встречу',()=>{
  const s = newGame('nika',newMeta());
  s.flags.push('tower_branch_first','tower_branch1','tower_branch2','page_7_2','page_7_0');
  assert.equal(chapterStatus(s,1).objective,'Ветки   2 / 5');
  assert.equal(chapterStatus(s,7).objective,'Найди Блёклого');
  s.flags.push('met_wave');
  assert.equal(chapterStatus(s,7).objective,'Отражения   2 / 7');
});
