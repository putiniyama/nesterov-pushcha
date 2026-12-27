import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beginChapter, restartChapter, newGame, newMeta, completeLocation, setFlag } from '../src/state/GameState';
import { Storage, Slots } from '../src/state/storage';

test('Слоты и автосохранение независимы, миграция исправляет координаты, предметы и старые поля',t=>{
  const values = new Map<string,string>();
  const old = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(k:string)=>values.get(k)??null,
    setItem:(k:string,v:string)=>values.set(k,v),
    removeItem:(k:string)=>values.delete(k),
  }});
  t.after(()=>{
    if(old) Object.defineProperty(globalThis,'localStorage',old);
    else Reflect.deleteProperty(globalThis,'localStorage');
  });
  const s=newGame('nika',newMeta());
  for(let n=1;n<=3;n++){
    completeLocation(s,n-1,n===1?'calm':n===2?'erase':'spare');
    setFlag(s,'album_'+n);
    assert.ok(Slots.save(n,s));
  }
  const chapter=structuredClone(s);
  chapter.current=3;
  beginChapter(chapter,3);
  chapter.hp=17;
  chapter.items.pop();
  setFlag(chapter,'ponds_poem');
  Storage.save(chapter);
  const resumed=Storage.loadSave()!;
  assert.deepEqual(resumed,chapter);
  beginChapter(resumed,3);
  assert.equal(resumed.hp,17);
  const reset=restartChapter(resumed);
  assert.equal(reset.hp,undefined);
  assert.deepEqual(reset.items,s.items);
  assert.deepEqual(reset.flags,s.flags);
  assert.deepEqual(reset.completed,s.completed);
  assert.deepEqual(reset.checkpoint,chapter.checkpoint);
  completeLocation(resumed,3,'spare');
  assert.equal(resumed.hp,undefined);
  assert.equal(resumed.checkpoint,undefined);

  // Старый слот и сохранённая в нём промежуточная точка остаются нетронутыми.
  const legacy = structuredClone(s);
  legacy.current = 3;
  legacy.flags.push('ponds_scrap0', 'ponds_typo_spare');
  legacy.memory++;
  const oldSlot = { ...legacy, checkpoint: structuredClone(legacy) };
  oldSlot.flags.push('ponds_scrap1');
  oldSlot.items.pop();
  Slots.save(3, oldSlot);
  const continued = Slots.load(3)!.data;
  assert.deepEqual(continued, oldSlot);
  const fresh = restartChapter(continued);
  assert.deepEqual(fresh.flags, s.flags);
  assert.deepEqual(fresh.items, s.items);
  assert.equal(fresh.memory, s.memory);
  assert.ok(Storage.save(fresh));
  assert.deepEqual(Storage.loadSave(), fresh);
  assert.deepEqual(Slots.load(3)!.data, oldSlot);

  Storage.save(s);
  assert.deepEqual(Storage.loadSave(),s);
  Storage.resetAll();
  assert.equal(Storage.loadSave(),null);
  for(let n=1;n<=3;n++)assert.equal(Slots.load(n)?.data.unlocked,n);
  const prefix='nesterov-pushcha/';
  const key=prefix+'save-v1';
  values.set(key,JSON.stringify({...s,current:99,unlocked:88,items:['pie','unknown','constructor'],flags:[1,'x','x'],power:undefined}));
  const fixed=Storage.loadSave()!;
  assert.deepEqual([fixed.current,fixed.unlocked,fixed.power],[3,3,0]);
  assert.deepEqual(fixed.items,['pie']);
  assert.deepEqual(fixed.flags,['x']);
  values.set(key,JSON.stringify({...s,items:undefined,flags:undefined}));
  assert.deepEqual(Storage.loadSave()?.items,['pie','berries','berries']);
  for(const bad of ['{','{"version":1}',JSON.stringify({...s,completed:[null]}),JSON.stringify({...s,guide:null})]){
    values.set(key,bad);
    values.set(prefix+'slot-2','{"savedAt":1,"data":'+bad+'}');
    assert.equal(Storage.loadSave(),null);
    assert.equal(Slots.load(2),null);
    assert.equal(Slots.load(3)?.data.unlocked,3);
    assert.equal(values.get(key),bad);
  }
  values.set(prefix+'meta-v1','{"version":1,"runsCompleted":3,"endingsSeen":null}');
  assert.deepEqual(Storage.loadMeta(),{...newMeta(),runsCompleted:3});
});
