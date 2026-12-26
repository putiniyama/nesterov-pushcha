import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trails,routeTo,canWalk,secretNotes} from '../src/data/trails';
import {arch,samples,trace,direction,sketches,type Point} from '../src/data/drawing';
import {ARCH_CENTERS} from '../src/art/viaduct';
import {LOCATIONS} from '../src/data/locations';
import {newGame,newMeta,setFlag} from '../src/state/GameState';
import {chapters,progress,resolve,encounter,keepers} from '../src/data/journey';
import {memorySkills,phaseHints} from '../src/data/memory';

test('Карандаш проходит все контуры мышью и стрелками, пропуск свода не засчитывается',()=>{
  const map:Point[]=LOCATIONS.slice(0,8).map(l=>[32+l.x*.8,14+l.y*.8]);
  for(const path of [...Object.values(sketches),...ARCH_CENTERS.slice(1,-1).map(arch),map]){
    const pts=samples(path);
    let n=0;
    for(const [x,y] of pts){
      assert.ok(x>0 && x<320 && y>31 && y<148);
      n=trace(pts,n,x,y);
    }
    assert.equal(n,pts.length-1);
    for(let j=0;j<pts.length-1;j++)assert.ok(['left','right','up','down'].includes(direction(pts,j)));
  }
  assert.equal(trace(samples(arch(ARCH_CENTERS[1])),0,ARCH_CENTERS[1]+25,110),0);
});

test('Все места, противники и тайники достижимы в обе стороны, включая дальние ряды',()=>{
  for(let id=5;id<=8;id++){
    const trail=trails[id],from:Point=[12,148];
    assert.equal(trail.pages.length,chapters[id-5].count);
    const points=[from,...trail.pages,trail.secret,trail.encounter];
    for(const a of points)for(const b of points){
      const path=routeTo(id,a,b);
      assert.deepEqual(path.at(-1),b);
      let [x,y]=a;
      for(const [u,v] of path){
        for(let i=1;i<=12;i++)assert.ok(canWalk(id,x+(u-x)*i/12,y+(v-y)*i/12));
        x=u;y=v;
      }
    }
    const [x,y]=trail.obstacles[0];
    assert.deepEqual(routeTo(id,from,[x,y]),[]);
  }
});

test('Страницы в обратном порядке, повторное сохранение и встречи без пропусков',()=>{
  for(let id=5;id<8;id++){
    let s=newGame('nika',newMeta());
    s.unlocked=id;
    const chapter=chapters[id-5];
    const foes=[];
    for(let i=chapter.count-1;i>=0;i--){
      for(let j=0;j<2;j++)setFlag(s,'page_'+id+'_'+i);
      s=JSON.parse(JSON.stringify(s));
      assert.equal(progress(s,id),chapter.count-i);
      const enemy=encounter(s,id);
      if(enemy){foes.push(enemy);resolve(s,id,enemy,'spare');}
    }
    assert.deepEqual(foes,[...chapter.foes,keepers[id-5]]);
    assert.equal(s.completed[id],'spare');
  }
});

test('Способности открываются по памяти, каждый тайник учитывается один раз',()=>{
  const s=newGame('nika',newMeta());
  assert.deepEqual(memorySkills(s),{focus:0,recover:0});
  s.memory=3;
  assert.equal(memorySkills(s).focus,.95);
  s.memory=9;
  assert.equal(memorySkills(s).recover,3);
  s.memory=15;
  for(let i=5;i<=8;i++)setFlag(s,'secret_'+i);
  setFlag(s,'secret_5');
  assert.equal(memorySkills(s).focus,2.6);
  assert.equal(secretNotes(s).length,4);
  for(const key of ['vane','stallion','letter','rail',...keepers])assert.ok(phaseHints[key]);
});
