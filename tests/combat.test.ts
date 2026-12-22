import assert from 'node:assert/strict';
import {test} from 'node:test';
import {battleStats,challengeFor,compass,crosses,critical,Trial,trials,type TrialKind} from '../src/data/combat';
import {ENEMIES} from '../src/data/battles';
import {phaseHints} from '../src/data/memory';

const kinds=Object.keys(trials) as TrialKind[];

test('Все противники кроме учебного имеют испытание. Землемер сохраняет три фазы',()=>{
  const seen=new Set();
  for(const name of Object.keys(ENEMIES)){
    assert.equal(challengeFor(name,1),undefined);
    if(name==='scarecrow')continue;
    const kind=challengeFor(name,name==='surveyor'?3:2);
    assert.ok(kind,name);
    seen.add(kind);
  }
  assert.deepEqual(seen,new Set(kinds));
  assert.equal(challengeFor('surveyor',2),undefined);
  assert.equal(battleStats(8,true).minimum,3);
  assert.equal(Object.keys(phaseHints).length,8);
});

test('Крит требует точности, поздние волны опаснее, за тренировкой нет обязательной фазы',()=>{
  assert.equal(battleStats(0,false).minimum,0);
  for(let i=1;i<=8;i++){
    const boss=battleStats(i,true),prev=battleStats(i-1,true);
    assert.ok(boss.minimum>=2 && boss.minimum>=battleStats(i,false).minimum);
    assert.ok(boss.damage>=prev.damage && boss.immunity<prev.immunity && boss.barSpeed>prev.barSpeed);
    assert.ok(critical(39,boss.window));
    assert.ok(critical(39+boss.window,boss.window));
    assert.ok(!critical(38,boss.window));
    assert.ok(!critical(40+boss.window,boss.window));
  }
});

test('Снаряд не проскакивает сквозь Искру между кадрами и не задевает её за пределами пути',()=>{
  assert.ok(crosses(-7,0,9,0,2,3));
  assert.ok(crosses(0,8,0,-9,2,3));
  assert.ok(crosses(-5,5,5,-5,2,2));
  assert.ok(!crosses(-5,0,0,5,2,2));
  assert.ok(!crosses(-9,3,9,3,2,3));
  assert.ok(!crosses(4,0,8,0,2,3));
  assert.ok(crosses(0,0,0,0,2,3));
});

function play(kind:TrialKind,dt:number,random:()=>number,active:boolean){
  const t=new Trial(kind,8,true,random);
  let feedback=0,pressed=-1;
  while(!t.done){
    let dx=0,dy=0;
    if(active){
      if(kind==='jump' && t.progress>.54 && pressed!==t.index){pressed=t.index;t.press('confirm');}
      if(kind==='stamp' && t.inTime)t.press('confirm');
      if(kind==='wind' && t.inTime)t.press(compass[t.target]);
      if(kind==='tracks' && t.lane!==t.target)t.press(t.lane<t.target?'down':'up');
      if(kind==='glass'||kind==='atlas'||kind==='still'){
        if(Math.abs(t.x-t.tx)>3)dx=Math.sign(t.tx-t.x);
        if((kind==='glass'||kind==='atlas') && Math.abs(t.y-t.ty)>3)dy=Math.sign(t.ty-t.y);
      }
      if(kind==='tide' && Math.abs(t.y-t.tideY)>3)dy=Math.sign(t.tideY-t.y);
    }
    if(t.tick(dt,dx,dy)!==undefined)feedback++;
  }
  assert.equal(feedback,t.count);
  if(active)assert.equal(t.correct,t.count);
  else assert.ok(t.correct<=Math.floor(t.count/2));
}
for(const kind of kinds)test('Испытание '+kind+' проходимо с 20 до 120 кадров в секунду, бездействие не даёт победы',()=>{
  for(const dt of [1/20,1/30,1/60,1/120]){
    for(const seed of [0,.4,.6,.999]){
      play(kind,dt,()=>seed,true);
      play(kind,dt,()=>seed,false);
    }
  }
});

test('Нельзя перебрать стрелки на одном порыве ветра или спамить пробел до сигнала',()=>{
  for(const kind of ['stamp','wind'] as const){
    const t=new Trial(kind,6,true,()=>0);
    while(!t.done){
      if(kind==='stamp')t.press('confirm');
      else compass.forEach(k=>t.press(k));
      t.tick(.025,0,0);
    }
    assert.equal(t.correct,0);
  }
});

test('Каждого противника можно пощадить без гида, подарков и необязательных находок',()=>{
  for(const enemy of Object.values(ENEMIES)){
    const acts=enemy.acts.filter(a=>a.who==='nika'&&!a.need&&!a.check&&!a.callStork&&!a.run);
    let mercy=0;
    const used=new Set<string>();
    for(let turn=0;turn<20 && mercy<100;turn++){
      const gain=(a:typeof acts[number])=>used.has(a.name)?a.repeatMercy:a.mercy;
      const act=acts.sort((a,b)=>gain(b)-gain(a))[0];
      assert.ok(act,enemy.id);
      mercy+=gain(act);
      used.add(act.name);
    }
    assert.ok(mercy>=100,enemy.id);
  }
});
