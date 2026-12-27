from playwright.sync_api import sync_playwright
import os
from pathlib import Path

# Run against a local Vite server. This context never touches a player's storage.
chapters = [
 ['scarecrow'], ['draft','pigeon','vane'], ['gadfly','saddle','stallion'],
 ['typo','hush','letter'], ['nut','horn','rail'], ['moth','photo','case'],
 ['wolf','lost','deer'], ['wave','reed','catfish'], ['surveyor']
]
places = ['Opushka','Tower','Polyana','Ponds','Bridge'] + ['Journey']*4
out = os.environ.get('BATTLE_SCREENS')
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    t=browser.new_page(viewport={'width':960,'height':540})
    errors=[]
    t.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
    t.goto(os.environ.get('GAME_URL','http://127.0.0.1:5173/'))
    t.wait_for_function("()=>window.game?.scene.isActive('Title')")
    # Общие спрайты создаются только после выбора «Новая игра».
    t.keyboard.press("Enter")
    t.wait_for_function("()=>window.game?.scene.isActive('Intro')")
    t.evaluate("""async()=>{
      const src=performance.getEntriesByType('resource').find(r=>r.name.includes('/state/storage.ts')).name;
      const {Session,Storage}=await import(src);
      const {newGame,newMeta}=await import('/src/state/GameState.ts');
      window.active=()=>game.scene.getScenes(true)[0];
      window.snapshot=()=>JSON.stringify(Session.save);
      window.persisted=()=>Storage.loadSave();
      window.prepare=(cfg)=>{
        const s=Session.save=newGame('nika',newMeta());
        s.current=s.unlocked=cfg.returnData.id;
        for(let i=0;i<s.current;i++)s.completed[i]=i?'spare':'calm';
        if(s.current===4){
          for(const [i,key] of ['nut','horn','rail'].entries()){
            s.flags.push('bridge_span'+i);
            if(key===cfg.enemy)break;
            s.flags.push('bridge_'+key);
          }
        }
        s.memory=s.current*2;
        s.guide.present=s.current<3;
        s.guide.gone=s.current>=3?'farewell':null;
        s.flags.push('tower_compass','tower_oil','polyana_apple','polyana_name','ponds_poem');
        if(s.current>=6)s.flags.push('gift_case');
        if(s.current>=7)s.flags.push('gift_deer');
        s.items.push('feather','stamp','horseshoe','pie','berries');
        if(s.current>=5){
          const count=[5,5,7,8][s.current-5];
          for(let j=0;j<count;j++)s.flags.push('page_'+s.current+'_'+j);
          for(const key of ['moth','photo','wolf','lost','wave','reed']){
            if(cfg.enemy===key)break;
            s.flags.push('met_'+key);
          }
        }
        if(cfg.bag)s.items=cfg.bag;
        if(cfg.bad){
          s.heroId='master';s.completed[1]='erase';s.erasedKeepers=s.emptiness=1;
        }
        if(cfg.album)s.flags.push('album_'+s.current);
        if(cfg.legacy){
          // Слот с частично собранным гнездом и двумя боями, созданный до контрольных точек.
          s.flags=['opushka_training','tower_hello','tower_gap1','tower_branch0','tower_oil',
                   'tower_draft_erase','tower_pigeon_spare'];
          s.memory=s.emptiness=1;
          s.power=2;
          Storage.save(s);
          Session.save=Storage.loadSave();
        }
        active().scene.start('Battle',cfg);
      };
      const playTrial=(b,a,pressed)=>{
        const press=k=>b.onDown(k,{repeat:false});
        if(a.kind==='wind' && a.inTime)press(['up','right','down','left'][a.target]);
        if(a.kind==='stamp' && a.inTime)press('confirm');
        if(a.kind==='jump' && a.progress>.55 && pressed!==a.index){press('confirm');pressed=a.index;}
        if(a.kind==='tracks' && a.lane!==a.target)press(a.lane<a.target?'down':'up');
        if(a.kind==='glass'||a.kind==='atlas'||a.kind==='still'){
          if(Math.abs(a.x-a.tx)>3)press(a.x<a.tx?'right':'left');
          if((a.kind==='glass'||a.kind==='atlas') && Math.abs(a.y-a.ty)>3)press(a.y<a.ty?'down':'up');
        }
        if(a.kind==='tide' && Math.abs(a.y-a.tideY)>3)press(a.y<a.tideY?'down':'up');
        return pressed;
      };
      window.wave=async (kind,turn,success)=>{
        const b=active();
        game.loop.sleep();
        b.turn=turn-1;
        b.attackDeck=[kind];
        b.members.forEach(m=>{m.normal=m.normal??m.maxHp;m.hp=m.maxHp=200;}); // isolate patterns from retry transitions
        b.protectedByAlbum=false;
        b.mode='busy';
        if(kind==='gallop')b.runAlong=b.enemy.acts.find(a=>a.run);
        let complete=false,peak=0, Trial, pressed=-1, ticks=0, failure;
        b.enemyTurn().then(()=>complete=true).catch(e=>failure=e);
        try{
          for(;ticks<560 && !complete;ticks++){
            if(failure)throw failure;
            if(b.mode==='text'||b.mode==='dialog')b.onDown('confirm',{repeat:false});
            const a=b.trial;
            b.held.clear();
            if(a){
              Trial=a;
              if(success){
                pressed=playTrial(b,a,pressed);
              }
            }
            b.sys.step(b.time.now+25,25);
            peak=Math.max(peak,b.bullets.length);
            await Promise.resolve();
          }
          if(!complete||b.tele.length||b.bullets.length||b.trialView||b.mode==='trial') throw Error('unfinished '+kind+' '+b.mode);
          if(!Trial && !peak)throw Error('empty '+kind);
          if(Trial && (success ? Trial.correct!==Trial.count : Trial.correct>=Trial.count))throw Error(Trial.kind+' '+Trial.correct+'/'+Trial.count);
          if(Trial && b.guardian && turn<=b.stats.minimum && b.turn!==(Trial.passed?turn:turn-1))throw Error('unearned phase');
          return [Trial?.kind||kind,b.turnHits,peak];
        }finally{
          b.held.clear();
          game.loop.wake();
        }
      };
      window.playBattle=async path=>{
        const b=active();
        game.loop.sleep();
        const press=k=>b.onDown(k,{repeat:false});
        let lastMercy=b.mercy;
        const actors=[b.enemySpr,...b.members.map(m=>m.spr)];
        const origins=actors.map(s=>[s.x,s.y]);
        const observed=actors.map(()=>new Set());
        let pressed=-1,stage=null, rounds=0,usedBag=false;
        try{
          for(let i=0;i<9000&&!b.leaving;i++){
            b.held.clear();
            if(b.mode==='text'||b.mode==='dialog')press('confirm');
            else if(b.mode==='cmd'){
              let cmd=path==='erase'?0:b.mercy>=100?3:1;
              if(b.members.length===1 && b.members[0].hp<36 && b.items.includes('feather') && cmd!==3)cmd=2;
              if(path==='spare' && b.mercy>=100 && b.memberIdx===1 && b.members[0].plan?.cmd==='spare'){
                cmd=2;usedBag=true;
              }
              for(let j=0;j<5 && b.cmdSel!==cmd;j++)press('right');
              press('confirm');
            }else if(b.mode==='list'){
              let choice=0;
              if(b.cmdSel===1 && b.listItems[0].label!==b.enemy.name){
                const candidates=b.listItems.map((item,index)=>{
                  const act=b.enemy.acts.find(a=>a.name===item.label);
                  const score=!act?0:b.actsUsed.has(act.name)?act.repeatMercy:act.mercy;
                  return {index,score};
                }).sort((a,b)=>b.score-a.score);
                choice=candidates[0].index;
              }
              if(b.cmdSel===2 && b.listItems.length>2)choice=usedBag?6:b.items.indexOf('feather');
              for(let j=0;j<10 && b.listSel!==choice;j++)press('right');
              if(!b.listTexts[choice].visible)throw Error('invisible item');
              press('confirm');
            }else if(b.mode==='bar'){
              if(b.bars.some(a=>!a.stopped && a.x>=39 && a.x<48))press('confirm');
            }else if(b.beatInput && b.boxText.text.endsWith('●'))press('confirm');
            else if(b.mode==='dodge'){
              // Выбираем направление по видимым препятствиям и их скоростям.
              let best=-Infinity,dir=[];
              for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++){
                const len=Math.hypot(x,y)||1;
                let score=0;
                for(let n=1;n<=10;n++){
                  const sec=n*.035;
                  const px=Math.min(198,Math.max(122,b.spark.x+(x*72/len+b.wind)*sec));
                  const py=Math.min(98,Math.max(44,b.spark.y+y*72/len*sec));
                  score-=Math.hypot(px-160,py-71)*.004;
                  for(const o of b.bullets){
                    if(o.harmless>sec)continue;
                    const ox=o.orbit?o.orbit.cx+o.orbit.r*Math.cos(o.orbit.a+o.orbit.w*sec):o.img.x+o.vx*sec;
                    const oy=o.orbit?o.orbit.cy+o.orbit.r*Math.sin(o.orbit.a+o.orbit.w*sec):o.img.y+o.vy*sec;
                    const distance=Math.max(Math.abs(px-ox)-o.w/2,Math.abs(py-oy)-o.h/2);
                    if(distance<8)score-=(distance<2?80:8-distance)/n;
                  }
                }
                if(score>best){best=score;dir=[x,y];}
              }
              if(dir[0])press(dir[0]>0?'right':'left');
              if(dir[1])press(dir[1]>0?'down':'up');
            }else if(b.mode==='trial'){
              const a=b.trial;
              if(a!==stage){pressed=-1;stage=a;}
              pressed=playTrial(b,a,pressed);

            }
            b.sys.step(b.time.now+25,25);
            await Promise.resolve();
            if(b.members.some(m=>m.plan?.cmd==='fight') && b.mercy>lastMercy)
              throw Error('mercy after strike '+b.enemy.id+' '+b.turn);
            lastMercy=b.mercy;
            if(!b.leaving)actors.forEach((s,j)=>{
              if(s.angle!==0||s.x!==origins[j][0]||s.y!==origins[j][1])
                throw Error('sliding actor '+s.texture.key+' '+s.frame.name);
              observed[j].add(s.frame.name);
            });
            if(b.turn>rounds)rounds=b.turn;
          }
          if(!b.leaving)throw Error('stalled '+b.mode+' '+b.enemy.id+' '+b.turn+' '+b.mercy);
          if(path==='erase'&&b.enemyHp===0){
            for(const f of ['ready','swing','strike','recover']){
              if(!observed[1].has(f))throw Error('missing attack frame '+f);
            }
            if(!observed[0].has('hurt'))throw Error('no hit reaction');
          }
          if(usedBag && b.items.length!==8)throw Error('lost reserved item');
          return {rounds,hp:b.members.map(m=>m.hp),remaining:b.enemyHp,mercy:b.mercy,minimum:b.stats.minimum,usedBag};
        }finally{game.loop.wake();}
      };
    }""")
    def wait_for_intro(enemy):
        t.wait_for_function("id=>active()?.enemy?.id===id && ['dialog','text'].includes(active().mode)",arg=enemy)
        # В бою должна остаться та же местность и та же стадия восстановления.
        chapter=next(i for i,group in enumerate(chapters) if enemy in group)
        textures=t.evaluate("active().children.list.map(o=>o.texture?.key)")
        ground=['arena_garden','arena_gallery' if enemy=='vane' else 'arena_stairs','py_ground','pd_ground','bridge_sketch','ground5','ground6','ground7','ground8'][chapter]
        assert ground in textures and 'arenas' not in textures,(enemy,ground)
        if chapter==4:
            assert textures.count('viaduct')==chapters[4].index(enemy)+1
        if t.evaluate("active().mode==='dialog'"):
            assert t.evaluate("active().dialog.portrait.texture.key")=='keeper_'+enemy
            t.evaluate("()=>{const b=active();while(b.dialog.active)b.onDown('confirm',{repeat:false})}")
            t.wait_for_function("()=>active().mode==='text'")

    if not os.environ.get("BATTLE_FULL"):
        # Урон после защиты, выход из первого боя и перенос ОЗ во второй.
        cfg=dict(enemy='draft',returnTo='Tower',returnData=dict(id=1,enemy='draft',x=229,y=294))
        t.evaluate('cfg=>prepare(cfg)',cfg)
        wait_for_intro('draft')
        remaining=t.evaluate("""()=>{
          const b=active(), hero=b.members[0];
          const original=b.mercy;
          const act=b.enemy.acts.find(a=>a.who==='stork' && a.mercy);
          hero.plan={cmd:'fight'};
          if(!b.actionHint(act).includes('не растёт'))throw Error('strike hint');
          b.addMercy(act.mercy);
          b.addMercy(5);
          if(b.mercy!==original)throw Error('mixed turn');
          hero.plan=undefined;
          b.addMercy(5);
          if(b.mercy!==original+5)throw Error('next turn mercy');
          const random=Math.random;
          try {
            let sequence=0;
            Math.random=()=>sequence++<2 ? 0 : random();
            const base=Math.max(1,b.enemy.atk+b.stats.damage-hero.def);
            b.hitSpark();
            if(hero.maxHp-hero.hp!==2*base)throw Error('damage');
            b.invuln=0;
            hero.defending=true;
            sequence=0;
            b.hitSpark();
            if(hero.maxHp-hero.hp!==2*base+2*Math.ceil(base/2))throw Error('defence');
          } finally { Math.random=random; }
          b.ended=true;
          void b.finish('spare');
          return hero.hp;
        }""")
        t.wait_for_function("()=>game.scene.isActive('Tower')")
        assert t.evaluate("persisted().hp")==remaining
        t.evaluate("""()=>{active().scene.start('Battle',{
          enemy:'pigeon',returnTo:'Tower',returnData:{id:1,enemy:'pigeon',x:245,y:194}
        })}""")
        wait_for_intro('pigeon')
        assert t.evaluate("active().members[0].hp")==remaining
        print('Damage and HP across battles OK',flush=True)

        # Ноль у Ники заканчивает бой даже с живым Тимофеем.
        cfg=dict(enemy='vane',returnTo='Tower',returnData=dict(id=1,enemy='vane'),legacy=True)
        t.evaluate('cfg=>prepare(cfg)',cfg)
        wait_for_intro('vane')
        before=t.evaluate('JSON.parse(snapshot()).checkpoint')
        assert 'tower_branch0' in t.evaluate('JSON.parse(snapshot()).flags')
        t.evaluate("""()=>{
          const b=active();
          b.items.splice(0,2);
          b.members[0].hp=1;
          b.rescued=true;
          b.protectedByAlbum=false;
          b.members[1].hp=65;
          const random=Math.random;
          try {
            Math.random=()=>0;
            b.hitSpark();
          } finally { Math.random=random; }
          if(!b.leaving||b.members[0].hp||!b.members[1].hp)throw Error('loss');
        }""")
        white="()=>getComputedStyle(document.elementFromPoint(10,10)).backgroundColor==='rgb(255, 255, 255)'"
        t.wait_for_timeout(800)
        assert t.evaluate(white)
        t.wait_for_timeout(4400)
        assert t.evaluate(white)
        t.wait_for_function("()=>game.scene.isActive('Tower')")
        t.wait_for_function("()=>!("+white+")()")
        restored=t.evaluate("JSON.parse(snapshot())")
        assert restored["items"]==before["items"] and restored.get("hp") is None
        assert restored["checkpoint"]==before and restored["completed"]==before["completed"]
        assert restored['flags']==['opushka_training']
        assert restored['memory']==restored['emptiness']==restored['power']==0
        assert t.evaluate("()=>active().pickups.length===6&&active().foes.draft&&!!active().foes.pigeon")
        assert t.evaluate("persisted()")==restored
        print('Chapter restart from legacy save OK',flush=True)

        # Реплика о кляксе должна прозвучать один раз за весь переход из боя в локацию.
        cfg=dict(enemy='typo',returnTo='Ponds',returnData=dict(id=3,enemy='typo',x=185,y=135))
        t.evaluate('cfg=>prepare(cfg)',cfg)
        wait_for_intro('typo')
        t.evaluate("""()=>{
          const b=active(),say=b.say.bind(b);
          window.battleLines=[];
          b.say=line=>{battleLines.push(line);return say(line)};
          b.mode='busy';
          void b.erase();
        }""")
        t.wait_for_function("""()=>{
          const c=active();
          if(game.scene.isActive('Ponds'))return c.dialog.active;
          if(c.mode==='text')c.onDown('confirm',{repeat:false});
          return false;
        }""")
        lines=t.evaluate("[...battleLines,...active().dialog.lines]")
        assert lines.count('Упавшая клякса теряет цвета')==1,lines
        print('Single inkblot message OK',flush=True)

        # Билет блокируется в финале. Щит альбома и помощь аиста срабатывают по очереди.
        bag=['stamp','horseshoe','feather','berries','ticket']
        for enemy,chapter in [('surveyor',8),('moth',5)]:
            final=chapter==8
            cfg=dict(enemy=enemy,returnTo='Journey',returnData=dict(id=chapter,enemy=enemy),
                     bag=bag,album=True,bad=final)
            t.evaluate('cfg=>prepare(cfg)',cfg)
            wait_for_intro(enemy)
            t.evaluate("""async final=>{
              const b=active(),m=b.members[0];
              const expect=(ok,msg)=>{if(!ok)throw Error(msg)};
              const press=k=>b.onDown(k,{repeat:false});
              const tick=async()=>{b.sys.step(b.time.now+25,25);await Promise.resolve()};
              game.loop.sleep();
              try{
                if(final)expect(persisted().flags.includes('locked_eraser'),'route lock');
                m.hp=1;
                b.hitSpark();
                expect(m.hp===1&&!b.protectedByAlbum&&!b.rescued,'shield');
                b.invuln=0;b.hitSpark();
                expect(m.hp===1&&b.rescued,'guide');
                const defend=m.def,mercy=b.mercy;
                expect(mercy===(final?10:0),'gift');
                for(const id of ['stamp','horseshoe','feather']){
                  b.items.splice(b.items.indexOf(id),1);
                  let done=false;
                  b.doAction(m,{cmd:'item',item:id,itemTarget:0}).then(()=>done=true);
                  for(let n=0;n<120&&!done;n++){
                    if(b.mode==='text')press('confirm');
                    await tick();
                  }
                  expect(done,id);
                }
                expect(m.hp===54&&m.def===defend+2&&b.mercy===mercy+20,'stats');
                b.mode='cmd';b.memberIdx=0;b.cmdSel=2;
                await b.pickCommand();
                b.listSel=b.items.indexOf('ticket');press('confirm');
                expect(final?b.items.includes('ticket')&&!b.leaving:b.leaving,'ticket');
              }finally{game.loop.wake()}
            }""",final)
            if not final:
                t.wait_for_function("()=>game.scene.isActive('Map')")
                state=t.evaluate('persisted()')
                assert sorted(state['items'])==sorted(['berries','stamp','horseshoe'])
                assert 'met_moth' not in state['flags'] and state['completed'][5] is None
        print('Shield, guide, gifts, ticket and lock OK',flush=True)

    for chapter,group in enumerate(chapters):
        for enemy in group:
            cfg=dict(enemy=enemy,returnTo=places[chapter],training=chapter==0,returnData=dict(id=chapter,enemy=enemy))
            if os.environ.get("BATTLE_FULL"):
                for path in ['spare','erase']:
                    for attempt in range(3):
                        t.evaluate('cfg=>prepare(cfg)',cfg)
                        wait_for_intro(enemy)
                        result=t.evaluate("path=>playBattle(path)",path)
                        print(enemy,path,result,flush=True)
                        if result['hp'][0]>0:break
                        t.wait_for_function("key=>game.scene.isActive(key)",arg=places[chapter])
                    assert result['hp'][0]>0
                    assert result['rounds']>=result['minimum']
                    t.wait_for_function("key=>game.scene.isActive(key)",arg=places[chapter])
                    assert t.evaluate("active().sys.settings.data.result")==path
                    saved=t.evaluate('persisted()')
                    assert saved==t.evaluate("JSON.parse(snapshot())"),(enemy,path,saved)
                    boss=chapter>0 and enemy==group[-1]
                    assert saved.get('hp')==(None if boss else result['hp'][0])
                    assert saved['completed'][chapter]==(path if boss else None)
                    assert saved['unlocked']==min(8,chapter+int(boss))
                    assert saved['memory']==chapter*2+int(chapter>0 and path=='spare')
                    assert saved['emptiness']==int(chapter>0 and path=='erase')
                    assert saved['power'] in ([1,2] if chapter and path=='erase' else [0])
                    if not chapter:
                        assert 'opushka_training' in saved['flags']
                        assert len(saved['items'])==8
                    assert not errors,errors
                continue
            t.evaluate('cfg=>prepare(cfg)',cfg)
            wait_for_intro(enemy)
            attacks=t.evaluate("active().enemy.attacks")
            if enemy=='stallion': attacks.append('gallop')
            results=[]
            for ix,attack in enumerate(attacks):
                turn = (1 if ix==0 else 3) if chapter!=8 else [1,2,4][ix]
                results.append(t.evaluate("([name,n])=>wave(name,n,false)",[attack,turn]))
            if chapter:
                turn=3 if chapter==8 else 2
                for success in (False,True):
                    results.append(t.evaluate("([n,s])=>wave(null,n,s)",[turn,success]))
                if out and enemy==group[-1]:
                    t.evaluate("n=>{const b=active();b.turn=n-1;b.mode='busy';b.members.forEach(m=>m.hp=m.maxHp=m.normal);b.refreshCards();void b.enemyTurn()}",turn)
                    t.wait_for_function("()=>active()?.mode==='trial'")
                    t.wait_for_timeout(380)
                    t.screenshot(path=str(Path(out)/('Trial-'+enemy+'.png')))
            print(enemy,results,flush=True)
            assert not errors,errors
    browser.close()
