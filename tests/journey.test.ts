import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chapters, encounter, keepers, progress, puzzle, resolve} from '../src/data/journey';
import {ENEMIES} from '../src/data/battles';
import {LOCATIONS} from '../src/data/locations';
import {roleOpen,repairKeeper,newGame,newMeta,completeLocation,completeEncounter,endingFor,finishRun,setFlag,isBadRoute,migrateSave} from '../src/state/GameState';

function run(erase='',skip=false){
  const s=newGame('nika',newMeta());
  completeLocation(s,0,'calm');
  for(let i=1;i<=4;i++){
    completeEncounter(s,'spare');
    if(i!==1 || !skip) completeEncounter(s,'spare');
    completeLocation(s,i,'spare');
  }
  for(let id=5;id<=8;id++){
    assert.equal(s.unlocked,id);
    const chapter=chapters[id-5];
    const fights=[];
    while(!s.completed[id]){
      const key=encounter(s,id);
      if(key){
        fights.push(key);
        assert.ok(ENEMIES[key].acts.length>=2);
        const result=key===erase?'erase':'spare';
        resolve(s,id,key,result);
        const after=structuredClone(s);
        resolve(s,id,key,result);
        assert.deepEqual(s,after);
      }else{
        const i=progress(s,id);
        assert.ok(i<chapter.count);
        setFlag(s,'page_'+id+'_'+i);
        assert.equal(progress(migrateSave(JSON.parse(JSON.stringify(s))),id),i+1);
      }
    }
    assert.deepEqual(fights,[...chapter.foes,keepers[id-5]]);
  }
  return s;
}

test('девять локаций связаны со сценами, у каждой загадки один ответ',()=>{
  LOCATIONS.forEach((l,i)=>{assert.equal(l.id,i);assert.ok(l.scene);});
  for(const id of [5,8]) for(let i=0;i<chapters[id-5].count;i++){
    const q=puzzle(id,i);
    assert.equal(new Set(q.options).size,3);
    assert.ok(q.options[q.answer]);
    if(id===8) assert.equal(q.options[q.answer],LOCATIONS[i].name);
  }
});
test('все мирные встречи и страницы дают Чистый лист',()=>{
  const s=run();
  assert.equal(s.memory,22);
  assert.equal(endingFor(s),'blank');
  s.flags=s.flags.filter(f=>f!=='page_7_2');
  assert.equal(endingFor(s),'good');
  assert.equal(endingFor(run('',true)),'good');
});
test('порядок финалов и повторные прохождения',()=>{
  const meta=newMeta();
  for(const key of ['moth','deer','surveyor','','reed'])finishRun(meta,run(key));
  assert.deepEqual(meta.endingsSeen,['good','bad','blank']);
  assert.equal(meta.runsCompleted,5);
});
test('ровно 30 процентов допускают хороший финал, больше — нет',()=>{
  const s=run();
  s.memory=7;s.emptiness=3;
  assert.equal(isBadRoute(s),false);
  s.memory--;
  assert.equal(isBadRoute(s),true);
});

test('прохождения открывают роли, восстановление доступно только один раз',()=>{
  const meta=newMeta();
  assert.equal(roleOpen('master',meta),false);
  finishRun(meta,run('case'));
  assert.ok(roleOpen('tracker',meta));
  assert.ok(roleOpen('master',meta));
  assert.equal(roleOpen('musician',meta),false);
  finishRun(meta,run());
  assert.ok(roleOpen('musician',meta));
  const s=newGame('master',meta);
  completeLocation(s,0,'calm');
  completeLocation(s,1,'erase');
  assert.ok(repairKeeper(s));
  assert.equal(s.erasedKeepers,0);
  assert.equal(s.memory,1);
  assert.equal(s.emptiness,0);
  completeLocation(s,2,'erase');
  assert.equal(repairKeeper(s),false);
});

test('Финал для всех 256 сочетаний теней и 15 вариантов числа развеянных Блёклых',()=>{
  const counts={good:0,bad:0,blank:0};
  for(let mask=0;mask<256;mask++)for(let erased=0;erased<=14;erased++){
    const s=newGame('nika',newMeta());
    completeLocation(s,0,'calm');
    for(let i=0;i<14;i++)completeEncounter(s,i<erased?'erase':'spare');
    for(let i=1;i<=8;i++){
      if(i===8 && isBadRoute(s))setFlag(s,'locked_eraser');
      completeLocation(s,i,mask & (1<<(i-1))?'erase':'spare');
    }
    for(const chapter of [7,8])for(let i=0;i<chapter;i++)setFlag(s,'page_'+chapter+'_'+i);
    const ending=endingFor(s);
    assert.equal(ending,mask!==0 || erased>=7?'bad':erased?'good':'blank');
    assert.equal(s.memory+s.emptiness,22);
    assert.equal(s.completed.filter(Boolean).length,9);
    counts[ending]++;
  }
  assert.deepEqual(counts,{good:6,bad:3833,blank:1});
});

test('При пропуске встреч итог учитывает выбор перед последним боем',()=>{
  const s=newGame('nika',newMeta());
  completeLocation(s,0,'calm');
  for(let i=1;i<=7;i++)completeLocation(s,i,'spare');
  for(let i=0;i<12;i++)completeEncounter(s,i<6?'erase':'spare');
  assert.equal(isBadRoute(s),true);
  setFlag(s,'locked_eraser');
  completeLocation(s,8,'spare');
  assert.equal(isBadRoute(s),false);
  assert.equal(endingFor(s),'bad');
});
