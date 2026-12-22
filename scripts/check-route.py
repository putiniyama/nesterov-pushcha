"""Прогон в чистом профиле Chromium. Запустить на локальном Vite, как check-battles.py."""
import os
from playwright.sync_api import sync_playwright

url = os.environ.get('GAME_URL', 'http://127.0.0.1:5173/')

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':960,'height':540})
    errors = []
    page.on('pageerror', lambda error: (errors.append(str(error)), print(error, flush=True)))
    page.goto(url)
    page.wait_for_function("()=>window.game?.scene.isActive('Title')")
    key = page.keyboard.press
    key('Enter')
    page.wait_for_function("()=>game.scene.isActive('Intro')")
    page.evaluate("""async()=>{
      const src=performance.getEntriesByType('resource').find(r=>r.name.includes('/state/storage.ts')).name;
      const {Session,Storage}=await import(src);
      const {newGame,newMeta,completeLocation}=await import('/src/state/GameState.ts');
      window.scene=()=>game.scene.getScenes(true)[0];
      window.state=()=>Session.save;
      window.loadMap=(n,erase)=>{
        const s=Session.save=newGame('nika',newMeta());
        for(let i=0;i<n;i++)completeLocation(s,i,i===0?'calm':erase?'erase':'spare');
        s.current=s.unlocked;
        s.guide.present=false;
        Storage.save(s);
        scene().scene.start('Map');
      };
    }""")

    def wait(name):
        page.wait_for_function('k=>game.scene.isActive(k)&&!scene().leaving',arg=name)
        assert not errors, errors

    page.evaluate('loadMap(8,true)')
    wait('Map')
    for i in range(8,-1,-1):
        page.wait_for_function('n=>!scene().moving && state().current===n',arg=i)
        assert page.evaluate("scene().status.text") == 'В цвете   8 / 9'
        assert page.evaluate("scene().title.displayWidth<=85 && scene().task.displayWidth<=85")
        key('b')
        wait('Album')
        page.evaluate("""()=>{
          const cells=scene().children.list.filter(o=>o.frame?.name?.toString().startsWith('piece_'));
          const tile=i=>Number(cells[i].frame.name.split('_').pop());
          for(let i=0;i<cells.length;i++){
            if(tile(i)===i)continue;
            const j=cells.findIndex((_,k)=>tile(k)===i);
            cells[i].emit('pointerdown');cells[j].emit('pointerdown');
          }
          if(!state().flags.includes('album_'+state().current))throw Error('album '+state().current);
        }""")
        key('Enter')
        wait('Map')
        if i:
            key('Arrow'+{1:'Right',2:'Right',3:'Up',8:'Down'}.get(i,'Left'))
    snapshot = page.evaluate('state()')
    key('r')
    wait('Revisit')
    key('Space')
    key('Space')
    wait('Map')
    key('j')
    wait('Journal')
    for _ in range(10):
        key('ArrowRight')
    key('Escape')
    wait('Map')
    assert page.evaluate('state()') == snapshot
    key('Escape')
    key('Enter')
    key('Enter')
    assert page.evaluate("!scene().slots.active")
    page.reload()
    page.wait_for_function("()=>window.game?.scene.isActive('Title')")
    page.evaluate("window.scene=()=>game.scene.getScenes(true)[0]")
    key('ArrowDown')
    key('Enter')
    key('Enter')
    wait('Map')
    assert page.evaluate('scene().s') == snapshot
    print('Map, 9 albums, revisit, journal, reload and slot OK',flush=True)
    assert not errors, errors
    page.evaluate("""async()=>{
      const src=performance.getEntriesByType('resource').find(r=>r.name.includes('/state/storage.ts')).name;
      const {Session,Storage}=await import(src);
      const {newGame,newMeta,completeLocation}=await import('/src/state/GameState.ts');
      const {ENDINGS}=await import('/src/data/story.ts');
      window.meta=()=>Storage.loadMeta();
      window.finalMap=kind=>{
        const s=Session.save=newGame('nika',newMeta());
        for(let i=0;i<=8;i++)completeLocation(s,i,i===0?'calm':i===4&&kind==='bad'?'erase':'spare');
        s.memory+=kind==='blank'?14:13;
        for(const id of [7,8])for(let i=0;i<id;i++)s.flags.push('page_'+id+'_'+i);
        s.current=8;
        Storage.save(s);
        window.expected=ENDINGS[kind].title;
        scene().scene.start('Map');
      };
      window.verified=()=>!Storage.loadSave()&&scene().children.list.some(o=>o.text===expected);
    }""")
    for n,kind in enumerate(['good','bad','blank'],1):
        page.evaluate('k=>finalMap(k)',kind)
        wait('Map')
        assert page.evaluate("scene().children.list.some(o=>o.text?.includes('9 / 9'))")
        key('Enter')
        wait('Ending')
        assert page.evaluate('verified()')
        assert page.evaluate('meta().runsCompleted') == n
        key('Space')
        key('Space')
        wait('Title')
    assert page.evaluate('meta().endingsSeen')==['good','bad','blank']
    print('Final map, all endings and counter OK',flush=True)
    assert not errors,errors
    browser.close()
