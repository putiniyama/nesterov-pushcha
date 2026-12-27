import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COATS, COAT_NAMES, TRACE_COLORS, appleGrid, horseGrid, traceGrid} from '../src/art/polyana';
import {P} from '../src/art/palette';
import {battleEraseText, ENEMIES} from '../src/data/battles';
import {PONDS_TEXT} from '../src/data/ponds';
import {puzzle} from '../src/data/journey';
import {touchPrompt} from '../src/ui/touchHints';

test('Реплика о кляксе звучит один раз в Чистых Прудах и сохраняется в отдельном бою редактора',()=>{
  const line='Упавшая клякса теряет цвета';
  assert.equal(battleEraseText(ENEMIES.typo,'Ponds'),undefined);
  assert.deepEqual(PONDS_TEXT.typoErased,[line]);
  assert.equal(battleEraseText(ENEMIES.typo,'Editor'),line);
  assert.equal(battleEraseText(ENEMIES.hush,'Ponds'),ENEMIES.hush.eraseText);
});

test('У каждой масти свой след, у серого коня есть светлые пятна',()=>{
  assert.equal(new Set(TRACE_COLORS).size,4);
  COATS.forEach((coat,i)=>{
    assert.equal(TRACE_COLORS[i],coat.body);
    assert.ok(traceGrid(i).data.includes(coat.body));
    assert.ok(horseGrid(coat).data.includes(coat.body));
  });
  const grey=COAT_NAMES.indexOf('серый в яблоках');
  assert.equal(COATS[grey].spots,P.white);
  assert.ok(horseGrid(COATS[grey]).data.filter(c=>c===P.white).length>
    horseGrid({...COATS[grey],spots:undefined}).data.filter(c=>c===P.white).length);
});

test('Яблоко и имя вожака открывают независимые действия. В музее можно узнать табун без имени',()=>{
  assert.ok(appleGrid().data.includes(P.red));
  const acts=ENEMIES.stallion.acts;
  assert.equal(acts.find(a=>a.name==='Угостить яблоком')?.need,'polyana_apple');
  assert.equal(acts.find(a=>a.name==='Назвать по имени')?.need,'polyana_name');
  assert.doesNotMatch(puzzle(5,1,true).clue,/Сокол/);
  assert.equal(puzzle(5,1,true).options[puzzle(5,1,true).answer],'Ясная Поляна');
});

test('Сенсорные команды отражают активное действие и режим движения',()=>{
  assert.ok(touchPrompt('field').analog);
  assert.ok(!touchPrompt('menu').analog);
  assert.ok(touchPrompt('dodge').focus);
  assert.ok(!touchPrompt('dialog').focus);
  assert.equal(touchPrompt('dialog').stick,'');
  assert.equal(touchPrompt('sketch').back,'Отмена');
  assert.equal(touchPrompt('fishing').confirm,'Подсечь');
  assert.equal(touchPrompt('jump').confirm,'Прыжок');
  assert.equal(touchPrompt('bar').confirm,'Удар');
});
