import {beakTip,storkFrame,storkPoses,STORK_W,STORK_H,storkPortrait} from '../src/art/stork';
import {beast} from '../src/art/beasts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ENEMIES} from '../src/data/battles';
import {isShadow, shadows} from '../src/data/shadows';
import {keepers} from '../src/data/journey';
import {LOCATIONS} from '../src/data/locations';
import {enemyGrid, residentGrid} from '../src/art/enemyFrames';
import {nikaBattle,storkBattle} from '../src/art/partyFrames';
import {edge,enemyFrames,ground,heroFrames,ink} from '../src/art/spriteInk';
import type {PixelGrid} from '../src/art/pixels';

function checkFrame(g:PixelGrid,label:string){
  assert.equal(g.w,edge,label);
  assert.equal(g.h,edge,label);
  // Чистая рамка: рога, крылья и кончик карандаша не пересекают границу кадра.
  for(let i=0;i<edge;i++){
    assert.ok(!g.get(i,0)&&!g.get(i,edge-1)&&!g.get(0,i)&&!g.get(edge-1,i),label);
  }
  const base=g.data.slice(edge*(ground+1),edge*(ground+2));
  assert.ok(base.includes(ink),label+' — нет опоры');
  return g.data.join('|');
}

test('У каждого противника свои кадры стойки, атаки и реакции, с общей линией опоры',()=>{
  for(const id of Object.keys(ENEMIES)){
    const frames=enemyFrames.map(f=>checkFrame(enemyGrid(id,f),id+' '+f));
    assert.equal(new Set(frames).size,frames.length,id);
  }
});

test('У героев не срезаны края и различаются фазы замаха, удара, защиты и падения',()=>{
  for(const paint of [nikaBattle,storkBattle]){
    const poses=new Map(heroFrames.map(f=>[f,checkFrame(paint(f),paint.name+' '+f)]));
    const order=['idle','ready','step','swing','strike','recover','defend','hurt','down'] as const;
    assert.equal(new Set(order.map(f=>poses.get(f))).size,order.length,paint.name);
  }
});

test('Сокол бежит в четыре такта и в обоих окрасах сохраняет опору',()=>{
  for(const mood of ['idle','happy'] as const){
    const frames=[0,1,2,3].map(i=>checkFrame(beast('stallion',mood,i),'trot '+mood+i));
    assert.equal(new Set(frames).size,4);
  }
});

test('Тимофей на карте опирается на лапы, а в бою след начинается на кончике клюва',()=>{
  const frames=storkPoses.map(pose=>{
    const g=storkFrame(pose);
    assert.equal(g.w,STORK_W);
    assert.equal(g.h,STORK_H);
    const flying=pose.startsWith('fly')||pose==='glide';
    assert.equal(g.data.slice(-STORK_W).includes(ink),!flying,pose);
    return g.data.join('|');
  });
  assert.equal(new Set(frames).size,storkPoses.length);
  const strike=storkBattle('strike');
  assert.ok(strike.get(beakTip.x,beakTip.y));
  assert.equal(strike.get(beakTip.x+1,beakTip.y),ink);
  const portrait=storkPortrait();
  assert.deepEqual([portrait.w,portrait.h],[32,32]);
});

test('Все роли Ники различимы, а движение в бою остаётся внутри кадра',()=>{
  const roles=['nika','tracker','musician','master'];
  for(const frame of heroFrames){
    const variants=roles.map(id=>checkFrame(nikaBattle(frame,id),id+' '+frame));
    assert.equal(new Set(variants).size,roles.length,frame);
  }
});

test('В каждой сюжетной главе Хранитель просит помощи против отдельной тени',()=>{
  const silhouettes = new Set<string>();
  const ids = ['vane','stallion','letter','rail',...keepers];
  assert.equal(ids.length, LOCATIONS.length-1);
  ids.forEach((id,i)=>{
    assert.ok(isShadow(id));
    assert.ok(shadows[id].request.includes(ENEMIES[id].name));
    assert.notEqual(ENEMIES[id].name,LOCATIONS[i+1].keeper);
    for(const pose of enemyFrames){
      const helper = checkFrame(residentGrid(id,pose),id+' helper '+pose);
      assert.notEqual(helper,enemyGrid(id,pose).data.join('|'));
    }
    silhouettes.add(enemyGrid(id,'idle').silhouette(ink).data.join('|'));
  });
  assert.equal(silhouettes.size,ids.length);
});
