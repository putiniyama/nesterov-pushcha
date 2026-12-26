import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapterHint, chapterStatus, points, routeTarget } from '../src/data/route';
import { completeLocation, newGame, newMeta, repairKeeper, setFlag } from '../src/state/GameState';
import { Slots, Storage } from '../src/state/storage';
import { mercyGain } from '../src/data/combat';
import { CALL_STORK, type ActInfo } from '../src/data/battles';
import { albumNote } from '../src/data/memory';

test('Стрелки на карте ведут по визуальному направлению тропы на всех точках маршрута',()=>{
  const s = newGame('nika',newMeta());
  const keys = ['left','right','up','down'] as const;
  s.unlocked = 8;
  points.forEach(({x,y,label},i)=>{
    s.current = i;
    assert.ok(label && x>108 && x<310 && y>30 && y<145);
    const reachable = new Set(keys.map(k => routeTarget(s,k)));
    if (i>0) assert.ok(reachable.has(i-1), `от точки ${i+1} нельзя вернуться к ${i}`);
    if (i<8) assert.ok(reachable.has(i+1), `от точки ${i+1} нельзя перейти к ${i+2}`);
  });
  // Верхний участок идёт справа налево: Опушка (1) ← Башня (2) ← Ясная Поляна (3)
  s.current = 0; assert.equal(routeTarget(s,'left'),1); assert.equal(routeTarget(s,'right'),0);
  s.current = 1; assert.equal(routeTarget(s,'right'),0); assert.equal(routeTarget(s,'left'),2);
  s.current = 2; assert.equal(routeTarget(s,'right'),1); assert.equal(routeTarget(s,'left'),3); assert.equal(routeTarget(s,'down'),3);
  // Левый поворот у Чистых Прудов (4): вверх → 3, вправо → 5
  s.current = 3; assert.equal(routeTarget(s,'up'),2); assert.equal(routeTarget(s,'right'),4); assert.equal(routeTarget(s,'left'),3);
  // Нижний участок идёт слева направо: 5 → 6 → 7 → 8 ↑ 9
  s.current = 4; assert.equal(routeTarget(s,'left'),3); assert.equal(routeTarget(s,'down'),5);
  s.current = 6; assert.equal(routeTarget(s,'left'),5); assert.equal(routeTarget(s,'right'),7);
  s.current = 7; assert.equal(routeTarget(s,'up'),8); assert.equal(routeTarget(s,'left'),6);
  s.current = 8; assert.equal(routeTarget(s,'down'),7);
});

test('Подсказка карты учитывает завершение, альбом и восстановление места',()=>{
  const s = newGame('master',newMeta());
  assert.equal(chapterStatus(s,1).action,'Войти в главу');
  completeLocation(s,0,'calm');
  completeLocation(s,1,'erase');
  assert.equal(chapterStatus(s,1).action,'Открыть альбом');
  assert.equal(chapterStatus(s,1).status,'Цвет вернулся');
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
  s.unlocked = 7;
  s.flags.push('tower_branch_first','tower_branch1','tower_branch2','page_7_2','page_7_0');
  assert.equal(chapterStatus(s,1).objective,'Ветки   2 / 5');
  assert.equal(chapterStatus(s,7).objective,'Найди Блёклого');
  s.flags.push('met_wave');
  assert.equal(chapterStatus(s,7).objective,'Отражения   2 / 7');
});

test('Стрелка вверх из Прудов ведёт к открытой Поляне, вверх от озера не открывает закрытую высоту',()=>{
  const s=newGame('nika',newMeta());
  s.current=s.unlocked=3;
  assert.equal(routeTarget(s,'up'),2);
  s.current=s.unlocked=7;
  assert.equal(routeTarget(s,'up'),7);
  assert.equal(routeTarget(s,'down'),6);
});

test('После сбора последней находки подсказка ведёт к следующему действию',()=>{
  const s=newGame('nika',newMeta());
  for(let i=0;i<5;i++)setFlag(s,'tower_branch'+i);
  for(let i=0;i<4;i++)setFlag(s,'ponds_scrap'+i);
  assert.equal(chapterStatus(s,1).objective,'Собери гнездо');
  assert.equal(chapterStatus(s,3).objective,'Иди в беседку');
  setFlag(s,'bridge_span0');
  assert.equal(chapterStatus(s,4).objective,'Найди Блёклого');
  setFlag(s,'bridge_nut');
  assert.equal(chapterStatus(s,4).objective,'Арки   1 / 3');
});

test('Скетчбук обновляет цель после гнезда и не выдаёт забытое имя',()=>{
  const s=newGame('nika',newMeta());
  assert.match(chapterHint(s,1),/веток/);
  s.flags.push('tower_nest');
  assert.match(chapterHint(s,1),/Флюгер/);
  s.completed[2]='erase';
  assert.doesNotMatch(albumNote(s,2),/Сокол/);
  s.completed[2]='spare';
  assert.match(albumNote(s,2),/Сокол/);
});
